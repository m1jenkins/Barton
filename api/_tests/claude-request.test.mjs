import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { claudeRequestHandler } from '../claude-request.js';
import { FIRE_BETA, askClaude, claudeRequestToken, claudeTaskSettings, fireTask, requestState, retryRequest } from '../_lib/claude-requests.js';
import { loadSearch } from '../_lib/car-search.js';
import { curlFetch, main as claudeRequestScript } from '../../scripts/claude-request.mjs';
import { createServer } from 'node:http';
import { summarizeDeal } from '../_lib/ops-dashboard.js';

// Claude requests (docs/implementation-operations.md, "Tell Claude"; db/017).
// The run's token opens one thing: a Claude request that is unanswered and
// under a day old, with what the buyer wants and nothing private. Its answer
// can change lines of what they want and add one note, once.

const token = 'claude-request-token-for-tests-only-0123456789';
const environment = { CLAUDE_REQUEST_TOKEN: token };
const FIRE_URL = 'https://api.anthropic.com/v1/claude_code/routines/trig_01TESTTRIGGER/fire';
const settings = { url: FIRE_URL, token: 'sk-ant-oat01-test-task-token' };
const BUYER = { email: 'riley.buyer@example.test', phone: '205-555-0100', address: '12 Secret Lane', plate: 'PLATE-123' };

const migrations = await Promise.all(['001_durable_leads_and_payments.sql', '002_standard_purchase_analytics.sql',
  '003_checkout_offer_snapshot.sql', '004_intake_email_outbox.sql', '005_deal_search.sql', '006_dealer_handoff.sql',
  '007_deal_events.sql', '008_deal_events_per_car.sql', '012_deal_events_agents.sql', '013_deal_tracker.sql', '014_buyer_texts.sql',
  '016_dealer_texts.sql', '017_claude_requests.sql']
  .map(name => readFile(new URL(`../../db/${name}`, import.meta.url), 'utf8')));

function tagged(client) {
  const sql = async (strings, ...values) => {
    const query = strings.reduce((text, part, index) => text + (index ? `$${index}` : '') + part, '');
    return (await client.query(query, values)).rows;
  };
  sql.begin = fn => client.transaction(tx => fn(tagged(tx)));
  sql.json = value => JSON.stringify(value);
  return sql;
}

async function database(t) {
  const pg = await PGlite.create();
  t.after(() => pg.close());
  for (const migration of migrations) await pg.exec(migration);
  return { pg, sql: tagged(pg) };
}

async function deal(pg, fields = { colors: 'White only', budget: '30k-45k', max_mileage: 'Under 40,000 mi', notes: 'Likes the XLE' }) {
  const id = crypto.randomUUID(), attempt = crypto.randomUUID(), purchase = crypto.randomUUID(), session = `cs_live_${id}`;
  await pg.query(`INSERT INTO checkout_attempts (id, client_reference_id, idempotency_key, request_hash, tier_id, expected_amount, status)
    VALUES ($1, $1, $2, $3, 'full_service', 39500, 'paid')`, [attempt, attempt, 'a'.repeat(64)]);
  await pg.query(`INSERT INTO stripe_events (event_id, event_type, checkout_session_id, livemode, stripe_created_at)
    VALUES ($1, 'checkout.session.completed', $1, true, now())`, [session]);
  await pg.query(`INSERT INTO purchases (id, checkout_session_id, checkout_attempt_id, client_reference_id, stripe_event_id,
    stripe_payment_intent_id, tier_id, amount_total, currency, payment_status, livemode, paid_at)
    VALUES ($1, $2, $3, $3, $2, 'pi_1', 'full_service', 39500, 'usd', 'paid', true, now())`, [purchase, session, attempt]);
  await pg.query(`INSERT INTO onboarding_submissions (id, checkout_session_id, purchase_id, idempotency_key, request_hash, tier_id, name, email, phone, city, fields)
    VALUES ($1, $2, $3, $8, $4, 'full_service', 'Riley Buyer', $5, $6, 'Austin', $7)`,
  [id, session, purchase, 'b'.repeat(64), BUYER.email, BUYER.phone,
    JSON.stringify({ ...fields, delivery_address: BUYER.address, trade_identifier: BUYER.plate }), id]);
  await pg.query(`INSERT INTO deals (id, onboarding_id, search_summary) VALUES ($1, $2, 'Secret search notes')`, [crypto.randomUUID(), id]);
  return id;
}

