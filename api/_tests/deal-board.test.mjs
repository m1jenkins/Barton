import test from 'node:test';
import assert from 'node:assert/strict';
import { WANT_KEYS, buyerWants, carBoard, carColor, carFlags, carOptions, colorWants, optionWants, packagesIn, wantAnswers } from '../_lib/deal-board.js';

// What a deal's page on the ops dashboard leads with (api/_lib/deal-board.js):
// the buyer's intake answers, their colors read into swatches, the checks that
// flag a car outside what they asked for, and where each car stands with its dealer.

const names = list => list.map(color => color.name);

test('the color answer is read into wanted and ruled-out swatches, clause by clause', () => {
  const cases = [
    // [answer, wanted, ruled out, open to any, interior]
    ['Blue or gray, but not white', ['Blue', 'Gray'], ['White'], false, []],
    ['Open to any color', [], [], true, []],
    ['Anything but black', [], ['Black'], true, []],
    ['any color except red or orange', [], ['Red', 'Orange'], true, []],
    ['No white or black', [], ['White', 'Black'], false, []],
    ['not white', [], ['White'], false, []],
    ['I love blue and hate red', ['Blue'], ['Red'], false, []],
    ['white, silver. Don’t want black', ['White', 'Silver'], ['Black'], false, []],
    ['Avoid silver; grey is fine', ['Gray'], ['Silver'], false, []],
    ['Pearl white or silver', ['White', 'Silver'], [], false, []],
    ['White with tan interior', ['White'], [], false, ['Tan']],
    ['Black exterior and tan interior', ['Black'], [], false, ['Tan']],
    // A color both asked for and ruled out is shown only as ruled out.
    ['White is fine, just not pearl white', [], ['White'], false, []],
    ['Whatever looks good', [], [], false, []],
    ['', [], [], false, []]
  ];
  for (const [answer, wanted, avoided, any, interior] of cases) {
    const read = colorWants(answer);
    assert.deepEqual([names(read.wanted), names(read.avoided), read.any, names(read.interior)], [wanted, avoided, any, interior], answer);
    assert.equal(read.text, answer, 'the answer as written is kept to show under the swatches');
  }
});

test('a listing color gets a swatch only when its name settles on one color', () => {
  const cases = {
    'Platinum White Pearl': 'White', 'Midnight Black Metallic': 'Black', 'Celestial Silver Metallic': 'Silver', Magnetic: 'Gray',
    'Soul Red Crystal': 'Red', 'Ruby Flare Pearl': 'Red', 'Canyon River Blue': 'Blue', Pearl: 'White', grey: 'Gray',
    'Lunar Rock': null, 'Black/Red two-tone': null, Blueprint: null, '': null
  };
  for (const [name, expected] of Object.entries(cases)) assert.equal(carColor(name)?.name ?? null, expected, name);
  assert.equal(carColor(null), null);
});

const intake = fields => ({ city: '78701', fields });

test('what they want is built from the intake answers, key by key', () => {
  const wants = buyerWants(intake({
    preferred_makes: 'Toyota RAV4 or Honda CR-V', condition: 'Used', model_years: '2022 or newer', max_mileage: 'Under 60,000 mi',
    budget: '$38,000', payment_method: 'Financing', financing_status: 'Yes, I’m pre-approved', trade_in: 'Yes, I have a trade-in',
    trade_vehicle: '2018 Honda Civic, about 70,000 miles', timeline: 'Within a month', search_radius: 'Within 250 miles',
    colors: 'Blue or gray, but not white', dealbreakers: 'No accidents. No third row.', needs: 'Two car seats', features: ['Heated seats', 'CarPlay'],
    notes: 'Saw one at a dealer already',
    // Never shown: contact details, the delivery address, the trade-in's plate.
    delivery_address: '12 Secret Lane', trade_identifier: 'PLATE-123', contact_preference: 'text'
  }));
  const facts = Object.fromEntries(wants.facts.map(fact => [fact.label, fact.value]));
  assert.equal(facts.Car, 'Toyota RAV4 or Honda CR-V');
  assert.equal(facts['How far'], 'Within 250 miles · from 78701');
  assert.equal(facts.Paying, 'Financing · Yes, I’m pre-approved');
  assert.match(facts['Trade-in'], /2018 Honda Civic/);
  assert.deepEqual(wants.notes.map(note => note.label), ['Dealbreakers', 'What it needs to do', 'Features', 'Anything else']);
  assert.deepEqual(wants.limits, { max_mileage: 60000, budget_cents: 3800000, min_year: 2022, radius_miles: 250 });
  assert.deepEqual(names(wants.colors.avoided), ['White']);
  const everything = JSON.stringify(wants);
  for (const hidden of ['Secret Lane', 'PLATE-123']) assert.ok(!everything.includes(hidden), hidden);
});

