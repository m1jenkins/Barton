import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { PGlite } from '@electric-sql/pglite';
import { cleanupSuggestions, loadSuggestions } from '../_lib/dealer-suggestions.js';
import { listDealerThreads } from '../_lib/dealer-texts.js';
import { digestEmail } from '../_lib/ops-alerts.js';
import { opsHandler } from '../ops.js';
import { carSearchRequest } from '../../scripts/car-search.mjs';
import { carSearchHandler } from '../car-search.js';

// Dealer suggestions (adr/0008). The rules that matter: nothing is filed until
// Mason says yes, a buyer's number is never offered as a dealer, and a no sticks.
// Invented people, dealers and numbers only.

const token = 'car-search-token-for-tests-only-0123456789';
const NOW = Date.parse('2026-12-10T18:00:00Z');
const DAY = 86400000;
const migrations = await Promise.all(['001_durable_leads_and_payments.sql', '002_standard_purchase_analytics.sql',
  '003_checkout_offer_snapshot.sql', '004_intake_email_outbox.sql', '005_deal_search.sql', '006_dealer_handoff.sql',
  '007_deal_events.sql', '008_deal_events_per_car.sql', '012_deal_events_agents.sql', '013_deal_tracker.sql', '014_buyer_texts.sql', '016_dealer_texts.sql',
  '017_claude_requests.sql', '019_group_texts.sql', '020_dealer_suggestions.sql']
  .map(name => readFile(new URL(`../../db/${name}`, import.meta.url), 'utf8')));

function tagged(client) {
  const sql = async (strings, ...values) => {
    const query = strings.reduce((text, part, index) => text + (index ? `$${index}` : '') + part, '');
    return (await client.query(query, values)).rows;
  };
  sql.begin = fn => client.transaction(tx => fn(tagged(tx)));
  return sql;
}

async function database(t) {
  const pg = await PGlite.create();
  t.after(() => pg.close());
  for (const migration of migrations) await pg.exec(migration);
  return pg;
}

async function intake(pg, { name = 'Riley Buyer', phone = '205-555-0100', email = 'riley.buyer@example.test', deal = true, createdDaysAgo = 10 } = {}) {
  const id = crypto.randomUUID(), attempt = crypto.randomUUID(), purchase = crypto.randomUUID(), session = `cs_live_${id}`;
  await pg.query(`INSERT INTO checkout_attempts (id, client_reference_id, idempotency_key, request_hash, tier_id, expected_amount, status)
    VALUES ($1, $1, $2, $3, 'full_service', 39500, 'paid')`, [attempt, attempt, 'a'.repeat(64)]);
  await pg.query(`INSERT INTO stripe_events (event_id, event_type, checkout_session_id, livemode, stripe_created_at)
    VALUES ($1, 'checkout.session.completed', $1, true, now())`, [session]);
  await pg.query(`INSERT INTO purchases (id, checkout_session_id, checkout_attempt_id, client_reference_id, stripe_event_id,
    stripe_payment_intent_id, tier_id, amount_total, currency, payment_status, livemode, paid_at)
    VALUES ($1, $2, $3, $3, $2, 'pi_1', 'full_service', 39500, 'usd', 'paid', true, now())`, [purchase, session, attempt]);
  await pg.query(`INSERT INTO onboarding_submissions (id, checkout_session_id, purchase_id, idempotency_key, request_hash, tier_id,
      name, email, phone, city, fields, created_at)
    VALUES ($1, $2, $3, $5, $4, 'full_service', $9, $6, $7, 'Austin', '{}', $8)`,
  [id, session, purchase, 'b'.repeat(64), id, email, phone, new Date(NOW - createdDaysAgo * DAY).toISOString(), name]);
  if (deal) await pg.query('INSERT INTO deals (id, onboarding_id) VALUES ($1, $2)', [crypto.randomUUID(), id]);
  return id;
}

