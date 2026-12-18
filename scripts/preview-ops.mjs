#!/usr/bin/env node
// Local preview of the ops dashboard, for Mason to look over a layout change
// before it deploys. It is the real handler (api/ops.js) on an in-memory
// database built from db/*.sql and filled with made-up buyers and dealers: no
// Neon, no secrets, no real names. The preview signs itself in, so every form
// works and saves into that throwaway database. Car photos are the site's own
// vehicle images, served through the page's real ?photo= route. Tell Claude is
// on with a made-up task: Send saves a request into the throwaway database and
// starts nothing, since every fetch stays inside this script.
// npm run ops:preview, then open http://127.0.0.1:4182
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { opsHandler } from '../api/ops.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PASSWORD = 'ops-preview-password-not-a-secret';
const MIGRATIONS = ['001_durable_leads_and_payments.sql', '002_standard_purchase_analytics.sql', '003_checkout_offer_snapshot.sql',
  '004_intake_email_outbox.sql', '005_deal_search.sql', '006_dealer_handoff.sql', '007_deal_events.sql', '008_deal_events_per_car.sql',
  '012_deal_events_agents.sql', '013_deal_tracker.sql', '014_buyer_texts.sql', '016_dealer_texts.sql', '017_claude_requests.sql', '018_car_dropped.sql',
  '019_group_texts.sql', '020_dealer_suggestions.sql'];
// A made-up Tell Claude task. fetchImpl answers it; nothing reaches Anthropic.
const TASK_URL = 'https://api.anthropic.com/v1/claude_code/routines/trig_PREVIEW000/fire';
// The made-up photo host, mapped to the site's own car photos.
const PHOTO_HOST = 'https://photos.example/';
const HOUR = 3600000;
const at = hoursAgo => new Date(Date.now() - hoursAgo * HOUR).toISOString();

function tagged(client) {
  const sql = async (strings, ...values) => {
    const query = strings.reduce((text, part, index) => text + (index ? `$${index}` : '') + part, '');
    return (await client.query(query, values)).rows;
  };
  sql.begin = fn => client.transaction(tx => fn(tagged(tx)));
  sql.json = value => JSON.stringify(value);
  return sql;
}

// The sample deal keeps one ID, so its page's address survives a restart.
const SAMPLE_DEAL = '11111111-1111-4111-8111-111111111111';

async function buyer(pg, name, city, fields, { paidHoursAgo, shortlistedHoursAgo = null, id = crypto.randomUUID() }) {
  const attempt = crypto.randomUUID(), purchase = crypto.randomUUID(), session = `cs_test_${id}`, dealId = crypto.randomUUID();
  await pg.query(`INSERT INTO checkout_attempts (id, client_reference_id, idempotency_key, request_hash, tier_id, expected_amount, status)
    VALUES ($1, $1, $2, $3, 'full_service', 39500, 'paid')`, [attempt, attempt, 'a'.repeat(64)]);
  await pg.query(`INSERT INTO stripe_events (event_id, event_type, checkout_session_id, livemode, stripe_created_at)
    VALUES ($1, 'checkout.session.completed', $1, false, now())`, [session]);
  await pg.query(`INSERT INTO purchases (id, checkout_session_id, checkout_attempt_id, client_reference_id, stripe_event_id,
    stripe_payment_intent_id, tier_id, amount_total, currency, payment_status, livemode, paid_at)
    VALUES ($1, $2, $3, $3, $2, $4, 'full_service', 39500, 'usd', 'paid', false, now())`, [purchase, session, attempt, `pi_${id}`]);
  await pg.query(`INSERT INTO onboarding_submissions (id, checkout_session_id, purchase_id, idempotency_key, request_hash, tier_id, name, email, phone, city, fields, created_at)
    VALUES ($1, $2, $3, $4, $5, 'full_service', $6, 'buyer@example.test', '512-555-0100', $7, $8, $9)`,
  [id, session, purchase, id, 'b'.repeat(64), name, city, JSON.stringify(fields), at(paidHoursAgo)]);
  await pg.query('INSERT INTO deals (id, onboarding_id, shortlisted_at, created_at, search_summary) VALUES ($1, $2, $3, $4, $5)',
    [dealId, id, shortlistedHoursAgo == null ? null : at(shortlistedHoursAgo), at(paidHoursAgo),
      shortlistedHoursAgo == null ? null : 'Used RAV4s and CR-Vs from 2022 on within 100 miles. Five worth a first email; two more dropped for accident history.']);
  await pg.query('INSERT INTO deal_tracker_links (onboarding_id) VALUES ($1)', [id]);
  return { id, dealId };
}

