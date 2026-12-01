import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { PGlite } from '@electric-sql/pglite';
import { opsHandler } from '../ops.js';

// A deal's page on the ops dashboard (docs/implementation-operations.md, "Ops
// dashboard"): what the buyer wants first, then a card per car with its photo,
// where it stands, how Mason is talking to the dealer and the dealer's page.
// It never shows the buyer's email, phone or address, and a photo is only ever
// fetched from the URL car search stored.

const HOUR = 3600000;
const at = hoursAgo => new Date(Date.now() - hoursAgo * HOUR).toISOString();
const PASSWORD = 'ops-test-password-0123456789';
const TRACKER = { DEAL_TRACKER_ENABLED: 'true', DEAL_TRACKER_SECRET: 'tracker-test-secret-0123456789-abcdef' };
const BUYER = { email: 'private.buyer@example.test', phone: '205-555-0147' };
const VIN_A = '1HGCM82633A004352', VIN_B = '2T3P1RFV8RW000001';

const BEFORE_TEXTS = ['001_durable_leads_and_payments.sql', '002_standard_purchase_analytics.sql',
  '003_checkout_offer_snapshot.sql', '004_intake_email_outbox.sql', '005_deal_search.sql', '006_dealer_handoff.sql',
  '007_deal_events.sql', '008_deal_events_per_car.sql', '012_deal_events_agents.sql', '013_deal_tracker.sql'];
const sqlFile = name => readFile(new URL(`../../db/${name}`, import.meta.url), 'utf8');
const beforeTexts = await Promise.all(BEFORE_TEXTS.map(sqlFile));
const textTables = await Promise.all(['014_buyer_texts.sql', '016_dealer_texts.sql'].map(sqlFile));

function tagged(client) {
  const sql = async (strings, ...values) => {
    const query = strings.reduce((text, part, index) => text + (index ? `$${index}` : '') + part, '');
    return (await client.query(query, values)).rows;
  };
  sql.begin = fn => client.transaction(tx => fn(tagged(tx)));
  sql.json = value => JSON.stringify(value);
  return sql;
}

async function database(t, { texts = true } = {}) {
  const pg = await PGlite.create();
  t.after(() => pg.close());
  for (const migration of [...beforeTexts, ...(texts ? textTables : [])]) await pg.exec(migration);
  return { pg, sql: tagged(pg) };
}

const FIELDS = {
  preferred_makes: 'Toyota RAV4 or Honda CR-V', condition: 'Used', model_years: '2022 or newer', max_mileage: 'Under 60,000 mi',
  budget: '$38,000', payment_method: 'Financing', trade_in: 'No trade-in', timeline: 'Within a month', search_radius: 'Within 250 miles',
  colors: 'Blue or gray, but not white', dealbreakers: 'No accidents <b>ever</b>', needs: 'Two car seats', notes: 'Likes the XLE',
  delivery_address: '12 Secret Lane, Austin', trade_identifier: 'PLATE-123'
};

