// What a deal's page on the ops dashboard leads with (docs/implementation-operations.md,
// "Ops dashboard"): what the buyer wants, read from their intake answers, and
// where each car stands with its dealer, worked out from the deal's log, first
// emails and Dealer Texts. Pure functions: no database, no HTML.

import { answerText, display, oneLine } from './intake-email.js';
import { agreedOffer, bestPrices, carKey, dealerKey, droppedAfter, droppedCars } from './deal-view.js';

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

// One answer in words (answerText), plus the form's mileage box, which holds bare digits.
function answer(fields, key) {
  const text = answerText(key, fields[key]);
  return key === 'max_mileage' && /^\d{4,7}$/.test(text) ? `Under ${Number(text).toLocaleString('en-US')} mi` : text;
}
const joined = (...parts) => parts.filter(Boolean).join(' · ');

// ---------- Changes since the intake ----------

// The intake keys a wants change may set (db/017, deal_events kind
// 'wants_changed'), each with the line of "What they want" it feeds. Contact
// details, the delivery address and the trade-in's VIN or plate are never among
// them. `city` is where the search starts from, kept on the intake row itself.
export const WANT_KEYS = Object.freeze({
  preferred_makes: 'Car', vehicle_type: 'Car', condition: 'New or used', model_years: 'Model years', year_min: 'Model years',
  max_mileage: 'Max mileage', budget: 'All-in budget', budget_other: 'All-in budget', search_radius: 'How far', city: 'How far',
  timeline: 'Timing', payment_method: 'Paying', financing_status: 'Paying',
  trade_in: 'Trade-in', trade_vehicle: 'Trade-in', trade_mileage: 'Trade-in', trade_condition: 'Trade-in',
  colors: 'Colors', dealbreakers: 'Dealbreakers', needs: 'What it needs to do', primary_use: 'What it needs to do',
  features: 'Features', features_other: 'Features', notes: 'Anything else'
});
// The longest new answer a change may give, in characters.
export const MAX_WANT_LENGTH = 500;

const intakeFields = row => (row.fields && typeof row.fields === 'object' && !Array.isArray(row.fields) ? row.fields : {});
function itemizedOf(event) {
  if (typeof event.itemized !== 'string') return event.itemized && typeof event.itemized === 'object' ? event.itemized : {};
  try { return JSON.parse(event.itemized) ?? {}; } catch { return {}; }
}

// The intake row as it stands now: each wants_changed row in `events` laid over
// the intake answers, oldest first, where a null puts a key back to the intake's
// own answer. Other kinds of row, and keys not in WANT_KEYS, are ignored. Also
// returns, per line of the page, the newest change that touched it.
function withChanges(row, events) {
  const changes = (events ?? []).filter(event => event?.kind === 'wants_changed')
    .sort((a, b) => time(a.occurred_at) - time(b.occurred_at) || Number(a.id ?? 0) - Number(b.id ?? 0));
  const original = intakeFields(row);
  const fields = { ...original };
  let city = row.city;
  const touched = new Map();
  for (const event of changes) {
    for (const [key, value] of Object.entries(itemizedOf(event))) {
      if (!Object.hasOwn(WANT_KEYS, key) || (value !== null && typeof value !== 'string')) continue;
      if (key === 'city') city = value === null ? row.city : value;
      else if (value === null) { if (Object.hasOwn(original, key)) fields[key] = original[key]; else delete fields[key]; }
      else fields[key] = value;
      touched.set(WANT_KEYS[key], { at: event.occurred_at, actor: event.actor ?? null });
    }
  }
  return { row: { ...row, fields, city }, touched };
}

// The intake row with the changes since laid over it ({ ...row, fields, city }),
// for whatever reads the answers as data, such as the car-search skill's GET.
export const wantsNow = (row, events = []) => withChanges(row, events).row;

// Every key a change may set, with the line it feeds, the intake's answer and
// the answer now, both in words. What Claude reads before changing a line.
export function wantAnswers(row, events = []) {
  const now = withChanges(row, events).row;
  const value = (source, key) => (key === 'city' ? oneLine(source.city) : answerText(key, intakeFields(source)[key]));
  return Object.entries(WANT_KEYS).map(([key, line]) => ({ key, line, intake: value(row, key), now: value(now, key) }));
}

