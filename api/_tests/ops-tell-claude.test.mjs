import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { PGlite } from '@electric-sql/pglite';
import { opsHandler } from '../ops.js';

// Tell Claude on a deal's ops page (docs/implementation-operations.md, "Tell
// Claude"; db/017): off, the page is as before and never reads claude_requests;
// on, a box under what the buyer wants sends a Claude request and starts the
// cloud task, and each request shows where it stands. A line Claude changed
// says so, with what it said before.

const HOUR = 3600000;
const at = hoursAgo => new Date(Date.now() - hoursAgo * HOUR).toISOString();
const PASSWORD = 'ops-test-password-0123456789';
const FIRE_URL = 'https://api.anthropic.com/v1/claude_code/routines/trig_01TESTTRIGGER/fire';
const CLAUDE = { CLAUDE_TASK_URL: FIRE_URL, CLAUDE_TASK_TOKEN: 'sk-ant-oat01-test-task-token' };
const ORIGIN = 'https://www.steermeright.com';

const BEFORE = ['001_durable_leads_and_payments.sql', '002_standard_purchase_analytics.sql', '003_checkout_offer_snapshot.sql',
  '004_intake_email_outbox.sql', '005_deal_search.sql', '006_dealer_handoff.sql', '007_deal_events.sql', '008_deal_events_per_car.sql',
  '012_deal_events_agents.sql', '013_deal_tracker.sql'];
const sqlFile = name => readFile(new URL(`../../db/${name}`, import.meta.url), 'utf8');
const before = await Promise.all(BEFORE.map(sqlFile));
const claudeTables = await sqlFile('017_claude_requests.sql');

function tagged(client) {
  const sql = async (strings, ...values) => {
    const query = strings.reduce((text, part, index) => text + (index ? `$${index}` : '') + part, '');
    return (await client.query(query, values)).rows;
  };
  sql.begin = fn => client.transaction(tx => fn(tagged(tx)));
  sql.json = value => JSON.stringify(value);
  return sql;
}

async function database(t, { claude = true } = {}) {
  const pg = await PGlite.create();
  t.after(() => pg.close());
  for (const migration of [...before, ...(claude ? [claudeTables] : [])]) await pg.exec(migration);
  return { pg, sql: tagged(pg) };
}

async function deal(pg) {
  const id = crypto.randomUUID(), attempt = crypto.randomUUID(), purchase = crypto.randomUUID(), session = `cs_live_${id}`;
  await pg.query(`INSERT INTO checkout_attempts (id, client_reference_id, idempotency_key, request_hash, tier_id, expected_amount, status)
    VALUES ($1, $1, $2, $3, 'full_service', 39500, 'paid')`, [attempt, attempt, 'a'.repeat(64)]);
  await pg.query(`INSERT INTO stripe_events (event_id, event_type, checkout_session_id, livemode, stripe_created_at)
    VALUES ($1, 'checkout.session.completed', $1, true, now())`, [session]);
  await pg.query(`INSERT INTO purchases (id, checkout_session_id, checkout_attempt_id, client_reference_id, stripe_event_id,
    stripe_payment_intent_id, tier_id, amount_total, currency, payment_status, livemode, paid_at)
    VALUES ($1, $2, $3, $3, $2, 'pi_1', 'full_service', 39500, 'usd', 'paid', true, now())`, [purchase, session, attempt]);
  await pg.query(`INSERT INTO onboarding_submissions (id, checkout_session_id, purchase_id, idempotency_key, request_hash, tier_id, name, email, phone, city, fields, created_at)
    VALUES ($1, $2, $3, $7, $4, 'full_service', 'Sample Sam', 'sam@example.test', '205-555-0147', '78701', $5, $6)`,
  [id, session, purchase, 'b'.repeat(64), JSON.stringify({ colors: 'White only', budget: '$38,000', dealbreakers: 'No accidents' }), at(200), id]);
  await pg.query('INSERT INTO deals (id, onboarding_id, created_at) VALUES ($1, $2, $3)', [crypto.randomUUID(), id, at(200)]);
  return id;
}

const response = () => ({ statusCode: 200, headers: {}, body: '',
  setHeader(name, value) { this.headers[name.toLowerCase()] = value; }, getHeader(name) { return this.headers[name.toLowerCase()]; },
  end(body = '') { this.body = String(body); } });