test('answers stored as the form\'s option codes are shown in words and still set limits', () => {
  // What the chat intake and the older form actually store (buying/intake.js formValues).
  const wants = buyerWants(intake({
    preferred_makes: 'Mazda CX-5', vehicle_type: 'suv', condition: 'new', year_min: '2023', max_mileage: '60000', budget: '30k-45k',
    payment_method: 'finance', trade_in: 'maybe', trade_vehicle: '2018 Honda Civic', trade_mileage: '70000', timeline: '1-month',
    primary_use: 'family', search_radius: 'Within 250 miles'
  }));
  assert.deepEqual(Object.fromEntries(wants.facts.map(fact => [fact.label, fact.value])), {
    Car: 'Mazda CX-5 · SUV or crossover', 'New or used': 'New', 'Model years': '2023 or newer', 'Max mileage': 'Under 60,000 mi',
    'All-in budget': '$30,000 to $45,000', 'How far': 'Within 250 miles · from 78701', Timing: 'Within a month', Paying: 'Financing',
    'Trade-in': 'Maybe · 2018 Honda Civic · 70,000 mi'
  });
  assert.deepEqual(wants.notes, [{ label: 'What it needs to do', value: 'Family vehicle' }]);
  assert.deepEqual(wants.limits, { max_mileage: 60000, budget_cents: 4500000, min_year: 2023, radius_miles: 250 });
  assert.equal(buyerWants(intake({ trade_in: 'no', trade_vehicle: 'ignored', vehicle_type: 'unsure' })).facts[1].value, 'No');
  assert.equal(buyerWants(intake({ budget: '150k-plus' })).limits.budget_cents, null, '"or more" is no cap');
  // Without units there is no limit to flag a car against.
  assert.deepEqual(buyerWants(intake({ search_radius: '2 hours', max_mileage: '60' })).limits, { max_mileage: null, budget_cents: null, min_year: null, radius_miles: null });
});

const change = (hoursAgo, itemized, extra = {}) => ({ kind: 'wants_changed', actor: 'claude', itemized, occurred_at: new Date(Date.UTC(2026, 11, 1, 12) - hoursAgo * 3600000).toISOString(), ...extra });

test('a wants change lays a new answer over the intake, and the limits and colors follow it', () => {
  const row = intake({ colors: 'White only', budget: '$38,000', max_mileage: 'Under 40,000 mi', notes: 'Likes the XLE', trade_in: 'no' });
  const events = [
    change(5, { colors: 'Gray or blue now, still no white' }),
    change(3, { budget: '$42,000', notes: null }),
    // Not a wants change: ignored.
    { kind: 'note', actor: 'mason', itemized: { colors: 'Red' }, occurred_at: new Date().toISOString() },
    // Not a key a change may set: ignored, so a change can't reach contact details.
    change(2, { email: 'leak@example.test', delivery_address: '9 Hidden Rd', trade_identifier: 'PLATE-9' })
  ];
  const wants = buyerWants(row, events);
  assert.deepEqual(names(wants.colors.wanted), ['Gray', 'Blue']);
  assert.deepEqual(names(wants.colors.avoided), ['White']);
  assert.equal(wants.colors.text, 'Gray or blue now, still no white');
  assert.deepEqual(wants.colors.changed, { at: events[0].occurred_at, actor: 'claude', was: 'White only' });
  const budget = wants.facts.find(fact => fact.label === 'All-in budget');
  assert.deepEqual(budget, { label: 'All-in budget', value: '$42,000', changed: { at: events[1].occurred_at, actor: 'claude', was: '$38,000' } });
  assert.equal(wants.limits.budget_cents, 4200000);
  assert.deepEqual(wants.facts.find(fact => fact.label === 'Max mileage'), { label: 'Max mileage', value: 'Under 40,000 mi' }, 'unchanged lines carry no mark');
  // A null takes a key back to the intake: notes had only the intake's answer, so nothing changed.
  assert.deepEqual(wants.notes, [{ label: 'Anything else', value: 'Likes the XLE' }]);
  const everything = JSON.stringify(wants);
  for (const hidden of ['leak@example.test', 'Hidden Rd', 'PLATE-9']) assert.ok(!everything.includes(hidden), hidden);
  // The intake row itself is left as it was.
  assert.equal(row.fields.colors, 'White only');
});

