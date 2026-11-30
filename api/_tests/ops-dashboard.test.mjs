import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { PGlite } from '@electric-sql/pglite';
import { dispatchOpsAlerts, digestEmail } from '../_lib/ops-alerts.js';
import { closeOutcome, editDeal, loadDashboard, renderDashboard, resolveNeed } from '../_lib/ops-dashboard.js';
import { opsHandler } from '../ops.js';

// What "Needs you" and the morning digest list once a deal is closed
// (docs/implementation-operations.md, "Ops dashboard"): nothing from a closed
// deal, a Close answer closes the deal there and then, and every open deal and
// waiting intake can be closed from the front page.

const DAY = 86400000;
const at = daysAgo => new Date(Date.now() - daysAgo * DAY).toISOString();
const SETTINGS = { origin: 'https://www.steermeright.com', digestHour: 8 };
const CLOSE_OPTIONS = ['Close: Bought', 'Close: Walked away', 'Close: Refunded', 'Keep open'];

const migrations = await Promise.all(['001_durable_leads_and_payments.sql', '002_standard_purchase_analytics.sql',
  '003_checkout_offer_snapshot.sql', '004_intake_email_outbox.sql', '005_deal_search.sql', '006_dealer_handoff.sql',
  '007_deal_events.sql', '008_deal_events_per_car.sql', '012_deal_events_agents.sql', '013_deal_tracker.sql']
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

// A paid intake. deal: 'none' (paid before deals opened at intake), 'confirming'
// (a deal with no shortlist yet) or 'emailing' (shortlisted, first email sent).
async function intake(pg, name, { deal = 'emailing', paidDaysAgo = 9 } = {}) {
  const id = crypto.randomUUID(), attempt = crypto.randomUUID(), purchase = crypto.randomUUID(), session = `cs_live_${id}`, dealId = crypto.randomUUID();
  await pg.query(`INSERT INTO checkout_attempts (id, client_reference_id, idempotency_key, request_hash, tier_id, expected_amount, status)
    VALUES ($1, $1, $2, $3, 'full_service', 39500, 'paid')`, [attempt, attempt, 'a'.repeat(64)]);
  await pg.query(`INSERT INTO stripe_events (event_id, event_type, checkout_session_id, livemode, stripe_created_at)
    VALUES ($1, 'checkout.session.completed', $1, true, now())`, [session]);
  await pg.query(`INSERT INTO purchases (id, checkout_session_id, checkout_attempt_id, client_reference_id, stripe_event_id,
    stripe_payment_intent_id, tier_id, amount_total, currency, payment_status, livemode, paid_at)
    VALUES ($1, $2, $3, $3, $2, $4, 'full_service', 39500, 'usd', 'paid', true, now())`, [purchase, session, attempt, `pi_${id}`]);
  await pg.query(`INSERT INTO onboarding_submissions (id, checkout_session_id, purchase_id, idempotency_key, request_hash, tier_id, name, email, phone, city, fields, created_at)
    VALUES ($1, $2, $3, $7, $4, 'full_service', $5, 'buyer@example.test', '205-555-0100', 'Austin', '{"preferred_makes":"Toyota RAV4"}', $6)`,
  [id, session, purchase, 'b'.repeat(64), name, at(paidDaysAgo), id]);
  if (deal === 'none') return id;
  await pg.query('INSERT INTO deals (id, onboarding_id, shortlisted_at, created_at) VALUES ($1, $2, $3, $4)',
    [dealId, id, deal === 'confirming' ? null : at(paidDaysAgo - 1), at(paidDaysAgo)]);
  if (deal === 'confirming') return id;
  await pg.query(`INSERT INTO deal_listings (id, deal_id, rank, title, price_cents, target_price_cents, vin, listing_url, dealer_name)
    VALUES ($1, $2, 1, '2024 Toyota RAV4 XLE', 3450000, 3300000, '1HGCM82633A004352', 'https://dealer.example/rav4', 'Zzyzx Motors')`,
  [crypto.randomUUID(), dealId]);
  await log(pg, id, 'first_email_sent', { dealer: 'Zzyzx Motors', daysAgo: paidDaysAgo - 1 });
  return id;
}

async function log(pg, id, kind, { dealer = null, note = null, options = null, daysAgo = 0, actor = 'duet-deals' } = {}) {
  const { rows: [row] } = await pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, dealer_name, note, options, occurred_at)
    VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7) RETURNING id`, [id, kind, actor, dealer, note, options ? JSON.stringify(options) : null, at(daysAgo)]);
  return Number(row.id);
}

const firstEmail = (pg, id, status) => pg.query(`INSERT INTO dealer_email_drafts (id, deal_id, dealer_name, to_email, subject, body, status)
  SELECT $2, d.id, 'Zzyzx Motors', 'sales@dealer.example', 'Out-the-door price', 'Hello', $3 FROM deals d WHERE d.onboarding_id = $1`,
[id, crypto.randomUUID(), status]);

const kinds = async (pg, id) => (await pg.query('SELECT kind, actor, note FROM deal_events WHERE onboarding_id = $1 ORDER BY id', [id])).rows;
// No agent has run in these tests, so "Last 7 days" follows "Needs you".
const needsYou = html => html.slice(html.indexOf('<h2>Needs you'), html.indexOf('<h2>Last 7 days'));
// The digest's sections that ask something of Mason. "Moved in the last 24 hours"
// below them rightly names a deal closed today.
const digest = async sql => (await digestEmail(sql, SETTINGS)).text.split('Moved in the last 24 hours')[0];

test('a closed deal leaves Needs you and the digest: its open question and its first email waiting for approval', async (t) => {
  const { pg, sql } = await database(t);
  const closed = await intake(pg, 'Closed Carla');
  const open = await intake(pg, 'Open Otis');
  await log(pg, closed, 'needs_mason', { note: 'CLOSED-DEAL-QUESTION should we counter?', daysAgo: 0.5 });
  await log(pg, open, 'needs_mason', { note: 'OPEN-DEAL-QUESTION should we counter?', daysAgo: 0.1 });
  await firstEmail(pg, closed, 'pending');
  await firstEmail(pg, open, 'failed');

  const before = needsYou(renderDashboard(await loadDashboard(sql)));
  assert.ok(before.includes('CLOSED-DEAL-QUESTION') && before.includes('OPEN-DEAL-QUESTION'));
  assert.ok(before.includes('Needs you (4)'));

  assert.deepEqual(await editDeal(sql, closed, { edit: 'close', outcome: 'Bought' }), { ok: true });

  const data = await loadDashboard(sql);
  const section = needsYou(renderDashboard(data));
  assert.ok(!section.includes('CLOSED-DEAL-QUESTION') && !section.includes('Closed Carla'), 'nothing from the closed deal');
  assert.ok(section.includes('OPEN-DEAL-QUESTION') && section.includes('First email failed to send'));
  assert.ok(section.includes('Needs you (2)'));
  assert.ok(renderDashboard(data).includes('<b>2</b><span class="muted">Need you</span>'));

  const text = await digest(sql);
  assert.ok(!text.includes('Closed Carla'), 'the digest names no closed deal');
  assert.ok(text.includes('Open Otis: OPEN-DEAL-QUESTION') && text.includes('Open Otis · Zzyzx Motors: failed to send'));
  assert.ok(text.startsWith('2 things need you. 1 open deal.'));
});

test('reopening a deal brings its open question back, and a question asked after the close still shows', async (t) => {
  const { pg, sql } = await database(t);
  const id = await intake(pg, 'Riley Buyer');
  await log(pg, id, 'needs_mason', { note: 'BEFORE-CLOSE question', daysAgo: 3 });
  await editDeal(sql, id, { edit: 'close', outcome: 'Buyer walked away' });
  assert.ok(!needsYou(renderDashboard(await loadDashboard(sql))).includes('BEFORE-CLOSE'));

  await log(pg, id, 'needs_mason', { note: 'AFTER-CLOSE the buyer wrote back, reopen?' });
  const afterClose = needsYou(renderDashboard(await loadDashboard(sql)));
  assert.ok(afterClose.includes('AFTER-CLOSE') && !afterClose.includes('BEFORE-CLOSE'));
  assert.ok((await digest(sql)).includes('AFTER-CLOSE'));

  await editDeal(sql, id, { edit: 'reopen' });
  const reopened = needsYou(renderDashboard(await loadDashboard(sql)));
  assert.ok(reopened.includes('AFTER-CLOSE') && reopened.includes('BEFORE-CLOSE'));
});

test('no "Needs you" email goes out for a question whose deal has closed since', async (t) => {
  const { pg, sql } = await database(t);
  const closed = await intake(pg, 'Closed Carla');
  const open = await intake(pg, 'Open Otis');
  await log(pg, closed, 'needs_mason', { note: 'CLOSED-DEAL-QUESTION', daysAgo: 0.5 });
  await log(pg, open, 'needs_mason', { note: 'OPEN-DEAL-QUESTION', daysAgo: 0.5 });
  await editDeal(sql, closed, { edit: 'close', outcome: 'Refunded' });

  const sent = [];
  const counts = await dispatchOpsAlerts({ sql, now: Date.parse('2026-11-20T09:00:00Z'), tracker: false,
    environment: { OPS_ALERT_EMAIL: 'alerts@example.test', INTAKE_SMTP_USER: 'sender@example.test', INTAKE_SMTP_PASSWORD: 'not-real' },
    createTransport: () => ({ async sendMail(mail) { sent.push(mail); }, close() {} }) });
  assert.deepEqual(sent.map(mail => mail.subject), ['Needs you: Open Otis']);
  assert.equal(counts.skipped, 1);
});

test('tapping a Close answer closes the deal there and then, with the outcome the button names', async (t) => {
  const { pg, sql } = await database(t);
  for (const [answer, outcome] of [['Close: Bought', 'Bought'], ['Close: Walked away', 'Buyer walked away'], ['Close: Refunded', 'Refunded']]) {
    const id = await intake(pg, `Buyer ${outcome}`);
    const need = await log(pg, id, 'needs_mason', { note: 'The buyer signed on Friday. Close the deal?', options: CLOSE_OPTIONS, daysAgo: 1 });
    assert.equal(await resolveNeed(sql, need, answer, { tapped: true }), true);
    assert.deepEqual((await kinds(pg, id)).slice(-2), [
      { kind: 'resolved', actor: 'mason', note: 'Answered on the ops dashboard' },
      { kind: 'closed', actor: 'mason', note: outcome }
    ]);
  }
  const data = await loadDashboard(sql);
  assert.ok(renderDashboard(data).includes('<b>0</b><span class="muted">Open deals</span>'));
  assert.ok((await digest(sql)).startsWith('Nothing needs you. 0 open deals.'));
  assert.equal(closeOutcome('close: bought '), 'Bought');
  assert.equal(closeOutcome('Close: Bought the white one'), null);
  assert.equal(closeOutcome('Keep open'), null);
});

test('only a tapped Close button closes: a typed reply, "Keep open", a made-up option and an already closed deal close nothing', async (t) => {
  const { pg, sql } = await database(t);
  const closes = async id => (await kinds(pg, id)).filter(row => row.kind === 'closed').length;

  const typed = await intake(pg, 'Typed Tara');
  await resolveNeed(sql, await log(pg, typed, 'needs_mason', { note: 'Close?', options: CLOSE_OPTIONS }), 'Close: Bought', { tapped: false });
  assert.equal(await closes(typed), 0, 'a typed reply is only an answer');

  const kept = await intake(pg, 'Kept Kai');
  await resolveNeed(sql, await log(pg, kept, 'needs_mason', { note: 'Close?', options: CLOSE_OPTIONS }), 'Keep open', { tapped: true });
  assert.equal(await closes(kept), 0);

  // A posted answer that the question never offered, and one that only starts with "Close".
  const forged = await intake(pg, 'Forged Fay');
  await resolveNeed(sql, await log(pg, forged, 'needs_mason', { note: 'Approve the counter?', options: ['Approve', 'Close the loop with the dealer'] }), 'Close: Bought', { tapped: true });
  await resolveNeed(sql, await log(pg, forged, 'needs_mason', { note: 'Again?', options: ['Approve', 'Close the loop with the dealer'] }), 'Close the loop with the dealer', { tapped: true });
  assert.equal(await closes(forged), 0);

  const done = await intake(pg, 'Done Dana');
  const need = await log(pg, done, 'needs_mason', { note: 'Close?', options: CLOSE_OPTIONS });
  await editDeal(sql, done, { edit: 'close', outcome: 'Bought', note: 'signed Friday' });
  await resolveNeed(sql, need, 'Close: Refunded', { tapped: true });
  assert.deepEqual((await kinds(pg, done)).filter(row => row.kind === 'closed').map(row => row.note), ['Bought: signed Friday'], 'no second close');
});

test('every open deal tile carries a Close form that asks how the deal ended and returns to the front page', async (t) => {
  const { pg, sql } = await database(t);
  const id = await intake(pg, 'Riley Buyer');
  const html = renderDashboard(await loadDashboard(sql));
  const tiles = html.slice(html.indexOf('<h2>Open deals'), html.indexOf('<h2>Needs you'));
  assert.ok(tiles.includes(`href="/api/ops?deal=${id}"`), 'the tile still opens the deal');
  const form = tiles.slice(tiles.indexOf('<form'), tiles.indexOf('</form>'));
  assert.ok(form.includes('name="edit" value="close"') && form.includes(`name="deal" value="${id}"`) && form.includes('name="back" value="all"'));
  assert.ok(/<select name="outcome" required[^>]*><option value="">Close as…<\/option>/.test(form), 'no outcome is preselected');
  assert.ok(!/<a [^>]*>(?:(?!<\/a>).)*<form/s.test(tiles), 'the form is not inside the tile link');

  assert.deepEqual(await editDeal(sql, id, { edit: 'close', outcome: '' }), { error: 'Pick how the deal ended' });
  assert.deepEqual(await editDeal(sql, id, { edit: 'close', outcome: 'Refunded' }), { ok: true });
  assert.ok(!renderDashboard(await loadDashboard(sql)).slice(html.indexOf('<h2>Open deals'), html.indexOf('<h2>Needs you')).includes('name="edit" value="close"'));
});

test('a paid intake with no car search can be closed from Needs you, with or without a deal row', async (t) => {
  const { pg, sql } = await database(t);
  const bare = await intake(pg, 'Bare Bo', { deal: 'none', paidDaysAgo: 20 });
  const confirming = await intake(pg, 'Confirming Cy', { deal: 'confirming', paidDaysAgo: 20 });

  const before = needsYou(renderDashboard(await loadDashboard(sql)));
  for (const id of [bare, confirming]) assert.ok(before.includes(`name="deal" value="${id}"`), 'each waiting intake has its Close form');
  assert.ok((await digest(sql)).includes('Bare Bo (Austin)'));

  assert.deepEqual(await editDeal(sql, bare, { edit: 'close', outcome: 'Refunded' }), { ok: true });
  assert.deepEqual(await editDeal(sql, confirming, { edit: 'close', outcome: 'Other', note: 'never answered' }), { ok: true });
  assert.deepEqual(await kinds(pg, bare), [{ kind: 'closed', actor: 'mason', note: 'Refunded' }]);
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM deals WHERE onboarding_id = $1 AND shortlisted_at IS NULL', [bare])).rows[0].n, 1, 'closing opened its deal row');
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM deal_tracker_links WHERE onboarding_id = $1', [bare])).rows[0].n, 0, 'and no buyer link');

  const after = needsYou(renderDashboard(await loadDashboard(sql)));
  assert.ok(!after.includes('Bare Bo') && !after.includes('Confirming Cy'));
  const text = await digest(sql);
  assert.ok(!text.includes('Bare Bo') && !text.includes('Confirming Cy') && text.startsWith('Nothing needs you.'));

  // Only closing opens a deal row, and only for a real intake.
  const other = await intake(pg, 'Other Ola', { deal: 'none' });
  assert.deepEqual(await editDeal(sql, other, { edit: 'note', note: 'hello' }), { error: 'No such deal' });
  assert.deepEqual(await editDeal(sql, crypto.randomUUID(), { edit: 'close', outcome: 'Other' }), { error: 'No such deal' });
});

// The page itself, signed in with the password, posting its own forms.
const PASSWORD = 'ops-password-for-tests-only-0123456789';
async function post(sql, fields, { origin = 'https://www.steermeright.com' } = {}) {
  const req = Readable.from([Buffer.from(new URLSearchParams(fields).toString())]);
  Object.assign(req, { method: 'POST', url: '/api/ops', headers: {
    host: 'www.steermeright.com', 'x-forwarded-proto': 'https', origin, 'sec-fetch-site': origin === 'https://www.steermeright.com' ? 'same-origin' : 'cross-site',
    'content-type': 'application/x-www-form-urlencoded', authorization: `Basic ${Buffer.from(`mason:${PASSWORD}`).toString('base64')}`
  } });
  const res = { statusCode: 200, headers: {}, body: '',
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; }, getHeader(name) { return this.headers[name.toLowerCase()]; },
    end(body = '') { this.body = String(body); } };
  await opsHandler({ environment: { OPS_PASSWORD: PASSWORD }, getDatabase: () => sql })(req, res);
  return res;
}

test('on the page: a tapped Close button closes, the same words typed do not, and a front-page close returns to the front page', async (t) => {
  const { pg, sql } = await database(t);
  const closes = async id => (await kinds(pg, id)).filter(row => row.kind === 'closed').map(row => row.note);

  const tappedDeal = await intake(pg, 'Tapped Tom');
  const tappedNeed = await log(pg, tappedDeal, 'needs_mason', { note: 'Close?', options: CLOSE_OPTIONS });
  const tapped = await post(sql, { resolve: tappedNeed, answer: 'Close: Walked away', reply: '' });
  assert.equal(tapped.statusCode, 303);
  assert.equal(tapped.headers.location, '/api/ops');
  assert.deepEqual(await closes(tappedDeal), ['Buyer walked away']);

  const typedDeal = await intake(pg, 'Typed Tara');
  const typedNeed = await log(pg, typedDeal, 'needs_mason', { note: 'Close?', options: CLOSE_OPTIONS });
  assert.equal((await post(sql, { resolve: typedNeed, reply: 'Close: Bought', back: typedDeal })).headers.location, `/api/ops?deal=${typedDeal}`);
  assert.deepEqual(await closes(typedDeal), []);
  assert.equal((await pg.query(`SELECT answer FROM deal_events WHERE resolves_event_id = $1`, [typedNeed])).rows[0].answer, 'Close: Bought');

  // The tile's form, the deal page's form, and a tile form with nothing chosen.
  const tile = await post(sql, { edit: 'close', deal: typedDeal, back: 'all', outcome: 'Refunded' });
  assert.deepEqual([tile.statusCode, tile.headers.location], [303, '/api/ops']);
  assert.deepEqual(await closes(typedDeal), ['Refunded']);
  const dealPage = await post(sql, { edit: 'reopen', deal: typedDeal });
  assert.equal(dealPage.headers.location, `/api/ops?deal=${typedDeal}`);
  const blank = await post(sql, { edit: 'close', deal: typedDeal, back: 'all', outcome: '' });
  assert.equal(blank.statusCode, 400);
  assert.ok(blank.body.includes('Pick how the deal ended'));
  assert.deepEqual(await closes(typedDeal), ['Refunded'], 'still one close');

  // Another site's form closes nothing.
  const other = await intake(pg, 'Other Ola');
  assert.equal((await post(sql, { edit: 'close', deal: other, back: 'all', outcome: 'Bought' }, { origin: 'https://evil.example' })).statusCode, 403);
  assert.deepEqual(await closes(other), []);
});

test('the digest stops counting a draft Buyer Update once its deal has closed', async (t) => {
  const { pg, sql } = await database(t);
  const closed = await intake(pg, 'Closed Carla');
  const open = await intake(pg, 'Open Otis');
  for (const id of [closed, open]) {
    await pg.query(`INSERT INTO buyer_updates (onboarding_id, body, status, actor, created_at) VALUES ($1, 'Draft for the buyer', 'draft', 'car-search', $2)`, [id, at(1)]);
  }
  const text = async () => (await digestEmail(sql, SETTINGS, Date.now(), { tracker: true })).text;
  assert.ok((await text()).includes('2 draft updates waiting for your approval'));
  await editDeal(sql, closed, { edit: 'close', outcome: 'Bought' });
  assert.ok((await text()).includes('1 draft update waiting for your approval'));
  await editDeal(sql, closed, { edit: 'reopen' });
  assert.ok((await text()).includes('2 draft updates waiting for your approval'));
});