const auth = `Basic ${Buffer.from(`mason:${PASSWORD}`).toString('base64')}`;

async function get(sql, path, { environment = CLAUDE } = {}) {
  const req = Object.assign(Readable.from([]), { method: 'GET', url: path, headers: { host: 'www.steermeright.com', 'x-forwarded-proto': 'https', authorization: auth } });
  const res = response();
  await opsHandler({ environment: { OPS_PASSWORD: PASSWORD, ...environment }, getDatabase: () => sql })(req, res);
  return res;
}

async function post(sql, fields, { environment = CLAUDE, fetchImpl, origin = ORIGIN } = {}) {
  const req = Readable.from([Buffer.from(new URLSearchParams(fields).toString())]);
  Object.assign(req, { method: 'POST', url: '/api/ops', headers: {
    host: 'www.steermeright.com', 'x-forwarded-proto': 'https', origin, 'sec-fetch-site': origin === ORIGIN ? 'same-origin' : 'cross-site',
    'content-type': 'application/x-www-form-urlencoded', authorization: auth
  } });
  const res = response();
  await opsHandler({ environment: { OPS_PASSWORD: PASSWORD, ...environment }, getDatabase: () => sql, fetchImpl })(req, res);
  return res;
}

const between = (html, from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from) + from.length));

test('off, the page has no box and never reads claude_requests (db/017 not applied)', async t => {
  const { pg, sql } = await database(t, { claude: false });
  const id = await deal(pg);
  const page = await get(sql, `/api/ops?deal=${id}`, { environment: {} });
  assert.equal(page.statusCode, 200);
  assert.ok(!page.body.includes('id="claude"'));
  assert.ok(page.body.includes('Anything they&#39;ve changed since by text or email isn&#39;t in these answers.'), 'the old footnote');
  assert.ok(!page.body.includes('href="#claude"'));
  // Set up wrong: the page says why instead of failing, and still reads no new table.
  const wrong = await get(sql, `/api/ops?deal=${id}`, { environment: { CLAUDE_TASK_URL: FIRE_URL } });
  assert.equal(wrong.statusCode, 200);
  assert.match(wrong.body, /Tell Claude is set up wrong: Set CLAUDE_TASK_URL and CLAUDE_TASK_TOKEN together/);
  assert.ok(!wrong.body.includes('name="words"'));
});

test('sending saves the request, starts the task with only its number, and returns to the box', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ claude_code_session_url: 'https://claude.ai/code/session_01ABCDEF' }), { status: 200 });
  };
  const sent = await post(sql, { claude: 'ask', deal: id, words: 'She is fine with gray or blue now, still no white' }, { fetchImpl });
  assert.equal(sent.statusCode, 303);
  assert.equal(sent.headers.location, `/api/ops?deal=${id}#claude`);
  const [row] = (await pg.query('SELECT id, body, session_url FROM claude_requests')).rows;
  assert.deepEqual(calls, [{ url: FIRE_URL, body: { text: `Claude request ${row.id}` } }]);
  assert.equal(row.session_url, 'https://claude.ai/code/session_01ABCDEF');

  const html = (await get(sql, `/api/ops?deal=${id}`)).body;
  const box = between(html, '<h2 id="claude">Tell Claude', '<summary>Update deal');
  assert.ok(html.indexOf('<h2>What they want') < html.indexOf('<h2 id="claude">'), 'right under what they want');
  assert.match(box, /<input type="hidden" name="claude" value="ask">/);
  assert.match(box, /“She is fine with gray or blue now, still no white”/);
  assert.match(box, /<span class="tag ">Working<\/span> Started/);
  assert.match(box, /<a href="https:\/\/claude\.ai\/code\/session_01ABCDEF" target="_blank" rel="noopener noreferrer">Watch the run<\/a>/);
  assert.ok(html.includes('<a href="#claude">tell Claude</a>'));

  // From another site, or empty, or off: nothing is saved or started.
  assert.equal((await post(sql, { claude: 'ask', deal: id, words: 'x' }, { fetchImpl, origin: 'https://evil.example' })).statusCode, 403);
  assert.equal((await post(sql, { claude: 'ask', deal: id, words: '  ' }, { fetchImpl })).statusCode, 400);
  assert.equal((await post(sql, { claude: 'ask', deal: id, words: 'x' }, { fetchImpl, environment: {} })).statusCode, 400);
  assert.equal(calls.length, 1);
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM claude_requests')).rows[0].n, 1);
});