test('the latest change to a key wins, a null puts it back, and a cleared line shows what it was', () => {
  const row = intake({ colors: 'White only', dealbreakers: 'No accidents', max_mileage: 'Under 40,000 mi' });
  const wants = buyerWants(row, [
    // Newest first, the way the page loads its log: order by time, not by position.
    change(1, { colors: null, max_mileage: 'Under 60,000 mi' }),
    change(4, { colors: 'Any color but red', dealbreakers: '' }),
    change(6, { max_mileage: 'Under 50,000 mi' })
  ]);
  assert.equal(wants.colors.text, 'White only');
  assert.equal(wants.colors.changed, undefined, 'back to the intake answer: nothing to mark');
  assert.equal(wants.facts.find(fact => fact.label === 'Max mileage').value, 'Under 60,000 mi');
  assert.equal(wants.facts.find(fact => fact.label === 'Max mileage').changed.was, 'Under 40,000 mi', 'was is the intake answer');
  assert.equal(wants.limits.max_mileage, 60000);
  assert.deepEqual(wants.notes.find(note => note.label === 'Dealbreakers'),
    { label: 'Dealbreakers', value: '', changed: { at: change(4, {}).occurred_at, actor: 'claude', was: 'No accidents' } });
  // A colors answer added where the intake had none.
  const added = buyerWants(intake({}), [change(1, { colors: 'Red', city: 'Dallas, TX', search_radius: 'Within 100 miles' })]);
  assert.deepEqual(names(added.colors.wanted), ['Red']);
  assert.equal(added.colors.changed.was, '');
  assert.equal(added.facts.find(fact => fact.label === 'How far').value, 'Within 100 miles · from Dallas, TX');
  assert.equal(added.limits.radius_miles, 100);
  // A colors answer cleared.
  assert.deepEqual(buyerWants(intake({ colors: 'Red' }), [change(1, { colors: '' })]).colors,
    { text: '', any: false, wanted: [], avoided: [], interior: [], changed: { at: change(1, {}).occurred_at, actor: 'claude', was: 'Red' } });
});

test('wantAnswers lists every key a change may set, with the intake answer and the current one in words', () => {
  const answers = wantAnswers(intake({ timeline: '1-month', colors: 'White', email: 'x@example.test', delivery_address: '12 Secret Lane' }),
    [change(1, { colors: 'White or silver' })]);
  assert.deepEqual(answers.map(answer => answer.key), Object.keys(WANT_KEYS));
  assert.deepEqual(answers.find(answer => answer.key === 'timeline'), { key: 'timeline', line: 'Timing', intake: 'Within a month', now: 'Within a month' });
  assert.deepEqual(answers.find(answer => answer.key === 'colors'), { key: 'colors', line: 'Colors', intake: 'White', now: 'White or silver' });
  assert.deepEqual(answers.find(answer => answer.key === 'city'), { key: 'city', line: 'How far', intake: '78701', now: '78701' });
  assert.ok(!JSON.stringify(answers).includes('Secret Lane'));
  for (const key of ['email', 'phone', 'name', 'delivery_address', 'trade_identifier', 'consultation_questions']) assert.ok(!Object.hasOwn(WANT_KEYS, key), key);
});