const addRequest = async (pg, id, body, { hoursAgo = 0, answered = false } = {}) => Number((await pg.query(`INSERT INTO claude_requests
  (onboarding_id, body, created_at, started_at, answered_at, done, answer)
  VALUES ($1, $2, now() - $3 * interval '1 hour', now() - $3 * interval '1 hour', $4, $5, $6) RETURNING id`,
[id, body, hoursAgo, answered ? new Date().toISOString() : null, answered ? true : null, answered ? 'Done earlier' : null])).rows[0].id);

function response() {
  return {
    statusCode: 200, headers: {}, raw: '',
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(value = '') { this.raw = String(value); }
  };
}

async function call(sql, { method = 'GET', query = '', body = null, auth = `Bearer ${token}`, env = environment } = {}) {
  const res = response();
  await claudeRequestHandler({ environment: env, getDatabase: () => sql })({
    method, url: `/api/claude-request${query}`, body,
    headers: { host: 'www.steermeright.com', ...(auth ? { authorization: auth } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }
  }, res);
  return { status: res.statusCode, body: JSON.parse(res.raw), raw: res.raw };
}
const answer = (sql, id, body, options = {}) => call(sql, { method: 'POST', body: { id, ...body }, ...options });

test('the endpoint is off without its token, and takes no other token', async t => {
  const { sql } = await database(t);
  assert.equal((await call(sql, { query: '?id=1', env: {} })).status, 503);
  assert.equal((await call(sql, { query: '?id=1', auth: null })).status, 401);
  assert.equal((await call(sql, { query: '?id=1', auth: 'Bearer car-search-token-for-tests-only-0123456789' })).status, 401);
  assert.equal((await call(sql, { method: 'DELETE', query: '?id=1' })).status, 405);
  assert.throws(() => claudeRequestToken({ CLAUDE_REQUEST_TOKEN: 'short' }), /at least 32/);
});

test('a run reads Mason\'s words and what the buyer wants, and nothing private', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  await pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, note) VALUES ($1, 'quote', 'duet-deals', 'Secret quote note')`, [id]);
  await addRequest(pg, id, 'Earlier: add that she prefers AWD', { hoursAgo: 30, answered: true });
  const number = await addRequest(pg, id, 'She is fine with gray or blue now, still no white');
  const { status, body, raw } = await call(sql, { query: `?id=${number}` });
  assert.equal(status, 200);
  assert.deepEqual(body.request, { id: number, intake_id: id, sent_at: body.request.sent_at, words: 'She is fine with gray or blue now, still no white' });
  assert.equal(body.buyer.first_name, 'Riley');
  const colors = body.what_they_want.find(line => line.key === 'colors');
  assert.deepEqual(colors, { key: 'colors', line: 'Colors', intake: 'White only', now: 'White only', name: 'Colors' });
  assert.equal(body.what_they_want.find(line => line.key === 'budget').now, '$30,000 to $45,000', 'option codes in words');
  assert.deepEqual(body.earlier_requests.map(item => item.words), ['Earlier: add that she prefers AWD']);
  for (const hidden of [BUYER.email, BUYER.phone, BUYER.address, BUYER.plate, 'Secret search notes', 'Secret quote note']) {
    assert.ok(!raw.includes(hidden), hidden);
  }
});

test('an answer changes the lines it names, adds one note, and closes the request', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const number = await addRequest(pg, id, 'Open to gray or blue, still no white. Budget is up to 42k now. Drop the XLE note.');
  const { status, body } = await answer(sql, number, {
    done: true, answer: 'Colors now gray or blue, no white; budget $42,000; cleared the XLE note.',
    changes: { colors: '  Gray or blue,\n still no white ', budget: 'Up to $42,000', notes: '' },
    note: 'She texted that she test drove a gray one.'
  });
  assert.equal(status, 200, JSON.stringify(body));
  assert.deepEqual(body.saved, { changes: ['colors', 'budget', 'notes'], note: true });
  assert.equal(body.what_they_want.find(line => line.key === 'colors').now, 'Gray or blue, still no white');
  const events = (await pg.query(`SELECT kind, actor, itemized, note, source_message_id FROM deal_events WHERE onboarding_id = $1 ORDER BY id`, [id])).rows;
  assert.deepEqual(events, [
    { kind: 'wants_changed', actor: 'claude', itemized: { colors: 'Gray or blue, still no white', budget: 'Up to $42,000', notes: '' },
      note: 'Colors: “Gray or blue, still no white”; All-in budget: “Up to $42,000”; Anything else: cleared', source_message_id: `claude-request:${number}` },
    { kind: 'note', actor: 'claude', itemized: null, note: 'She texted that she test drove a gray one.', source_message_id: `claude-request:${number}` }
  ]);
  const [row] = (await pg.query('SELECT done, answer, answered_at FROM claude_requests WHERE id = $1', [number])).rows;
  assert.equal(row.done, true);
  assert.match(row.answer, /^Colors now gray/);
  // One answer per request; and once answered, the run can't read it again.
  assert.equal((await answer(sql, number, { done: true, answer: 'again', changes: { colors: 'Red' } })).status, 409);
  assert.equal((await call(sql, { query: `?id=${number}` })).status, 409);
  assert.equal((await pg.query(`SELECT count(*)::int AS n FROM deal_events WHERE onboarding_id = $1`, [id])).rows[0].n, 2);
});

test('an answer that couldn\'t do it saves nothing but the answer, and a null puts a line back', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const first = await addRequest(pg, id, 'Colors are open now');
  await answer(sql, first, { done: true, answer: 'Colors: any.', changes: { colors: 'Any color' } });
  const second = await addRequest(pg, id, 'Drop North Toyota');
  const declined = await answer(sql, second, { done: false, answer: 'I can only change what she wants or add a note. Use Update deal → Drop dealer.' });
  assert.equal(declined.status, 200);
  assert.deepEqual(declined.body.saved, { changes: [], note: false });
  const third = await addRequest(pg, id, 'Undo the color change');
  const undone = await answer(sql, third, { done: true, answer: 'Colors back to the intake answer.', changes: { colors: null } });
  assert.equal(undone.body.what_they_want.find(line => line.key === 'colors').now, 'White only');
  assert.equal((await pg.query(`SELECT note FROM deal_events WHERE onboarding_id = $1 ORDER BY id DESC LIMIT 1`, [id])).rows[0].note, 'Colors: back to the intake answer');
});

test('a bad answer is refused whole, listing every problem', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const number = await addRequest(pg, id, 'Change her email to new@example.test');
  const { status, body } = await answer(sql, number, {
    done: 'yes', answer: '', changes: { email: 'new@example.test', delivery_address: 'x', colors: 5, budget: 'x'.repeat(501) }, extra: 1
  });
  assert.equal(status, 400);
  for (const problem of ['extra isn\'t a field', 'done must be true or false', 'answer is required', 'email isn\'t a line', 'delivery_address isn\'t a line',
    'changes.colors must be text', 'changes.budget must be under 500']) assert.ok(body.message.includes(problem), problem);
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM deal_events')).rows[0].n, 0);
  assert.equal((await pg.query('SELECT answered_at FROM claude_requests WHERE id = $1', [number])).rows[0].answered_at, null);
});

test('a request over a day old, or one that doesn\'t exist, can\'t be read or answered', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const old = await addRequest(pg, id, 'Old one', { hoursAgo: 25 });
  assert.equal((await call(sql, { query: `?id=${old}` })).status, 410);
  assert.equal((await answer(sql, old, { done: true, answer: 'late', changes: { colors: 'Red' } })).status, 410);
  assert.equal((await call(sql, { query: '?id=999' })).status, 404);
  assert.equal((await call(sql, { query: '?id=abc' })).status, 400);
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM deal_events')).rows[0].n, 0);
});

test('the task settings turn the box on only as a pair, with a real Fire URL', () => {
  assert.equal(claudeTaskSettings({}), null);
  assert.match(claudeTaskSettings({ CLAUDE_TASK_URL: FIRE_URL }).error, /together/);
  assert.match(claudeTaskSettings({ CLAUDE_TASK_URL: 'https://evil.example/fire', CLAUDE_TASK_TOKEN: 'x' }).error, /Fire URL/);
  assert.deepEqual(claudeTaskSettings({ CLAUDE_TASK_URL: ` ${FIRE_URL} `, CLAUDE_TASK_TOKEN: ' tok ' }), { url: FIRE_URL, token: 'tok' });
});

test('asking saves the request, then starts the task with only its number', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ type: 'routine_fire', claude_code_session_id: 'session_01ABCDEF', claude_code_session_url: 'https://claude.ai/code/session_01ABCDEF' }), { status: 200 });
  };
  const asked = await askClaude(sql, id, '  She is open to gray now ', { settings, fetchImpl });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, FIRE_URL);
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${settings.token}`);
  assert.equal(calls[0].init.headers['anthropic-beta'], FIRE_BETA);
  assert.deepEqual(JSON.parse(calls[0].init.body), { text: `Claude request ${asked.id}` }, 'nothing about the buyer leaves in the trigger');
  const [row] = (await pg.query('SELECT body, session_url, started_at, start_error FROM claude_requests WHERE id = $1', [asked.id])).rows;
  assert.equal(row.body, 'She is open to gray now');
  assert.equal(row.session_url, 'https://claude.ai/code/session_01ABCDEF');
  assert.ok(row.started_at);
  assert.equal(row.start_error, null);
  assert.deepEqual(await askClaude(sql, id, '   ', { settings, fetchImpl }), { error: 'Say what changed' });
  assert.deepEqual(await askClaude(sql, id, 'x'.repeat(1001), { settings, fetchImpl }), { error: 'Keep it under 1000 characters' });
  assert.deepEqual(await askClaude(sql, crypto.randomUUID(), 'hi', { settings, fetchImpl }), { error: 'No such deal' });
  assert.deepEqual(await askClaude(sql, id, 'hi', { settings: { error: 'x' }, fetchImpl }), { error: 'Tell Claude isn\'t set up' });
  assert.equal(calls.length, 1);
});