// Each sample car's options, the way a VIN decode lists them (installed
// packages first), so its card shows options it has, options it doesn't, and
// (car 5) a car with no options on file.
const OPTION_LISTS = {
  1: ['Technology Package', 'Panoramic Glass Roof', 'Heated front seats', 'Apple CarPlay', 'Blind-spot monitor', 'Power liftgate'],
  2: ['Heated front seats', 'Moonroof', 'Apple CarPlay / Android Auto', 'Blind Spot Information System'],
  3: ['Premium Plus Package', 'Blind spot monitoring', 'Android Auto'],
  4: ['Technology Package', 'Panoramic Moonroof', 'Heated and ventilated front seats', 'Apple CarPlay', 'Blind-spot monitor', 'JBL premium audio']
};

async function seed(pg) {
  const sam = await buyer(pg, 'Sam Sample', '78701', {
    // Stored the way the chat intake sends it: option codes for the choices (buying/intake.js formValues).
    preferred_makes: 'Toyota RAV4 or Honda CR-V, any trim as long as it has the Technology Package and a panoramic roof', vehicle_type: 'suv', condition: 'used', model_years: '2022 or newer', year_min: '2022',
    max_mileage: '40000', budget: '$38,000', payment_method: 'finance', financing_status: 'Yes, I’m pre-approved', trade_in: 'yes',
    trade_vehicle: '2018 Honda Civic, about 70,000 miles', trade_mileage: '70000', timeline: '1-month', search_radius: 'Within 100 miles',
    colors: 'White or silver, but not black. Gray interior if possible', dealbreakers: 'No accident history. No third row.',
    needs: 'Two car seats and a big dog in the back. Mostly highway.', features: ['Heated seats', 'Apple CarPlay', 'Blind-spot monitor', 'Massage seats'],
    notes: 'Looked at an XLE at a dealer last month and liked it.'
  }, { paidHoursAgo: 240, shortlistedHoursAgo: 200, id: SAMPLE_DEAL });
  const car = (rank, title, vin, dealer, location, color, mileage, [asking, market, target, walk, estimate], photos = []) => pg.query(
    `INSERT INTO deal_listings (id, deal_id, rank, title, price_cents, market_price_cents, target_price_cents, walk_away_cents, est_otd_cents,
      mileage, days_on_lot, vin, listing_url, dealer_name, dealer_location, dealer_phone, color, photo_urls, details)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, '512-555-0199', $16, $17::jsonb, $18::jsonb)`,
    [crypto.randomUUID(), sam.dealId, rank, title, asking * 100, market * 100, target * 100, walk * 100, estimate * 100, mileage, 12 + rank * 9, vin,
      `https://dealer.example/inventory/sample-${rank}`, dealer, location, color, JSON.stringify(photos.map(name => `${PHOTO_HOST}${name}.webp`)),
      JSON.stringify({ trim: title.split(' ').slice(3).join(' '), drivetrain: 'AWD', interior_color: 'Gray fabric', ...(OPTION_LISTS[rank] ? { features: OPTION_LISTS[rank] } : {}) })]);
  await car(1, '2024 Toyota RAV4 XLE', '2T3P1RFV8RW000001', 'Example Motors of Springfield', 'Springfield (about 12 mi)', 'Ice Cap White', 12345, [34500, 34900, 36600, 37400, 37777], ['vehicle-toyota-rav4-xle-premium']);
  await car(2, '2023 Honda CR-V EX-L', '5J6RS4H70PL000002', 'Sample Honda', 'Shelbyville (about 34 mi)', 'Crystal Black Pearl', 23456, [33900, 34300, 36100, 36900, 37150], ['vehicle-honda-cr-v-hybrid-sport']);
  await car(3, '2024 Mazda CX-5 Select', 'JM3KFBCM1R0000003', 'Placeholder Mazda', 'Capital City (about 58 mi)', 'Soul Red Crystal', 44100, [31200, 31500, 33400, 34100, 34480], ['vehicle-mazda-cx-5-front']);
  await car(4, '2022 Toyota RAV4 Limited', '2T3N1RFV4NW000004', 'Demo Toyota of Ogdenville', 'Ogdenville (about 140 mi)', 'Silver Sky Metallic', 31800, [35900, 35600, 37900, 38700, 39300]);
  await car(5, '2023 Honda CR-V Sport', '7FARS6H50PE000005', 'Trial Auto Group', 'North Haverbrook (about 71 mi)', 'Lunar Rock', 28900, [32400, 32700, 34500, 35200, 35600]);
  // No VIN, no photo and nothing like it on the shortlist: the car icon, and still a ✕.
  await car(6, '2024 Kia Sportage EX (VIN ending 0006)', null, 'Sample Kia', 'Springfield (about 15 mi)', 'Snow White Pearl', 9800, [30900, 31200, 32800, 33500, 33900]);
  const log = (kind, dealer, hoursAgo, extra = {}) => pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, dealer_name, vin, otd_cents, note, options, source_message_id, occurred_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`, [sam.id, kind, extra.actor ?? 'sample-agent', dealer, extra.vin ?? null, extra.otd ?? null,
    extra.note ?? null, extra.options ? JSON.stringify(extra.options) : null, extra.source ?? null, at(hoursAgo)]);
  await log('first_email_sent', 'Example Motors of Springfield', 190, { source: 'gmail-101' });
  await log('quote', 'Example Motors of Springfield', 120, { vin: '2T3P1RFV8RW000001', otd: 3710000, source: 'gmail-102', note: 'Written price. Includes an $899 protection package and a $225 doc fee.' });
  await log('counter', 'Example Motors of Springfield', 96, { source: 'gmail-103', note: 'Asked them to take the protection package off.' });
  await log('quote', 'Example Motors of Springfield', 30, { vin: '2T3P1RFV8RW000001', otd: 3640000, source: 'gmail-104', note: 'Package removed. $36,400 out the door, good through Saturday.' });
  await log('first_email_sent', 'Sample Honda', 190, { source: 'gmail-201' });
  await log('email_received', 'Sample Honda', 50, { source: 'gmail-202', note: 'No numbers. Asked the buyer to come in for a test drive first.' });
  await log('first_email_sent', 'Placeholder Mazda', 188, { source: 'gmail-301' });
  await log('first_email_sent', 'Trial Auto Group', 188, { source: 'gmail-501' });
  await log('dropped', 'Trial Auto Group', 140, { source: 'gmail-502', note: 'Car sold before they answered.' });
  await log('quote', 'Loaner Lot Toyota', 20, { otd: 3590000, source: 'text:G-900', note: 'Texted a price on a white 2024 XLE they have arriving Friday. Not on the shortlist.' });
  // A car the buyer doesn't want (the ✕ on its card): logged with no dealer, keyed by VIN.
  await log('car_dropped', null, 8, { actor: 'mason', vin: '5J6RS4H70PL000002', note: 'Buyer passed on the CR-V: wants the RAV4.' });
  await log('needs_mason', 'Example Motors of Springfield', 4, { note: 'Example Motors is at $36,400, $200 under target. Take it, or counter once more at $36,000?', options: ['Take $36,400', 'Counter at $36,000'] });
  await pg.query(`INSERT INTO dealer_email_drafts (id, deal_id, dealer_name, listing_ranks, to_email, subject, body, status, created_at)
    VALUES ($1, $2, 'Demo Toyota of Ogdenville', '{4}', 'sales@dealer.example', 'Out-the-door price on the RAV4 Limited', 'Hello', 'pending', $3)`,
  [crypto.randomUUID(), sam.dealId, at(26)]);
  await pg.query(`INSERT INTO dealer_text_threads (onboarding_id, contact_key, contact_name, how, last_synced_at) VALUES
    ($1, '5125550101', 'Robin · Example Motors', 'contact_tag', $2), ($1, '5125550109', 'Jo · Loaner Lot Toyota', 'contact_tag', $2),
    ($1, '5125550177', 'Alex · Somewhere Auto', 'contact_tag', $2)`, [sam.id, at(0.1)]);
  await pg.query(`INSERT INTO dealer_text_contacts (onboarding_id, phone_key, dealer_name, added_by) VALUES ($1, '5125550101', 'Example Motors of Springfield', 'sample-agent')`, [sam.id]);
  const text = (guid, contact, name, hoursAgo, fromDealer, body) => pg.query(`INSERT INTO dealer_texts (message_guid, onboarding_id, contact_key, contact_name, sent_at, from_dealer, body)
    VALUES ($1, $2, $3, $4, $5, $6, $7)`, [guid, sam.id, contact, name, at(hoursAgo), fromDealer, body]);
  await text('G-101', '5125550101', 'Robin · Example Motors', 6, false, 'Thanks Robin. Can you hold it through Saturday if we get to $36,000?');
  await text('G-102', '5125550101', 'Robin · Example Motors', 2, true, 'I can hold it till Saturday. Let me ask my manager about 36,000.');
  await text('G-900', '5125550109', 'Jo · Loaner Lot Toyota', 20, true, 'We have a white 24 XLE landing Friday, 35,900 out the door if you want first look.');
  await text('G-700', '5125550177', 'Alex · Somewhere Auto', 9, true, 'Saw you were looking for a RAV4. Still in the market?');
  await pg.query('INSERT INTO buyer_text_threads (onboarding_id, last_synced_at) VALUES ($1, $2)', [sam.id, at(0.1)]);
  const buyerText = (guid, hoursAgo, fromBuyer, body, attachments = [], { group = null, sender = null } = {}) => pg.query(`INSERT INTO buyer_texts (message_guid, onboarding_id, sent_at, from_buyer, body, attachments, group_name, sender)
    VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)`, [guid, sam.id, at(hoursAgo), fromBuyer, body, JSON.stringify(attachments), group, sender]);
  await buyerText('B-1', 40, true, 'Hi! Just paid. Is gray OK if blue is hard to find?');
  await buyerText('B-2', 39, false, 'Gray works. I\'ll start with blue and gray and send you the shortlist tomorrow.');
  await buyerText('B-3', 30, true, 'Sounds good. This one? https://dealer.example/inventory/2025-toyota-rav4-limited-awd-suv-jtmd1rfv0sd000001-blue-crush-metallic/');
  await buyerText('B-4', 12, true, 'My wife likes the Limited more than the XLE. Is it worth the extra?');
  await buyerText('B-5', 11, false, 'It adds the bigger screen, leather and the JBL stereo, about $3,500 more. Want me to price both?');
  await buyerText('B-6', 10, true, 'Yes please. Here\'s my insurance card for later.', [{ name: 'IMG_4410.heic', mime: 'image/heic' }]);
  await buyerText('B-7', 7, true, 'Also we can pick up Saturday morning if that helps.');
  // A group chat with the buyer, his wife and a dealer: each text says who sent it.
  const group = 'Dana Example, Terry · Example Motors';
  await buyerText('B-8', 5, false, 'Adding Terry from Example Motors so we can sort out Saturday.', [], { group });
  await buyerText('B-9', 4.5, false, 'Happy to help. Is 10am OK?', [], { group, sender: 'Terry · Example Motors' });
  await buyerText('B-10', 4, false, 'We can do 10. I\'ll bring the title for the trade.', [], { group, sender: 'Dana Example' });
  await buyerText('B-11', 3.5, true, 'See you then.', [], { group });
  // Numbers waiting for Mason's yes or no: one from Patch, one from a misspelled Contacts tag.
  await pg.query(`INSERT INTO dealer_suggestions (onboarding_id, phone_key, dealer_name, contact_name, reason, source, created_at) VALUES
    ($1, '5125550143', 'Demo Toyota of Ogdenville', 'Lee', 'Called December 16 about the RAV4 Limited on this shortlist', 'patch', $2),
    ($1, '5125550188', NULL, 'Pat · Sample Honda', 'Its Contacts card says "SMR: Smaple", one letter off this buyer''s name', 'contact_tag', $2)`, [sam.id, at(3)]);
  await pg.query(`INSERT INTO buyer_updates (onboarding_id, body, status, actor) VALUES ($1, $2, 'draft', 'car-negotiation')`,
    [sam.id, 'Two written prices are in. The RAV4 is the best so far at $36,400 out the door. Nothing to do on your side yet.']);
  // Tell Claude: one request done (with the wants change it made), one it couldn't do, one still running.
  const request = (body, hoursAgo, answer = null, done = null) => pg.query(`INSERT INTO claude_requests
    (onboarding_id, body, created_at, started_at, session_url, answered_at, done, answer) VALUES ($1, $2, $3, $3, $4, $5, $6, $7)`,
  [sam.id, body, at(hoursAgo), `https://claude.ai/code/session_preview${Math.round(hoursAgo * 100)}`, answer ? at(hoursAgo - 0.03) : null, done, answer]);
  await request('Sam texted that gray is fine too if blue is hard to find', 38, 'Colors: white, silver or gray now, still no black. Kept the gray interior.', true);
  await pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, itemized, note, source_message_id, occurred_at) VALUES ($1, 'wants_changed', 'claude', $2::jsonb, $3, 'claude-request:1', $4)`,
    [sam.id, JSON.stringify({ colors: 'White, silver or gray, but not black. Gray interior if possible' }),
      'Colors: “White, silver or gray, but not black. Gray interior if possible”', at(37.97)]);
  await request('Drop Sample Honda, they won\'t give numbers', 6, 'I can only change what Sam wants or add a note. Drop the dealer under Update deal → Drop dealer.', false);
  await request('They\'d go up to $40,000 for a Limited', 0.02);

  // A buyer whose search hasn't run, and a closed deal, so the front page has all three.
  await buyer(pg, 'Riley Example', '75201', {
    preferred_makes: 'Mazda Miata', condition: 'new', budget: '$36,000', payment_method: 'cash', trade_in: 'no',
    timeline: 'flexible', search_radius: 'Anywhere in the US', colors: 'Anything but white'
  }, { paidHoursAgo: 20 });
  const done = await buyer(pg, 'Casey Placeholder', '77002', { preferred_makes: 'Honda Civic', condition: 'new', budget: '$29,000', colors: 'Open to any color' },
    { paidHoursAgo: 600, shortlistedHoursAgo: 560 });
  await pg.query(`INSERT INTO deal_events (onboarding_id, kind, actor, note, occurred_at) VALUES ($1, 'closed', 'mason', 'Bought', $2)`, [done.id, at(100)]);
  return sam.id;
}

export async function createOpsPreview() {
  const pg = await PGlite.create();
  for (const name of MIGRATIONS) await pg.exec(await readFile(resolve(root, 'db', name), 'utf8'));
  const sampleDeal = await seed(pg);
  const sql = tagged(pg);
  // A listing photo: the made-up host answers with one of the site's own car photos.
  const fetchImpl = async url => {
    if (String(url) === TASK_URL) return new Response(JSON.stringify({ type: 'routine_fire' }), { status: 200 });
    const name = String(url).startsWith(PHOTO_HOST) ? /^[\w-]+(?=\.webp$)/.exec(String(url).slice(PHOTO_HOST.length))?.[0] : null;
    if (!name) return new Response(null, { status: 404 });
    return new Response(await readFile(resolve(root, `assets/external/optimized/${name}-640.webp`)), { status: 200, headers: { 'content-type': 'image/webp' } });
  };
  const server = createServer((req, res) => {
    if (req.url === '/') { res.writeHead(302, { Location: `/api/ops?deal=${sampleDeal}` }).end(); return; }
    const handler = opsHandler({
      environment: {
        OPS_PASSWORD: PASSWORD, DEAL_TRACKER_ENABLED: 'true', DEAL_TRACKER_SECRET: 'ops-preview-tracker-secret-not-a-secret',
        APP_ORIGIN: `http://${req.headers.host}`, CLAUDE_TASK_URL: TASK_URL, CLAUDE_TASK_TOKEN: 'preview-task-token-not-a-secret'
      },
      getDatabase: () => sql, fetchImpl
    });
    // The preview signs itself in. Nothing here is real, and it listens on this Mac only.
    req.headers.authorization = `Basic ${Buffer.from(`preview:${PASSWORD}`).toString('base64')}`;
    req.headers['x-forwarded-proto'] = 'http';
    Promise.resolve(handler(req, res)).catch(error => { console.error(error); if (!res.headersSent) res.writeHead(500); res.end('Preview error'); });
  });
  return { server, sampleDeal };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.OPS_PREVIEW_PORT || 4182);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid OPS_PREVIEW_PORT');
  const { server, sampleDeal } = await createOpsPreview();
  server.listen(port, '127.0.0.1', () => console.log(`Ops dashboard preview: http://127.0.0.1:${port}/api/ops\nSample deal: http://127.0.0.1:${port}/api/ops?deal=${sampleDeal}`));
}