// A paid buyer with a three-car shortlist: one quoted by email and text, one
// first email sent, one not contacted, plus an untied dealer thread.
async function deal(pg, { texts = true } = {}) {
  const id = crypto.randomUUID(), attempt = crypto.randomUUID(), purchase = crypto.randomUUID(), session = `cs_live_${id}`, dealId = crypto.randomUUID();
  await pg.query(`INSERT INTO checkout_attempts (id, client_reference_id, idempotency_key, request_hash, tier_id, expected_amount, status)
    VALUES ($1, $1, $2, $3, 'full_service', 39500, 'paid')`, [attempt, attempt, 'a'.repeat(64)]);
  await pg.query(`INSERT INTO stripe_events (event_id, event_type, checkout_session_id, livemode, stripe_created_at)
    VALUES ($1, 'checkout.session.completed', $1, true, now())`, [session]);
  await pg.query(`INSERT INTO purchases (id, checkout_session_id, checkout_attempt_id, client_reference_id, stripe_event_id,
    stripe_payment_intent_id, tier_id, amount_total, currency, payment_status, livemode, paid_at)
    VALUES ($1, $2, $3, $3, $2, $4, 'full_service', 39500, 'usd', 'paid', true, now())`, [purchase, session, attempt, `pi_${id}`]);
  await pg.query(`INSERT INTO onboarding_submissions (id, checkout_session_id, purchase_id, idempotency_key, request_hash, tier_id, name, email, phone, city, fields, created_at)
    VALUES ($1, $2, $3, $9, $4, 'full_service', 'Sample Sam', $5, $6, '78701', $7, $8)`,
  [id, session, purchase, 'b'.repeat(64), BUYER.email, BUYER.phone, JSON.stringify(FIELDS), at(200), id]);
  await pg.query('INSERT INTO deals (id, onboarding_id, shortlisted_at, created_at) VALUES ($1, $2, $3, $4)', [dealId, id, at(150), at(200)]);
  await pg.query('INSERT INTO deal_tracker_links (onboarding_id) VALUES ($1)', [id]);
  const car = (rank, title, vin, dealer, color, extra = {}) => pg.query(`INSERT INTO deal_listings (id, deal_id, rank, title, price_cents, target_price_cents,
      vin, listing_url, dealer_name, dealer_location, dealer_phone, mileage, color, photo_urls, details)
    VALUES ($1, $2, $3, $4, 3450000, 3650000, $5, $6, $7, $8, '512-555-0199', $9, $10, $11::jsonb, '{"trim":"XLE","drivetrain":"AWD"}')`,
  [crypto.randomUUID(), dealId, rank, title, vin, extra.url ?? `https://dealer.example/stock/${rank}`, dealer, extra.location ?? 'Springfield (about 12 mi)',
    extra.mileage ?? 20000, color, JSON.stringify(extra.photos ?? [])]);
  await car(1, '2024 Toyota RAV4 XLE', VIN_A, 'Zzyzx Motors', 'Platinum White Pearl',
    { photos: ['https://photos.example/rav4/front.jpg', 'http://insecure.example/rav4/rear.jpg'] });
  await car(2, '2023 Honda CR-V EX-L', VIN_B, 'Sample Honda', 'Canyon River Blue', { mileage: 72500, url: 'javascript:alert(1)' });
  await car(3, '2024 Mazda CX-5', null, 'Placeholder Mazda', 'Lunar Rock');
  const log = (kind, dealer, hoursAgo, extra = {}) => pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, dealer_name, vin, otd_cents, note, source_message_id, occurred_at)
    VALUES ($1, $2, 'duet-deals', $3, $4, $5, $6, $7, $8)`, [id, kind, dealer, extra.vin ?? null, extra.otd ?? null, extra.note ?? null, extra.source ?? null, at(hoursAgo)]);
  await log('first_email_sent', 'Zzyzx Motors', 72, { source: 'gmail-1' });
  await log('quote', 'Zzyzx Motors', 48, { vin: VIN_A, otd: 3710000, source: 'gmail-2', note: 'Written price with a $899 protection package' });
  await log('first_email_sent', 'Sample Honda', 70, { source: 'gmail-3' });
  await log('needs_mason', 'Zzyzx Motors', 2, { note: 'OPEN-QUESTION counter at 36,500?' });
  if (texts) {
    await pg.query(`INSERT INTO dealer_text_threads (onboarding_id, contact_key, contact_name, how, last_synced_at)
      VALUES ($1, '5125550101', 'Ruben · Zzyzx', 'contact_tag', $2), ($1, '5125550177', 'Pat · Untied Dealer', 'contact_tag', $2)`, [id, at(0.2)]);
    await pg.query(`INSERT INTO dealer_text_contacts (onboarding_id, phone_key, dealer_name, added_by) VALUES ($1, '5125550101', 'Zzyzx Motors', 'duet-deals')`, [id]);
    await pg.query(`INSERT INTO dealer_texts (message_guid, onboarding_id, contact_key, contact_name, sent_at, from_dealer, body) VALUES
      ('G-1', $1, '5125550101', 'Ruben · Zzyzx', $2, true, 'ZZYZX-TEXT best I can do is 36,900 out the door'),
      ('G-7', $1, '5125550177', 'Pat · Untied Dealer', $3, true, 'UNTIED-TEXT still interested?')`, [id, at(3), at(5)]);
    await pg.query('INSERT INTO buyer_text_threads (onboarding_id, last_synced_at) VALUES ($1, $2)', [id, at(0.2)]);
  }
  return id;
}

async function get(sql, path, { authed = true, environment = TRACKER, fetchImpl = undefined } = {}) {
  const req = Object.assign(Readable.from([]), { method: 'GET', url: path, headers: {
    host: 'www.steermeright.com', 'x-forwarded-proto': 'https',
    ...(authed ? { authorization: `Basic ${Buffer.from(`mason:${PASSWORD}`).toString('base64')}` } : {})
  } });
  const res = { statusCode: 200, headers: {}, body: null,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; }, getHeader(name) { return this.headers[name.toLowerCase()]; },
    end(body = '') { this.body = body; } };
  await opsHandler({ environment: { OPS_PASSWORD: PASSWORD, ...environment }, getDatabase: () => sql, ...(fetchImpl ? { fetchImpl } : {}) })(req, res);
  return res;
}

const between = (html, from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from) + from.length));

test('the deal page leads with what the buyer wants, colors as swatches, then a card per car', async (t) => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const page = await get(sql, `/api/ops?deal=${id}`);
  assert.equal(page.statusCode, 200);
  const html = String(page.body);

  // What they want, needs you, cars, then the rest folded away, in that order.
  const order = ['<h2>What they want', '<h2>Needs you (1)', '<h2 id="texts">Texts with Sample', '<h2>Cars (3)', '<summary>Update deal', '<summary>Deal Tracker', '<summary>Log ('].map(mark => html.indexOf(mark));
  assert.ok(order.every(index => index > 0), `every section is there: ${order}`);
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(between(html, '<h2>Needs you', '<h2>Cars').includes('OPEN-QUESTION'));

  const wants = between(html, '<h2>What they want', '<h2>Needs you');
  for (const answer of ['Toyota RAV4 or Honda CR-V', '2022 or newer', 'Under 60,000 mi', '$38,000', 'Within 250 miles · from 78701', 'Two car seats', 'Likes the XLE']) {
    assert.ok(wants.includes(answer), answer);
  }
  // Blue and gray as plain swatches, white with the red X, and the answer as written.
  assert.match(wants, /<span class="sw"><span class="chip" style="background:#2057b8"><\/span>Blue<\/span>/);
  assert.match(wants, /<span class="sw"><span class="chip" style="background:#7b8086"><\/span>Gray<\/span>/);
  assert.match(wants, /<span class="sw no"><span class="chip" style="background:#ffffff"><\/span>No white<\/span>/);
  assert.ok(wants.includes('They wrote: “Blue or gray, but not white”'));
  assert.ok(wants.includes('No accidents &lt;b&gt;ever&lt;/b&gt;'), 'an answer is text, never markup');
  assert.ok(wants.includes('Buyer Texts synced'));

  // The buyer's contact details and address are nowhere on the page.
  for (const hidden of [BUYER.email, BUYER.phone, 'Secret Lane', 'PLATE-123']) assert.ok(!html.includes(hidden), hidden);
  // It doesn't refresh itself and allows only its own images.
  assert.ok(!html.includes('http-equiv="refresh"'));
  assert.match(page.headers['content-security-policy'], /img-src 'self'/);
  assert.match(page.headers['cache-control'], /no-store/);
});

test('each car card shows its photo, where it stands, the channel and the dealer\'s page', async (t) => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const html = String((await get(sql, `/api/ops?deal=${id}`)).body);
  const cards = between(html, '<h2>Cars (3)', '<h2>Dealer Texts not tied').split('<details class="car').slice(1);
  const card = title => cards.find(item => item.includes(title));

  // Quoted by email, then the dealer texted: the text is where it stands.
  const rav4 = card('2024 Toyota RAV4 XLE');
  assert.ok(rav4.includes(`<img src="/api/ops?deal=${id}&amp;photo=1.0"`));
  assert.ok(rav4.includes('Price in') && rav4.includes('$37,100'));
  assert.ok(rav4.includes('Dealer texted') && rav4.includes('ZZYZX-TEXT'));
  assert.match(rav4, /<b>Text<\/b>[\s\S]*<b>Email<\/b>/, 'both channels, the newest first');
  assert.ok(rav4.includes('<a href="https://dealer.example/stock/1" rel="noopener noreferrer" target="_blank">Dealer\'s page'));
  assert.ok(rav4.includes('White: a color they ruled out'));
  assert.ok(rav4.includes('512-555-0199') && rav4.includes(VIN_A) && rav4.includes('<dt>Best so far</dt>'));
  // Target, market and walk-away prices stay off the card (Mason, December 1, 2026).
  for (const gone of ['$36,500', '$600 over', 'Target', 'Market', 'Walk away']) assert.ok(!rav4.includes(gone), gone);
  const prices = between(html, 'Price table (3)', '</table>');
  assert.ok(prices.includes('<th class="num">Asking</th>') && prices.includes('<th class="num">Best so far</th>'));
  for (const gone of ['$36,500', 'Target', 'Market', 'Walk away']) assert.ok(!prices.includes(gone), `price table: ${gone}`);
  assert.ok(!rav4.includes('car-opts'), 'no option rows when the buyer asked for no options');
  assert.ok(!rav4.includes('photos.example'), 'the photo\'s own URL stays on the server');

  const crv = card('2023 Honda CR-V EX-L');
  assert.ok(crv.includes('Waiting on the dealer') && crv.includes('12,500 mi over their limit'));
  assert.ok(!crv.includes('<img'), 'no photos stored, no image');
  assert.ok(!crv.includes('javascript:') && !crv.includes('Dealer\'s page'), 'only a web link is linked');

  const mazda = card('2024 Mazda CX-5');
  assert.ok(mazda.includes('Not contacted') && mazda.includes('No contact yet') && mazda.includes('Nothing logged with this dealer yet'));
  assert.ok(!mazda.includes('a color they'), 'a color with no swatch is not judged');

  // Cars in play come first; the untied thread is listed apart, never guessed onto a card.
  assert.deepEqual(cards.map(item => /#(\d)<\/span>/.exec(item)?.[1]), ['1', '2', '3']);
  assert.ok(between(html, 'Dealer Texts not tied to a car (1)', '<details class="fold"').includes('UNTIED-TEXT'));
  assert.ok(!cards.some(item => item.includes('UNTIED-TEXT')));
});

test('with the Deal Tracker off the page reads no text tables and still shows wants and cars', async (t) => {
  const { pg, sql } = await database(t, { texts: false });
  const id = await deal(pg, { texts: false });
  const page = await get(sql, `/api/ops?deal=${id}`, { environment: {} });
  assert.equal(page.statusCode, 200);
  const html = String(page.body);
  assert.ok(html.includes('<h2>What they want') && html.includes('<h2>Cars (3)') && html.includes('Price in'));
  assert.ok(!html.includes('Buyer Texts synced') && !html.includes('<summary>Deal Tracker') && !html.includes('id="texts"'));
});

test('a closed deal asks nothing at the top of its page', async (t) => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  await pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, note) VALUES ($1, 'closed', 'mason', 'Bought')`, [id]);
  const html = String((await get(sql, `/api/ops?deal=${id}`)).body);
  assert.ok(!html.includes('<h2>Needs you'));
  assert.ok(html.includes('Stage: Bought'));
  assert.ok(!html.includes('id="texts"') && !html.includes('href="#texts"'), 'a closed deal with no texts has no texts section and no link to one');
});