test('a task that doesn\'t start keeps the request, says why, and can be tried again', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  let fail = true;
  const fetchImpl = async () => (fail
    ? new Response(JSON.stringify({ type: 'error', error: { type: 'rate_limit_error', message: 'Too many fires' } }), { status: 429 })
    : new Response(JSON.stringify({ claude_code_session_url: 'https://claude.ai/code/session_02XYZXYZ' }), { status: 200 }));
  const asked = await askClaude(sql, id, 'Open to gray', { settings, fetchImpl });
  let [row] = (await pg.query('SELECT * FROM claude_requests WHERE id = $1', [asked.id])).rows;
  assert.equal(row.start_error, 'Anthropic answered 429: Too many fires');
  assert.equal(requestState(row), 'not_started');
  fail = false;
  assert.deepEqual(await retryRequest(sql, id, asked.id, { settings, fetchImpl }), { id: asked.id });
  [row] = (await pg.query('SELECT * FROM claude_requests WHERE id = $1', [asked.id])).rows;
  assert.equal(row.start_error, null);
  assert.equal(row.session_url, 'https://claude.ai/code/session_02XYZXYZ');
  assert.equal(requestState(row), 'running');
  assert.match((await retryRequest(sql, id, asked.id, { settings, fetchImpl })).error, /still running/);
  // After STUCK_MINUTES with no answer, it can be started again.
  assert.equal(requestState(row, Date.now() + 16 * 60000), 'stuck');
  assert.deepEqual(await retryRequest(sql, id, asked.id, { settings, fetchImpl, now: Date.now() + 16 * 60000 }), { id: asked.id });
  // Another deal's request can't be retried from this one.
  assert.deepEqual(await retryRequest(sql, crypto.randomUUID(), asked.id, { settings, fetchImpl }), { error: 'No such request' });
  // A network failure or timeout is an error, not a crash; a link that isn't claude.ai is dropped.
  assert.deepEqual(await fireTask(settings, 1, { fetchImpl: async () => { throw new TypeError('fetch failed'); } }), { error: 'Couldn\'t reach Anthropic' });
  assert.deepEqual(await fireTask(settings, 1, { fetchImpl: async () => new Response('{"claude_code_session_url":"https://evil.example/x"}') }), { session_url: null });
  assert.equal(requestState({ created_at: new Date(Date.now() - 25 * 3600000), started_at: null }), 'expired');
  assert.equal(requestState({ created_at: new Date(), answered_at: new Date(), done: false }), 'not_done');
});

