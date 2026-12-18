import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { ConfigError } from './config.js';
import { DOC_LABELS } from './buyer-documents.js';
import { clearPick } from './buyer-picks.js';
import { textFrom } from './buyer-texts.js';
import { BuyerUpdateError, MAX_UPDATE_LENGTH, approveDraft, dealerNameWarning, discardDraft, postUpdate, reissueLink, restoreLink, retractUpdate, revokeLink } from './buyer-updates.js';
import { STUCK_MINUTES, loadRequests, requestState } from './claude-requests.js';
import { CAR_STATES, buyerWants, carBoard, carColor, carFlags, carOptions } from './deal-board.js';
import { loadSuggestions } from './dealer-suggestions.js';
import { bestPrices, carKey, dealerKey, dealerNames as namedDealers, droppedAfter, droppedCars, pickStatus } from './deal-view.js';
import { DETAIL_FIELDS, MAX_PHOTOS, photoList } from './listing-media.js';

// Mason's private deal dashboard at /api/ops (docs/implementation-operations.md,
// "Ops dashboard"). Everything on it is read from Neon: the deals opened at paid
// intake or by the /car-search skill and the deal_events log his agents add to.
// A deal's own page leads with what the buyer wants and a card per car
// (deal-board.js). The page adds rows for Mason (editDeal, resolveNeed) and
// works the Deal Tracker panel; it never shows a buyer's email or phone.

const STALE_DAYS = 2;
const TIME_ZONE = 'America/Chicago';
const DEALER_KINDS = new Set(['quote', 'email_received', 'agreed']);
const KIND_LABELS = Object.freeze({
  first_email_sent: 'First email sent', quote: 'Quote', counter: 'Counter', agreed: 'Agreed', dropped: 'Dropped',
  note: 'Note', closed: 'Closed', reopened: 'Reopened', email_received: 'Dealer email', form_submitted: 'Form submitted',
  needs_mason: 'Needs you', resolved: 'Resolved', wants_changed: 'Wants changed',
  car_dropped: 'Car dropped', car_restored: 'Car put back'
});
const STAGES = Object.freeze({
  confirming: 'Confirming search', shortlisted: 'Shortlisted', emailing: 'Emailing dealers', quoted: 'Quotes in', agreed: 'Price agreed', closed: 'Closed'
});
const TIERS = Object.freeze({ consultation: 'Consultation', full_service: 'Full service', concierge: 'Concierge', private_client: 'Private Client' });

// OPS_PASSWORD turns the dashboard on. Unset, it answers 503; too short, it fails loudly.
export function opsPassword(environment = process.env) {
  const value = environment.OPS_PASSWORD?.trim();
  if (!value) return null;
  if (value.length < 24) throw new ConfigError('OPS_PASSWORD must be at least 24 characters');
  return value;
}

const digest = value => createHash('sha256').update(value).digest();

// HTTP Basic auth: any user name, the password must match OPS_PASSWORD.
export function isAuthorized(authorization, password) {
  const match = /^Basic\s+([A-Za-z0-9+/=]+)$/.exec(authorization || '');
  if (!match) return false;
  const decoded = Buffer.from(match[1], 'base64').toString('utf8');
  const colon = decoded.indexOf(':');
  if (colon < 0) return false;
  return timingSafeEqual(digest(decoded.slice(colon + 1)), digest(password));
}

// tracker: whether the Deal Tracker is on. Only then are Buyer Picks and dealer suggestions read, so with it off the dashboard runs exactly the queries it always has.
export async function loadDashboard(sql, { tracker = false } = {}) {
  const [needs, drafts, waiting, deals, events, activity, leads, runs, logged, picks, suggestions] = await Promise.all([
    // A closed deal needs nothing from Mason: a question it was asked before its
    // latest close is left out (it comes back if the deal is reopened), and so is
    // a first email. A question logged after the close still shows.
    sql`SELECT e.id, e.onboarding_id, e.note, e.options, e.actor, e.dealer_name, e.occurred_at, o.name
      FROM deal_events e JOIN onboarding_submissions o ON o.id = e.onboarding_id
      LEFT JOIN LATERAL (SELECT x.id, x.kind FROM deal_events x
        WHERE x.onboarding_id = e.onboarding_id AND x.kind IN ('closed', 'reopened')
        ORDER BY x.occurred_at DESC, x.id DESC LIMIT 1) last ON true
      WHERE e.kind = 'needs_mason' AND NOT EXISTS (SELECT 1 FROM deal_events r WHERE r.resolves_event_id = e.id)
        AND NOT COALESCE(last.kind = 'closed' AND last.id > e.id, false)
      ORDER BY e.occurred_at, e.id`,
    sql`SELECT d.dealer_name, d.status, d.created_at, d.last_error, o.name, deals.onboarding_id
      FROM dealer_email_drafts d JOIN deals ON deals.id = d.deal_id JOIN onboarding_submissions o ON o.id = deals.onboarding_id
      WHERE d.status IN ('pending', 'failed')
        AND (SELECT e.kind FROM deal_events e WHERE e.onboarding_id = deals.onboarding_id AND e.kind IN ('closed', 'reopened')
          ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) IS DISTINCT FROM 'closed'
      ORDER BY d.created_at`,
    // Paid intakes still waiting for a car search: no deal yet (before the Deal
    // Tracker, or the switch off) or a deal in Confirming search, unless Mason closed it.
    sql`SELECT o.id, o.name, o.city, o.tier_id, o.created_at, o.fields->>'preferred_makes' AS wants
      FROM onboarding_submissions o LEFT JOIN deals d ON d.onboarding_id = o.id
      WHERE d.shortlisted_at IS NULL AND o.created_at > now() - interval '60 days'
        AND (SELECT e.kind FROM deal_events e WHERE e.onboarding_id = o.id AND e.kind IN ('closed', 'reopened')
          ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) IS DISTINCT FROM 'closed'
      ORDER BY o.created_at`,
    sql`SELECT d.id, d.onboarding_id, d.created_at, d.shortlisted_at, o.name, o.city, o.tier_id
      FROM deals d JOIN onboarding_submissions o ON o.id = d.onboarding_id
      WHERE d.created_at > now() - interval '180 days' ORDER BY d.created_at DESC`,
    sql`SELECT e.onboarding_id, e.kind, e.dealer_name, e.vin, e.otd_cents, e.note, e.occurred_at
      FROM deal_events e JOIN deals d ON d.onboarding_id = e.onboarding_id
      WHERE d.created_at > now() - interval '180 days' ORDER BY e.occurred_at, e.id`,
    sql`SELECT e.onboarding_id, e.kind, e.dealer_name, e.otd_cents, e.occurred_at, o.name
      FROM deal_events e JOIN onboarding_submissions o ON o.id = e.onboarding_id
      WHERE e.occurred_at > now() - interval '7 days' AND e.kind <> 'resolved'
      ORDER BY e.occurred_at DESC, e.id DESC LIMIT 400`,
    sql`SELECT name, vehicle, message, source_page, created_at FROM leads
      WHERE created_at > now() - interval '14 days' ORDER BY created_at DESC LIMIT 30`,
    loadRuns(sql),
    loadLogged(sql),
    tracker ? sql`SELECT p.id, p.onboarding_id, p.kind, p.vin, p.dealer_name, p.otd_cents, p.created_at, o.name,
        (SELECT l.title FROM deal_listings l JOIN deals d ON d.id = l.deal_id
          WHERE d.onboarding_id = p.onboarding_id AND upper(l.vin) = upper(p.vin) ORDER BY l.rank LIMIT 1) AS title
      FROM buyer_picks p JOIN onboarding_submissions o ON o.id = p.onboarding_id
      WHERE p.cleared_at IS NULL ORDER BY p.created_at, p.id` : [],
    tracker ? loadSuggestions(sql) : []
  ]);
  const listings = deals.length ? await sql`SELECT deal_id, rank, title, vin, price_cents, target_price_cents
    FROM deal_listings WHERE deal_id IN (SELECT id FROM deals WHERE created_at > now() - interval '180 days') ORDER BY deal_id, rank` : [];
  return { needs, drafts, waiting, deals, events, activity, leads, listings, agents: agentStatus(runs, logged), ...(tracker ? { picks, suggestions } : {}) };
}

export const loadRuns = sql => sql`SELECT DISTINCT ON (actor) actor, ran_at AS last_run, expect_minutes, note
  FROM agent_runs WHERE ran_at > now() - interval '30 days' ORDER BY actor, ran_at DESC`;
export const loadLogged = sql => sql`SELECT actor, max(occurred_at) AS last_logged FROM deal_events
  WHERE actor IS NOT NULL AND actor <> 'mason' AND occurred_at > now() - interval '30 days' GROUP BY actor`;

// Each agent seen in the last 30 days: when it last ran (agent_runs) and last
// logged a deal event. Overdue once it has missed two of its stated runs.
export function agentStatus(runs, logged, now = Date.now()) {
  const agents = new Map();
  for (const run of runs) agents.set(run.actor, { actor: run.actor, last_run: run.last_run, expect_minutes: run.expect_minutes, note: run.note, last_logged: null });
  for (const row of logged) {
    const agent = agents.get(row.actor) ?? { actor: row.actor, last_run: null, expect_minutes: null, note: null };
    agents.set(row.actor, { ...agent, last_logged: row.last_logged });
  }
  return [...agents.values()].map(agent => {
    const due = agent.expect_minutes && agent.last_run ? time(agent.last_run) + (agent.expect_minutes * 2 + 5) * 60000 : null;
    return { ...agent, overdue: due != null && now > due };
  }).sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.actor.localeCompare(b.actor));
}

// The newest Buyer Texts a deal's page reads, and how many show before "Earlier texts".
const BUYER_TEXTS_LOADED = 300;
const BUYER_TEXTS_SHOWN = 6;

// tracker: whether the Deal Tracker is on. Only then are its link row, Buyer
// Updates, Buyer Picks and Buyer Documents read, and the Dealer Texts and the
// Buyer Texts (db/014, db/016), so with it off the page reads only the tables
// it always has. claude: whether Tell Claude is on; only then are the deal's
// Claude requests read (db/017). The buyer's intake answers come as `fields`;
// their email and phone are never read here.
export async function loadDeal(sql, onboardingId, { tracker = false, claude = false } = {}) {
  const [deal] = await sql`SELECT d.id, d.onboarding_id, d.search_summary, d.created_at, d.shortlisted_at, o.name, o.city, o.tier_id,
      o.fields, o.created_at AS intake_at
    FROM deals d JOIN onboarding_submissions o ON o.id = d.onboarding_id WHERE d.onboarding_id = ${onboardingId}`;
  if (!deal) return null;
  const [listings, events, drafts, links, updates, picks, documents, threads, messages, contacts, buyerThreads, buyerMessages, suggestions, requests] = await Promise.all([
    sql`SELECT rank, title, vin, price_cents, market_price_cents, target_price_cents, walk_away_cents, est_otd_cents, mileage, days_on_lot,
        color, photo_urls, details, dealer_name, dealer_location, dealer_phone, listing_url FROM deal_listings WHERE deal_id = ${deal.id} ORDER BY rank`,
    sql`SELECT id, kind, actor, dealer_name, vin, otd_cents, itemized, note, options, answer, resolves_event_id, source_message_id, occurred_at
      FROM deal_events WHERE onboarding_id = ${onboardingId} ORDER BY occurred_at DESC, id DESC`,
    sql`SELECT dealer_name, status, created_at, sent_at, last_error FROM dealer_email_drafts WHERE deal_id = ${deal.id} ORDER BY created_at`,
    tracker ? sql`SELECT version, revoked_at, first_opened_at, last_opened_at FROM deal_tracker_links WHERE onboarding_id = ${onboardingId}` : [],
    tracker ? sql`SELECT id, body, status, ready_for_pick, actor, on_masons_say, created_at, posted_at, email_after, emailed_at, email_attempts
      FROM buyer_updates WHERE onboarding_id = ${onboardingId} AND status IN ('draft', 'posted') ORDER BY created_at DESC, id DESC` : [],
    tracker ? sql`SELECT id, kind, opened_by_update_id, vin, dealer_name, otd_cents, created_at, cleared_at, cleared_by
      FROM buyer_picks WHERE onboarding_id = ${onboardingId} ORDER BY created_at DESC, id DESC` : [],
    tracker ? sql`SELECT id, doc_type, content_type, bytes, created_at, deleted_at
      FROM buyer_documents WHERE onboarding_id = ${onboardingId} ORDER BY created_at DESC, id DESC` : [],
    tracker ? sql`SELECT contact_key, contact_name, last_synced_at FROM dealer_text_threads
      WHERE onboarding_id = ${onboardingId} ORDER BY contact_name NULLS LAST, contact_key` : [],
    // The newest texts are enough to say where each dealer's thread stands.
    tracker ? sql`SELECT message_guid, contact_key, sent_at, from_dealer, body, unsent FROM dealer_texts
      WHERE onboarding_id = ${onboardingId} ORDER BY sent_at DESC, message_guid LIMIT 400` : [],
    tracker ? sql`SELECT phone_key, dealer_name FROM dealer_text_contacts WHERE onboarding_id = ${onboardingId} ORDER BY id` : [],
    tracker ? sql`SELECT t.last_synced_at, (SELECT max(b.sent_at) FROM buyer_texts b
        WHERE b.onboarding_id = t.onboarding_id AND b.from_buyer) AS last_from_buyer
      FROM buyer_text_threads t WHERE t.onboarding_id = ${onboardingId}` : [],
    tracker ? sql`SELECT message_guid, sent_at, from_buyer, group_name, sender, body, unsent, edited, attachments FROM buyer_texts
      WHERE onboarding_id = ${onboardingId} ORDER BY sent_at DESC, message_guid DESC LIMIT ${BUYER_TEXTS_LOADED}` : [],
    tracker ? loadSuggestions(sql, onboardingId) : [],
    claude ? loadRequests(sql, onboardingId) : []
  ]);
  return {
    deal, listings, events, drafts,
    ...(claude ? { claude: { requests } } : {}),
    ...(tracker ? {
      tracker: { link: links[0] ?? null, updates, picks, documents, url: null },
      texts: { threads, messages, contacts },
      suggestions,
      buyer_texts: buyerThreads[0] || buyerMessages.length ? { ...(buyerThreads[0] ?? { last_synced_at: null, last_from_buyer: null }), messages: buyerMessages } : null
    } : {})
  };
}