test('Mason\'s texts with the buyer show under Needs you, newest first, the rest folded away', async (t) => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const text = (guid, hoursAgo, fromBuyer, body, extra = {}) => pg.query(`INSERT INTO buyer_texts
      (message_guid, onboarding_id, sent_at, from_buyer, body, unsent, edited, attachments) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
  [guid, id, at(hoursAgo), fromBuyer, body, extra.unsent ?? false, extra.edited ?? false, JSON.stringify(extra.attachments ?? [])]);
  await text('B-1', 30, true, 'OLDEST-TEXT can you find one in blue?');
  for (let n = 2; n <= 7; n += 1) await text(`B-${n}`, 30 - n, n % 2 === 0, `MIDDLE-TEXT ${n}`);
  await text('B-8', 3, false, '', { unsent: true });
  await text('B-9', 2, true, 'Actually <b>black</b> is fine too', { edited: true, attachments: [{ name: 'IMG_0001.heic', mime: 'image/heic' }] });
  await pg.query('UPDATE buyer_text_threads SET last_synced_at = $2 WHERE onboarding_id = $1', [id, at(0.1)]);

  const html = String((await get(sql, `/api/ops?deal=${id}`)).body);
  const order = ['<h2>Needs you', '<h2 id="texts">Texts with Sample (9)</h2>', '<h2>Cars (3)'].map(mark => html.indexOf(mark));
  assert.ok(order.every(index => index > 0) && order[0] < order[1] && order[1] < order[2], `in order: ${order}`);
  assert.ok(between(html, '<h2>What they want', '<h2>Needs you').includes('<a href="#texts">Read their texts</a>'));

  const section = between(html, '<h2 id="texts">', '<div class="stats">');
  const shown = section.slice(0, section.indexOf('<details>'));
  const earlier = section.slice(section.indexOf('<details>'));
  // The newest six, newest first: the buyer by first name, Mason as "You".
  assert.ok(shown.indexOf('black') < shown.indexOf('[unsent]') && shown.indexOf('[unsent]') < shown.indexOf('MIDDLE-TEXT 7'));
  assert.ok(shown.includes('Actually &lt;b&gt;black&lt;/b&gt; is fine too'), 'a text is text, never markup');
  assert.ok(shown.includes('<strong>Sample</strong> <span class="muted">· edited</span>'));
  assert.ok(shown.includes('On your Mac: IMG_0001.heic'));
  assert.ok(shown.includes('<li class="mine"><div class="main"><strong>You</strong>'));
  assert.ok(shown.includes('MIDDLE-TEXT 4') && !shown.includes('MIDDLE-TEXT 3') && !shown.includes('OLDEST-TEXT'));
  assert.ok(earlier.includes('<summary>Earlier texts (3)</summary>'));
  assert.ok(earlier.includes('OLDEST-TEXT') && earlier.includes('MIDDLE-TEXT 2'));
  assert.ok(section.includes('Synced from your Mac'));
  for (const hidden of [BUYER.email, BUYER.phone]) assert.ok(!html.includes(hidden), hidden);

  // A deal the Mac hasn't synced yet says so, rather than showing nothing.
  await pg.query('DELETE FROM buyer_texts WHERE onboarding_id = $1', [id]);
  await pg.query('DELETE FROM buyer_text_threads WHERE onboarding_id = $1', [id]);
  const unsynced = between(String((await get(sql, `/api/ops?deal=${id}`)).body), '<h2 id="texts">', '<div class="stats">');
  assert.ok(unsynced.includes('Texts with Sample</h2>') && unsynced.includes('No texts with them yet.'));
  assert.ok(unsynced.includes("Your Mac hasn't synced texts for this deal yet"));
});

test('a car photo is passed through only for Mason, only from the stored https URL', async (t) => {
  const { pg, sql } = await database(t);
  const id = await deal(pg);
  const fetched = [];
  const fetchImpl = async (url, options) => {
    fetched.push([url, options.redirect, options.credentials]);
    return new Response(Buffer.from('JPEGBYTES'), { status: 200, headers: { 'content-type': 'image/jpeg' } });
  };

  const signedOut = await get(sql, `/api/ops?deal=${id}&photo=1.0`, { authed: false, fetchImpl });
  assert.equal(signedOut.statusCode, 401);
  assert.deepEqual(fetched, [], 'nothing is fetched before sign-in');

  const photo = await get(sql, `/api/ops?deal=${id}&photo=1.0&url=${encodeURIComponent('https://evil.example/x.jpg')}`, { fetchImpl });
  assert.equal(photo.statusCode, 200);
  assert.deepEqual(fetched, [['https://photos.example/rav4/front.jpg', 'manual', 'omit']]);
  assert.equal(String(photo.body), 'JPEGBYTES');
  assert.equal(photo.headers['content-type'], 'image/jpeg');
  assert.equal(photo.headers['cache-control'], 'private, max-age=3600');
  assert.equal(photo.headers['content-security-policy'], "default-src 'none'; sandbox");
  assert.equal(photo.headers['x-content-type-options'], 'nosniff');

  // The stored http URL, a car with no photos, a rank or deal that isn't there, and a malformed ref.
  for (const ref of ['1.1', '2.0', '9.0', '1.99', '1', 'x.y', '1.0.0']) {
    assert.equal((await get(sql, `/api/ops?deal=${id}&photo=${ref}`, { fetchImpl })).statusCode, 404, ref);
  }
  assert.equal((await get(sql, `/api/ops?deal=${crypto.randomUUID()}&photo=1.0`, { fetchImpl })).statusCode, 404);
  assert.equal((await get(sql, '/api/ops?deal=not-a-deal&photo=1.0', { fetchImpl })).statusCode, 404);
  assert.equal(fetched.length, 1, 'none of those fetched anything');

  // Not an image, or the host answers with a redirect: nothing is passed on.
  const html = async () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } });
  assert.equal((await get(sql, `/api/ops?deal=${id}&photo=1.0`, { fetchImpl: html })).statusCode, 404);
  const redirect = async () => new Response(null, { status: 302, headers: { location: 'https://elsewhere.example/' } });
  assert.equal((await get(sql, `/api/ops?deal=${id}&photo=1.0`, { fetchImpl: redirect })).statusCode, 404);
});