test('answers with no firm limit set none, and an empty intake still renders', () => {
  const wants = buyerWants(intake({ budget: 'About $550 a month', max_mileage: 'Flexible', model_years: 'Any year', search_radius: 'Anywhere in the US', trade_in: 'No trade-in', trade_vehicle: 'ignored' }));
  assert.deepEqual(wants.limits, { max_mileage: null, budget_cents: null, min_year: null, radius_miles: null });
  assert.equal(wants.facts.find(fact => fact.label === 'Trade-in').value, 'No trade-in');
  assert.equal(wants.colors, null);
  assert.equal(buyerWants(intake({ budget: '$35,000–$40,000' })).limits.budget_cents, 4000000, 'the top of a range');
  assert.equal(buyerWants(intake({ budget: '42k' })).limits.budget_cents, 4200000);
  assert.deepEqual(buyerWants({ city: null, fields: null }).facts, []);
});

test('a car is flagged only where it is checked against a firm answer', () => {
  const wants = buyerWants(intake({ colors: 'Blue or gray, but not white', max_mileage: 'Under 60,000 mi', budget: '$38,000', model_years: '2022 or newer', search_radius: 'Within 250 miles' }));
  const flags = car => carFlags({ title: '2023 Toyota RAV4', color: 'Blue', mileage: 20000, price_cents: 3000000, ...car }, wants).map(flag => `${flag.tone}: ${flag.text}`);
  assert.deepEqual(flags({}), []);
  assert.deepEqual(flags({ color: 'Platinum White Pearl' }), ['warn: White: a color they ruled out']);
  assert.deepEqual(flags({ color: 'Soul Red Crystal' }), ['note: Red: not a color they named']);
  assert.deepEqual(flags({ color: 'Lunar Rock' }), [], 'a color with no swatch is never flagged');
  assert.deepEqual(flags({ mileage: 72500 }), ['warn: 12,500 mi over their limit']);
  assert.deepEqual(flags({ title: '2020 Toyota RAV4 XLE' }), ['warn: 2020: older than the 2022 they asked for']);
  assert.deepEqual(flags({ dealer_location: 'Johnson City, TN (about 370 mi)' }), ['warn: 370 mi away, past their 250']);
  assert.deepEqual(flags({ price_cents: 3900000 }), ['warn: Asking price is $1,000 over their budget']);
  assert.deepEqual(flags({ price_cents: 3600000, est_otd_cents: 3950000 }), ['warn: Estimated total is $1,500 over their budget']);
  assert.deepEqual(flags({ est_otd_cents: 3950000, best_cents: 3790000 }), [], 'a written price under budget beats the estimate');
  // Open to any color: nothing about color is flagged.
  const open = buyerWants(intake({ colors: 'Open to any color' }));
  assert.deepEqual(carFlags({ title: '2023 Toyota RAV4', color: 'Black' }, open), []);
});

const VIN_A = '1HGCM82633A004352', VIN_B = '2T3P1RFV8RW000001';
const listings = [
  { rank: 1, title: '2024 Toyota RAV4 XLE', vin: VIN_A, dealer_name: 'Zzyzx Motors' },
  { rank: 2, title: '2023 Honda CR-V EX-L', vin: VIN_B, dealer_name: 'Sample Honda' },
  { rank: 3, title: '2024 Mazda CX-5', vin: null, dealer_name: 'Placeholder Mazda' },
  { rank: 4, title: '2024 Subaru Forester', vin: null, dealer_name: 'Quiet Subaru' }
];
let nextId = 1;
const event = (kind, dealer, hoursAgo, extra = {}) => ({
  id: nextId++, kind, dealer_name: dealer, vin: null, otd_cents: null, note: null, source_message_id: null,
  occurred_at: new Date(Date.UTC(2026, 11, 10, 12) - hoursAgo * 3600000).toISOString(), ...extra
});
const text = (guid, contact, hoursAgo, fromDealer, body) => ({
  message_guid: guid, contact_key: contact, from_dealer: fromDealer, body, unsent: false,
  sent_at: new Date(Date.UTC(2026, 11, 10, 12) - hoursAgo * 3600000).toISOString()
});

