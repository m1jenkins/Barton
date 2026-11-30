// What a deal's page on the ops dashboard leads with (docs/implementation-operations.md,
// "Ops dashboard"): what the buyer wants, read from their intake answers, and
// where each car stands with its dealer, worked out from the deal's log, first
// emails and Dealer Texts. Pure functions: no database, no HTML.

import { display, oneLine } from './intake-email.js';
import { agreedOffer, bestPrices, dealerKey, droppedAfter } from './deal-view.js';

const time = value => new Date(value).getTime();
const vinKey = vin => String(vin ?? '').trim().toUpperCase();

// ---------- Colors ----------

// The colors a swatch is drawn for. `words` name the color outright; `hints`
// are trade names that usually mean it ("Platinum White Pearl", "Magnetic").
// Anything else gets no swatch rather than a guess.
export const COLORS = Object.freeze([
  { name: 'White', hex: '#ffffff', words: ['white'], hints: ['pearl', 'ivory', 'snow'] },
  { name: 'Black', hex: '#141414', words: ['black'], hints: ['onyx', 'ebony'] },
  { name: 'Silver', hex: '#c3c7cb', words: ['silver'], hints: ['platinum'] },
  { name: 'Gray', hex: '#7b8086', words: ['gray', 'grey'], hints: ['charcoal', 'graphite', 'gunmetal', 'slate', 'magnetic'] },
  { name: 'Red', hex: '#c2212b', words: ['red'], hints: ['crimson', 'scarlet', 'ruby'] },
  { name: 'Burgundy', hex: '#6e1b2d', words: ['burgundy', 'maroon'], hints: [] },
  { name: 'Blue', hex: '#2057b8', words: ['blue'], hints: ['navy'] },
  { name: 'Green', hex: '#2f6d41', words: ['green'], hints: [] },
  { name: 'Brown', hex: '#6c4a30', words: ['brown'], hints: ['bronze', 'mocha'] },
  { name: 'Tan', hex: '#c8b189', words: ['tan', 'beige'], hints: ['sand', 'champagne'] },
  { name: 'Gold', hex: '#c7a128', words: ['gold'], hints: [] },
  { name: 'Yellow', hex: '#f0cc1f', words: ['yellow'], hints: [] },
  { name: 'Orange', hex: '#df6a1c', words: ['orange'], hints: [] },
  { name: 'Purple', hex: '#5f3b8d', words: ['purple'], hints: ['violet'] }
]);
const BY_WORD = new Map(COLORS.flatMap(color => color.words.map(word => [word, color])));
const BY_HINT = new Map(COLORS.flatMap(color => color.hints.map(word => [word, color])));
const swatch = color => ({ name: color.name, hex: color.hex });
const lowerWords = text => String(text ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'").match(/[a-z']+/g) ?? [];

// A listing's color as one swatch, or null when the name doesn't settle on one
// color: "Platinum White Pearl" is White and "Magnetic" is Gray, but "Lunar
// Rock" and "Black/Red two-tone" get no swatch.
export function carColor(name) {
  const words = lowerWords(name);
  const named = [...new Set(words.map(word => BY_WORD.get(word)).filter(Boolean))];
  if (named.length === 1) return swatch(named[0]);
  if (named.length > 1) return null;
  // "Pearl" follows a color of any kind ("Ruby Flare Pearl"), so it only counts alone.
  const hinted = [...new Set(words.filter(word => word !== 'pearl' || words.length === 1).map(word => BY_HINT.get(word)).filter(Boolean))];
  return hinted.length === 1 ? swatch(hinted[0]) : null;
}