test('the run\'s script sends no token of its own in the cloud, and reads the answer from a file or stdin', async t => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const quiet = () => {};
  await claudeRequestScript(['get', '42'], { environment: {}, fetchImpl, out: quiet });
  assert.equal(calls[0].url, 'https://www.steermeright.com/api/claude-request?id=42');
  assert.deepEqual(calls[0].init.headers, {}, 'the agent proxy adds the network secret');
  await claudeRequestScript(['answer', '#42', '-'], {
    environment: { CLAUDE_REQUEST_TOKEN: token, CLAUDE_REQUEST_URL: 'http://localhost:3000/' }, fetchImpl, out: quiet,
    readInput: async () => '{"done": true, "answer": "ok", "id": 7}'
  });
  assert.equal(calls[1].url, 'http://localhost:3000/api/claude-request');
  assert.equal(calls[1].init.headers.Authorization, `Bearer ${token}`);
  assert.deepEqual(JSON.parse(calls[1].init.body), { done: true, answer: 'ok', id: 42 }, 'the number on the command line wins');
  await assert.rejects(claudeRequestScript(['answer', '42'], { environment: {}, fetchImpl }), /Usage/);
  await assert.rejects(claudeRequestScript(['get', 'abc'], { environment: {}, fetchImpl }), /Usage/);
  await assert.rejects(claudeRequestScript(['answer', '42', '-'], { environment: {}, fetchImpl, readInput: async () => 'not json' }), /must be JSON/);
  await assert.rejects(claudeRequestScript(['get', '42'], { environment: {}, fetchImpl: async () => new Response('{"message":"nope"}', { status: 401 }) }), /network secret/);
});