test('each car stands where the log, the first emails and the dealer texts put it', () => {
  const events = [
    event('first_email_sent', 'Zzyzx Motors', 72, { source_message_id: 'gmail-1' }),
    event('quote', 'Zzyzx Motors', 48, { vin: VIN_A, otd_cents: 3710000, source_message_id: 'gmail-2' }),
    event('counter', 'Zzyzx Motors', 30, { note: 'Asked them to take off the protection package', source_message_id: 'gmail-3' }),
    event('first_email_sent', 'Sample Honda', 70, { source_message_id: 'gmail-4' }),
    event('email_received', 'Sample Honda', 20, { note: 'Asked the buyer to come in', source_message_id: 'gmail-5' }),
    // A dealer contacted outside the shortlist, whose price came by text.
    event('quote', 'Offlist Auto', 10, { otd_cents: 3650000, note: 'Texted a price on a car they have coming in', source_message_id: 'text:G-9' }),
    // Never part of a car's standing.
    event('needs_mason', 'Zzyzx Motors', 1, { note: 'Should we counter again?' })
  ];
  const drafts = [
    { dealer_name: 'Placeholder Mazda', status: 'sent', sent_at: event('note', null, 60).occurred_at },
    { dealer_name: 'Quiet Subaru', status: 'pending', sent_at: null }
  ];
  const texts = {
    threads: [
      { contact_key: '5125550101', contact_name: 'Ruben · Zzyzx', last_synced_at: event('note', null, 0).occurred_at },
      { contact_key: '5125550109', contact_name: 'Dana · Offlist', last_synced_at: event('note', null, 0).occurred_at },
      { contact_key: '5125550177', contact_name: 'Pat · Unknown Dealer', last_synced_at: event('note', null, 0).occurred_at }
    ],
    messages: [
      text('G-1', '5125550101', 5, false, 'Any movement on the fee?'),
      text('G-2', '5125550101', 3, true, 'Best I can do is 36,900 out the door'),
      text('G-9', '5125550109', 10, true, 'We have one landing Friday, 36,500 OTD'),
      text('G-7', '5125550177', 2, true, 'Still interested?')
    ],
    // The deal's dealer list names Zzyzx's number; Offlist's thread is tied by its logged text.
    contacts: [{ phone_key: '5125550101', dealer_name: 'zzyzx motors' }]
  };
  const board = carBoard(listings, events, { drafts, texts });
  const byRank = Object.fromEntries(board.cars.map(car => [car.rank, car]));

  assert.equal(byRank[1].state, 'quoted');
  assert.equal(byRank[1].best_cents, 3710000);
  assert.deepEqual(byRank[1].channels.map(channel => channel.via), ['Text', 'Email'], 'newest channel first');
  assert.deepEqual([byRank[1].latest.type, byRank[1].latest.from_dealer, byRank[1].latest.text], ['text', true, 'Best I can do is 36,900 out the door']);
  assert.ok(!byRank[1].history.some(item => item.kind === 'needs_mason'));

  assert.equal(byRank[2].state, 'replied');
  assert.deepEqual([byRank[2].latest.type, byRank[2].latest.kind], ['event', 'email_received']);
  assert.deepEqual(byRank[2].channels.map(channel => channel.via), ['Email']);

  assert.equal(byRank[3].state, 'waiting', 'a sent first email with no reply');
  assert.deepEqual(byRank[3].channels.map(channel => channel.via), ['Email']);
  assert.equal(byRank[4].state, 'to_approve');
  assert.deepEqual(byRank[4].channels, []);

  assert.deepEqual(board.others.map(entry => [entry.dealer_name, entry.state, entry.best_cents, entry.channels.map(channel => channel.via)]),
    [['Offlist Auto', 'quoted', 3650000, ['Text']]]);
  // A contact's name is never matched to a dealer by guessing.
  assert.deepEqual(board.loose.map(thread => [thread.contact_name, thread.count, thread.last.text]), [['Pat · Unknown Dealer', 1, 'Still interested?']]);
});