// One of a car's stored listing photos, as a URL the server may fetch, or null.
// rank and index (from 0) pick it; the URL itself never comes from the request.
export async function loadDealPhoto(sql, onboardingId, rank, index) {
  if (!Number.isSafeInteger(rank) || !Number.isSafeInteger(index) || index < 0 || index >= MAX_PHOTOS) return null;
  const [row] = await sql`SELECT l.photo_urls FROM deal_listings l JOIN deals d ON d.id = l.deal_id
    WHERE d.onboarding_id = ${onboardingId} AND l.rank = ${rank}`;
  return row ? photoList(row.photo_urls)[index] ?? null : null;
}

// A needs_mason row that is still open, or null. Used before logging 'resolved'.
// tapped: the answer came from one of the question's own option buttons, not the
// reply box. Tapping a Close button ("Close: Bought") closes the deal in the same
// transaction, so a finished deal doesn't wait on an agent's next run to leave
// the open deals. Anything else, typed replies included, is only an answer.
export async function resolveNeed(sql, eventId, answer = null, { tapped = false } = {}) {
  return sql.begin(async tx => {
    const [need] = await tx`SELECT id, onboarding_id, options FROM deal_events
      WHERE id = ${eventId} AND kind = 'needs_mason'
        AND NOT EXISTS (SELECT 1 FROM deal_events r WHERE r.resolves_event_id = ${eventId})
      FOR UPDATE`;
    if (!need) return false;
    await tx`INSERT INTO deal_events (onboarding_id, kind, actor, resolves_event_id, answer, note)
      VALUES (${need.onboarding_id}, 'resolved', 'mason', ${need.id}, ${answer || null},
        ${answer ? 'Answered on the ops dashboard' : 'Marked done on the ops dashboard'})`;
    const outcome = tapped && optionList(need.options).some(option => option.trim() === answer) ? closeOutcome(answer) : null;
    if (outcome) {
      const [last] = await tx`SELECT kind FROM deal_events WHERE onboarding_id = ${need.onboarding_id} AND kind IN ('closed', 'reopened')
        ORDER BY occurred_at DESC, id DESC LIMIT 1`;
      if (last?.kind !== 'closed') {
        await tx`INSERT INTO deal_events (onboarding_id, kind, actor, note) VALUES (${need.onboarding_id}, 'closed', 'mason', ${outcome})`;
      }
    }
    return true;
  });
}

export const OUTCOMES = Object.freeze(['Bought', 'Buyer walked away', 'Refunded', 'Other']);
// The outcome a Close answer names, or null. Agents offer these as a question's
// options: "Close: Bought", "Close: Walked away", "Close: Refunded".
const CLOSE_ANSWERS = Object.freeze({
  'close: bought': 'Bought', 'close: walked away': 'Buyer walked away', 'close: buyer walked away': 'Buyer walked away',
  'close: refunded': 'Refunded', 'close: other': 'Other'
});
export const closeOutcome = answer => CLOSE_ANSWERS[String(answer ?? '').trim().replace(/\s+/g, ' ').toLowerCase()] ?? null;
export const DEAL_EDITS = Object.freeze(['close', 'reopen', 'agreed', 'drop', 'note', 'drop_car', 'restore_car']);

// "$32,300", "32300" or "32,300.50" to cents; null if it isn't a sensible car price.
export function dollarsToCents(text) {
  const cleaned = String(text ?? '').replace(/[$,\s]/g, '');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  return cents >= 100000 && cents <= 100000000 ? cents : null;
}

// Mason's own update to a deal, from the form on its page. Adds one deal_events
// row with actor 'mason'; returns an error message instead when the form is incomplete.
export async function editDeal(sql, onboardingId, form) {
  const edit = form.edit;
  if (!DEAL_EDITS.includes(edit)) return { error: 'Unknown change' };
  // The front page's Close forms start on "Close as…", so nothing closes by a slip.
  if (edit === 'close' && form.outcome === '') return { error: 'Pick how the deal ended' };
  let [deal] = await sql`SELECT d.id FROM deals d WHERE d.onboarding_id = ${onboardingId}`;
  // A paid intake from before deals opened at intake has no deal row, and
  // deal_events hangs off deals, so closing one opens its row first. That is the
  // only way to take it off "Paid intake with no car search yet".
  if (!deal && edit === 'close') {
    [deal] = await sql`INSERT INTO deals (id, onboarding_id) SELECT ${randomUUID()}, o.id FROM onboarding_submissions o
      WHERE o.id = ${onboardingId} ON CONFLICT (onboarding_id) DO UPDATE SET updated_at = deals.updated_at RETURNING id`;
  }
  if (!deal) return { error: 'No such deal' };
  const text = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  const note = text(form.note).slice(0, 1000) || null;
  const dealer = text(form.dealer).slice(0, 200) || null;
  const row = { kind: edit, dealer: null, vin: null, otd: null, note };
  if (edit === 'close') {
    const outcome = OUTCOMES.includes(form.outcome) ? form.outcome : 'Other';
    row.kind = 'closed';
    row.note = note ? `${outcome}: ${note}` : outcome;
  } else if (edit === 'reopen') {
    row.kind = 'reopened';
  } else if (edit === 'agreed') {
    row.otd = dollarsToCents(form.otd);
    if (!dealer || row.otd == null) return { error: 'Price agreed needs the dealer and the out-the-door price' };
    row.dealer = dealer;
    const [listing] = form.vin ? await sql`SELECT vin FROM deal_listings WHERE deal_id = ${deal.id} AND vin = ${String(form.vin)}` : [];
    row.vin = listing?.vin ?? null;
  } else if (edit === 'drop') {
    if (!dealer) return { error: 'Pick the dealer to drop' };
    row.kind = 'dropped';
    row.dealer = dealer;
  } else if (edit === 'note' && !note) {
    return { error: 'The note is empty' };
  } else if (edit === 'drop_car' || edit === 'restore_car') {
    // One car the buyer doesn't want (the ✕ on its card), or put back. Keyed by
    // the car (carKey: its VIN, or with no VIN its rank and title), with no
    // dealer, so the dealer's other cars stay in play. "vin" is the field's name
    // on a page loaded before December 1, 2026.
    const key = String(form.car ?? form.vin ?? '').trim().toUpperCase();
    const listings = key ? await sql`SELECT rank, title, vin FROM deal_listings WHERE deal_id = ${deal.id}` : [];
    const listing = listings.find(item => carKey(item) === key);
    if (!listing) return { error: 'That car is not on this deal' };
    const marks = await sql`SELECT id, kind, vin, note, actor, occurred_at FROM deal_events
      WHERE onboarding_id = ${onboardingId} AND kind IN ('car_dropped', 'car_restored')`;
    const dropping = edit === 'drop_car';
    // A repeated tap changes nothing.
    if (droppedCars(marks).has(key) === dropping) return { ok: true };
    // A Buyer Pick names a VIN, so a car with none can't have one.
    if (dropping && listing.vin && await pickedCar(sql, onboardingId, key)) {
      return { error: 'The buyer picked this car on their Deal Tracker. Clear their pick in the Deal Tracker panel first, then drop it' };
    }
    row.kind = dropping ? 'car_dropped' : 'car_restored';
    row.vin = key;
    row.note = dropping ? note : null;
  }
  await sql`INSERT INTO deal_events (onboarding_id, kind, actor, dealer_name, vin, otd_cents, note)
    VALUES (${onboardingId}, ${row.kind}, 'mason', ${row.dealer}, ${row.vin}, ${row.otd}, ${row.note})`;
  return { ok: true };
}

// Whether a Buyer Pick on this car is standing (not cleared). No buyer_picks
// table (db/013 not applied) means no picks.
async function pickedCar(sql, onboardingId, vin) {
  try {
    const [pick] = await sql`SELECT id FROM buyer_picks WHERE onboarding_id = ${onboardingId} AND kind = 'pick'
      AND upper(vin) = ${vin} AND cleared_at IS NULL LIMIT 1`;
    return Boolean(pick);
  } catch (error) {
    if (error?.code === '42P01') return false;
    throw error;
  }
}

export const TRACKER_ACTIONS = Object.freeze(['post', 'approve', 'discard', 'retract', 'revoke', 'restore', 'reissue', 'clear_pick']);
const UPDATE_ACTIONS = { approve: approveDraft, discard: discardDraft, retract: retractUpdate };
const rowId = value => (/^\d{1,15}$/.test(String(value ?? '')) ? Number(value) : null);

// Mason's Deal Tracker controls on a deal's page (form field tracker=<action>).
// Returns an error message when the form can't be saved. A repeated submit is
// harmless: each write checks the row's current state, and an update or link
// already past that state just redirects back.
export async function trackerAction(sql, onboardingId, form) {
  const action = form.tracker;
  if (!TRACKER_ACTIONS.includes(action)) return { error: 'Unknown change' };
  const [deal] = await sql`SELECT d.onboarding_id, l.version FROM deals d
    LEFT JOIN deal_tracker_links l ON l.onboarding_id = d.onboarding_id WHERE d.onboarding_id = ${onboardingId}`;
  if (!deal) return { error: 'No such deal' };
  if (deal.version == null) return { error: 'This deal has no Deal Tracker link' };
  if (action === 'post') {
    try {
      await postUpdate(sql, { onboardingId, body: form.body, readyForPick: form.ready_for_pick === '1' });
    } catch (error) {
      if (error instanceof BuyerUpdateError) return { error: error.message };
      throw error;
    }
    return { ok: true };
  }
  if (UPDATE_ACTIONS[action]) {
    const id = Number(form.update);
    if (!Number.isSafeInteger(id) || id <= 0) return { error: 'Unknown update' };
    // The update must belong to this deal, whatever its state now.
    const [update] = await sql`SELECT id FROM buyer_updates WHERE id = ${id} AND onboarding_id = ${onboardingId}`;
    if (!update) return { error: 'That update is not on this deal' };
    await UPDATE_ACTIONS[action](sql, id, onboardingId);
    return { ok: true };
  }
  if (action === 'clear_pick') {
    const id = rowId(form.pick);
    const [pick] = id ? await sql`SELECT id FROM buyer_picks WHERE id = ${id} AND onboarding_id = ${onboardingId}` : [];
    if (!pick) return { error: 'That pick is not on this deal' };
    // Acts only on an uncleared pick; a repeat changes nothing.
    await clearPick(sql, id, onboardingId, 'mason');
    return { ok: true };
  }
  if (action === 'revoke') await revokeLink(sql, onboardingId);
  if (action === 'restore') await restoreLink(sql, onboardingId);
  if (action === 'reissue') {
    const from = Number(form.version);
    await reissueLink(sql, onboardingId, Number.isSafeInteger(from) && from > 0 ? from : deal.version);
  }
  return { ok: true };
}

const time = value => new Date(value).getTime();

// One deal's state, worked out from its event log alone.
export function summarizeDeal(deal, events, listings, now = Date.now()) {
  const dealers = new Map();
  let closed = false;
  let outcome = null;
  let lastActivity = time(deal.shortlisted_at || deal.created_at);
  let lastDealer = null;
  let emailed = false;
  // A price on a car the buyer doesn't want doesn't count (db/018).
  const gone = droppedCars(events);
  const wanted = listings.filter(item => !gone.has(carKey(item)));
  for (const event of events) {
    lastActivity = Math.max(lastActivity, time(event.occurred_at));
    if (event.kind === 'closed') [closed, outcome] = [true, event.note ?? null];
    if (event.kind === 'reopened') [closed, outcome] = [false, null];
    if (event.kind === 'first_email_sent') emailed = true;
    if (DEALER_KINDS.has(event.kind)) lastDealer = Math.max(lastDealer ?? 0, time(event.occurred_at));
    if (!event.dealer_name) continue;
    const key = dealerKey(event.dealer_name);
    const dealer = dealers.get(key) ?? { name: event.dealer_name, quote: null, vin: null, agreed: false, dropped: false };
    const offCar = gone.has(String(event.vin ?? '').trim().toUpperCase());
    if (['quote', 'agreed'].includes(event.kind) && event.otd_cents != null && !offCar) {
      dealer.quote = event.otd_cents;
      dealer.vin = event.vin;
    }
    if (event.kind === 'agreed' && !offCar) dealer.agreed = true;
    dealer.dropped = droppedAfter(dealer.dropped, event.kind);
    dealers.set(key, dealer);
  }
  const live = [...dealers.values()].filter(dealer => !dealer.dropped);
  const quoted = live.filter(dealer => dealer.quote != null).sort((a, b) => a.quote - b.quote);
  const best = quoted[0] ?? null;
  const agreed = live.find(dealer => dealer.agreed) ?? null;
  const pick = agreed ?? best;
  const listing = (pick?.vin && wanted.find(item => item.vin === pick.vin)) || wanted[0] || listings[0] || null;
  // A deal opened at paid intake is in Confirming search until its shortlist arrives.
  const stage = closed ? 'closed' : agreed ? 'agreed' : quoted.length ? 'quoted' : !deal.shortlisted_at ? 'confirming'
    : emailed || dealers.size ? 'emailing' : 'shortlisted';
  const quietDays = Math.floor((now - lastActivity) / 86400000);
  return {
    onboarding_id: deal.onboarding_id, name: deal.name, city: deal.city, tier_id: deal.tier_id,
    car: listing?.title ?? null, cars: wanted.length, target_cents: listing?.target_price_cents ?? null,
    best_cents: pick?.quote ?? null, best_dealer: pick?.name ?? null,
    dealers: dealers.size, quotes: quoted.length, stage, closed, outcome,
    live_dealers: live.map(dealer => dealer.name),
    last_activity: new Date(lastActivity), last_dealer: lastDealer ? new Date(lastDealer) : null,
    // A confirming deal is already under "Needs you" as waiting for a car search.
    quiet_days: quietDays, stale: !closed && !['confirming', 'shortlisted'].includes(stage) && quietDays >= STALE_DAYS
  };
}