test('the car-search skill\'s read of the intake works from what the buyer wants now', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const before = await loadSearch(sql, id);
  assert.equal(before.search.Colors, 'White only');
  assert.equal(before.changed_since_intake, undefined);
  const number = await addRequest(pg, id, 'Open to gray, and she moved to Dallas');
  await answer(sql, number, { done: true, answer: 'Done.', changes: { colors: 'Gray or white', city: 'Dallas, TX' } });
  const after = await loadSearch(sql, id);
  assert.equal(after.search.Colors, 'Gray or white');
  assert.equal(after.lives_in, 'Austin', 'where they live stays the intake\'s');
  assert.equal(after.search_starts_from, 'Dallas, TX');
  assert.deepEqual(after.changed_since_intake.map(change => [change.by, change.set]), [['claude', { colors: 'Gray or white', city: 'Dallas, TX' }]]);
  for (const hidden of [BUYER.address, BUYER.plate]) assert.ok(!JSON.stringify(after).includes(hidden), hidden);
});

test('behind a proxy the script talks through curl, which reads the status and body like fetch', async t => {
  const seen = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, type: req.headers['content-type'], body });
      res.writeHead(req.method === 'GET' ? 404 : 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: req.method !== 'GET', message: 'No Claude request has that number.' }));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const missing = await curlFetch(`${base}/api/claude-request?id=5`, { headers: {} });
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).message, 'No Claude request has that number.');
  const posted = await curlFetch(`${base}/api/claude-request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"id":5,"answer":"it’s done"}' });
  assert.equal(posted.status, 200);
  assert.deepEqual(seen.at(-1), { method: 'POST', url: '/api/claude-request', type: 'application/json', body: '{"id":5,"answer":"it’s done"}' });
  // The script picks curl when a proxy is set, and says so plainly when it can't connect.
  await assert.rejects(claudeRequestScript(['get', '5'], { environment: { HTTPS_PROXY: 'http://proxy.invalid', CLAUDE_REQUEST_URL: base }, out: () => {} }),
    /^Error: 404: No Claude request has that number\.$/);
  await assert.rejects(claudeRequestScript(['get', '5'], { environment: { HTTPS_PROXY: 'http://proxy.invalid', CLAUDE_REQUEST_URL: 'http://127.0.0.1:9' }, out: () => {} }),
    /Couldn't reach 127\.0\.0\.1:9: .*Stop: the request stays open/);
});

test('a wants change or a note from Claude doesn\'t move a deal\'s stage', () => {
  const deal = { onboarding_id: 'x', shortlisted_at: new Date(Date.now() - 5 * 3600000), created_at: new Date(Date.now() - 9 * 3600000) };
  const events = [
    { kind: 'wants_changed', actor: 'claude', itemized: { colors: 'Gray' }, dealer_name: null, occurred_at: new Date() },
    { kind: 'note', actor: 'claude', note: 'Away until the 12th', dealer_name: null, occurred_at: new Date() }
  ];
  const summary = summarizeDeal(deal, events, []);
  assert.equal(summary.stage, 'shortlisted');
  assert.equal(summary.dealers, 0);
  assert.equal(summarizeDeal({ ...deal, shortlisted_at: null }, events, []).stage, 'confirming');
});