// What the buyer asked for: their intake answers with any changes since laid
// over them (`events`, the deal's log; only its wants_changed rows count). A
// line a change made different carries `changed`: when, by whom, and what it
// was before. A line a change emptied stays, with an empty value, so the page
// can say what it was.
export function buyerWants(row, events = []) {
  const { row: current, touched } = withChanges(row, events);
  const wants = wantsFrom(current);
  if (!touched.size) return wants;
  const before = wantsFrom(row);
  const mark = (lines, old) => {
    const out = lines.map(line => {
      const was = old.find(item => item.label === line.label)?.value ?? '';
      return touched.has(line.label) && was !== line.value ? { ...line, changed: { ...touched.get(line.label), was } } : line;
    });
    for (const line of old) {
      if (touched.has(line.label) && !lines.some(item => item.label === line.label)) {
        out.push({ label: line.label, value: '', changed: { ...touched.get(line.label), was: line.value } });
      }
    }
    return out;
  };
  const wasColors = before.colors?.text ?? '';
  const colors = touched.has('Colors') && (wants.colors?.text ?? '') !== wasColors
    ? { ...(wants.colors ?? colorWants('')), changed: { ...touched.get('Colors'), was: wasColors } }
    : wants.colors;
  return { ...wants, facts: mark(wants.facts, before.facts), notes: mark(wants.notes, before.notes), colors };
}