test('a task that didn\'t start shows why with Try again, and Try again starts it', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  let ok = false;
  const fetchImpl = async () => (ok
    ? new Response(JSON.stringify({ claude_code_session_url: 'https://claude.ai/code/session_02RETRY' }), { status: 200 })
    : new Response(JSON.stringify({ error: { message: 'invalid token' } }), { status: 401 }));
  assert.equal((await post(sql, { claude: 'ask', deal: id, words: 'Open to gray' }, { fetchImpl })).statusCode, 303, 'saved even when the task fails');
  let box = between((await get(sql, `/api/ops?deal=${id}`)).body, '<h2 id="claude">', '<summary>Update deal');
  assert.match(box, /Didn&#39;t start<\/span> The task didn't start: Anthropic answered 401: invalid token/);
  const [{ id: number }] = (await pg.query('SELECT id FROM claude_requests')).rows;
  assert.match(box, new RegExp(`name="request" value="${number}"><button type="submit">Try again`));
  ok = true;
  assert.equal((await post(sql, { claude: 'retry', deal: id, request: String(number) }, { fetchImpl })).statusCode, 303);
  box = between((await get(sql, `/api/ops?deal=${id}`)).body, '<h2 id="claude">', '<summary>Update deal');
  assert.match(box, /Working<\/span>/);
  assert.ok(!box.includes('Try again'));
  assert.equal((await post(sql, { claude: 'retry', deal: id, request: String(number) }, { fetchImpl })).statusCode, 400, 'still running');
});

test('Claude\'s answers show under the box, and a line it changed says what it was', async t => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  await pg.query(`INSERT INTO claude_requests (onboarding_id, body, created_at, started_at, session_url, answered_at, done, answer) VALUES
    ($1, 'Open to gray or blue now, no white', $2, $2, 'https://claude.ai/code/session_03DONE', $3, true, 'Colors now gray or blue, still no white.'),
    ($1, 'Drop Zzyzx Motors', $4, $4, NULL, $5, false, 'I can only change what she wants or add a note. Use Update deal.'),
    ($1, 'Old <b>one</b>', $6, NULL, NULL, NULL, NULL, NULL)`, [id, at(1), at(0.9), at(0.5), at(0.4), at(30)]);
  await pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, itemized, note, source_message_id, occurred_at)
    VALUES ($1, 'wants_changed', 'claude', $2, 'Colors: “Gray or blue, still no white”; Dealbreakers: cleared', 'claude-request:1', $3)`,
  [id, JSON.stringify({ colors: 'Gray or blue, still no white', dealbreakers: '' }), at(0.9)]);
  const html = (await get(sql, `/api/ops?deal=${id}`)).body;
  const wants = between(html, '<h2>What they want', '<h2 id="claude">');
  assert.match(wants, /Now: “Gray or blue, still no white”<span class="was">Changed <time[^>]*>[^<]*<\/time> by Claude · was “White only”<\/span>/);
  assert.match(wants, /<h3>Dealbreakers<\/h3><p>—<\/p><span class="was">Changed .* by Claude · was “No accidents”<\/span>/);
  assert.ok(!wants.includes('wants-block avoid'), 'a cleared dealbreaker isn\'t drawn as one');
  assert.match(wants, /with 2 lines changed since \(marked\)/);
  assert.match(wants, /<span class="sw no"><span class="chip" style="background:#ffffff"><\/span>No white<\/span>/);
  const box = between(html, '<h2 id="claude">', '<summary>Update deal');
  assert.match(box, /<span class="tag good">Done<\/span> Colors now gray or blue, still no white\. <a href="https:\/\/claude\.ai\/code\/session_03DONE"[^>]*>Open the run<\/a>/);
  assert.match(box, /<span class="tag warn">Couldn&#39;t<\/span> I can only change/);
  assert.match(box, /<summary>Earlier requests \(0\)|No answer<\/span> Claude never answered/);
  assert.ok(box.includes('“Old &lt;b&gt;one&lt;/b&gt;”'), 'Mason\'s words are text, never markup');
  assert.ok(between(html, '<summary>Log (', '</details>').includes('Wants changed'));
});