export function summarizeDeals({ deals, events, listings }, now = Date.now()) {
  const eventsByDeal = Map.groupBy(events, event => event.onboarding_id);
  const listingsByDeal = Map.groupBy(listings, listing => listing.deal_id);
  return deals.map(deal => summarizeDeal(deal, eventsByDeal.get(deal.onboarding_id) ?? [], listingsByDeal.get(deal.id) ?? [], now));
}

// ---------- HTML ----------

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
// Markup built by safe`` stays as it is when nested in another safe``; every other value is escaped.
class Safe {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}
const raw = text => new Safe(text);
const safe = (strings, ...values) => new Safe(strings.reduce((out, part, index) => {
  const value = values[index - 1];
  return out + (value instanceof Safe ? value.text : escapeHtml(value)) + part;
}));
const join = (items, render) => new Safe(items.map(item => String(render(item))).join(''));

const money = cents => (cents == null ? '—' : `$${Math.round(cents / 100).toLocaleString('en-US')}`);
const absolute = value => new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
function ago(value, now) {
  const minutes = Math.max(0, Math.round((now - time(value)) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
const when = (value, now) => safe`<time datetime="${new Date(value).toISOString()}" title="${absolute(value)}">${ago(value, now)}</time>`;
const dealLink = (id, name) => safe`<a href="/api/ops?deal=${id}">${name}</a>`;
const clip = (text, max) => (text && text.length > max ? `${text.slice(0, max - 1)}…` : text ?? '');

function versus(best, target) {
  if (best == null || target == null) return '';
  const diff = best - target;
  if (diff === 0) return safe` <span class="tag good">at target</span>`;
  return diff < 0
    ? safe` <span class="tag good">${money(-diff)} under</span>`
    : safe` <span class="tag warn">${money(diff)} over</span>`;
}

function page(title, body, { refresh = true } = {}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
${refresh ? '<meta http-equiv="refresh" content="120">' : ''}
<title>${escapeHtml(title)}</title>
<style>${STYLES}</style>
</head>
<body>
${body}
</body>
</html>`;
}

const STYLES = `
:root{--bg:#f6f6f4;--card:#fff;--text:#1b1d1f;--muted:#6a6f75;--line:#e3e3df;--accent:#1f5fbf;--good:#1d7a46;--good-bg:#e4f4ea;--warn:#a2410c;--warn-bg:#fcebdc;--chip:#eef0f2;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#141618;--card:#1d2023;--text:#e8e9ea;--muted:#9aa0a6;--line:#2e3236;--accent:#7fb0ff;--good:#7fd6a2;--good-bg:#173323;--warn:#ffb27a;--warn-bg:#3a2414;--chip:#2a2e32;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;padding:20px 16px 48px;max-width:1180px;margin-inline:auto}
h1{font-size:20px;margin:0}
h2{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:28px 0 10px}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
header{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}
.muted{color:var(--muted)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:16px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.stat b{display:block;font-size:24px;font-variant-numeric:tabular-nums}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden}
.list{list-style:none;margin:0;padding:0}
.list li{padding:12px 14px;border-top:1px solid var(--line);display:flex;gap:12px;align-items:flex-start;justify-content:space-between}
.list li:first-child{border-top:0}
.list .main{min-width:0}
.list p{margin:2px 0 0;overflow-wrap:anywhere}
.empty{padding:14px;color:var(--muted)}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{text-align:left;padding:10px 14px;border-top:1px solid var(--line);vertical-align:top}
td.wide{min-width:150px}
th{font-size:12px;color:var(--muted);font-weight:600;border-top:0;white-space:nowrap}
td.num,th.num{text-align:right;white-space:nowrap}
.tag{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;background:var(--chip);white-space:nowrap}
.tag.good{background:var(--good-bg);color:var(--good)}
.tag.warn{background:var(--warn-bg);color:var(--warn)}
button{font:inherit;font-size:13px;padding:5px 12px;border-radius:8px;border:1px solid var(--line);background:var(--chip);color:var(--text);cursor:pointer}
button:hover{border-color:var(--muted)}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--card)}
form.answer{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center}
form.answer input[type=text]{font:inherit;font-size:13px;padding:5px 9px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);flex:1 1 180px;min-width:0}
details summary{cursor:pointer;color:var(--muted);padding:10px 0}
.nowrap{white-space:nowrap}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.tile{display:flex;flex-direction:column;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}
.tile:hover{border-color:var(--accent);box-shadow:0 2px 10px rgba(0,0,0,.06)}
.tile-link{display:flex;flex-direction:column;gap:8px;flex:1;color:var(--text)}
.tile-link:hover{text-decoration:none}
.close-form{display:flex;gap:6px;align-items:center;margin-top:8px}
.tile .close-form{margin-top:0;padding-top:10px;border-top:1px solid var(--line)}
.close-form select{font:inherit;font-size:13px;padding:5px 9px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);min-width:0;flex:1 1 auto;max-width:220px}
.tile.stale{border-color:var(--warn)}
.tile-top{display:flex;gap:10px;align-items:center}
.tile-name{display:flex;flex-direction:column;min-width:0;line-height:1.25}
.tile-name .muted{font-size:13px}
.tile-car{font-size:14px}
.tile-price{font-variant-numeric:tabular-nums}
.tile-foot{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:13px}
.tile-foot .muted{margin-left:auto}
.icon{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--chip);color:var(--muted)}
.icon.s-emailing{background:#e6eefb;color:var(--accent)}
.icon.s-quoted{background:var(--warn-bg);color:var(--warn)}
.icon.s-agreed{background:var(--good-bg);color:var(--good)}
@media (prefers-color-scheme:dark){.icon.s-emailing{background:#1b2a42}}
h3.day{font-size:12px;font-weight:600;color:var(--muted);margin:0;padding:8px 14px;background:var(--bg);border-top:1px solid var(--line)}
h3.day:first-child{border-top:0}
.list.compact li{padding:8px 14px;align-items:center}
.list.compact li:first-child{border-top:1px solid var(--line)}
.note{margin:4px 0 0;font-size:14px;color:var(--muted)}
details.note summary{padding:0;color:var(--muted)}
details.note p{color:var(--text);white-space:pre-wrap}
.texts .list li{align-items:flex-start}
.texts .list li.mine{background:var(--bg)}
.said{margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
.texts details>summary{padding:10px 14px;border-top:1px solid var(--line);color:var(--muted);font-size:14px;cursor:pointer}
.texts .sync{margin:0;padding:10px 14px;border-top:1px solid var(--line);font-size:13px}
.edit{padding:4px 14px}
.edit form.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.edit form.row:first-child{border-top:0}
.edit label{display:flex;gap:8px;align-items:center;font-size:14px;font-weight:600}
.edit label.grow{flex:1 1 260px}
.edit input,.edit select{font:inherit;font-size:13px;padding:5px 9px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);font-weight:400;min-width:0}
.edit label.grow input{flex:1}
.edit input.money{width:130px}
.edit textarea{font:inherit;font-size:14px;line-height:1.45;padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);width:100%;min-height:110px;resize:vertical}
.edit label.block{flex:1 1 100%;flex-direction:column;align-items:stretch;gap:6px}
.edit label.check{font-weight:400}
.edit input.link{flex:1 1 320px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px}
.edit .row p{margin:0;flex:1 1 100%}
.update-body{white-space:pre-wrap}
.warn-line{color:var(--warn);font-weight:600}
.header-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.auth-wrap{max-width:420px;margin:48px auto}
.auth-card{padding:22px}
.auth-card h1{margin:0 0 8px}
.auth-card p{margin:0 0 14px}
.auth-form{display:flex;flex-direction:column;gap:10px}
.auth-form input[type=password]{font:inherit;font-size:15px;padding:9px 11px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);width:100%}
.auth-form button{padding:9px 14px;font-size:14px;font-weight:600}
.auth-notice{padding:10px 12px;border-radius:8px;background:var(--good-bg);color:var(--good);font-size:14px;margin:0 0 14px}
.auth-error{padding:10px 12px;border-radius:8px;background:var(--warn-bg);color:var(--warn);font-size:14px;margin:0 0 14px}
.auth-fallback{margin-top:16px;padding-top:12px;border-top:1px solid var(--line)}
.auth-fallback summary{padding:0;font-size:13px}
.auth-fallback .auth-form{margin-top:10px}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.wants{padding:14px}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px 20px;margin:0}
.facts div{min-width:0}
.facts dt,.wants h3{font-size:12px;font-weight:600;color:var(--muted);margin:0 0 2px}
.facts dd{margin:0;font-size:16px;font-weight:600;overflow-wrap:anywhere}
.wants-block{margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}
.wants-block p{margin:2px 0 0;overflow-wrap:anywhere;white-space:pre-wrap}
.wants-block.avoid{border:1px solid var(--warn);border-radius:8px;padding:10px 12px;background:var(--warn-bg)}
.wants-block.avoid h3{color:var(--warn)}
.was{display:block;margin-top:2px;font-size:12px;font-weight:400;color:var(--muted)}
.claude textarea{min-height:64px}
.card.requests{margin-top:8px}
.requests details>summary{padding:10px 14px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
form.inline{margin:6px 0 0}
.swatches{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;margin:8px 0 6px}
.sw{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;color:var(--muted);min-width:48px}
.sw.sep{align-self:center;min-width:0;padding-top:0}
.chip{position:relative;display:block;width:46px;height:46px;border-radius:9px;border:1px solid rgba(128,128,128,.55)}
.chip.any{background:conic-gradient(#c2212b,#f0cc1f,#2f6d41,#2057b8,#5f3b8d,#c2212b)}
.sw.no .chip::before,.sw.no .chip::after{content:"";position:absolute;left:50%;top:-5px;bottom:-5px;width:5px;margin-left:-2.5px;background:#d92d20;border-radius:3px;box-shadow:0 0 0 1.5px #fff;transform:rotate(45deg)}
.sw.no .chip::after{transform:rotate(-45deg)}
.sw.no{color:#d92d20;font-weight:600}
.chip.sm{display:inline-block;width:14px;height:14px;border-radius:4px;vertical-align:-2px;margin-right:5px}
.cars{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;align-items:start;margin-top:12px}
.car{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.car[open]{border-color:var(--accent)}
.car.s-dropped,.car.s-not_wanted{opacity:.62}
.car-wrap{position:relative;min-width:0}
.car-x{position:absolute;top:8px;right:8px;z-index:1;width:28px;height:28px;padding:0;border-radius:50%;font-size:13px;line-height:1;background:var(--card);opacity:.85}
.car-x:hover,.car-x:focus-visible{opacity:1;border-color:var(--warn);color:var(--warn)}
.car-corner{position:absolute;top:8px;right:8px;z-index:1;margin:0}
.car-back{background:var(--card);font-size:12px;padding:4px 10px}
.drop-pop{width:min(340px,calc(100vw - 32px));padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--text);box-shadow:0 12px 40px rgba(0,0,0,.25);font-size:14px}
.drop-pop::backdrop{background:rgba(0,0,0,.25)}
.drop-pop p{margin:0 0 8px}
.drop-pop input[type=text]{font:inherit;font-size:13px;padding:6px 9px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text);width:100%;box-sizing:border-box;margin:4px 0 12px}
.drop-actions{display:flex;justify-content:flex-end;gap:8px}
.car>summary{display:flex;flex-direction:column;padding:0;color:var(--text);list-style:none;cursor:pointer}
.car>summary::-webkit-details-marker{display:none}
.car>summary:hover .car-title{text-decoration:underline}
.car-photo{position:relative;display:grid;place-items:center;aspect-ratio:16/10;background:var(--chip);color:var(--muted);overflow:hidden}
.like-note{position:absolute;left:8px;bottom:8px;padding:3px 9px;border-radius:999px;background:rgba(0,0,0,.66);color:#fff;font-size:12px;font-weight:600}
.car-photo img{width:100%;height:100%;object-fit:cover;display:block}
.car-photo.none{aspect-ratio:auto;height:64px}
.car-main{display:flex;flex-direction:column;gap:6px;padding:12px 14px 14px}
.car-title{font-size:16px;font-weight:600}
.car-line{font-size:14px}
.car-state{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-variant-numeric:tabular-nums}
.car-flags{display:flex;flex-wrap:wrap;gap:6px}
.car-opts{display:flex;flex-direction:column;gap:3px;font-size:13px}
.opt{display:flex;gap:6px;align-items:baseline}
.opt-mark{flex:none;width:12px;text-align:center;font-weight:700}
.opt.has .opt-mark{color:var(--good)}
.opt.not_listed{color:var(--warn)}
.opt.unknown{color:var(--muted)}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.car-more .features{columns:2 180px;column-gap:18px;margin:0;padding-left:18px;font-size:13px}
.car-more .features li{break-inside:avoid;padding:1px 0}
.car-stand{font-size:14px;padding:8px 10px;border-radius:8px;background:var(--bg);overflow-wrap:anywhere}
.car-foot{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;justify-content:space-between;font-size:13px}
.via{display:inline-flex;gap:5px;align-items:center;margin-right:10px}
.via b{font-weight:600}
.car-more{padding:0 14px 14px;border-top:1px solid var(--line);font-size:14px}
.car-more h3{font-size:12px;font-weight:600;color:var(--muted);margin:14px 0 6px}
.car-more dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px 14px;margin:12px 0 0}
.car-more dt{font-size:12px;color:var(--muted)}
.car-more dd{margin:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.car-more .list li{padding:8px 0}
.more-cue::after{content:"Details ▾";color:var(--muted)}
.car[open] .more-cue::after{content:"Close ▴"}
details.fold{margin-top:14px}
details.fold>summary{font-size:13px;text-transform:uppercase;letter-spacing:.06em;font-weight:700;color:var(--muted);padding:12px 14px;background:var(--card);border:1px solid var(--line);border-radius:10px}
details.fold[open]>summary{margin-bottom:10px}
details.fold h2:first-of-type{margin-top:16px}
.updated{font-size:13px}
@media (max-width:640px){.hide-sm{display:none}th,td{padding:9px 10px}.facts{grid-template-columns:1fr 1fr}.facts dd{font-size:15px}}
`;

const firstName = name => String(name ?? '').trim().split(/\s+/)[0] || 'the buyer';

const optionList = options => (Array.isArray(options) ? options : typeof options === 'string' ? (() => { try { return JSON.parse(options); } catch { return []; } })() : [])
  .filter(option => typeof option === 'string' && option.trim()).slice(0, 6);

// Mason answers a needs_mason here: one button per option the agent offered, or
// a typed reply, or just Done. The agent reads the answer with `deal-desk-db.mjs answers`.
function needForm(need, back = null) {
  return safe`<form method="post" action="/api/ops" class="answer">
    <input type="hidden" name="resolve" value="${need.id}">${back ? safe`<input type="hidden" name="back" value="${back}">` : ''}
    ${join(optionList(need.options), option => safe`<button type="submit" name="answer" value="${option}" class="primary">${option}</button>`)}
    <input type="text" name="reply" maxlength="1000" placeholder="${optionList(need.options).length ? 'Or type a reply' : 'Reply (optional)'}" aria-label="Reply to the agent">
    <button type="submit">Done</button></form>`;
}

// A number that looks like one of this deal's dealers (dealer-suggestions.js).
// Approve files its texts with Mason under the deal at the next Mac sync.
const phoneText = key => (/^\d{10}$/.test(key) ? `(${key.slice(0, 3)}) ${key.slice(3, 6)}-${key.slice(6)}` : key);
function suggestionItem(item, now, { deal = null, back = null } = {}) {
  const who = [item.contact_name, item.dealer_name].filter(Boolean).join(' · ');
  const buyer = firstName(item.name);
  return safe`<li><div class="main">${deal ? safe`<strong>${deal}</strong>` : ''}
    <p>Is ${who ? safe`<strong>${who}</strong>, ${phoneText(item.phone_key)},` : phoneText(item.phone_key)} a dealer on ${buyer}'s deal?</p>
    <p class="note">${item.reason}</p>
    <p class="muted">${item.source === 'patch' ? 'From your calls and texts in Patch' : 'From your Contacts'} · ${when(item.created_at, now)}</p>
    <form method="post" action="/api/ops" class="answer">
      <input type="hidden" name="suggestion" value="${item.id}">${back ? safe`<input type="hidden" name="back" value="${back}">` : ''}
      <button type="submit" name="decision" value="approve" class="primary">Yes, sync their texts</button>
      <button type="submit" name="decision" value="dismiss">No</button></form></div></li>`;
}

function needsSection(data, summaries, now, picks = []) {
  const items = [
    ...data.needs.map(need => ({ group: 0, at: need.occurred_at, html: safe`<li><div class="main">
      <strong>${dealLink(need.onboarding_id, need.name)}</strong>${need.dealer_name ? safe` <span class="muted">· ${need.dealer_name}</span>` : ''}
      <p>${need.note}</p>
      <p class="muted">${need.actor || 'agent'} · ${when(need.occurred_at, now)}</p>${needForm(need)}</div></li>` })),
    ...data.drafts.map(draft => ({ group: 1, at: draft.created_at, html: safe`<li><div class="main">
      <strong>${dealLink(draft.onboarding_id, draft.name)}</strong> <span class="muted">· ${draft.dealer_name}</span>
      <p>${draft.status === 'failed' ? safe`First email failed to send${draft.last_error ? `: ${draft.last_error}` : ''}` : 'First email is waiting for your approval'}</p>
      <p class="muted">${when(draft.created_at, now)}</p></div>
      <span class="tag ${draft.status === 'failed' ? 'warn' : ''}">${draft.status === 'failed' ? 'Failed' : 'To approve'}</span></li>` })),
    ...data.waiting.map(intake => ({ group: 2, at: intake.created_at, html: safe`<li><div class="main">
      <strong>${intake.name}</strong> <span class="muted">· ${intake.city}</span>
      <p>Paid intake with no car search yet${intake.wants ? `: ${clip(intake.wants, 120)}` : ''}</p>
      <p class="muted">${TIERS[intake.tier_id] ?? intake.tier_id} · ${when(intake.created_at, now)} · <code>${intake.id}</code></p>
      ${closeForm(intake.id, intake.name)}</div>
      <span class="tag">Run /car-search</span></li>` })),
    ...(data.agents ?? []).filter(agent => agent.overdue).map(agent => ({ group: 3, at: agent.last_run, html: safe`<li><div class="main">
      <strong>${agent.actor}</strong>
      <p>Hasn't run since ${absolute(agent.last_run)}; it said it runs every ${agent.expect_minutes} minutes</p>
      <p class="muted">Last run ${when(agent.last_run, now)}</p></div>
      <span class="tag warn">Agent overdue</span></li>` })),
    ...summaries.filter(deal => deal.stale).map(deal => ({ group: 4, at: deal.last_activity, html: safe`<li><div class="main">
      <strong>${dealLink(deal.onboarding_id, deal.name)}</strong> <span class="muted">· ${STAGES[deal.stage]}</span>
      <p>Nothing logged for ${deal.quiet_days} days${deal.car ? ` on the ${deal.car}` : ''}</p>
      <p class="muted">Last activity ${when(deal.last_activity, now)}</p></div>
      <span class="tag warn">Quiet</span></li>` })),
    // With the Deal Tracker on: each standing Buyer Pick.
    ...picks.map(pick => ({ group: 1, at: pick.created_at, html: safe`<li><div class="main">
      <strong>${dealLink(pick.onboarding_id, pick.name)}</strong> <span class="muted">· on the Deal Tracker</span>
      <p>${pick.kind === 'keep_looking' ? 'Asked us to keep looking'
        : `Picked the ${pick.title ?? 'car'} at ${money(pick.otd_cents)} from ${pick.dealer_name}. Confirm the price with the dealer`}</p>
      <p class="muted">${when(pick.created_at, now)}</p></div>
      <span class="tag">Buyer Pick</span></li>` })),
    ...(data.suggestions ?? []).map(item => ({ group: 1, at: item.created_at,
      html: suggestionItem(item, now, { deal: dealLink(item.onboarding_id, item.name) }) }))
  ].sort((a, b) => a.group - b.group || time(a.at) - time(b.at));
  return safe`<h2>Needs you (${items.length})</h2><div class="card">${items.length
    ? safe`<ul class="list">${join(items, item => item.html)}</ul>`
    : raw('<p class="empty">Nothing is waiting on you.</p>')}</div>`;
}

function agentsSection(agents, now) {
  if (!agents?.length) return raw('');
  return safe`<h2>Agents (${agents.length})</h2><div class="card scroll"><table>
    <thead><tr><th>Agent</th><th class="num">Last run</th><th class="num hide-sm">Runs every</th><th class="num">Last logged</th><th class="hide-sm">Last note</th></tr></thead>
    <tbody>${join(agents, agent => safe`<tr>
      <td class="wide"><strong>${agent.actor}</strong>${agent.overdue ? raw(' <span class="tag warn">Overdue</span>') : ''}</td>
      <td class="num">${agent.last_run ? when(agent.last_run, now) : raw('<span class="muted">never</span>')}</td>
      <td class="num hide-sm">${agent.expect_minutes ? `${agent.expect_minutes} min` : '—'}</td>
      <td class="num">${agent.last_logged ? when(agent.last_logged, now) : '—'}</td>
      <td class="hide-sm muted">${clip(agent.note, 120)}</td></tr>`)}</tbody></table></div>`;
}

function dealsTable(rows, now) {
  if (!rows.length) return raw('<div class="card"><p class="empty">No deals.</p></div>');
  return safe`<div class="card scroll"><table>
    <thead><tr><th>Buyer</th><th class="hide-sm">Car</th><th>How it ended</th><th class="num">Price</th><th class="num">Closed</th></tr></thead>
    <tbody>${join(rows, deal => safe`<tr>
      <td class="wide">${dealLink(deal.onboarding_id, deal.name)}<br><span class="muted">${deal.city}</span></td>
      <td class="hide-sm wide">${deal.car ?? '—'}</td>
      <td class="wide">${clip(deal.outcome, 90) || '—'}</td>
      <td class="num">${money(deal.best_cents)}${deal.best_dealer ? safe`<br><span class="muted">${deal.best_dealer}</span>` : ''}</td>
      <td class="num">${when(deal.last_activity, now)}</td></tr>`)}</tbody></table></div>`;
}

const CAR_ICON = raw('<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17v-4l2.2-5A2 2 0 0 1 7 6.8h10a2 2 0 0 1 1.8 1.2L21 13v4"/><path d="M3 13h18M5 17h14"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/></svg>');

// With the Deal Tracker on: each open deal in Quotes in with a Buyer Pick
// standing, its latest pick only. A pick whose dealer was dropped is left out,
// as on the buyer's page, even before the alerts job clears it.
function standingPicks(data, open) {
  if (!data.picks?.length) return [];
  const quoted = new Set(open.filter(deal => deal.stage === 'quoted').map(deal => deal.onboarding_id));
  const dealIds = new Map(data.deals.map(deal => [deal.onboarding_id, deal.id]));
  const events = Map.groupBy(data.events, event => event.onboarding_id);
  const listings = Map.groupBy(data.listings, listing => listing.deal_id);
  const latest = new Map();
  for (const pick of data.picks) {
    if (!quoted.has(pick.onboarding_id)) continue;
    const judged = pickStatus(pick, listings.get(dealIds.get(pick.onboarding_id)) ?? [], events.get(pick.onboarding_id) ?? []);
    if (judged.status !== 'dealer_dropped') latest.set(pick.onboarding_id, pick);
  }
  return [...latest.values()];
}
const PICK_TAGS = Object.freeze({ pick: 'Pick made', keep_looking: 'Wants more options' });

// Closing from the front page: how the deal ended, then one button. It starts on
// "Close as…" and the choice is required, so a slip closes nothing, and it comes
// back to the front page so several finished deals can be closed in a row.
function closeForm(onboardingId, name) {
  return safe`<form method="post" action="/api/ops" class="close-form">
    <input type="hidden" name="edit" value="close"><input type="hidden" name="deal" value="${onboardingId}"><input type="hidden" name="back" value="all">
    <select name="outcome" required aria-label="How ${name}'s deal ended"><option value="">Close as…</option>${join(OUTCOMES, outcome => safe`<option>${outcome}</option>`)}</select>
    <button type="submit">Close</button></form>`;
}

// One tile per open deal. Everything above the Close form is a link to the deal's page.
function dealTiles(rows, now, picked = new Map()) {
  if (!rows.length) return raw('<div class="card"><p class="empty">No open deals.</p></div>');
  return safe`<div class="tiles">${join(rows, deal => safe`<div class="tile${deal.stale ? ' stale' : ''}"><a class="tile-link" href="/api/ops?deal=${deal.onboarding_id}">
    <span class="tile-top"><span class="icon s-${deal.stage}">${CAR_ICON}</span>
      <span class="tile-name"><strong>${deal.name}</strong><span class="muted">${deal.city}</span></span></span>
    <span class="tile-car">${deal.car ?? 'No car picked yet'}${deal.cars > 1 ? safe` <span class="muted">+${deal.cars - 1}</span>` : ''}</span>
    <span class="tile-price">${deal.best_cents != null ? safe`<strong>${money(deal.best_cents)}</strong>${versus(deal.best_cents, deal.target_cents)}`
      : deal.stage === 'confirming' ? raw('<span class="muted">Search not run yet</span>') : safe`<span class="muted">Target ${money(deal.target_cents)}</span>`}</span>
    <span class="tile-foot"><span class="tag ${deal.stage === 'agreed' ? 'good' : ''}">${STAGES[deal.stage]}</span>${deal.stale ? safe` <span class="tag warn">Quiet ${deal.quiet_days}d</span>` : ''}${picked.has(deal.onboarding_id) ? safe` <span class="tag">${PICK_TAGS[picked.get(deal.onboarding_id)]}</span>` : ''}
      <span class="muted">${when(deal.last_activity, now)}</span></span></a>
    ${closeForm(deal.onboarding_id, deal.name)}</div>`)}</div>`;
}

const dayKey = value => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date(value));
function dayLabel(value, now) {
  const key = dayKey(value);
  if (key === dayKey(now)) return 'Today';
  if (key === dayKey(now - 86400000)) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(value));
}
const plural = (count, label) => (count > 1 ? `${count} × ${label}` : label);

// The last week, one line per deal per day: what kinds of thing happened and
// the best price seen. Notes stay on the deal's own page.
export function groupActivity(events, now = Date.now()) {
  const days = new Map();
  for (const event of events) {
    const label = dayLabel(event.occurred_at, now);
    const deals = days.get(label) ?? new Map();
    const line = deals.get(event.onboarding_id) ?? { onboarding_id: event.onboarding_id, name: event.name, kinds: new Map(), dealers: new Set(), best: null, last: event.occurred_at };
    line.kinds.set(event.kind, (line.kinds.get(event.kind) ?? 0) + 1);
    if (event.dealer_name) line.dealers.add(event.dealer_name);
    if (['quote', 'agreed'].includes(event.kind) && event.otd_cents != null) line.best = Math.min(line.best ?? Infinity, event.otd_cents);
    if (time(event.occurred_at) > time(line.last)) line.last = event.occurred_at;
    deals.set(event.onboarding_id, line);
    days.set(label, deals);
  }
  return [...days].map(([label, deals]) => ({ label, lines: [...deals.values()] }));
}

const kindTone = kind => (kind === 'needs_mason' ? 'warn' : ['agreed', 'closed'].includes(kind) ? 'good' : '');

function activitySection(events, now) {
  const days = groupActivity(events, now);
  if (!days.length) return raw('<div class="card"><p class="empty">Nothing happened in the last 7 days.</p></div>');
  return safe`<div class="card">${join(days, day => safe`<h3 class="day">${day.label}</h3><ul class="list compact">${join(day.lines, line => {
    const dealers = [...line.dealers];
    return safe`<li><div class="main"><strong>${dealLink(line.onboarding_id, line.name)}</strong>
      ${join([...line.kinds], ([kind, count]) => safe` <span class="tag ${kindTone(kind)}">${plural(count, KIND_LABELS[kind] ?? kind)}</span>`)}
      ${line.best != null ? safe` · <strong>${money(line.best)}</strong>` : ''}${dealers.length ? safe` <span class="muted hide-sm">· ${clip(dealers.join(', '), 70)}</span>` : ''}</div>
      <span class="muted nowrap">${when(line.last, now)}</span></li>`;
  })}</ul>`)}</div>`;
}

// A note on one line; the rest opens under "more".
function shortNote(text, max = 140) {
  if (!text) return '';
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return safe`<p class="note">${flat}</p>`;
  return safe`<details class="note"><summary>${clip(flat, max)}</summary><p>${text}</p></details>`;
}

function eventLine(event, now, { answer = null, form = null } = {}) {
  return safe`<li><div class="main">
    <span class="tag ${kindTone(event.kind)}">${KIND_LABELS[event.kind] ?? event.kind}</span>${event.dealer_name || event.car_title ? safe` <span class="muted">${event.dealer_name || event.car_title}</span>` : ''}${event.otd_cents != null ? safe` · <strong>${money(event.otd_cents)}</strong>` : ''}
    ${shortNote(event.note)}${answer ? safe`<p class="note"><span class="tag good">Answered</span> ${answer.answer ? clip(answer.answer, 200) : 'Done'}</p>` : ''}${form ?? ''}</div>
    <span class="muted nowrap">${event.actor ? `${event.actor} · ` : ''}${when(event.occurred_at, now)}</span></li>`;
}

export function renderDashboard(data, now = Date.now()) {
  const summaries = summarizeDeals(data, now);
  const open = summaries.filter(deal => !deal.closed);
  const recentClosed = summaries.filter(deal => deal.closed && now - time(deal.last_activity) < 30 * 86400000);
  const order = { agreed: 0, quoted: 1, emailing: 2, shortlisted: 3, confirming: 4 };
  open.sort((a, b) => order[a.stage] - order[b.stage] || time(b.last_activity) - time(a.last_activity));
  const picks = standingPicks(data, open);
  const needCount = data.needs.length + data.drafts.length + data.waiting.length + open.filter(deal => deal.stale).length
    + (data.agents ?? []).filter(agent => agent.overdue).length + picks.length;
  const picked = new Map(picks.map(pick => [pick.onboarding_id, pick.kind]));
  const body = safe`
<header><h1>Deals</h1><div class="header-meta"><span class="muted">Updated ${absolute(now)} CT · refreshes every 2 minutes</span><form method="post" action="/api/ops"><input type="hidden" name="auth" value="logout"><button type="submit">Sign out</button></form></div></header>
<div class="stats">
  <div class="stat"><b>${needCount}</b><span class="muted">Need you</span></div>
  <div class="stat"><b>${open.length}</b><span class="muted">Open deals</span></div>
  <div class="stat"><b>${open.filter(deal => deal.stage === 'agreed').length}</b><span class="muted">Price agreed</span></div>
  <div class="stat"><b>${recentClosed.length}</b><span class="muted">Closed, last 30 days</span></div>
  <div class="stat"><b>${data.leads.length}</b><span class="muted">Leads, last 14 days</span></div>
</div>
<h2>Open deals (${open.length})</h2>
${dealTiles(open, now, picked)}
${recentClosed.length ? safe`<details><summary>Closed in the last 30 days (${recentClosed.length})</summary>${dealsTable(recentClosed, now)}</details>` : ''}
${needsSection(data, open, now, picks)}
${agentsSection(data.agents, now)}
<h2>Last 7 days</h2>
${activitySection(data.activity, now)}
<h2>Website leads, last 14 days (${data.leads.length})</h2>
<div class="card">${data.leads.length ? safe`<ul class="list">${join(data.leads, lead => safe`<li><div class="main">
  <strong>${lead.name}</strong>${lead.vehicle ? safe` <span class="muted">· ${clip(lead.vehicle, 80)}</span>` : ''}
  ${lead.message ? safe`<p>${clip(lead.message, 220)}</p>` : ''}
  <p class="muted">${lead.source_page}</p></div><span class="muted nowrap">${when(lead.created_at, now)}</span></li>`)}</ul>` : raw('<p class="empty">No leads in the last 14 days.</p>')}</div>`;
  return page('Deals · ops', String(body));
}

// Mason's controls on a deal's page. Each form adds one deal_events row (editDeal).
function editPanel(deal, summary, listings) {
  const hidden = edit => safe`<input type="hidden" name="edit" value="${edit}"><input type="hidden" name="deal" value="${deal.onboarding_id}">`;
  const dealerNames = [...new Set([...summary.live_dealers, ...listings.map(item => item.dealer_name).filter(Boolean)])];
  if (summary.closed) {
    return safe`<div class="card edit"><form method="post" action="/api/ops" class="row">${hidden('reopen')}
      <span><span class="tag good">Closed</span> ${summary.outcome ?? ''}</span><button type="submit">Reopen deal</button></form></div>`;
  }
  return safe`<div class="card edit">
  <form method="post" action="/api/ops" class="row">${hidden('close')}
    <label>Close deal <select name="outcome">${join(OUTCOMES, outcome => safe`<option>${outcome}</option>`)}</select></label>
    <input type="text" name="note" maxlength="300" placeholder="Details (optional)" aria-label="Closing details">
    <button type="submit" class="primary">Close deal</button></form>
  <form method="post" action="/api/ops" class="row">${hidden('agreed')}
    <label>Price agreed <input type="text" name="dealer" list="dealers-${deal.onboarding_id}" maxlength="200" placeholder="Dealer" required></label>
    <input type="text" name="otd" inputmode="decimal" placeholder="Out-the-door $" aria-label="Out-the-door price" required class="money">
    ${listings.length ? safe`<select name="vin" aria-label="Car"><option value="">Car (optional)</option>${join(listings.filter(item => item.vin), item => safe`<option value="${item.vin}">${clip(item.title, 40)}</option>`)}</select>` : ''}
    <button type="submit">Save</button></form>
  ${summary.live_dealers.length ? safe`<form method="post" action="/api/ops" class="row">${hidden('drop')}
    <label>Drop dealer <select name="dealer">${join(summary.live_dealers, name => safe`<option>${name}</option>`)}</select></label>
    <button type="submit">Drop</button></form>` : ''}
  <form method="post" action="/api/ops" class="row">${hidden('note')}
    <label class="grow">Note <input type="text" name="note" maxlength="1000" placeholder="Add a note to the log" required></label>
    <button type="submit">Add</button></form>
  <datalist id="dealers-${deal.onboarding_id}">${join(dealerNames, name => safe`<option value="${name}">`)}</datalist></div>`;
}

// Chicago clock time, with the date when it isn't today.
function clock(value, now) {
  const options = dayKey(value) === dayKey(now) ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
  return new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, ...options }).format(new Date(value));
}

const EMAIL_ATTEMPTS = 8;
function emailState(update, link, now) {
  if (update.emailed_at) return `Email sent ${clock(update.emailed_at, now)}`;
  if (update.email_attempts >= EMAIL_ATTEMPTS) return `Email failed ${EMAIL_ATTEMPTS} times; not retrying`;
  if (update.email_attempts > 0) return 'Email failed, will retry';
  if (link.revoked_at) return 'Email held while the link is revoked';
  const minutes = Math.ceil((time(update.email_after) - now) / 60000);
  return minutes > 0 ? `Email leaves in about ${minutes} min` : 'Email leaves on the next run';
}

// Mason's Deal Tracker controls (plan, "Ops dashboard panel"): the buyer's link,
// a box to post a Buyer Update, agents' drafts, posted updates to take back, the
// buyer's picks and documents. Before Quotes in, an update that names a
// shortlisted dealer is flagged (adr/0003).
function trackerPanel(deal, summary, tracker, listings, events, now) {
  const { link, updates, url, picks = [], documents = [] } = tracker;
  if (!link) return raw('<div class="card"><p class="empty">This deal opened before the Deal Tracker, so the buyer has no link.</p></div>');
  const hidden = (action = null) => safe`${action ? safe`<input type="hidden" name="tracker" value="${action}">` : ''}<input type="hidden" name="deal" value="${deal.onboarding_id}">`;
  const names = summary.closed || ['quoted', 'agreed'].includes(summary.stage) ? [] : namedDealers(listings, events);
  const warning = body => {
    const named = dealerNameWarning(body, names);
    return named.length ? safe`<p class="warn-line">Names ${named.join(', ')}, which the buyer can't see yet</p>` : '';
  };
  const who = update => (update.actor === 'mason' ? 'You' : `${update.actor}, on your say`);
  const drafts = updates.filter(update => update.status === 'draft');
  const posted = updates.filter(update => update.status === 'posted').sort((a, b) => time(b.posted_at) - time(a.posted_at) || Number(b.id) - Number(a.id));
  const opened = link.first_opened_at
    ? safe`Opened first ${when(link.first_opened_at, now)}, last ${when(link.last_opened_at, now)}`
    : 'Not opened yet';
  return safe`<div class="card edit">
  <div class="row"><label class="grow">Buyer's link <input type="text" class="link" readonly value="${url ?? ''}" aria-label="The buyer's Deal Tracker link"></label>
    <p class="muted">${link.revoked_at ? safe`<span class="tag warn">Revoked</span> ${when(link.revoked_at, now)} · ` : ''}${opened}</p></div>
  <form method="post" action="/api/ops" class="row">${hidden(link.revoked_at ? 'restore' : 'revoke')}
    <button type="submit">${link.revoked_at ? 'Restore link' : 'Revoke link'}</button>
    <span class="muted">${link.revoked_at ? 'The same link works again.' : 'The buyer sees a “link isn’t active” page until you restore it.'}</span></form>
  <form method="post" action="/api/ops" class="row">${hidden('reissue')}<input type="hidden" name="version" value="${link.version}">
    <button type="submit">Reissue link</button><span class="muted">Reissue kills the current link. Send the buyer the new one.</span></form>
  <form method="post" action="/api/ops" class="row">${hidden('post')}
    <label class="block">Post a Buyer Update <textarea name="body" maxlength="${MAX_UPDATE_LENGTH}" rows="5" required></textarea></label>
    <label class="check"><input type="checkbox" name="ready_for_pick" value="1"> Ready for your call</label>
    <button type="submit" class="primary">Post</button>
    <p class="muted">The buyer's email leaves about five minutes after you post, unless you take it back.</p>
    <p class="muted">Ready for your call opens the buyer's pick: a button on each car with a best price so far, and “None of these, keep looking”.</p></form>
</div>
${drafts.length ? safe`<h2>Drafts to approve (${drafts.length})</h2><div class="card"><ul class="list">${join(drafts, update => safe`<li><div class="main">
  <p class="update-body">${update.body}</p>${warning(update.body)}
  <p class="muted">Draft by ${update.actor} · ${when(update.created_at, now)}${update.ready_for_pick ? ' · Ready for your call' : ''}</p></div>
  <form method="post" action="/api/ops" class="answer">${hidden()}<input type="hidden" name="update" value="${update.id}">
    <button type="submit" name="tracker" value="approve" class="primary">Approve</button><button type="submit" name="tracker" value="discard">Discard</button></form></li>`)}</ul></div>` : ''}
<h2>Posted updates (${posted.length})</h2>
<div class="card">${posted.length ? safe`<ul class="list">${join(posted, update => safe`<li><div class="main">
  <p class="update-body">${update.body}</p>${warning(update.body)}
  <p class="muted">${who(update)} · ${when(update.posted_at, now)} · ${emailState(update, link, now)}${update.ready_for_pick ? ' · Ready for your call' : ''}</p></div>
  <form method="post" action="/api/ops" class="answer">${hidden('retract')}<input type="hidden" name="update" value="${update.id}">
    <button type="submit">Take back</button></form></li>`)}</ul>` : raw('<p class="empty">No updates posted yet.</p>')}</div>
${pickList(picks, listings, events, hidden, now)}
${documentList(documents, now)}`;
}

const fileSize = bytes => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// The buyer's documents, newest first, each with a download through this page's
// sign-in (GET /api/ops?document=<id>). A deleted file keeps its row and says when.
function documentList(documents, now) {
  return safe`<h2>Buyer Documents (${documents.length})</h2>
<div class="card">${documents.length ? safe`<ul class="list">${join(documents, doc => safe`<li><div class="main">
  <p><strong>${DOC_LABELS[doc.doc_type] ?? doc.doc_type}</strong> <span class="muted">· ${fileSize(Number(doc.bytes))} · ${when(doc.created_at, now)}</span></p></div>
  ${doc.deleted_at ? safe`<span class="muted nowrap">Deleted ${absolute(doc.deleted_at)}</span>` : safe`<a class="nowrap" href="/api/ops?document=${Number(doc.id)}">Download</a>`}</li>`)}</ul>`
    : raw('<p class="empty">No documents from the buyer yet.</p>')}</div>`;
}

// The buyer's picks, newest first: standing ones with what was picked and a
// Clear button, then past ones, muted, with who cleared them. A standing pick
// is judged against the log as the buyer's page judges it (pickStatus).
function pickList(picks, listings, events, hidden, now) {
  const title = vin => listings.find(item => String(item.vin ?? '').trim().toUpperCase() === String(vin ?? '').trim().toUpperCase())?.title ?? 'A car not on the shortlist';
  const what = pick => (pick.kind === 'keep_looking' ? 'Asked us to keep looking'
    : safe`<strong>${title(pick.vin)}</strong> <span class="muted">· VIN ${pick.vin}</span><br>${money(pick.otd_cents)} from ${pick.dealer_name}, their best price so far when picked`);
  const standing = picks.filter(pick => !pick.cleared_at);
  const past = picks.filter(pick => pick.cleared_at);
  const warning = pick => {
    const { status, current_cents: current } = pickStatus(pick, listings, events);
    if (status === 'price_moved') return safe`<p class="warn-line">The price has moved since the pick: ${current != null ? `best so far is now ${money(current)}` : 'this car has no best price so far now'}</p>`;
    if (status === 'dealer_dropped') return safe`<p class="warn-line">${pick.dealer_name} was dropped since the pick, so the buyer can pick again. It clears on the next alerts run.</p>`;
    return '';
  };
  return safe`<h2>Buyer Pick (${standing.length})</h2>
<div class="card">${standing.length ? safe`<ul class="list">${join(standing, pick => safe`<li><div class="main">
  <p>${what(pick)}</p>${warning(pick)}
  <p class="muted">${pick.kind === 'keep_looking' ? 'Asked' : 'Picked'} ${when(pick.created_at, now)} · not agreed until you confirm it with the dealer</p></div>
  <form method="post" action="/api/ops" class="answer">${hidden('clear_pick')}<input type="hidden" name="pick" value="${pick.id}">
    <button type="submit">Clear</button></form></li>`)}</ul>` : raw('<p class="empty">No pick standing. Post an update with “Ready for your call” to open one.</p>')}
${past.length ? safe`<ul class="list compact">${join(past, pick => safe`<li class="muted"><div class="main"><p>${what(pick)}</p>
  <p>${pick.kind === 'keep_looking' ? 'Asked' : 'Picked'} ${when(pick.created_at, now)} · cleared ${pick.cleared_by === 'mason' ? 'by you' : 'when the dealer was dropped'} ${when(pick.cleared_at, now)}</p></div></li>`)}</ul>` : ''}</div>`;
}

const WHO = Object.freeze({ claude: 'Claude', mason: 'you' });
// Under a line a wants change made different: when, who, and what it said before.
const changedMark = (changed, now) => (changed
  ? safe`<span class="was">Changed ${when(changed.at, now)}${changed.actor ? ` by ${WHO[changed.actor] ?? changed.actor}` : ''} · was ${changed.was ? `“${changed.was}”` : 'blank'}</span>`
  : '');

// What the buyer asked for, at the top of their deal's page: the short answers
// as facts, their colors as swatches (a red X over one they ruled out) with the
// answer as written under them, then the longer answers, dealbreakers first.
// A line changed since the intake (a wants change, db/017) says so under it.
// tellClaude: the Tell Claude box is on, so the footnote points to it.
function wantsSection(deal, wants, buyerTexts, now, { tellClaude = false } = {}) {
  const { facts, colors, notes } = wants;
  const changes = [...facts, ...notes, colors ?? {}].filter(line => line.changed).length;
  const chip = (color, extra = '') => safe`<span class="sw${extra}"><span class="chip" style="background:${color.hex}"></span>${extra ? `No ${color.name.toLowerCase()}` : color.name}</span>`;
  const swatches = colors && (colors.any || colors.wanted.length || colors.avoided.length || colors.interior.length)
    ? safe`<div class="swatches" role="img" aria-label="${[
      colors.wanted.length ? `Wants ${colors.wanted.map(color => color.name).join(', ')}` : colors.any || colors.avoided.length ? 'Open to any color' : '',
      colors.avoided.length ? `ruled out ${colors.avoided.map(color => color.name).join(', ')}` : '',
      colors.interior.length ? `interior ${colors.interior.map(color => color.name).join(', ')}` : ''].filter(Boolean).join('; ')}">
      ${!colors.wanted.length && (colors.any || colors.avoided.length) ? raw('<span class="sw"><span class="chip any"></span>Any color</span>') : ''}${join(colors.wanted, color => chip(color))}${join(colors.avoided, color => chip(color, ' no'))}${colors.interior.length ? safe`<span class="sw sep">Interior</span>${join(colors.interior, color => chip(color))}` : ''}</div>`
    : '';
  const dealbreakers = notes.find(note => note.label === 'Dealbreakers');
  const texted = buyerTexts?.last_synced_at
    ? safe` Buyer Texts synced ${when(buyerTexts.last_synced_at, now)}${buyerTexts.last_from_buyer ? safe`; they last texted ${when(buyerTexts.last_from_buyer, now)}` : ''}.${buyerTexts.messages?.length ? raw(' <a href="#texts">Read their texts</a>') : ''}`
    : '';
  const colorLine = !colors ? '' : colors.changed
    ? safe`<p class="muted">${colors.text ? safe`Now: “${colors.text}”` : 'No color answer now'}${changedMark(colors.changed, now)}</p>`
    : safe`<p class="muted">They wrote: “${colors.text}”</p>`;
  const since = changes
    ? safe`From their intake on ${absolute(deal.intake_at ?? deal.created_at)}, with ${changes === 1 ? 'one line' : `${changes} lines`} changed since (marked).`
    : safe`From their intake on ${absolute(deal.intake_at ?? deal.created_at)}.`;
  return safe`<h2>What they want</h2>
<div class="card wants">
  ${facts.length ? safe`<dl class="facts">${join(facts, fact => safe`<div><dt>${fact.label}</dt><dd>${fact.value || '—'}${changedMark(fact.changed, now)}</dd></div>`)}</dl>` : raw('<p class="muted">The intake has no search answers.</p>')}
  ${colors ? safe`<div class="wants-block"><h3>Colors</h3>${swatches}${colorLine}</div>` : ''}
  ${dealbreakers ? safe`<div class="wants-block${dealbreakers.value ? ' avoid' : ''}"><h3>Dealbreakers</h3><p>${dealbreakers.value || '—'}</p>${changedMark(dealbreakers.changed, now)}</div>` : ''}
  ${join(notes.filter(note => note !== dealbreakers), note => safe`<div class="wants-block"><h3>${note.label}</h3><p>${note.value || '—'}</p>${changedMark(note.changed, now)}</div>`)}
  <p class="muted wants-block">${since} ${tellClaude ? raw('When they change something by text or email, <a href="#claude">tell Claude</a>.') : 'Anything they\'ve changed since by text or email isn\'t in these answers.'}${texted}</p>
</div>`;
}

const REQUEST_TAGS = Object.freeze({
  done: ['good', 'Done'], not_done: ['warn', 'Couldn\'t'], running: ['', 'Working'], stuck: ['warn', 'No answer yet'],
  not_started: ['warn', 'Didn\'t start'], expired: ['', 'No answer']
});
const REQUESTS_SHOWN = 3;

// Tell Claude (docs/implementation-operations.md; db/017): a box for what
// changed, sent to Mason's cloud scheduled task, and the deal's requests with
// where each stands and Claude's answer. claude.error: set up wrong, so the
// box is left off and the page says why.
function claudeSection(deal, claude, now) {
  if (!claude) return '';
  if (claude.error) return safe`<h2 id="claude">Tell Claude</h2><div class="card"><p class="empty">Tell Claude is set up wrong: ${claude.error}.</p></div>`;
  const retry = request => safe`<form method="post" action="/api/ops" class="inline"><input type="hidden" name="claude" value="retry">
    <input type="hidden" name="deal" value="${deal.onboarding_id}"><input type="hidden" name="request" value="${request.id}"><button type="submit">Try again</button></form>`;
  const line = request => {
    const state = requestState(request, now);
    const [tone, tag] = REQUEST_TAGS[state];
    const run = request.session_url ? safe` <a href="${request.session_url}" target="_blank" rel="noopener noreferrer">${state === 'running' ? 'Watch the run' : 'Open the run'}</a>` : '';
    const detail = {
      done: safe`${request.answer}${run}`,
      not_done: safe`${request.answer}${run}`,
      running: safe`Started ${when(request.started_at, now)}. Refresh to see its answer.${run}`,
      stuck: safe`No answer ${STUCK_MINUTES}+ minutes after it started. It may be waiting for your OK in the run.${run}`,
      not_started: request.start_error ? safe`The task didn't start: ${request.start_error}` : raw('Starting…'),
      expired: raw('Claude never answered. Send it again if it still matters.')
    }[state];
    return safe`<li><div class="main"><p class="said">“${request.body}”</p><p class="note"><span class="tag ${tone}">${tag}</span> ${detail}</p>
      ${['stuck', 'not_started'].includes(state) ? retry(request) : ''}</div><span class="muted nowrap">${when(request.created_at, now)}</span></li>`;
  };
  const shown = claude.requests.slice(0, REQUESTS_SHOWN);
  const earlier = claude.requests.slice(REQUESTS_SHOWN);
  return safe`<h2 id="claude">Tell Claude</h2>
<div class="card edit claude"><form method="post" action="/api/ops" class="row">
  <input type="hidden" name="claude" value="ask"><input type="hidden" name="deal" value="${deal.onboarding_id}">
  <label class="block">What changed? Claude updates what they want above, or adds a note to the log.
    <textarea name="words" maxlength="1000" required placeholder="She's fine with gray or blue now, still no white."></textarea></label>
  <button type="submit" class="primary">Send to Claude</button><span class="muted">It runs on your Claude plan and takes a minute or two. Refresh to see its answer.</span>
</form></div>
${shown.length ? safe`<div class="card requests"><ul class="list compact">${join(shown, line)}</ul>
  ${earlier.length ? safe`<details><summary>Earlier requests (${earlier.length})</summary><ul class="list compact">${join(earlier, line)}</ul></details>` : ''}</div>` : ''}`;
}

// Mason's texts with the buyer (Buyer Texts, adr/0004), newest first: the
// latest few, the rest folded under "Earlier texts". Copied from his Mac, so
// it says when the Mac last synced. Photos and files stay on the Mac; only
// their names came across. A text from a group chat with the buyer says who sent
// it and who else is in the group (adr/0007). Shown only with the Deal Tracker on (db/014).
function buyerTextsSection(deal, buyerTexts, closed, now) {
  const first = firstName(deal.name);
  const messages = buyerTexts?.messages ?? [];
  if (!messages.length && closed) return '';
  const line = text => {
    const files = (Array.isArray(text.attachments) ? text.attachments : []).map(file => file?.name || file?.mime || 'a file');
    const from = textFrom(text);
    return safe`<li${from === 'mason' ? raw(' class="mine"') : ''}><div class="main"><strong>${from === 'buyer' ? first : from === 'other' ? text.sender : 'You'}</strong>${text.group_name ? safe` <span class="muted">· group with ${text.group_name}</span>` : ''}${text.edited && !text.unsent ? raw(' <span class="muted">· edited</span>') : ''}
    ${text.unsent ? raw('<p class="said muted">[unsent]</p>') : String(text.body ?? '').trim() ? safe`<p class="said">${clip(String(text.body).trim(), 2000)}</p>` : ''}
    ${files.length ? safe`<p class="note">On your Mac: ${files.join(', ')}</p>` : ''}</div><span class="muted nowrap">${when(text.sent_at, now)}</span></li>`;
  };
  const shown = messages.slice(0, BUYER_TEXTS_SHOWN);
  const earlier = messages.slice(BUYER_TEXTS_SHOWN);
  const count = messages.length >= BUYER_TEXTS_LOADED ? `latest ${messages.length}` : messages.length;
  const sync = buyerTexts?.last_synced_at
    ? safe`Synced from your Mac ${when(buyerTexts.last_synced_at, now)}. Anything newer, or from a number or email not on their intake, isn't here.`
    : raw('Your Mac hasn\'t synced texts for this deal yet. They come from the number and email on the intake, every 10 minutes while the Mac is awake.');
  return safe`<h2 id="texts">Texts with ${first}${messages.length ? ` (${count})` : ''}</h2>
<div class="card texts">
  ${messages.length ? safe`<ul class="list compact">${join(shown, line)}</ul>` : raw('<p class="empty">No texts with them yet.</p>')}
  ${earlier.length ? safe`<details><summary>Earlier texts (${earlier.length})</summary><ul class="list compact">${join(earlier, line)}</ul></details>` : ''}
  <p class="muted sync">${sync}</p>
</div>`;
}

const countOf = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const STATE_TONES = Object.freeze({ agreed: 'good', quoted: 'good', replied: '', waiting: '', to_approve: 'warn', not_contacted: '', dropped: '', not_wanted: '' });
const STATE_ORDER = Object.freeze(['agreed', 'quoted', 'replied', 'waiting', 'to_approve', 'not_contacted', 'dropped', 'not_wanted']);
const webUrl = value => (/^https?:\/\//i.test(String(value ?? '')) ? String(value) : null);

// Where a car or dealer stands, in one line: the newest logged event or text.
function standLine(latest, now) {
  if (!latest) return raw('<span class="muted">Nothing logged with this dealer yet.</span>');
  const flat = clip(String(latest.text ?? '').replace(/\s+/g, ' ').trim(), 170);
  const lead = latest.type === 'text' ? (latest.from_dealer ? 'Dealer texted' : 'You texted')
    : `${KIND_LABELS[latest.kind] ?? latest.kind}${latest.otd_cents != null ? ` ${money(latest.otd_cents)}` : ''}`;
  return safe`<strong>${lead}</strong>${flat ? safe`: ${flat}` : ''} <span class="muted nowrap">· ${when(latest.at, now)}</span>`;
}

// logged: something is in the log for this dealer, though not how it was said.
const channelLine = (channels, now, logged = false) => (channels.length
  ? join(channels, channel => safe`<span class="via"><b>${channel.via}</b> <span class="muted">${when(channel.last, now)}</span></span>`)
  : raw(`<span class="muted">${logged ? 'Channel not logged' : 'No contact yet'}</span>`));

// What opens under a card: the dealer's history on this car and their latest texts.
function carHistory(entry, now) {
  const shown = entry.history.slice(0, 12);
  return safe`${shown.length ? safe`<h3>History with this dealer (${entry.history.length})</h3><ul class="list compact">${join(shown, event => eventLine(event, now))}</ul>
    ${entry.history.length > shown.length ? raw('<p class="muted">The rest is in the log below.</p>') : ''}` : ''}
  ${entry.texts.length ? safe`<h3>Latest texts</h3><ul class="list compact">${join(entry.texts, text => safe`<li><div class="main"><strong>${text.from_dealer ? 'Dealer' : 'You'}</strong>
    <p class="note">${text.unsent ? '[unsent]' : clip(String(text.body ?? '').replace(/\s+/g, ' ').trim(), 320)}</p></div><span class="muted nowrap">${when(text.sent_at, now)}</span></li>`)}</ul>` : ''}`;
}

// The options the buyer asked for, one row each against this car's options on
// file: ✓ it has it, ✕ not among its options, ? nothing on file to tell. Then
// anything they asked for that names no known option, to check by hand.
// Nothing when they asked for no options.
const OPTION_MARKS = {
  has: ['✓', 'On file for this car'],
  not_listed: ['✕', 'Not among this car’s options on file: confirm with the dealer, or ask the buyer if it works without'],
  unknown: ['?', 'No options on file for this car']
};
function optionLines({ options, unchecked, on_file: onFile }) {
  if (!options.length && !unchecked.length) return '';
  return safe`<span class="car-opts">${join(options, option => {
    const [mark, meaning] = OPTION_MARKS[option.state];
    return safe`<span class="opt ${option.state}" title="${meaning}"><span class="opt-mark" aria-hidden="true">${mark}</span><span>${option.label}<span class="visually-hidden"> (${meaning})</span></span></span>`;
  })}${options.length && !onFile && options.some(option => option.state === 'unknown') ? raw('<span class="opt unknown"><span class="opt-mark"></span><span>No options on file for this car</span></span>') : ''}${unchecked.length ? safe`<span class="opt unknown"><span class="opt-mark" aria-hidden="true">?</span><span>Check by hand: ${unchecked.join(', ')}</span></span>` : ''}</span>`;
}

// One card per car on the shortlist, cars in play first: photo, the car, its
// dealer, where it stands, how Mason is talking to the dealer, and a link to
// the dealer's own page. Opening a card shows its prices, details and history.
// like: for a car with no photos, the car whose photo stands in for it (lookalikes).
function carCard(deal, car, wants, now, like = null) {
  const color = carColor(car.color);
  const flags = carFlags(car, wants);
  const link = webUrl(car.listing_url);
  const hasPhoto = photoList(car.photo_urls).length > 0;
  const photo = hasPhoto ? safe`<span class="car-photo"><img src="/api/ops?deal=${deal.onboarding_id}&amp;photo=${Number(car.rank)}.0" alt="" loading="lazy" decoding="async"></span>`
    : like ? safe`<span class="car-photo"><img src="/api/ops?deal=${deal.onboarding_id}&amp;photo=${Number(like.rank)}.0" alt="" loading="lazy" decoding="async"><span class="like-note">Similar car · photo of #${like.rank}</span></span>`
    : safe`<span class="car-photo none">${CAR_ICON}</span>`;
  const details = car.details && typeof car.details === 'object' && !Array.isArray(car.details) ? car.details : {};
  const facts = DETAIL_FIELDS.map(([key, label]) => [label, details[key]]).filter(([, value]) => value != null && typeof value !== 'object' && String(value).trim());
  const features = Array.isArray(details.features) ? details.features.filter(item => typeof item === 'string' && item.trim()) : [];
  const phone = String(car.dealer_phone ?? '').trim();
  return safe`<div class="car-wrap"><details class="car s-${car.state}">
  <summary>
    ${photo}
    <span class="car-main">
      <span class="car-title"><span class="muted">#${car.rank}</span> ${car.title}</span>
      <span class="car-line">${color ? safe`<span class="chip sm" style="background:${color.hex}"></span>` : ''}${[car.color, car.mileage != null ? `${Number(car.mileage).toLocaleString('en-US')} mi` : null, car.price_cents != null ? `asking ${money(car.price_cents)}` : null].filter(Boolean).join(' · ') || '—'}</span>
      <span class="car-line muted">${car.dealer_name}${car.dealer_location ? ` · ${car.dealer_location}` : ''}</span>
      <span class="car-state"><span class="tag ${STATE_TONES[car.state]}">${CAR_STATES[car.state]}</span>${car.best_cents != null ? safe` <strong>${money(car.best_cents)}</strong> <span class="muted">out the door</span>` : ''}</span>
      ${car.dropped ? safe`<span class="car-line muted">Dropped ${when(car.dropped.at, now)}${car.dropped.note ? safe`: ${clip(car.dropped.note, 170)}` : ''}</span>` : ''}
      ${flags.length ? safe`<span class="car-flags">${join(flags, flag => safe`<span class="tag ${flag.tone === 'warn' ? 'warn' : ''}">${flag.text}</span>`)}</span>` : ''}
      ${optionLines(carOptions(car, wants))}
      <span class="car-stand">${standLine(car.latest, now)}</span>
      <span class="car-foot"><span>${channelLine(car.channels, now, car.history.length > 0)}</span>${link ? safe`<a href="${link}" rel="noopener noreferrer" target="_blank">Dealer's page ↗</a>` : ''}<span class="more-cue"></span></span>
    </span>
  </summary>
  <div class="car-more">
    <dl><div><dt>Asking</dt><dd>${money(car.price_cents)}</dd></div><div><dt>Estimated total</dt><dd>${money(car.est_otd_cents)}</dd></div>
      <div><dt>Best so far</dt><dd>${money(car.best_cents)}</dd></div><div><dt>Days on lot</dt><dd>${car.days_on_lot ?? '—'}</dd></div>
      ${car.vin ? safe`<div><dt>VIN</dt><dd>${car.vin}</dd></div>` : ''}
      ${phone ? safe`<div><dt>Dealer phone</dt><dd>${phone}</dd></div>` : ''}${join(facts, ([label, value]) => safe`<div><dt>${label}</dt><dd>${clip(String(value), 80)}</dd></div>`)}</dl>
    ${features.length ? safe`<h3>Options on file (${features.length})</h3><ul class="features">${join(features, feature => safe`<li>${feature}</li>`)}</ul>` : ''}
    ${carHistory(car, now)}
  </div>
</details>${carDrop(deal, car)}</div>`;
}

// The corner of a car's card: a small ✕ that asks "Drop this car?" in a popover
// (no script: the page allows none) and adds a car_dropped row, or on a dropped
// car a "Put back" button. Every car has one, with or without a VIN or a photo:
// the row is keyed by carKey.
function carDrop(deal, car) {
  const fields = edit => safe`<input type="hidden" name="edit" value="${edit}"><input type="hidden" name="deal" value="${deal.onboarding_id}"><input type="hidden" name="car" value="${carKey(car)}">`;
  if (car.dropped) {
    return safe`<form method="post" action="/api/ops" class="car-corner">${fields('restore_car')}<button type="submit" class="car-back" title="The buyer wants this car again">Put back</button></form>`;
  }
  const id = `drop-${Number(car.rank)}`;
  return safe`<button type="button" class="car-x" popovertarget="${id}" aria-label="Drop #${car.rank} ${car.title}" title="Buyer doesn’t want this car">✕</button>
<div id="${id}" popover class="drop-pop"><form method="post" action="/api/ops">${fields('drop_car')}
  <p><strong>Drop this car?</strong></p>
  <p>#${car.rank} ${car.title}<br><span class="muted">${car.dealer_name}</span></p>
  <p class="muted">It’s marked as one the buyer doesn’t want, for you and the agents, and leaves the buyer’s page. Its prices stop counting. You can put it back.</p>
  <input type="text" name="note" maxlength="300" placeholder="Why (optional)" aria-label="Why the buyer doesn’t want it">
  <div class="drop-actions"><button type="button" popovertarget="${id}" popovertargetaction="hide">Cancel</button><button type="submit" class="primary">Drop car</button></div>
</form></div>`;
}

// For each car on the shortlist with no photos, the car with photos most like
// it, so its card shows something close rather than a blank (Mason, December 1,
// 2026): the same make and model (the title's first two words after a leading
// year, and the next one too while the last is a word like "Model" or "Grand",
// so a Model 3 never stands in for a Model Y), then the most title words in
// common, the same color, the same year and the nearest rank. Labeled on the
// card as a similar car. Ops page only: the buyer's Deal Tracker shows a car's
// own photos or none. Map of rank → car.
const JOINERS = new Set(['model', 'grand', 'land', 'range', 'rover', 'alfa', 'romeo', 'aston', 'martin']);
export function lookalikes(cars) {
  const words = car => String(car.title ?? '').replace(/\([^)]*\)/g, ' ').toLowerCase().split(/\s+/).filter(Boolean);
  const shape = car => {
    const list = words(car);
    return /^(19|20)\d\d$/.test(list[0] ?? '') ? { year: list[0], name: list.slice(1) } : { year: null, name: list };
  };
  const common = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; };
  const same = (a, b) => Boolean(a) && String(a).trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  const pictured = cars.filter(car => photoList(car.photo_urls).length > 0).map(car => ({ car, ...shape(car) }));
  const found = new Map();
  for (const car of cars) {
    if (photoList(car.photo_urls).length) continue;
    const mine = shape(car);
    let needed = 2;
    while (JOINERS.has(mine.name[needed - 1])) needed++;
    const scored = pictured.map(other => ({ other, words: common(mine.name, other.name) })).filter(entry => entry.words >= needed);
    scored.sort((a, b) => b.words - a.words
      || Number(same(b.other.car.color, car.color)) - Number(same(a.other.car.color, car.color))
      || Number(Boolean(mine.year) && b.other.year === mine.year) - Number(Boolean(mine.year) && a.other.year === mine.year)
      || Math.abs(a.other.car.rank - car.rank) - Math.abs(b.other.car.rank - car.rank) || a.other.car.rank - b.other.car.rank);
    if (scored.length) found.set(Number(car.rank), scored[0].other.car);
  }
  return found;
}

// A dealer in the log with no car on the shortlist: the same card without a car.
function dealerCard(entry, now) {
  return safe`<details class="car s-${entry.state}">
  <summary><span class="car-main">
    <span class="car-title">${entry.dealer_name}</span>
    <span class="car-line muted">No car on the shortlist</span>
    <span class="car-state"><span class="tag ${STATE_TONES[entry.state]}">${CAR_STATES[entry.state]}</span>${entry.best_cents != null ? safe` <strong>${money(entry.best_cents)}</strong> <span class="muted">out the door</span>` : ''}</span>
    <span class="car-stand">${standLine(entry.latest, now)}</span>
    <span class="car-foot"><span>${channelLine(entry.channels, now, entry.history.length > 0)}</span><span class="more-cue"></span></span>
  </span></summary>
  <div class="car-more">${carHistory(entry, now)}</div>
</details>`;
}

function carsSection(deal, board, wants, now) {
  const cars = [...board.cars].sort((a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state) || a.rank - b.rank);
  const contacted = cars.filter(car => !['not_contacted', 'to_approve', 'not_wanted'].includes(car.state)).length;
  const notWanted = cars.filter(car => car.state === 'not_wanted').length;
  const likes = lookalikes(cars);
  return safe`<h2 id="cars">Cars (${cars.length - notWanted})${cars.length ? safe` <span class="muted">· ${contacted} contacted${notWanted ? ` · ${notWanted} not wanted` : ''}</span>` : ''}</h2>
${cars.length ? safe`<div class="cars">${join(cars, car => carCard(deal, car, wants, now, likes.get(Number(car.rank))))}</div>` : raw('<div class="card"><p class="empty">No cars on the shortlist.</p></div>')}
${board.others.length ? safe`<h2>Other dealers in the log (${board.others.length})</h2><div class="cars">${join(board.others, entry => dealerCard(entry, now))}</div>` : ''}
${board.loose.length ? safe`<h2>Dealer Texts not tied to a car (${board.loose.length})</h2><div class="card"><ul class="list">${join(board.loose, thread => safe`<li><div class="main">
  <strong>${thread.contact_name ?? 'Unnamed contact'}</strong> <span class="muted">· ${countOf(thread.count, 'text')}</span>
  ${thread.last ? safe`<p class="note"><strong>${thread.last.from_dealer ? 'Dealer' : 'You'}</strong>: ${clip(String(thread.last.text ?? '').replace(/\s+/g, ' ').trim(), 200)}</p>` : ''}
  <p class="muted">A thread joins a dealer's card once one of its texts is logged, or its number is on the deal's dealer list.</p></div>
  <span class="muted nowrap">${thread.last ? when(thread.last.at, now) : safe`synced ${when(thread.last_synced_at, now)}`}</span></li>`)}</ul></div>` : ''}`;
}

// What on this deal is waiting on Mason, under what the buyer wants and above the cars:
// the agents' open questions (not one asked before the deal's latest close),
// first emails to approve, Buyer Update drafts, a standing Buyer Pick and dealer
// numbers to confirm.
function dealNeeds(detail, summary, events, answers, now) {
  const { deal, drafts, tracker } = detail;
  const suggestions = detail.suggestions ?? [];
  const lastClose = summary.closed ? Math.max(0, ...events.filter(event => event.kind === 'closed').map(event => Number(event.id))) : 0;
  const open = events.filter(event => event.kind === 'needs_mason' && !answers.has(String(event.id)) && Number(event.id) > lastClose);
  const toApprove = summary.closed ? [] : drafts.filter(draft => ['pending', 'failed'].includes(draft.status));
  const updateDrafts = tracker?.updates.filter(update => update.status === 'draft') ?? [];
  const standing = summary.closed ? [] : tracker?.picks.filter(pick => !pick.cleared_at) ?? [];
  const count = open.length + (toApprove.length ? 1 : 0) + (updateDrafts.length ? 1 : 0) + (standing.length ? 1 : 0) + suggestions.length;
  if (!count) return { html: '', trackerOpen: false };
  const html = safe`<h2>Needs you (${count})</h2><div class="card"><ul class="list">
  ${join([...open].reverse(), need => safe`<li><div class="main">${need.dealer_name ? safe`<span class="muted">${need.dealer_name}</span>` : ''}
    <p>${need.note}</p><p class="muted">${need.actor || 'agent'} · ${when(need.occurred_at, now)}</p>${needForm(need, deal.onboarding_id)}</div></li>`)}
  ${toApprove.length ? safe`<li><div class="main"><p>${countOf(toApprove.length, 'first email')} waiting for your approval: ${toApprove.map(draft => draft.dealer_name).join(', ')}</p></div><span class="tag">To approve</span></li>` : ''}
  ${updateDrafts.length ? safe`<li><div class="main"><p>${countOf(updateDrafts.length, 'Buyer Update draft')} to approve. <a href="#tracker">Open the Deal Tracker panel</a></p></div><span class="tag">To approve</span></li>` : ''}
  ${standing.length ? safe`<li><div class="main"><p>The buyer ${standing[0].kind === 'keep_looking' ? 'asked us to keep looking' : 'made a pick'}. <a href="#tracker">Open the Deal Tracker panel</a></p></div><span class="tag">Buyer Pick</span></li>` : ''}
  ${join(suggestions, item => suggestionItem(item, now, { back: deal.onboarding_id }))}
  </ul></div>`;
  return { html, trackerOpen: updateDrafts.length > 0 || standing.length > 0 };
}

const fold = (title, content, { open = false, id = null } = {}) => safe`<details class="fold"${id ? safe` id="${id}"` : ''}${open ? raw(' open') : ''}><summary>${title}</summary>${content}</details>`;

// A deal's page: what the buyer wants, what needs Mason, his texts with the
// buyer, then a card per car with where it stands, then everything else folded away (docs/implementation-operations.md, "Ops
// dashboard"). It doesn't refresh itself, so an open card or a half-typed
// update isn't lost.
export function renderDeal(detail, now = Date.now()) {
  const { deal, listings, events, drafts } = detail;
  const oldestFirst = [...events].reverse();
  const summary = summarizeDeal(deal, oldestFirst, listings, now);
  const best = bestPrices(listings, oldestFirst);
  const answers = new Map(events.filter(event => event.resolves_event_id).map(event => [String(event.resolves_event_id), event]));
  const shown = events.filter(event => event.kind !== 'resolved');
  const days = Map.groupBy(shown, event => dayLabel(event.occurred_at, now));
  const wants = buyerWants(deal, events);
  const board = carBoard(listings, events, { drafts, texts: detail.texts });
  const needs = dealNeeds(detail, summary, events, answers, now);
  const carTitles = new Map(listings.map(item => [carKey(item), `#${item.rank} ${item.title}`]));
  const body = safe`
<p><a href="/api/ops">← All deals</a></p>
<header><h1>${deal.name}</h1><span class="muted">${deal.city} · ${TIERS[deal.tier_id] ?? deal.tier_id} · <code>${deal.onboarding_id}</code></span></header>
<p class="muted updated">As of ${absolute(now)} CT · <a href="/api/ops?deal=${deal.onboarding_id}">Refresh</a></p>
${wantsSection(deal, wants, detail.buyer_texts ?? null, now, { tellClaude: Boolean(detail.claude && !detail.claude.error) })}
${claudeSection(deal, detail.claude, now)}
${needs.html}
${detail.tracker ? buyerTextsSection(deal, detail.buyer_texts ?? null, summary.closed, now) : ''}
<div class="stats">
  <div class="stat"><b>${STAGES[summary.stage]}</b><span class="muted">Stage${summary.closed && summary.outcome ? `: ${clip(summary.outcome, 60)}` : ''}</span></div>
  <div class="stat"><b>${money(summary.best_cents)}</b><span class="muted">${summary.best_dealer ?? 'Best out-the-door'}</span></div>
  <div class="stat"><b>${money(summary.target_cents)}</b><span class="muted">Target</span></div>
  <div class="stat"><b>${summary.quotes}/${summary.dealers}</b><span class="muted">Dealers quoting</span></div>
</div>
${carsSection(deal, board, wants, now)}
${fold('Update deal', editPanel(deal, summary, listings))}
${detail.tracker ? fold('Deal Tracker', trackerPanel(deal, summary, detail.tracker, listings, oldestFirst, now), { open: needs.trackerOpen, id: 'tracker' }) : ''}
${deal.search_summary ? fold('Search notes', safe`<div class="card"><p class="empty" style="color:inherit">${deal.search_summary}</p></div>`) : ''}
${listings.length ? fold(`Price table (${listings.length})`, safe`<div class="card scroll"><table>
  <thead><tr><th>#</th><th>Car</th><th>Dealer</th><th class="num">Asking</th><th class="num">Best so far</th><th class="num hide-sm">Days on lot</th></tr></thead>
  <tbody>${join(listings, item => {
    const price = item.vin ? best.get(item.vin.trim().toUpperCase()) : null;
    return safe`<tr><td>${item.rank}</td>
    <td class="wide"><a href="${webUrl(item.listing_url) ?? '#'}" rel="noopener noreferrer" target="_blank">${item.title}</a>${item.vin ? safe`<br><span class="muted">${item.vin}</span>` : ''}</td>
    <td class="wide">${item.dealer_name}${item.dealer_location ? safe`<br><span class="muted">${item.dealer_location}</span>` : ''}</td>
    <td class="num">${money(item.price_cents)}</td>
    <td class="num">${price ? safe`${money(price.otd_cents)}<br><span class="muted">${price.dealer_name}</span>` : '—'}</td>
    <td class="num hide-sm">${item.days_on_lot ?? '—'}</td></tr>`;
  })}</tbody></table></div>`) : ''}
${drafts.length ? fold(`First emails (${drafts.length})`, safe`<div class="card"><ul class="list compact">${join(drafts, draft => safe`<li><div class="main"><strong>${draft.dealer_name}</strong>${draft.last_error ? safe`<p class="muted">${draft.last_error}</p>` : ''}</div>
  <span class="muted nowrap">${draft.status} · ${when(draft.sent_at || draft.created_at, now)}</span></li>`)}</ul></div>`) : ''}
${fold(`Log (${shown.length})`, safe`<div class="card">${shown.length ? join([...days], ([label, items]) => safe`<h3 class="day">${label}</h3><ul class="list compact">${join(items, event => {
    const answer = answers.get(String(event.id)) ?? null;
    const open = event.kind === 'needs_mason' && !answer;
    // A car dropped or put back names its car, since the row has no dealer.
    const car = event.vin && !event.dealer_name ? carTitles.get(String(event.vin).trim().toUpperCase()) : null;
    return eventLine(car ? { ...event, car_title: car } : event, now, { answer, form: open ? needForm(event, deal.onboarding_id) : null });
  })}</ul>`) : raw('<p class="empty">Nothing logged yet.</p>')}</div>`)}`;
  return page(`${deal.name} · ops`, String(body), { refresh: false });
}

export function renderMessage(title, message) {
  return page(title, safe`<p><a href="/api/ops">← All deals</a></p><h1>${title}</h1><p>${message}</p>`, { refresh: false });
}

export function renderSignIn({ challenge, dealId = null, canEmail = true, sent = false, error = null } = {}) {
  const dealInput = dealId ? safe`<input type="hidden" name="deal" value="${dealId}">` : '';
  const passwordForm = safe`<form method="post" action="/api/ops" class="auth-form">
    <input type="hidden" name="auth" value="password">${dealInput}
    <input type="password" name="password" autocomplete="current-password" placeholder="Ops password" aria-label="Ops password" required>
    <button type="submit" class="${canEmail ? '' : 'primary'}">Sign in</button>
  </form>`;
  const body = safe`<main class="auth-wrap"><div class="card auth-card">
    <h1>Steer Me Right ops</h1>
    <p class="muted">Private deal dashboard.</p>
    ${sent ? raw('<p class="auth-notice">Check your inbox — a sign-in link is on the way. It expires in 10 minutes.</p>') : ''}
    ${error ? safe`<p class="auth-error">${error}</p>` : ''}
    ${canEmail ? safe`<form method="post" action="/api/ops" class="auth-form">
      <input type="hidden" name="auth" value="send">
      <input type="hidden" name="challenge" value="${challenge}">${dealInput}
      <label class="hp" aria-hidden="true">Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
      <button type="submit" class="primary">${sent ? 'Send another sign-in link' : 'Email me a sign-in link'}</button>
      <p class="muted" style="font-size:13px;margin:4px 0 0">Sends a 10-minute link to your inbox. Keeps this browser signed in for 30 days.</p>
    </form>
    <details class="auth-fallback"><summary>Sign in with password instead</summary>${passwordForm}</details>`
      : safe`${passwordForm}<p class="muted" style="font-size:13px;margin:12px 0 0">Set INTAKE_SMTP_USER and INTAKE_SMTP_PASSWORD to enable email sign-in links.</p>`}
  </div></main>`;
  return page('Sign in · ops', String(body), { refresh: false });
}

export function renderMagicConfirm({ token }) {
  const body = safe`<main class="auth-wrap"><div class="card auth-card">
    <h1>Sign in to ops</h1>
    <p class="muted">Tap below to finish signing in. This browser will stay signed in for 30 days.</p>
    <form method="post" action="/api/ops" class="auth-form">
      <input type="hidden" name="auth" value="verify">
      <input type="hidden" name="token" value="${token}">
      <button type="submit" class="primary">Open dashboard</button>
    </form>
  </div></main>`;
  return page('Sign in · ops', String(body), { refresh: false });
}