const event = (pg, id, kind, daysAgo) => pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, occurred_at)
  VALUES ($1, $2, 'mason', $3)`, [id, kind, new Date(NOW - daysAgo * DAY).toISOString()]);

function response() {
  return {
    statusCode: 200, headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    end(value) { this.body = value ? JSON.parse(value) : null; }
  };
}

function call(sql, { method = 'GET', url = '/api/car-search', body = null, auth = `Bearer ${token}` } = {}) {
  const res = response();
  const text = body == null ? '' : JSON.stringify(body);
  const req = {
    method, url, headers: { authorization: auth, 'content-type': 'application/json', host: 'www.steermeright.com' },
    async *[Symbol.asyncIterator]() { if (text) yield Buffer.from(text); }
  };
  return carSearchHandler({ environment: { CAR_SEARCH_TOKEN: token }, getDatabase: () => sql })(req, res).then(() => res);
}

const PASSWORD = 'ops-password-for-tests-only-0123456789';
const TRACKER = { DEAL_TRACKER_ENABLED: 'true', DEAL_TRACKER_SECRET: 'tracker-test-secret-0123456789-abcdef' };
const ORIGIN = 'https://www.steermeright.com';

async function ops(sql, url, fields = null, { origin = ORIGIN } = {}) {
  const req = Readable.from(fields ? [Buffer.from(new URLSearchParams(fields).toString())] : []);
  Object.assign(req, { method: fields ? 'POST' : 'GET', url, headers: {
    host: 'www.steermeright.com', 'x-forwarded-proto': 'https', authorization: `Basic ${Buffer.from(`mason:${PASSWORD}`).toString('base64')}`,
    ...(fields ? { origin, 'sec-fetch-site': origin === ORIGIN ? 'same-origin' : 'cross-site', 'content-type': 'application/x-www-form-urlencoded' } : {})
  } });
  const res = { statusCode: 200, headers: {}, body: '',
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; }, getHeader(name) { return this.headers[name.toLowerCase()]; },
    end(chunk = '') { this.body = String(chunk ?? ''); } };
  await opsHandler({ environment: { OPS_PASSWORD: PASSWORD, ...TRACKER }, getDatabase: () => sql })(req, res);
  return res;
}

const SAM = Object.freeze({ number: '+1 (512) 555-0177', dealer_name: 'North Toyota', contact_name: 'Sam', reason: 'Called December 9 about the RAV4 on this shortlist' });
const suggest = (sql, id, suggestions, source = 'patch') => call(sql, { method: 'POST', body: { intake_id: id, action: 'suggest_dealers', source, suggestions } });
const outcomes = res => res.body.results.map(result => [result.ending, result.outcome]);
const listed = async (pg, id) => (await pg.query('SELECT phone_key, dealer_name, contact_name, added_by FROM dealer_text_contacts WHERE onboarding_id = $1', [id])).rows;

test('a suggestion files nothing until Mason says yes, then the Mac is told to sync the number', async t => {
  const pg = await database(t);
  const sql = tagged(pg);
  const id = await intake(pg);
  const first = await suggest(sql, id, [SAM]);
  assert.deepEqual([first.statusCode, outcomes(first)], [200, [['0177', 'suggested']]]);
  assert.ok(!JSON.stringify(first.body).includes('5125550177'));
  assert.deepEqual(outcomes(await suggest(sql, id, [SAM])), [['0177', 'waiting']]);
  assert.deepEqual(await listed(pg, id), []);

  const [waiting] = await loadSuggestions(sql, id);
  // The front page also counts this buyer's paid intake with no car search yet.
  for (const [url, count] of [['/api/ops', 2], [`/api/ops?deal=${id}`, 1]]) {
    const html = (await ops(sql, url)).body;
    assert.ok(html.includes(`Needs you (${count})`), url);
    assert.ok(html.includes('<strong>Sam · North Toyota</strong>, (512) 555-0177,') && html.includes("a dealer on Riley's deal?"), url);
    assert.ok(html.includes(SAM.reason), url);
  }
  assert.equal((await ops(sql, '/api/ops', { suggestion: waiting.id, decision: 'approve' }, { origin: 'https://evil.example' })).statusCode, 403);
  assert.deepEqual(await listed(pg, id), [], 'another site can\'t approve one');

  const yes = await ops(sql, '/api/ops', { suggestion: waiting.id, decision: 'approve', back: id });
  assert.deepEqual([yes.statusCode, yes.headers.location], [303, `/api/ops?deal=${id}`]);
  assert.deepEqual(await listed(pg, id), [{ phone_key: '5125550177', dealer_name: 'North Toyota', contact_name: 'Sam', added_by: 'mason' }]);
  assert.deepEqual((await listDealerThreads(sql))[0].dealer_contacts, [{ key: '5125550177', dealer_name: 'North Toyota', contact_name: 'Sam' }]);
  assert.equal((await ops(sql, '/api/ops', { suggestion: waiting.id, decision: 'dismiss' })).statusCode, 303, 'a second tap changes nothing');
  assert.equal((await listed(pg, id)).length, 1);
  assert.deepEqual(outcomes(await suggest(sql, id, [SAM])), [['0177', 'already_filed']]);
});

test('a no sticks: the number is not filed, shown or asked about again', async t => {
  const pg = await database(t);
  const sql = tagged(pg);
  const id = await intake(pg);
  await suggest(sql, id, [SAM]);
  const [waiting] = await loadSuggestions(sql);
  assert.equal((await ops(sql, '/api/ops', { suggestion: waiting.id, decision: 'dismiss' })).headers.location, '/api/ops');
  assert.deepEqual(outcomes(await suggest(sql, id, [SAM])), [['0177', 'dismissed']]);
  assert.deepEqual([await loadSuggestions(sql), await listed(pg, id)], [[], []]);
  assert.ok(!(await ops(sql, `/api/ops?deal=${id}`)).body.includes('555-0177'));
  assert.equal((await ops(sql, '/api/ops', { suggestion: waiting.id, decision: 'maybe' })).statusCode, 400);
});

test('a buyer\'s number, one tagged for another deal, a closed deal and bad input are refused', async t => {
  const pg = await database(t);
  const sql = tagged(pg);
  const id = await intake(pg);
  const other = await intake(pg, { name: 'Jordan Other', phone: '205-555-0155', email: 'other.buyer@example.test' });
  await pg.query(`INSERT INTO dealer_text_threads (onboarding_id, contact_key, contact_name, how, last_synced_at) VALUES ($1, '5125550188', 'Pat · Ford', 'contact_tag', now())`, [other]);
  const res = await suggest(sql, id, [{ number: '205-555-0155', reason: 'x' }, { number: 'Other.Buyer@example.test', reason: 'x' }, { number: '5125550188', reason: 'x' }]);
  assert.deepEqual(res.body.results.map(result => result.outcome), ['buyer', 'buyer', 'tagged_elsewhere']);
  assert.deepEqual(await loadSuggestions(sql), []);

  const bad = await suggest(sql, id, [{ number: '555-0177', dealer_name: 7 }, { number: '5125550177', reason: 'y'.repeat(201) }], 'guess');
  assert.equal(bad.statusCode, 422);
  assert.match(bad.body.problems.join('\n'), /source must be[\s\S]*\[0\]\.number[\s\S]*\[0\]\.dealer_name[\s\S]*\[0\]\.reason is required[\s\S]*\[1\]\.reason/);
  assert.equal((await suggest(sql, id, [])).statusCode, 422);
  assert.equal((await call(sql, { url: '/api/car-search?deals=open', auth: 'Bearer wrong' })).statusCode, 401);

  // Closed after the suggestion: gone from the page, and an old tab can't approve it.
  await suggest(sql, id, [SAM]);
  const [waiting] = await loadSuggestions(sql);
  await event(pg, id, 'closed', 0);
  assert.deepEqual(await loadSuggestions(sql), []);
  const late = await ops(sql, '/api/ops', { suggestion: waiting.id, decision: 'approve' });
  assert.equal(late.statusCode, 400);
  assert.match(late.body, /That deal is closed/);
  assert.deepEqual(await listed(pg, id), []);
  assert.equal((await suggest(sql, id, [SAM])).statusCode, 409);
});

test('the open deals list has what a call is matched on and no contact details', async t => {
  const pg = await database(t);
  const sql = tagged(pg);
  const id = await intake(pg);
  await event(pg, await intake(pg, { name: 'Charles Closed', phone: '205-555-0111' }), 'closed', 1);
  await pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, dealer_name) VALUES ($1, 'email_received', 'deal-test', 'North Toyota')`, [id]);
  const res = await call(sql, { url: '/api/car-search?deals=open' });
  assert.deepEqual(res.body.deals.map(deal => [deal.intake_id, deal.buyer, deal.city, deal.cars, deal.dealers_in_log]), [[id, 'Riley Buyer', 'Austin', [], ['North Toyota']]]);
  for (const hidden of ['205-555-0100', 'riley.buyer@example.test']) assert.ok(!JSON.stringify(res.body).includes(hidden));
});

