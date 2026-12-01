import { ConfigError } from './config.js';
import { MAX_WANT_LENGTH, WANT_KEYS, wantAnswers } from './deal-board.js';
import { SEARCH_FIELDS, oneLine } from './intake-email.js';

// Claude requests (docs/implementation-operations.md, "Tell Claude"; db/017).
// Mason types what changed in the Tell Claude box on a deal's ops page. The
// page saves a claude_requests row and starts his cloud scheduled task through
// its API trigger, sending only "Claude request <id>". The run (the
// claude-request skill) reads the request with requestForClaude and answers it
// with answerRequest, both through /api/claude-request on a token that can do
// nothing else. Its changes are deal_events rows signed 'claude': a
// wants_changed row for "What they want" and, at most, one note.

// The scheduled task's /fire endpoint, under the beta header its docs name.
// https://code.claude.com/docs/en/routines#trigger-a-scheduled-task
export const FIRE_BETA = 'experimental-cc-routine-2026-04-01';
const FIRE_URL = /^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/[A-Za-z0-9_-]{6,80}\/fire$/;
const SESSION_URL = /^https:\/\/claude\.ai\/code\/[A-Za-z0-9_-]{6,80}$/;
const FIRE_TIMEOUT_MS = 10000;
export const MAX_REQUEST_LENGTH = 1000;
export const MAX_ANSWER_LENGTH = 1000;
// A run answers within minutes. A request this old is no longer one it may
// read or answer, so a leaked token can't reach a deal through an old request.
export const REQUEST_LIFETIME_HOURS = 24;
// After this long with no answer, the page offers to start the run again.
export const STUCK_MINUTES = 15;
export const ACTOR = 'claude';
const SOURCE = id => `claude-request:${id}`;

// CLAUDE_TASK_URL and CLAUDE_TASK_TOKEN, the task's Fire URL and API token,
// turn the Tell Claude box on. Neither set: null, and the page is as before.
// One without the other, or a URL that isn't a /fire endpoint: { error }, which
// the page shows in place of the box rather than failing the whole page.
export function claudeTaskSettings(environment = process.env) {
  const url = environment.CLAUDE_TASK_URL?.trim();
  const token = environment.CLAUDE_TASK_TOKEN?.trim();
  if (!url && !token) return null;
  if (!url || !token) return { error: 'Set CLAUDE_TASK_URL and CLAUDE_TASK_TOKEN together' };
  if (!FIRE_URL.test(url)) return { error: 'CLAUDE_TASK_URL must be the task\'s Fire URL (https://api.anthropic.com/v1/claude_code/routines/…/fire)' };
  return { url, token };
}

// The token the task's runs send to /api/claude-request (a network secret on
// the task's cloud environment, so the run never sees it). Unset: the endpoint
// answers 503.
export function claudeRequestToken(environment = process.env) {
  const token = environment.CLAUDE_REQUEST_TOKEN?.trim();
  if (!token) return null;
  if (token.length < 32) throw new ConfigError('CLAUDE_REQUEST_TOKEN must be at least 32 characters');
  return token;
}

const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