test('agreed, dropped and a second car at one dealer', () => {
  const two = [
    { rank: 1, title: 'Car A', vin: VIN_A, dealer_name: 'Twin Motors' },
    { rank: 2, title: 'Car B', vin: VIN_B, dealer_name: 'Twin Motors' },
    { rank: 3, title: 'Car C', vin: null, dealer_name: 'Gone Motors' }
  ];
  const events = [
    event('first_email_sent', 'Twin Motors', 90),
    event('quote', 'Twin Motors', 50, { vin: VIN_A, otd_cents: 3600000 }),
    event('quote', 'Twin Motors', 49, { vin: VIN_B, otd_cents: 3900000 }),
    event('agreed', 'Twin Motors', 5, { vin: VIN_A, otd_cents: 3550000 }),
    event('quote', 'Gone Motors', 40, { otd_cents: 3400000 }),
    event('dropped', 'Gone Motors', 30, { note: 'Car sold' })
  ];
  const [a, b, c] = carBoard(two, events).cars;
  assert.deepEqual([a.state, a.best_cents], ['agreed', 3550000]);
  assert.deepEqual([b.state, b.best_cents], ['quoted', 3900000]);
  assert.ok(!b.history.some(item => item.vin === VIN_A), 'the other car\'s price stays on the other card');
  assert.deepEqual([c.state, c.best_cents], ['dropped', null], 'a drop withdraws the dealer\'s price');
  assert.equal(carBoard(two, []).cars.every(car => car.state === 'not_contacted' && car.latest === null), true);
  // A note acknowledging Mason's answer carries the page's own marker, not an email.
  const acked = carBoard(two, [event('note', 'Gone Motors', 2, { note: 'Told them no', source_message_id: 'answer:41' })]).cars[2];
  assert.deepEqual([acked.state, acked.channels], ['waiting', []]);
});

test('the options they asked for come from what car they want, form codes, their own words and what the car needs to do, never a "no" clause', () => {
  const keys = fields => optionWants(fields).asked.map(option => option.key);
  assert.deepEqual(keys({ features: ['awd', 'sunroof', 'other'], features_other: 'Heated and ventilated seats, a hitch' }),
    ['awd', 'sunroof', 'heated-seats', 'ventilated-seats', 'towing']);
  assert.deepEqual(keys({ features: ['Heated seats', 'Apple CarPlay', 'Blind-spot monitor'] }), ['heated-seats', 'apple-carplay', 'blind-spot']);
  assert.deepEqual(keys({ needs: 'Needs a third row for the kids and Apple CarPlay. No sunroof, it leaks.', dealbreakers: 'No leather' }), ['apple-carplay', '3rd-row']);
  assert.deepEqual(keys({ features: 'awd, leather' }), ['awd', 'leather']);
  assert.deepEqual(optionWants({ features: ['Massage seats'], features_other: 'Ambient lighting' }).unchecked, ['Massage seats', 'Ambient lighting']);
  assert.deepEqual(optionWants({}), { asked: [], unchecked: [] });

  // A trim or package condition in the car answer: a named package is its own
  // ask, in their words, and a panoramic roof is one ask, not a sunroof too.
  const car = optionWants({ preferred_makes: 'A 2027 Mercedes GLC 350e, any trim, so long as it has the Driver Assistance Package and a panoramic sunroof' });
  assert.deepEqual(car.asked, [{ key: 'panoramic-roof', label: 'Panoramic roof' }, { key: 'package:driver assistance', label: 'Driver Assistance Package' }]);
  // A package that is a known option is that option; "not" rules a package out too.
  assert.deepEqual(keys({ features_other: 'Towing package, the M Sport pkg', notes: "Don't need the cold weather package" }), ['towing', 'package:m sport']);
  assert.deepEqual(optionWants({ features_other: 'Night Package' }).unchecked, []);
  assert.deepEqual(packagesIn('as long as the build includes both the Driver Assistance Package and the tech package'), ['Driver Assistance Package', 'Tech package']);
  // Driver-assist features in general are the safety suite; the named package is not.
  assert.deepEqual(keys({ needs: 'Good driver assist features' }), ['safety-suite']);
});