test('the open deals list says what the buyer wants now, not what the intake said', async t => {
  const pg = await database(t);
  const sql = tagged(pg);
  const [changed, same] = [await intake(pg), await intake(pg, { name: 'Jordan Other', phone: '205-555-0155', createdDaysAgo: 5 })];
  for (const id of [changed, same]) await pg.query('UPDATE onboarding_submissions SET fields = $2 WHERE id = $1', [id, { preferred_makes: 'Toyota RAV4' }]);
  const wants = async () => (await call(sql, { url: '/api/car-search?deals=open' })).body.deals.map(deal => [deal.intake_id, deal.wants]);
  const change = (itemized, daysAgo) => pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, itemized, occurred_at)
    VALUES ($1, 'wants_changed', 'claude', $2, $3)`, [changed, itemized, new Date(NOW - daysAgo * DAY).toISOString()]);
  // Logged newest first: the latest change wins, whatever order the rows went in.
  await change({ preferred_makes: 'Honda CR-V' }, 1);
  await change({ preferred_makes: 'Mazda CX-5', colors: 'Gray' }, 3);
  assert.deepEqual(await wants(), [[changed, 'Honda CR-V'], [same, 'Toyota RAV4']]);
  await change({ preferred_makes: null }, 0);
  assert.deepEqual(await wants(), [[changed, 'Toyota RAV4'], [same, 'Toyota RAV4']], 'null goes back to the intake');
});

test('suggestions go 30 days after the deal closes', async t => {
  const pg = await database(t);
  const sql = tagged(pg);
  const [old, recent] = [await intake(pg), await intake(pg, { phone: '205-555-0166' })];
  for (const id of [old, recent]) await suggest(sql, id, [SAM]);
  await event(pg, old, 'closed', 31);
  await event(pg, recent, 'closed', 29);
  assert.deepEqual(await cleanupSuggestions({ sql, now: NOW }), { deleted: 1 });
});

test('the morning digest counts a number waiting for a yes or no, without the number', async t => {
  const pg = await database(t);
  const sql = tagged(pg);
  const id = await intake(pg);
  const digest = async () => (await digestEmail(sql, { origin: ORIGIN, digestHour: 8 }, Date.now(), { tracker: true })).text;
  assert.ok(!(await digest()).includes('Dealer numbers to confirm'));
  await suggest(sql, id, [SAM]);
  const text = await digest();
  assert.match(text, /Dealer numbers to confirm[\s\S]*Riley Buyer: Sam · North Toyota/);
  assert.ok(!text.includes('555-0177') && !text.includes('5125550177'));
  await event(pg, id, 'closed', 0);
  assert.ok(!(await digest()).includes('Dealer numbers to confirm'));
});

test('the commands /patch-dealers runs send what the endpoint takes, always as source patch', async () => {
  const id = '4a2b3c4d-1111-4222-8333-444455556666';
  const calls = [];
  const fetchImpl = async (url, options = {}) => { calls.push([options.method ?? 'GET', new URL(url).pathname + new URL(url).search, options.body ? JSON.parse(options.body) : null]); return new Response('{"ok":true}', { status: 200 }); };
  const run = (args, read) => carSearchRequest(args, { environment: { CAR_SEARCH_TOKEN: token }, fetchImpl, ...(read ? { read } : {}) });
  await run(['deals', 'open']);
  await run(['suggest', id, '-'], async () => JSON.stringify([{ ...SAM, source: 'contact_tag' }]));
  assert.deepEqual(calls, [['GET', '/api/car-search?deals=open', null],
    ['POST', '/api/car-search', { intake_id: id, action: 'suggest_dealers', source: 'patch', suggestions: [{ ...SAM, source: 'contact_tag' }] }]]);
  for (const bad of [['deals', 'closed'], ['deals'], ['suggest', id]]) await assert.rejects(run(bad), /Usage/, bad.join(' '));
});
