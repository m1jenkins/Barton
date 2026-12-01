// A deal's prices per car, worked out from its deal_events log alone. Shared by
// the ops dashboard and the buyer's Deal Tracker so both agree on the Best price
// so far (docs/deal-tracker-build-plan-2026-11-21.md, "Best price so far").
// Pure functions: no database, no HTML.
import { createHash } from 'node:crypto';

const PRICED = new Set(['quote', 'agreed']);
// A dealer we hear from or write to again is back in the deal after a drop.
const UNDROPS = new Set(['quote', 'agreed', 'first_email_sent', 'email_received']);

export const dealerKey = name => String(name ?? '').trim().toLowerCase();
const vinKey = vin => String(vin ?? '').trim().toUpperCase();
const time = value => new Date(value).getTime();

// What a car's drop (car_dropped / car_restored, db/018) is filed under in
// deal_events.vin: the car's VIN, upper-cased, or for a car saved with no VIN
// "#<rank>-" and the first 8 hex characters of its title's SHA-256, upper-cased
// (say "#3-1A2B3C4D"). That fits the 17-character column, is never a VIN, and a
// shortlist redo that puts another car at that rank doesn't inherit the drop.
// listing: { rank, title, vin }.
export function carKey(listing) {
  const vin = vinKey(listing?.vin);
  if (vin) return vin;
  const title = createHash('sha256').update(String(listing?.title ?? '').trim()).digest('hex').slice(0, 8);
  return `#${Number(listing?.rank)}-${title}`.toUpperCase();
}

// Whether a dealer is dropped after one more of their events. summarizeDeal
// uses this too, so the dashboard and the buyer's page drop the same dealers.
export function droppedAfter(dropped, kind) {
  if (kind === 'dropped') return true;
  return UNDROPS.has(kind) ? false : dropped;
}

// Oldest first by occurred_at, then id. Callers pass events in either order.
const chronological = events => [...events].sort((a, b) =>
  time(a.occurred_at) - time(b.occurred_at) || Number(a.id ?? 0) - Number(b.id ?? 0));

// One pass over the log: who is dropped now, plus each event in order with its dealer key.
function replay(events) {
  const dropped = new Map();
  const lastDrop = new Map();
  const ordered = chronological(events).filter(event => dealerKey(event.dealer_name)).map((event, order) => {
    const key = dealerKey(event.dealer_name);
    dropped.set(key, droppedAfter(dropped.get(key) ?? false, event.kind));
    if (event.kind === 'dropped') lastDrop.set(key, order);
    return { event, key, order };
  });
  // A drop withdraws the dealer's prices: only what they quote after it stands.
  return { ordered, isDropped: key => dropped.get(key) === true, withdrawn: entry => entry.order < (lastDrop.get(entry.key) ?? -1) };
}

const shortlistVins = listings => new Set(listings.map(item => vinKey(item.vin)).filter(Boolean));

// The cars the buyer doesn't want, keyed by carKey (a car's upper-cased VIN, or
// its stand-in with no VIN): each key whose latest car_dropped or car_restored
// is a drop (db/018). Unlike a dealer drop, it sticks: nothing but car_restored
// brings the car back. Look a listing up with gone.get(carKey(listing)).
//   { at, note, actor } of the drop.
export function droppedCars(events) {
  const dropped = new Map();
  for (const event of chronological(events)) {
    const vin = vinKey(event.vin);
    if (!vin) continue;
    if (event.kind === 'car_dropped') dropped.set(vin, { at: event.occurred_at, note: event.note ?? null, actor: event.actor ?? null });
    if (event.kind === 'car_restored') dropped.delete(vin);
  }
  return dropped;
}

// Each shortlisted car's Best price so far, keyed by upper-cased VIN: the lowest
// of each standing dealer's latest written price on that car. A raised price
// replaces the dealer's lower one; counters are ours and never count. A dealer
// who comes back after being dropped has to quote again before a price shows.
// A car the buyer doesn't want (droppedCars) has no price.
export function bestPrices(listings, events) {
  const vins = shortlistVins(listings);
  const gone = droppedCars(events);
  const { ordered, isDropped, withdrawn } = replay(events);
  const latest = new Map();
  for (const entry of ordered) {
    const { event, key } = entry;
    const vin = vinKey(event.vin);
    if (!PRICED.has(event.kind) || event.otd_cents == null || !vins.has(vin) || gone.has(vin)) continue;
    latest.set(`${key} ${vin}`, { ...entry, vin });
  }
  const best = new Map();
  for (const entry of latest.values()) {
    if (isDropped(entry.key) || withdrawn(entry)) continue;
    const held = best.get(entry.vin);
    if (held && (held.event.otd_cents < entry.event.otd_cents || (held.event.otd_cents === entry.event.otd_cents && held.order < entry.order))) continue;
    best.set(entry.vin, entry);
  }
  return new Map([...best].map(([vin, { event }]) => [vin, {
    otd_cents: event.otd_cents, dealer_name: event.dealer_name.trim(), occurred_at: event.occurred_at
  }]));
}

// The price agreed on this deal: the latest 'agreed' from a dealer still in it,
// on a car the buyer still wants.
export function agreedOffer(listings, events) {
  const vins = shortlistVins(listings);
  const gone = droppedCars(events);
  const { ordered, isDropped, withdrawn } = replay(events);
  const agreed = ordered.filter(entry => entry.event.kind === 'agreed' && !isDropped(entry.key) && !withdrawn(entry)
    && !gone.has(vinKey(entry.event.vin))).at(-1);
  if (!agreed) return null;
  const vin = vinKey(agreed.event.vin);
  return { vin: vins.has(vin) ? vin : null, dealer_name: agreed.event.dealer_name.trim(), otd_cents: agreed.event.otd_cents ?? null, occurred_at: agreed.event.occurred_at };
}

// Every dealer named on the shortlist or in the log, once each, as first written.
export function dealerNames(listings, events) {
  const names = new Map();
  for (const name of [...listings.map(item => item.dealer_name), ...events.map(event => event.dealer_name)]) {
    const key = dealerKey(name);
    if (key && !names.has(key)) names.set(key, String(name).trim());
  }
  return [...names.values()];
}

// A Buyer Pick against the log as it stands now (GLOSSARY.md, plan "Decisions":
// Buyer Pick). Shared by the buyer's page, the ops dashboard and the alerts job
// so all three agree. 'dealer_dropped': the picked dealer is out of the deal, or
// was dropped at any point after the pick, even if they have since come back.
// 'price_moved': the dealer is still in, but the car's Best price so far is no
// longer the price picked (or it has none). "Keep looking" always stands.
export function pickStatus(pick, listings, events) {
  if (pick.kind !== 'pick') return { status: 'standing', current_cents: null };
  const key = dealerKey(pick.dealer_name);
  const picked = time(pick.created_at);
  const { isDropped } = replay(events);
  const current = bestPrices(listings, events).get(vinKey(pick.vin))?.otd_cents ?? null;
  const droppedSince = events.some(event => event.kind === 'dropped' && dealerKey(event.dealer_name) === key && time(event.occurred_at) > picked);
  if (isDropped(key) || droppedSince) return { status: 'dealer_dropped', current_cents: current };
  return { status: current === Number(pick.otd_cents) ? 'standing' : 'price_moved', current_cents: current };
}