// What the buyer asked for, from their intake answers: the short facts, the
// colors as swatches, the longer answers, and the limits a car can be checked
// against. Built key by key, so contact details, the delivery address and the
// trade-in's VIN or plate never reach the page.
function wantsFrom(row) {
  const fields = intakeFields(row);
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
    ['Car', joined(get('preferred_makes'), /^unsure$/i.test(oneLine(display(fields.vehicle_type))) ? '' : get('vehicle_type'))],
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
    options: optionWants(fields),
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

// ---------- Options they asked for ----------

// The options a buyer can ask for that a listing can be checked against. `ask`
// finds the option in the buyer's own words; `has` finds it in the listing's
// features, trim, drivetrain and the like; `field` settles it from one listing
// detail when the words don't (true, false, or null for no answer); `covers`
// is an option asking for this one makes needless ("panoramic sunroof" is one
// ask, not two). Keys are the old form's checkbox codes where it had one.
const seatCount = details => Number(/\d+/.exec(details.seats ?? '')?.[0]) || null;
// "Panoramic" is a roof unless a camera, monitor or screen follows it
// ("Panoramic View Monitor" is a 360° camera).
const PANORAMIC = /\bpanoram(?:a|ic)\b(?![\s-]*(?:view\b\s*)?(?:camera|monitor|display|screen|view)\b)/i;
const either = (...patterns) => new RegExp(patterns.map(pattern => pattern.source).join('|'), 'i');
export const OPTIONS = Object.freeze([
  { key: 'awd', label: 'AWD / 4WD', ask: /\b(?:awd|4wd|4x4|all[- ]wheel|four[- ]wheel)\b/i,
    has: /\b(?:awd|4wd|4x4|all[- ]wheel|four[- ]wheel|4motion|4matic|xdrive|quattro|sh-awd|e-four)\b/i,
    field: details => details.drivetrain ? /\b(?:fwd|rwd|2wd|4x2|front[- ]wheel|rear[- ]wheel)\b/i.test(details.drivetrain) ? false : null : null },
  { key: 'panoramic-roof', label: 'Panoramic roof', ask: PANORAMIC, has: PANORAMIC, covers: 'sunroof' },
  { key: 'sunroof', label: 'Sunroof', ask: /\b(?:sun|moon)\s?roof\b|\bglass roof\b/i,
    has: either(/\b(?:sun|moon)\s?roofs?\b|\b(?:glass|sky)\s?roof\b/, PANORAMIC) },
  { key: 'leather', label: 'Leather seats', ask: /\bleather\b(?![- ]?(?:wrapped|trimmed steering))/i,
    has: /(?<!(?:synthetic|faux|vegan|simulated)[- ])\bleather\b(?![- ]?(?:wrapped|trimmed steering|steering))|\bnappa\b|\bsemi-aniline\b|\bwindsor\b|\bmerino\b/i },
  { key: 'heated-seats', label: 'Heated seats', ask: /\bheated\b[^,;.]*\bseats?\b|\bseat heat/i, has: /\bheated\b[^,;.]*\bseats?\b|\bseat heat/i },
  { key: 'ventilated-seats', label: 'Cooled seats', ask: /\b(?:ventilated|cooled|cooling)\b[^,;.]*\bseats?\b/i, has: /\b(?:ventilated|cooled|cooling|climate)\b[^,;.]*\bseats?\b/i },
  { key: 'heated-wheel', label: 'Heated steering wheel', ask: /\bheated (?:steering )?wheel\b/i, has: /\bheated (?:steering )?wheel\b/i },
  { key: 'apple-carplay', label: 'CarPlay / Android Auto', ask: /\bcar\s?play\b|\bandroid auto\b/i, has: /\bcar\s?play\b|\bandroid auto\b/i },
  { key: '3rd-row', label: 'Third row', ask: /\b(?:third|3rd)[- ]row\b|\b[78][- ]?(?:passenger|seat(?:er)?)s?\b/i,
    has: /\b(?:third|3rd)[- ]row\b|\b[78][- ]?(?:passenger|seat(?:er)?)s?\b/i,
    field: details => seatCount(details) == null ? null : seatCount(details) >= 7 },
  // A tow rating ("2,000-lb towing capacity, additional equipment required") or a
  // trailer-parking aid is not the towing equipment.
  { key: 'towing', label: 'Towing package', ask: /\btow(?:ing)?\b|\bhitch\b/i,
    has: /\btow(?:ing)?[- ](?:package|pkg|hitch|prep(?:aration)?|receiver|group)\b|\btrailer[- ](?:hitch|tow|package|wiring|brake)|\btrailering\b|\bhitch\b/i },
  { key: 'blind-spot', label: 'Blind-spot monitor', ask: /\bblind[- ]?spot\b/i, has: /\bblind[- ]?spot\b/i },
  { key: 'adaptive-cruise', label: 'Adaptive cruise', ask: /\badaptive cruise\b|\bradar cruise\b/i, has: /\b(?:adaptive|radar|dynamic radar|intelligent) cruise\b/i },
  // Driver-assist features in general. A named package ("Driver Assistance
  // Package") is checked by its name instead: blind-spot and braking aids are
  // standard on many cars that lack the package.
  { key: 'safety-suite', label: 'Driver-assist safety', ask: /\bsafety (?:suite|package|tech|features)\b|\bdriver[- ]assist(?:ance)?\b(?!\s+(?:package|pkg)\b)/i,
    has: /\bblind[- ]?spot\b|\badaptive cruise\b|\blane[- ](?:keep|departure|centering|assist)|\bemergency braking\b|\bcollision\b|\bsafety sense\b|\beyesight\b|\bsensing\b|\bco-?pilot\b|\bdriver[- ]assist/i },
  { key: 'camera-360', label: '360° camera', ask: /\b360\b|\bsurround[- ]view\b|\bbird'?s[- ]eye\b|\bpanoramic (?:view )?(?:camera|monitor)\b/i,
    has: /\b360\b|\bsurround[- ]view\b|\bbird'?s[- ]eye\b|\bpanoramic (?:view )?(?:camera|monitor)\b|\b3d (?:surround camera|view)\b/i },
  { key: 'navigation', label: 'Navigation', ask: /\bnav(?:igation)?\b|\bgps\b/i, has: /\bnav(?:igation)?\b|\bgps\b/i },
  { key: 'power-liftgate', label: 'Power liftgate', ask: /\bpower (?:lift|tail)gate\b|\bhands[- ]free (?:lift|tail)gate\b/i, has: /\b(?:power|hands[- ]free|gesture)(?: closing| rear)? (?:lift|tail)gate\b|\bpower rear door\b/i },
  { key: 'premium-audio', label: 'Premium sound', ask: /\b(?:premium|upgraded) (?:audio|sound|stereo|speakers)\b|\bbose\b|\bharman|\bjbl\b|\bmeridian\b|\bburmester\b|\bbang\b|\bmark levinson\b|\bbowers\b/i,
    has: /\bpremium (?:audio|sound|speakers)\b|\bbose\b|\bharman|\bjbl\b|\bmeridian\b|\bburmester\b|\bbang ?(?:&|and) ?olufsen\b|\bmark levinson\b|\bbowers\b|\bkrell\b|\bsonos\b/i },
  { key: 'remote-start', label: 'Remote start', ask: /\bremote start/i, has: /\bremote (?:engine )?start/i },
  { key: 'hud', label: 'Head-up display', ask: /\bhead[- ]?s?[- ]up\b|\bhud\b/i, has: /\bhead[- ]?s?[- ]up\b|\bhud\b/i },
  { key: 'fuel-efficient', label: 'Good fuel economy', ask: /\bfuel[- ]efficien|\bgood (?:gas|fuel) (?:mileage|economy)\b|\bhybrid\b|\bmpg\b/i,
    has: /\bhybrid\b|\belectric\b|\bplug-in\b|\bphev\b|\bbev\b/i,
    field: details => {
      const mpg = Math.max(-Infinity, ...[...String(details.mpg ?? '').matchAll(/\d+/g)].map(match => Number(match[0])).filter(number => number < 200));
      return Number.isFinite(mpg) ? mpg >= 30 : null;
    } }
]);
const OPTION_BY_KEY = new Map(OPTIONS.map(option => [option.key, option]));
// The form's "Other" box and any code no longer offered say nothing on their own.
const SKIP_CODES = new Set(['other', 'none', '']);

// ---------- Packages they name ----------

// A package the buyer names ("the Driver Assistance Package", "M Sport pkg") is
// the words before "package", up to four, back to the first of these.
const PACKAGE_WORD = /^(?:package|pkg|pkge)s?$/i;
const BEFORE_NAME = new Set(['the', 'a', 'an', 'and', 'or', 'nor', 'both', 'either', 'with', 'w', 'plus', 'includes', 'include', 'including',
  'included', 'has', 'have', 'having', 'had', 'any', 'my', 'our', 'their', 'its', 'it', 'need', 'needs', 'want', 'wants', 'must', 'should',
  'also', 'of', 'for', 'in', 'on', 'to', 'that', 'this', 'as', 'is', 'are', 'be', 'if', 'i', 'we', 'would', 'like', 'prefer',
  'preferably', 'ideally', 'get', 'one', 'build', 'car', 'come', 'comes', 'equipped', 'optional', 'option', 'options', 'add', 'adds', 'added']);
export function packagesIn(text) {
  const words = String(text ?? '').split(/\s+/).map(word => word.replace(/^[^\w&+]+|[^\w&+]+$/g, '')).filter(Boolean);
  const names = [];
  words.forEach((word, index) => {
    if (!PACKAGE_WORD.test(word)) return;
    const name = [];
    for (let at = index - 1; at >= 0 && name.length < 4 && !BEFORE_NAME.has(words[at].toLowerCase()); at -= 1) name.unshift(words[at]);
    if (!name.length) return;
    const label = `${name.join(' ')} ${/^pkg/i.test(word) ? 'Package' : word.replace(/s$/i, '')}`;
    names.push(label[0].toUpperCase() + label.slice(1));
  });
  return names;
}

// Whether one listing line names that package: it says package, and every word
// of the name is there ("Driving Assistance Plus Package" names the Driver
// Assistance Package; "tech" is short for "technology"). "Active Driver Assist"
// alone is a feature, not the package.
const nameWords = text => (String(text ?? '').toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(word => !['package', 'packages', 'pkg', 'pack', 'the', 'and'].includes(word));
const stem = word => word.length > 4 ? word.replace(/(?:ing|er|s)$/, '') : word;
const sameWord = (a, b) => {
  const [x, y] = [stem(a), stem(b)];
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 4 ? long.startsWith(short) : x === y;
};
function packageCheck(label) {
  const wanted = nameWords(label);
  return {
    has: { test: line => {
      const words = nameWords(line);
      return wanted.length > 0 && /\b(?:package|pkg|pack)\b/i.test(line) && wanted.every(word => words.some(other => sameWord(word, other)));
    } }
  };
}

// ---------- What they asked for, and what each car has ----------

// The options the buyer asked for, read from what car they want (a trim or
// package condition is often there), the form's features checkboxes (codes or
// their own words), the "other features" box, and what the car needs to do and
// anything else. A clause that says "no", "not" and the like is left out, and
// dealbreakers aren't read at all. A package they name is an ask of its own,
// checked by its name, unless it is a known option ("towing package"). A
// features item or "other" entry that names nothing known is kept in their
// words, to be checked by hand.
export function optionWants(fields) {
  const asked = new Map();
  const unchecked = [];
  const ask = option => { if (!asked.has(option.key)) asked.set(option.key, { key: option.key, label: option.label }); };
  const read = (text, { keep = false } = {}) => {
    for (const clause of oneLine(text).split(/[,;.!?\n()]|\bbut\b/i)) {
      const words = lowerWords(clause);
      if (!words.length || words.some(word => NEGATION.has(word))) continue;
      const found = OPTIONS.filter(option => option.ask.test(clause));
      const covered = new Set(found.map(option => option.covers).filter(Boolean));
      found.filter(option => !covered.has(option.key)).forEach(ask);
      const packages = packagesIn(clause).filter(name => !OPTIONS.some(option => option.ask.test(name)));
      packages.forEach(label => ask({ key: `package:${nameWords(label).join(' ')}`, label }));
      if (keep && !found.length && !packages.length) unchecked.push(oneLine(clause));
    }
  };
  read(display(fields.preferred_makes));
  const items = Array.isArray(fields.features) ? fields.features : String(fields.features ?? '').split(',');
  for (const item of items.map(oneLine)) {
    if (SKIP_CODES.has(item.toLowerCase())) continue;
    if (OPTION_BY_KEY.has(item)) ask(OPTION_BY_KEY.get(item));
    else read(item, { keep: true });
  }
  read(display(fields.features_other), { keep: true });
  for (const key of ['needs', 'primary_use', 'notes']) read(display(fields[key]));
  return { asked: [...asked.values()], unchecked: [...new Set(unchecked)] };
}

// How one car measures up to each option the buyer asked for, in the order
// they asked, as { key, label, state }:
//   has: named in its options on file, or settled by a detail (4MATIC is AWD).
//   not_listed: it has options on file (or a detail that rules it out, such as
//     FWD or five seats) and the option isn't among them. A VIN decode or a
//     dealer's list can still miss something, so this is "not on file", for
//     Mason to confirm with the buyer or dealer.
//   unknown: nothing on file to check against.
// `on_file` says whether the car carries an options list at all.
export function carOptions(car, wants) {
  const asked = wants.options?.asked ?? [];
  const details = car.details && typeof car.details === 'object' && !Array.isArray(car.details) ? car.details : {};
  const features = Array.isArray(details.features) ? details.features.map(oneLine).filter(Boolean) : [];
  const lines = [...features, ...['trim', 'drivetrain', 'engine', 'fuel_type', 'interior_color', 'seats', 'body_type'].map(key => oneLine(details[key])), oneLine(car.title)]
    .filter(Boolean);
  const onFile = features.length > 0;
  const options = asked.map(want => {
    const check = OPTION_BY_KEY.get(want.key) ?? packageCheck(want.label);
    const field = check.field ? check.field(details) : null;
    const state = lines.some(line => check.has.test(line)) || field === true ? 'has'
      : field === false || onFile ? 'not_listed' : 'unknown';
    return { key: want.key, label: want.label, state };
  });
  return { options, unchecked: wants.options?.unchecked ?? [], on_file: onFile };
}

// ---------- Where each car stands ----------

export const CAR_STATES = Object.freeze({
  agreed: 'Price agreed', quoted: 'Price in', replied: 'Replied, no price yet', waiting: 'Waiting on the dealer',
  to_approve: 'First email waiting for you', not_contacted: 'Not contacted', dropped: 'Dropped',
  not_wanted: 'Buyer doesn’t want it'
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

  // A car the buyer doesn't want (db/018) says so whatever its dealer is doing.
  const gone = droppedCars(events);
  const cars = listings.map(item => {
    const key = dealerKey(item.dealer_name);
    const entry = { ...item, ...standing(key, vinKey(item.vin) || null, { onlyCar: (carsAt.get(key) ?? []).length === 1 }) };
    const dropped = gone.get(carKey(item)) ?? null;
    return dropped ? { ...entry, state: 'not_wanted', best_cents: null, dropped } : { ...entry, dropped: null };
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