test('each option they asked for is a row: on file, not among the car\'s options, or nothing on file to tell', () => {
  const wants = { options: optionWants({ features: ['awd', 'sunroof', 'leather', 'heated-seats', '3rd-row', 'towing', 'fuel-efficient'] }) };
  const car = details => carOptions({ title: '2026 Range Rover Sport P460e Dynamic SE', details }, wants);
  const states = result => Object.fromEntries(result.options.map(option => [option.label, option.state]));
  const full = car({ drivetrain: '4WD', seats: '5', fuel_type: 'Plug-in hybrid', interior_color: 'Ebony Windsor leather',
    features: ['Panoramic roof', 'Heated and cooled front seats', 'Meridian sound'] });
  assert.deepEqual(states(full), { 'AWD / 4WD': 'has', Sunroof: 'has', 'Leather seats': 'has', 'Heated seats': 'has', 'Third row': 'not_listed',
    'Towing package': 'not_listed', 'Good fuel economy': 'has' });
  assert.equal(full.on_file, true);
  assert.deepEqual(full.options.map(option => option.label), wants.options.asked.map(option => option.label), 'in the order they asked');

  // Nothing on file: only what the title or a detail settles.
  const bare = car({});
  assert.equal(bare.on_file, false);
  assert.deepEqual(Object.values(states(bare)), Array(7).fill('unknown'));
  assert.deepEqual(Object.entries(states(car({ seats: '5 seats', drivetrain: 'FWD' }))).filter(([, state]) => state === 'not_listed').map(([label]) => label),
    ['AWD / 4WD', 'Third row']);

  // Near misses that are not the option.
  const near = car({ drivetrain: 'AWD', features: ['Leather-wrapped steering wheel', 'Leatherette seats', 'Heated steering wheel', 'Heated mirrors', 'Tow hooks', 'Panoramic View Monitor'] });
  assert.deepEqual(Object.entries(states(near)).filter(([, state]) => state === 'has').map(([label]) => label), ['AWD / 4WD']);
});

test('a named package and a panoramic roof tick only when the car\'s options name them', () => {
  const wants = { options: optionWants({ preferred_makes: 'GLC 350e with the Driver Assistance Package and a panoramic roof' }) };
  const check = features => Object.fromEntries(carOptions({ title: '2027 Mercedes-Benz GLC 350e 4MATIC', details: { features } }, wants).options
    .map(option => [option.label, option.state]));
  // Blind-spot and braking aids are standard on cars without the package, and a
  // plain sunroof or a panoramic camera is not a panoramic roof.
  assert.deepEqual(check(['Blind Spot System', 'Anti Collision System', 'Lane Keep Assist', 'Sunroof', 'Panoramic View Monitor']),
    { 'Panoramic roof': 'not_listed', 'Driver Assistance Package': 'not_listed' });
  // As a VIN decode names them.
  assert.deepEqual(check(['Driver Assistance Package', 'Exclusive Trim', 'Panorama Sunroof']),
    { 'Panoramic roof': 'has', 'Driver Assistance Package': 'has' });
  // Close enough to be the same package; a line that doesn't say package is a feature, not the package.
  assert.equal(check(['Driving Assistance Plus Package'])['Driver Assistance Package'], 'has');
  for (const line of ['Driver Assist Features', 'Active Driver Assist', 'Driver Attention Assist']) {
    assert.equal(check([line])['Driver Assistance Package'], 'not_listed', line);
  }
  const night = { options: optionWants({ features_other: 'Night Package' }) };
  assert.deepEqual(['Night Package', 'Night vision'].map(line => carOptions({ title: 'Car', details: { features: [line] } }, night).options[0].state), ['has', 'not_listed']);
});

test('the option checks read a VIN decode\'s wording, and a tow rating or parking aid is no towing package', () => {
  const wants = { options: optionWants({ features: ['towing', 'power-liftgate', 'premium-audio', 'camera-360'] }) };
  const state = features => Object.fromEntries(carOptions({ title: 'Car', details: { features } }, wants).options.map(option => [option.key, option.state]));
  assert.deepEqual(state(['Towing Package - 2000 Lbs', 'Power Closing Liftgate', 'Premium Speakers', '3D View Parking Device']),
    { towing: 'has', 'power-liftgate': 'has', 'premium-audio': 'has', 'camera-360': 'has' });
  assert.equal(state(['2,000-Lb Towing Capacity, Additional Equipment Required.', 'Trailer Assist', 'Tow hooks'])['towing'], 'not_listed');
  assert.equal(state(['Trailer Hitch'])['towing'], 'has');
});