// Starts one run of the task for request `id`. Returns { session_url } or { error }.
export async function fireTask(settings, id, { fetchImpl = fetch } = {}) {
  let response;
  try {
    response = await fetchImpl(settings.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.token}`, 'anthropic-beta': FIRE_BETA, 'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ text: `Claude request ${id}` }),
      redirect: 'error',
      signal: AbortSignal.timeout(FIRE_TIMEOUT_MS)
    });
  } catch (error) {
    return { error: error?.name === 'TimeoutError' ? 'Anthropic didn\'t answer within 10 seconds' : 'Couldn\'t reach Anthropic' };
  }
  let body = null;
  try { body = await response.json(); } catch { /* no JSON body */ }
  if (!response.ok) {
    const message = typeof body?.error?.message === 'string' ? `: ${oneLine(body.error.message)}` : '';
    return { error: clip(`Anthropic answered ${response.status}${message}`, 300) };
  }
  const url = body?.claude_code_session_url;
  // Started, but with no link to show: still started.
  return { session_url: typeof url === 'string' && SESSION_URL.test(url) ? url : null };
}

async function recordStart(sql, id, started) {
  if (started.error) {
    await sql`UPDATE claude_requests SET start_error = ${started.error} WHERE id = ${id} AND answered_at IS NULL`;
  } else {
    await sql`UPDATE claude_requests SET started_at = now(), session_url = ${started.session_url}, start_error = NULL
      WHERE id = ${id} AND answered_at IS NULL`;
  }
}

// Mason's request from the deal's page: saved first, so it is never lost, then
// the task is started with its id. Returns { id } or { error } for the form.
export async function askClaude(sql, onboardingId, words, { settings, fetchImpl = fetch } = {}) {
  if (!settings || settings.error) return { error: 'Tell Claude isn\'t set up' };
  const body = String(words ?? '').trim();
  if (!body) return { error: 'Say what changed' };
  if (body.length > MAX_REQUEST_LENGTH) return { error: `Keep it under ${MAX_REQUEST_LENGTH} characters` };
  const [deal] = await sql`SELECT onboarding_id FROM deals WHERE onboarding_id = ${onboardingId}`;
  if (!deal) return { error: 'No such deal' };
  const [row] = await sql`INSERT INTO claude_requests (onboarding_id, body) VALUES (${onboardingId}, ${body}) RETURNING id`;
  await recordStart(sql, row.id, await fireTask(settings, row.id, { fetchImpl }));
  return { id: Number(row.id) };
}

// Try again, for a request that didn't start or has had no answer for a while.
// The new run reads the same request; a late answer from the first still counts
// once, since a request takes one answer.
export async function retryRequest(sql, onboardingId, id, { settings, fetchImpl = fetch, now = Date.now() } = {}) {
  if (!settings || settings.error) return { error: 'Tell Claude isn\'t set up' };
  const [row] = await sql`SELECT id, created_at, started_at, start_error, answered_at FROM claude_requests
    WHERE id = ${id} AND onboarding_id = ${onboardingId}`;
  if (!row) return { error: 'No such request' };
  if (!['stuck', 'not_started'].includes(requestState(row, now))) return { error: 'That request is answered, still running or too old' };
  await recordStart(sql, row.id, await fireTask(settings, row.id, { fetchImpl }));
  return { id: Number(row.id) };
}

const time = value => new Date(value).getTime();
const expired = (row, now) => now - time(row.created_at) > REQUEST_LIFETIME_HOURS * 3600000;

// Where a request stands: done, not_done (Claude answered but couldn't),
// not_started, running, stuck (no answer for STUCK_MINUTES), or expired.
export function requestState(row, now = Date.now()) {
  if (row.answered_at) return row.done ? 'done' : 'not_done';
  if (expired(row, now)) return 'expired';
  if (!row.started_at) return 'not_started';
  return now - time(row.started_at) > STUCK_MINUTES * 60000 ? 'stuck' : 'running';
}

// The deal's requests for its page, newest first.
export const loadRequests = (sql, onboardingId) => sql`SELECT id, body, created_at, started_at, session_url, start_error, answered_at, done, answer
  FROM claude_requests WHERE onboarding_id = ${onboardingId} AND created_at > now() - interval '60 days'
  ORDER BY created_at DESC, id DESC LIMIT 30`;

// ---------- What the run reads and sends (/api/claude-request) ----------

export class RequestError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// A request the run may still act on: unanswered and under a day old.
async function openRequest(sql, id, now, { lock = false } = {}) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new RequestError(400, 'invalid_id', 'id must be a Claude request number');
  const [row] = lock
    ? await sql`SELECT id, onboarding_id, body, created_at, answered_at FROM claude_requests WHERE id = ${id} FOR UPDATE`
    : await sql`SELECT id, onboarding_id, body, created_at, answered_at FROM claude_requests WHERE id = ${id}`;
  if (!row) throw new RequestError(404, 'not_found', 'No Claude request has that number.');
  if (row.answered_at) throw new RequestError(409, 'already_answered', 'That request is already answered. Stop: there is nothing more to do.');
  if (expired(row, now)) throw new RequestError(410, 'expired', `That request is over ${REQUEST_LIFETIME_HOURS} hours old. Stop: Mason sends it again if it still matters.`);
  return row;
}

async function intakeRow(sql, onboardingId) {
  const [row] = await sql`SELECT o.name, o.city, o.fields FROM onboarding_submissions o WHERE o.id = ${onboardingId}`;
  const events = await sql`SELECT id, kind, actor, itemized, note, occurred_at FROM deal_events
    WHERE onboarding_id = ${onboardingId} AND kind = 'wants_changed' ORDER BY occurred_at, id`;
  return { row: row ?? { name: '', city: null, fields: {} }, events };
}

const KEY_NAMES = Object.freeze({ ...Object.fromEntries(SEARCH_FIELDS), city: 'Search starts from' });

// What the run gets: Mason's words, the buyer's first name, every line it may
// change with the intake's answer and the answer now, the changes made so far
// and the deal's earlier requests. Never the buyer's contact details, address,
// texts, documents, cars or prices.
export async function requestForClaude(sql, id, now = Date.now()) {
  const request = await openRequest(sql, id, now);
  const { row, events } = await intakeRow(sql, request.onboarding_id);
  const earlier = await sql`SELECT id, body, created_at, done, answer FROM claude_requests
    WHERE onboarding_id = ${request.onboarding_id} AND id <> ${request.id} AND answered_at IS NOT NULL
    ORDER BY created_at DESC, id DESC LIMIT 5`;
  return {
    request: { id: Number(request.id), intake_id: request.onboarding_id, sent_at: request.created_at, words: request.body },
    buyer: { first_name: oneLine(row.name).split(' ')[0] || null },
    what_they_want: wantAnswers(row, events).map(answer => ({ ...answer, name: KEY_NAMES[answer.key] ?? answer.key })),
    changes_so_far: events.map(event => ({ at: event.occurred_at, by: event.actor, set: event.itemized })),
    earlier_requests: earlier.map(item => ({ id: Number(item.id), sent_at: item.created_at, words: item.body, done: item.done, answer: item.answer })),
    how_to_answer: 'node scripts/claude-request.mjs answer <id> <file | -> with {"done": true|false, "answer": "…", "changes": {"<key>": "new answer in words" | null}, "note": "…"}. A change replaces the whole line, so keep what still holds; null puts a key back to the intake answer.'
  };
}

// The run's answer, checked before anything is saved. Returns the clean answer
// or throws RequestError(400) listing every problem.
export function parseAnswer(body) {
  const problems = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new RequestError(400, 'invalid_answer', 'Send a JSON object.');
  const known = new Set(['id', 'done', 'answer', 'changes', 'note']);
  for (const key of Object.keys(body)) if (!known.has(key)) problems.push(`${key} isn't a field (use id, done, answer, changes, note)`);
  if (typeof body.done !== 'boolean') problems.push('done must be true or false');
  const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
  if (!answer) problems.push('answer is required: a sentence or two to Mason');
  else if (answer.length > MAX_ANSWER_LENGTH) problems.push(`answer must be under ${MAX_ANSWER_LENGTH} characters`);
  const changes = {};
  if (body.changes != null) {
    if (typeof body.changes !== 'object' || Array.isArray(body.changes)) problems.push('changes must be an object of key: new answer');
    else {
      for (const [key, value] of Object.entries(body.changes)) {
        if (!Object.hasOwn(WANT_KEYS, key)) { problems.push(`${key} isn't a line you can change (keys: ${Object.keys(WANT_KEYS).join(', ')})`); continue; }
        if (value === null) { changes[key] = null; continue; }
        if (typeof value !== 'string') { problems.push(`changes.${key} must be text, or null for the intake's answer`); continue; }
        const text = oneLine(value);
        if (text.length > MAX_WANT_LENGTH) problems.push(`changes.${key} must be under ${MAX_WANT_LENGTH} characters`);
        else changes[key] = text;
      }
    }
  }
  let note = null;
  if (body.note != null) {
    if (typeof body.note !== 'string') problems.push('note must be text');
    else if (body.note.trim().length > 1000) problems.push('note must be under 1,000 characters');
    else note = body.note.trim() || null;
  }
  if (problems.length) throw new RequestError(400, 'invalid_answer', `Fix these and send again:\n- ${problems.join('\n- ')}`);
  return { done: body.done, answer, changes, note };
}

// What a wants_changed row says in the log: each key's new answer.
export function changeNote(changes) {
  return Object.entries(changes).map(([key, value]) => `${KEY_NAMES[key] ?? key}: ${value === null ? 'back to the intake answer' : value ? `“${value}”` : 'cleared'}`).join('; ');
}

// Saves the run's answer and its changes in one transaction. A request takes
// one answer: a second, or one for an expired request, is refused.
export async function answerRequest(sql, id, body, now = Date.now()) {
  const answer = parseAnswer(body);
  const onboardingId = await sql.begin(async tx => {
    const request = await openRequest(tx, id, now, { lock: true });
    if (Object.keys(answer.changes).length) {
      await tx`INSERT INTO deal_events (onboarding_id, kind, actor, itemized, note, source_message_id)
        VALUES (${request.onboarding_id}, 'wants_changed', ${ACTOR}, ${JSON.stringify(answer.changes)}::text::jsonb,
          ${changeNote(answer.changes)}, ${SOURCE(request.id)})`;
    }
    if (answer.note) {
      await tx`INSERT INTO deal_events (onboarding_id, kind, actor, note, source_message_id)
        VALUES (${request.onboarding_id}, 'note', ${ACTOR}, ${answer.note}, ${SOURCE(request.id)})`;
    }
    await tx`UPDATE claude_requests SET answered_at = now(), done = ${answer.done}, answer = ${answer.answer} WHERE id = ${request.id}`;
    return request.onboarding_id;
  });
  const { row, events } = await intakeRow(sql, onboardingId);
  return { id, saved: { changes: Object.keys(answer.changes), note: Boolean(answer.note) }, what_they_want: wantAnswers(row, events) };
}