const ANY = /\b(?:any(?:thing)?|every(?:thing)?|all)\s+(?:colou?rs?\s+)?(?:but|except)\b/gi;
const OPEN = /\bany\b|\bno preference\b|\bdoes(?:n'?t| not) matter\b|\bdon'?t care\b|\bflexible\b|\bnot picky\b|\bopen to\b/i;
const NEGATION = new Set(['not', 'no', 'never', 'avoid', 'avoiding', 'except', 'hate', 'dislike', 'without', 'nothing', 'none',
  "don't", 'dont', "doesn't", 'doesnt', "won't", 'wont', "isn't", 'isnt', "can't", 'cant', 'skip']);
const INSIDE = new Set(['interior', 'inside', 'seats', 'leather', 'upholstery', 'cabin']);
const OUTSIDE = new Set(['exterior', 'outside', 'paint']);

// The buyer's free-text color answer ("Blue or gray, but not white") as swatches:
// the colors they named, the ones they ruled out, and whether they're open to
// any. A color is ruled out when a "not", "no", "avoid" and the like comes before
// it in the same clause. Interior colors are kept apart. `text` is the answer as
// written, which the page always shows under the swatches, since this is a
// reading of free text and can be wrong.
export function colorWants(answer) {
  const text = oneLine(display(answer));
  const wanted = [], avoided = [], interior = [];
  const add = (list, color) => { if (!list.some(item => item.name === color.name)) list.push(swatch(color)); };
  // "Anything but black": open to any, and what follows is ruled out.
  const marked = text.replace(ANY, ' ; not ');
  for (const clause of marked.split(/[,;.!?\n()]|\bbut\b|\bthough\b|\bhowever\b|\bwith\b/i)) {
    const words = lowerWords(clause);
    let negative = false;
    words.forEach((word, index) => {
      if (NEGATION.has(word)) { negative = true; return; }
      const color = BY_WORD.get(word) ?? BY_HINT.get(word);
      if (!color) return;
      // Whether this color is for the cabin: the first "interior" or "exterior"
      // after it, before the next color.
      const after = words.slice(index + 1);
      const next = after.findIndex(item => BY_WORD.has(item) || BY_HINT.has(item));
      const side = (next < 0 ? after : after.slice(0, next)).find(item => INSIDE.has(item) || OUTSIDE.has(item));
      if (side && INSIDE.has(side)) { if (!negative) add(interior, color); return; }
      add(negative ? avoided : wanted, color);
    });
  }
  const ruledOut = new Set(avoided.map(color => color.name));
  return {
    text,
    any: !wanted.length && (OPEN.test(text) || text !== marked),
    wanted: wanted.filter(color => !ruledOut.has(color.name)),
    avoided,
    interior
  };
}

// ---------- What they want ----------

const NUMBER = /(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/i;
function amount(text) {
  const match = NUMBER.exec(String(text ?? ''));
  if (!match) return null;
  const value = Number(match[1].replaceAll(',', '')) * (match[2] ? 1000 : 1);
  return Number.isFinite(value) ? value : null;
}

// The most they'd pay, in cents, when the answer is a plain amount or a range
// (the top of it). A monthly payment or anything else is no limit to check against.
function budgetCents(text) {
  const value = String(text ?? '');
  if (!value || /month|\/\s*mo\b|\bmo\b|per\s+mo|down|or more|\+|at least|minimum/i.test(value)) return null;
  const amounts = [...value.matchAll(/\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/gi)]
    .map(match => Number(match[1].replaceAll(',', '')) * (match[2] ? 1000 : 1))
    .filter(number => number >= 3000 && number <= 2000000);
  return amounts.length ? Math.round(Math.max(...amounts) * 100) : null;
}

// The intake stores a choice as the form's own option value ("finance",
// "1-month", "30k-45k"), from the chat and the older form alike. These are the
// words shown for each; an answer that isn't one of them is shown as written.
export const ANSWER_LABELS = Object.freeze({
  condition: { new: 'New', used: 'Used', cpo: 'Certified pre-owned', open: 'New or used' },
  payment_method: { finance: 'Financing', cash: 'Cash', lease: 'Lease', undecided: 'Not sure yet' },
  trade_in: { yes: 'Yes', no: 'No trade-in', maybe: 'Maybe' },
  timeline: { asap: 'As soon as possible', '2-weeks': 'Within 2 weeks', '1-month': 'Within a month', flexible: 'No rush' },
  vehicle_type: { sedan: 'Sedan', suv: 'SUV', truck: 'Truck', coupe: 'Coupe', minivan: 'Minivan', wagon: 'Wagon or hatchback', ev: 'Electric', luxury: 'Luxury', unsure: 'Not sure of the type' },
  primary_use: { daily: 'Daily commute', family: 'Family vehicle', weekend: 'Weekend car', work: 'Work or hauling', 'first-car': 'First car', multiple: 'Several uses' },
  budget: {
    'under-20k': 'Under $20,000', '20k-30k': '$20,000 to $30,000', '30k-45k': '$30,000 to $45,000', '45k-60k': '$45,000 to $60,000',
    '60k-80k': '$60,000 to $80,000', '80k-100k': '$80,000 to $100,000', '100k-150k': '$100,000 to $150,000', '150k-plus': '$150,000 or more', other: ''
  }
});
function answer(fields, key) {
  const text = oneLine(display(fields[key]));
  const labels = ANSWER_LABELS[key];
  if (labels && Object.hasOwn(labels, text.toLowerCase())) return labels[text.toLowerCase()];
  // The form's mileage box holds bare digits.
  if (key === 'max_mileage' && /^\d{4,7}$/.test(text)) return `Under ${Number(text).toLocaleString('en-US')} mi`;
  return text;
}
const joined = (...parts) => parts.filter(Boolean).join(' · ');

// What the buyer asked for, from their intake answers: the short facts, the
// colors as swatches, the longer answers, and the limits a car can be checked
// against. Built key by key, so contact details, the delivery address and the
// trade-in's VIN or plate never reach the page.
export function buyerWants(row) {
  const fields = row.fields && typeof row.fields === 'object' && !Array.isArray(row.fields) ? row.fields : {};
  const get = key => answer(fields, key);
  const years = get('model_years') || (get('year_min') ? `${get('year_min')} or newer` : '');
  const trade = get('trade_in');
  const hasTrade = /^(yes|maybe)/i.test(trade);
  // The trade-in's mileage, unless the buyer already gave it with the car.
  const tradeMiles = get('trade_mileage') && !/\d\s*k?\s*(?:mi\b|miles?\b)/i.test(get('trade_vehicle'))
    ? `${/^\d+$/.test(get('trade_mileage')) ? Number(get('trade_mileage')).toLocaleString('en-US') : get('trade_mileage')} mi` : '';
  // A distance only when the answer gives miles ("2 hours" is no radius), and a
  // mileage limit only when it reads as an odometer figure.
  const radius = /(\d[\d,]*)\s*(?:mi\b|miles?\b)/i.exec(get('search_radius'))?.[1];
  const maxMiles = /flexible|any/i.test(get('max_mileage')) ? null : amount(get('max_mileage'));
  const facts = [
    ['Car', joined(get('preferred_makes'), get('vehicle_type'))],
    ['New or used', get('condition')],
    ['Model years', years],
    ['Max mileage', get('max_mileage')],
    ['All-in budget', joined(get('budget'), get('budget_other'))],
    ['How far', joined(get('search_radius'), row.city ? `from ${oneLine(row.city)}` : '')],
    ['Timing', get('timeline')],
    ['Paying', joined(get('payment_method'), get('financing_status'))],
    ['Trade-in', joined(trade, hasTrade ? get('trade_vehicle') : '', hasTrade ? tradeMiles : '', hasTrade ? get('trade_condition') : '')]
  ].filter(([, value]) => value).map(([label, value]) => ({ label, value }));
  const notes = [
    ['Dealbreakers', get('dealbreakers')],
    ['What it needs to do', joined(get('needs'), get('primary_use'))],
    ['Features', joined(get('features'), get('features_other'))],
    ['Anything else', get('notes')]
  ].filter(([, value]) => value).map(([label, value]) => ({ label, value }));
  const minYear = /\b(19|20)\d{2}\b/.exec(years)?.[0];
  return {
    facts,
    colors: get('colors') ? colorWants(get('colors')) : null,
    notes,
    limits: {
      max_mileage: maxMiles != null && maxMiles >= 1000 ? maxMiles : null,
      budget_cents: budgetCents(get('budget')),
      min_year: minYear ? Number(minYear) : null,
      radius_miles: radius ? Number(radius.replaceAll(',', '')) : null
    }
  };
}

const dollars = cents => `$${Math.round(cents / 100).toLocaleString('en-US')}`;

// Where a car falls outside what the buyer asked for. Each flag is a checked
// fact: a color flags only when the listing's color settles on one swatch.
// tone 'warn' is something they ruled out or a limit passed; 'note' is a color
// they didn't name.
export function carFlags(car, wants) {
  const flags = [];
  const { limits, colors } = wants;
  const color = carColor(car.color);
  if (color && colors) {
    if (colors.avoided.some(item => item.name === color.name)) flags.push({ tone: 'warn', text: `${color.name}: a color they ruled out` });
    else if (!colors.any && colors.wanted.length && !colors.wanted.some(item => item.name === color.name)) flags.push({ tone: 'note', text: `${color.name}: not a color they named` });
  }
  if (limits.max_mileage != null && car.mileage != null && car.mileage > limits.max_mileage) {
    flags.push({ tone: 'warn', text: `${(car.mileage - limits.max_mileage).toLocaleString('en-US')} mi over their limit` });
  }
  const year = Number(/^\s*((?:19|20)\d{2})\b/.exec(car.title ?? '')?.[1]);
  if (limits.min_year != null && year && year < limits.min_year) flags.push({ tone: 'warn', text: `${year}: older than the ${limits.min_year} they asked for` });
  if (limits.budget_cents != null) {
    const [price, what] = car.best_cents != null ? [car.best_cents, 'Best price']
      : car.est_otd_cents != null ? [car.est_otd_cents, 'Estimated total'] : [car.price_cents, 'Asking price'];
    if (price != null && price > limits.budget_cents) flags.push({ tone: 'warn', text: `${what} is ${dollars(price - limits.budget_cents)} over their budget` });
  }
  const miles = Number(/\(about ([\d,]+) mi\)/i.exec(car.dealer_location ?? '')?.[1].replaceAll(',', ''));
  if (limits.radius_miles != null && miles && miles > limits.radius_miles) flags.push({ tone: 'warn', text: `${miles.toLocaleString('en-US')} mi away, past their ${limits.radius_miles.toLocaleString('en-US')}` });
  return flags;
}

// ---------- Where each car stands ----------

export const CAR_STATES = Object.freeze({
  agreed: 'Price agreed', quoted: 'Price in', replied: 'Replied, no price yet', waiting: 'Waiting on the dealer',
  to_approve: 'First email waiting for you', not_contacted: 'Not contacted', dropped: 'Dropped'
});
const EMAIL_KINDS = new Set(['first_email_sent', 'email_received']);
const PRICED = new Set(['quote', 'agreed']);
const FROM_DEALER = new Set(['email_received', 'quote', 'agreed']);
const isText = event => String(event.source_message_id ?? '').startsWith('text:');
// A Gmail message ID, not the page's own "answer:<id>" or "resolve-on-close:<id>" markers.
const isEmail = event => !isText(event) && (EMAIL_KINDS.has(event.kind) || (Boolean(event.source_message_id) && !/^[a-z-]+:/.test(event.source_message_id)));

// The deal's dealers and cars as Mason follows them: one entry per shortlisted
// car, then each dealer in the log with no car on the shortlist, then the Dealer
// Text threads not tied to a dealer.
//   events: the deal's log, any order. drafts: its first emails.
//   texts: { threads, messages, contacts } from dealer_text_threads, dealer_texts
//   and dealer_text_contacts.
// A text thread is tied to a dealer only by something exact: the deal's
// dealer_text_contacts list naming the dealer, or a logged event that came from
// one of the thread's texts ("text:<guid>"). A contact's name is never matched
// by guessing.
export function carBoard(listings, events, { drafts = [], texts = {} } = {}) {
  const ordered = [...events].filter(event => event.kind !== 'resolved' && event.kind !== 'needs_mason')
    .sort((a, b) => time(a.occurred_at) - time(b.occurred_at) || Number(a.id ?? 0) - Number(b.id ?? 0));
  const { threads = [], messages = [], contacts = [] } = texts;

  // Which dealer each text thread belongs to.
  const threadDealer = new Map();
  for (const contact of contacts) if (dealerKey(contact.dealer_name)) threadDealer.set(contact.phone_key, dealerKey(contact.dealer_name));
  const guidThread = new Map(messages.map(message => [`text:${message.message_guid}`, message.contact_key]));
  for (const event of ordered) {
    const thread = guidThread.get(event.source_message_id);
    if (thread && dealerKey(event.dealer_name) && !threadDealer.has(thread)) threadDealer.set(thread, dealerKey(event.dealer_name));
  }
  const textsByDealer = Map.groupBy(messages.filter(message => threadDealer.has(message.contact_key)), message => threadDealer.get(message.contact_key));

  const byDealer = Map.groupBy(ordered.filter(event => dealerKey(event.dealer_name)), event => dealerKey(event.dealer_name));
  const shortlistVins = new Set(listings.map(item => vinKey(item.vin)).filter(Boolean));
  const best = bestPrices(listings, ordered);
  const agreed = agreedOffer(listings, ordered);
  const draftsByDealer = Map.groupBy(drafts, draft => dealerKey(draft.dealer_name));
  const carsAt = Map.groupBy(listings, item => dealerKey(item.dealer_name));

  // One dealer's standing on one car (vin null: the dealer as a whole).
  function standing(key, vin, { onlyCar = true } = {}) {
    const all = byDealer.get(key) ?? [];
    // An event with another shortlisted car's VIN belongs to that car.
    const mine = all.filter(event => !vin || !event.vin || vinKey(event.vin) === vin || !shortlistVins.has(vinKey(event.vin)));
    const dealerTexts = [...(textsByDealer.get(key) ?? [])].sort((a, b) => time(a.sent_at) - time(b.sent_at));
    const dealerDrafts = draftsByDealer.get(key) ?? [];
    const dropped = all.reduce((state, event) => droppedAfter(state, event.kind), false);
    const price = vin ? best.get(vin) : null;
    // A price logged with no VIN, or for a car off the shortlist, still counts
    // for this dealer as long as it came after their last drop.
    const loose = mine.slice(mine.findLastIndex(event => event.kind === 'dropped') + 1)
      .filter(event => PRICED.has(event.kind) && event.otd_cents != null && !shortlistVins.has(vinKey(event.vin))).at(-1);
    const quote = price && dealerKey(price.dealer_name) === key ? price : loose ? { otd_cents: loose.otd_cents } : null;
    const isAgreed = Boolean(agreed) && dealerKey(agreed.dealer_name) === key && (agreed.vin ? agreed.vin === vin : onlyCar);
    const heardBack = mine.some(event => FROM_DEALER.has(event.kind)) || dealerTexts.some(text => text.from_dealer);
    const reached = mine.length > 0 || dealerTexts.length > 0 || dealerDrafts.some(draft => draft.status === 'sent');
    const state = isAgreed ? 'agreed' : dropped ? 'dropped' : quote ? 'quoted' : heardBack ? 'replied' : reached ? 'waiting'
      : dealerDrafts.some(draft => ['pending', 'failed', 'sending'].includes(draft.status)) ? 'to_approve' : 'not_contacted';

    const emails = mine.filter(isEmail);
    const sentDrafts = dealerDrafts.filter(draft => draft.status === 'sent' && draft.sent_at);
    const lastEmail = Math.max(-Infinity, ...emails.map(event => time(event.occurred_at)), ...sentDrafts.map(draft => time(draft.sent_at)));
    const textEvents = mine.filter(isText);
    const lastText = Math.max(-Infinity, ...dealerTexts.map(text => time(text.sent_at)), ...textEvents.map(event => time(event.occurred_at)));
    const forms = mine.filter(event => event.kind === 'form_submitted');
    const channels = [
      Number.isFinite(lastEmail) ? { via: 'Email', last: new Date(lastEmail) } : null,
      Number.isFinite(lastText) ? { via: 'Text', last: new Date(lastText) } : null,
      forms.length ? { via: 'Web form', last: new Date(time(forms.at(-1).occurred_at)) } : null
    ].filter(Boolean).sort((a, b) => b.last - a.last);

    // Where it stands: the newest thing known, a logged event or a text.
    const lastEvent = mine.at(-1) ?? null;
    const latestText = dealerTexts.at(-1) ?? null;
    const latest = latestText && (!lastEvent || time(latestText.sent_at) > time(lastEvent.occurred_at))
      ? { type: 'text', at: latestText.sent_at, from_dealer: latestText.from_dealer, text: latestText.unsent ? '' : latestText.body }
      : lastEvent ? { type: 'event', at: lastEvent.occurred_at, kind: lastEvent.kind, text: lastEvent.note ?? '', otd_cents: lastEvent.otd_cents ?? null } : null;
    return {
      state, channels, latest,
      best_cents: isAgreed ? agreed.otd_cents ?? quote?.otd_cents ?? null : quote?.otd_cents ?? null,
      last_contact: channels[0]?.last ?? null,
      history: [...mine].reverse(),
      texts: dealerTexts.slice(-6).reverse()
    };
  }

  const cars = listings.map(item => {
    const key = dealerKey(item.dealer_name);
    return { ...item, ...standing(key, vinKey(item.vin) || null, { onlyCar: (carsAt.get(key) ?? []).length === 1 }) };
  });
  const listed = new Set(listings.map(item => dealerKey(item.dealer_name)));
  const others = [...new Set([...byDealer.keys(), ...textsByDealer.keys()])].filter(key => !listed.has(key)).map(key => ({
    dealer_name: (byDealer.get(key)?.[0]?.dealer_name ?? contacts.find(contact => dealerKey(contact.dealer_name) === key)?.dealer_name ?? key).trim(),
    ...standing(key, null)
  }));
  const loose = threads.filter(thread => !threadDealer.has(thread.contact_key)).map(thread => {
    const mine = messages.filter(message => message.contact_key === thread.contact_key).sort((a, b) => time(a.sent_at) - time(b.sent_at));
    const last = mine.at(-1) ?? null;
    return {
      contact_name: thread.contact_name ?? null, last_synced_at: thread.last_synced_at, count: mine.length,
      last: last ? { at: last.sent_at, from_dealer: last.from_dealer, text: last.unsent ? '' : last.body } : null
    };
  });
  return { cars, others, loose };
}
