import test from 'node:test';
import assert from 'node:assert/strict';
import { questions, stepsFor, normalizeAnswer, restoreState, nextQuestion, progress, isComplete, answerQuestion, skipQuestion, formValues, questionForControl, firstName } from './intake.js';
import { validateOnboardingPayload } from '../api/_lib/validation.js';

const reply = (state, ...answers) => answers.reduce((current, answer) => answerQuestion(current, answer, 'concierge'), state);
const usedBuyer = () => reply(restoreState(), 'I’m looking for a Miata', 'Used', '2019-2023', '40k', '$30k', 'Financing', 'Not yet', 'Yes', '2018 Honda Civic, 70k miles', 'ASAP', '78701', 'Nationwide', 'Weekend drives', 'Blue, not white', '100 Congress Ave, Austin', 'Jane Smith', '512.555.0100', 'Jane@Example.com', 'Text', 'Soft top only');

test('a used-car buyer answers every question in order and finishes', () => {
  const state = usedBuyer();
  assert.equal(nextQuestion(state, 'concierge'), null);
  assert.equal(isComplete(state, 'concierge'), true);
  assert.deepEqual(progress(state, 'concierge'), { done: 20, total: 20 });
  assert.deepEqual(state.answers, {
    preferred_makes: 'Mazda MX-5 Miata', condition: 'Used', model_years: '2019–2023', max_mileage: 'Under 40,000 mi', budget: 'Up to $30,000 out the door',
    payment_method: 'Financing', financing_status: 'Not yet', trade_in: 'Yes, I have a trade-in', trade_vehicle: '2018 Honda Civic, 70k miles', timeline: 'As soon as possible',
    city: '78701', search_radius: 'Anywhere in the US', needs: 'Weekend drives', colors: 'Blue, not white', delivery_address: '100 Congress Ave, Austin', name: 'Jane Smith', phone: '(512) 555-0100',
    email: 'jane@example.com', contact_preference: 'Text', notes: 'Soft top only',
  });
  assert.equal(firstName(state), 'Jane');
});

test('the location question takes a ZIP code and nothing else', () => {
  const zip = questions.find(question => question.key === 'city');
  assert.equal(zip.label, 'ZIP code');
  assert.equal(zip.inputMode, 'numeric');
  assert.equal(zip.autocomplete, 'postal-code');
  assert.equal(zip.choices, undefined);
  assert.equal(normalizeAnswer('city', '78701'), '78701');
  assert.equal(normalizeAnswer('city', ' 02134 '), '02134');
  // ZIP+4 from autofill keeps the first five digits.
  assert.equal(normalizeAnswer('city', '78701-1234'), '78701');
  assert.equal(normalizeAnswer('city', '78701 1234'), '78701');
  for (const answer of ['Austin, TX', '7870', '787011', 'ABCDE', '78701-12']) {
    assert.throws(() => normalizeAnswer('city', answer), /5-digit ZIP code/, answer);
  }
  // The chat's input stops at 10 characters, so longer answers never reach the ZIP check.
  assert.throws(() => normalizeAnswer('city', 'Austin, TX 78701'), /10 characters/);
  assert.throws(() => normalizeAnswer('city', ''), /Add an answer/);
  // A city saved before the change is dropped, so the chat asks for the ZIP again.
  assert.equal(restoreState({ version: 1, answers: { city: 'Austin, TX' } }).answers.city, undefined);
  assert.equal(answerQuestion(usedBuyer(), 'Change my zip to 78702', 'concierge').answers.city, '78702');
});

test('new cars skip model years and mileage, cash skips pre-approval, and no trade skips the trade question', () => {
  const state = reply(restoreState(), 'A Toyota RAV4 Hybrid', 'New', '45000', 'Cash', 'No');
  assert.equal(nextQuestion(state, 'concierge').key, 'timeline');
  const keys = stepsFor(state.answers, 'concierge').map(question => question.key);
  for (const key of ['model_years', 'max_mileage', 'financing_status', 'trade_vehicle']) assert.ok(!keys.includes(key), key);
});

test('only Steer Me Right Pro asks where the car should be delivered', () => {
  assert.ok(stepsFor({}, 'concierge').some(question => question.key === 'delivery_address'));
  assert.ok(!stepsFor({}, 'full_service').some(question => question.key === 'delivery_address'));
});

test('the Steer Me Right plan covers new cars only: it never asks new or used, and always sends new', () => {
  const state = [ 'A Toyota RAV4 Hybrid', '$45k', 'Cash', 'No'].reduce((current, answer) => answerQuestion(current, answer, 'full_service'), restoreState());
  assert.equal(state.answers.condition, undefined);
  const keys = stepsFor(state.answers, 'full_service').map(question => question.key);
  for (const key of ['condition', 'model_years', 'max_mileage', 'delivery_address']) assert.ok(!keys.includes(key), key);
  assert.equal(formValues(state, 'full_service').condition, 'new');
  const edited = answerQuestion({ ...state, editing: 'condition' }, 'Used', 'full_service');
  assert.equal(formValues(edited, 'full_service').condition, 'new', 'an edited answer still sends new');
  assert.equal(formValues(edited, 'full_service').max_mileage, '');
  assert.ok(stepsFor({}, 'concierge').some(question => question.key === 'condition'));
});

test('the budget is the all-in, out-the-door amount, or a monthly payment', () => {
  assert.equal(normalizeAnswer('budget', '$45,000'), 'Up to $45,000 out the door');
  assert.equal(normalizeAnswer('budget', 'under 42k OTD'), 'Up to $42,000 out the door');
  assert.equal(normalizeAnswer('budget', '$650/month'), 'Up to $650 a month');
  assert.equal(normalizeAnswer('budget', 'about 600 a month'), 'Up to $600 a month');
  assert.equal(normalizeAnswer('budget', '30-40k'), '$30,000–$40,000 out the door');
  assert.equal(normalizeAnswer('budget', '$40k, a bit more for the right car'), '$40k, a bit more for the right car');
  assert.match(questions.find(question => question.key === 'budget').hint, /taxes, fees and delivery/);
});

test('the budget is free text: any amount, and any answer at all, is kept', () => {
  assert.equal(normalizeAnswer('budget', '$65,000'), 'Up to $65,000 out the door');
  assert.equal(normalizeAnswer('budget', '75k'), 'Up to $75,000 out the door');
  assert.equal(normalizeAnswer('budget', '$1,200,000'), 'Up to $1,200,000 out the door');
  assert.equal(normalizeAnswer('budget', '$15,000,000'), 'Up to $15,000,000 out the door');
  assert.equal(normalizeAnswer('budget', '$100,000+'), '$100,000+');
  for (const text of ['flexible', 'Not sure', 'depends on the car', 'seventy thousand', 'under 40,000 miles', '40k-30k', '0', '$0 down, 650 a month', '-5000']) {
    assert.equal(normalizeAnswer('budget', text), text.charAt(0).toUpperCase() + text.slice(1), text);
  }
  assert.throws(() => normalizeAnswer('budget', ''), /Add an answer/, 'budget is still required');
  assert.throws(() => normalizeAnswer('budget', 'x'.repeat(301)), /300 characters/, 'and still within the server’s limit');
  for (const tier of ['full_service', 'concierge', 'private_client']) {
    assert.equal(stepsFor({}, tier).find(question => question.key === 'budget').choices, undefined, `${tier} offers no budget quick picks`);
  }
});

test('answers are checked the way the form and server check them', () => {
  assert.equal(normalizeAnswer('phone', '+1 (512) 555-0100'), '+1 (512) 555-0100');
  assert.equal(normalizeAnswer('phone', '1 512 555 0100'), '(512) 555-0100');
  assert.throws(() => normalizeAnswer('phone', '555-0100'), /area code/);
  assert.throws(() => normalizeAnswer('email', 'jane@example'), /doesn’t look right/);
  assert.throws(() => normalizeAnswer('email', 'jane smith@example.com'), /doesn’t look right/);
  assert.throws(() => normalizeAnswer('model_years', '2023-2019'), /earlier year first/);
  assert.throws(() => normalizeAnswer('max_mileage', '$40,000'), /sounds like a price/);
  assert.throws(() => normalizeAnswer('preferred_makes', 'not sure'), /kind of car/);
  assert.throws(() => normalizeAnswer('notes', 'x'.repeat(1001)), /1,000 characters/);
  assert.equal(normalizeAnswer('model_years', '2020+'), '2020 or newer');
  assert.equal(normalizeAnswer('search_radius', '100'), 'Within 100 miles');
});

test('required questions cannot be skipped; optional ones can', () => {
  let state = reply(restoreState(), 'Miata', 'Used');
  assert.throws(() => answerQuestion(restoreState(), 'skip', 'concierge'), /need this one/);
  state = skipQuestion(state, 'concierge');
  assert.equal(state.skipped.model_years, true);
  assert.equal(nextQuestion(state, 'concierge').key, 'max_mileage');
  assert.equal(skipQuestion(reply(state, 'Flexible'), 'concierge').answers.budget, undefined, 'budget is required, so skipping it does nothing');
});

test('“change my budget to …” edits an earlier answer and keeps the current question waiting', () => {
  const state = reply(restoreState(), 'Miata', 'New', '$30k', 'change my budget to $35k');
  assert.equal(state.answers.budget, 'Up to $35,000 out the door');
  assert.equal(nextQuestion(state, 'concierge').key, 'payment_method');
});

test('editing reopens one question and then returns to the next unanswered one', () => {
  let state = reply(restoreState(), 'Miata', 'New', '$30k');
  state = { ...state, editing: 'preferred_makes' };
  assert.equal(nextQuestion(state, 'concierge').key, 'preferred_makes');
  state = answerQuestion(state, 'A Mazda CX-5', 'concierge');
  assert.equal(state.answers.preferred_makes, 'Mazda CX-5');
  assert.equal(nextQuestion(state, 'concierge').key, 'payment_method');
});

test('a saved conversation is restored, and invalid saved answers are dropped', () => {
  const state = restoreState({ version: 1, answers: { preferred_makes: 'miata', budget: 'flexible', email: 'not-an-email' }, skipped: { model_years: true, budget: true }, editing: 'nope' });
  assert.deepEqual(state, { version: 1, answers: { preferred_makes: 'Mazda MX-5 Miata', budget: 'Flexible' }, skipped: { model_years: true }, editing: null });
  assert.deepEqual(restoreState({ version: 2, answers: { preferred_makes: 'Miata' } }).answers, {});
});

test('form values use the form’s own option values and fill typed fields with the same meaning', () => {
  const values = formValues(usedBuyer(), 'concierge');
  assert.equal(values.condition, 'used');
  assert.equal(values.payment_method, 'finance');
  assert.equal(values.trade_in, 'yes');
  assert.equal(values.timeline, 'asap');
  assert.equal(values.contact_preference, 'text');
  assert.equal(values.year_min, '2019');
  assert.equal(values.max_mileage, '40000');
  assert.equal(values.trade_mileage, '70000');
  assert.equal(values.vehicle_type, 'coupe');
  assert.equal(values.budget, 'Up to $30,000 out the door');
  assert.equal(values.delivery_address, '100 Congress Ave, Austin');
});

test('changing an answer clears values the new answer no longer asks for', () => {
  const state = answerQuestion({ ...usedBuyer(), editing: 'condition' }, 'New', 'concierge');
  const values = formValues(state, 'concierge');
  assert.equal(values.condition, 'new');
  assert.equal(values.model_years, '');
  assert.equal(values.year_min, '');
  assert.equal(values.max_mileage, '');
});

test('typed answers outside the listed choices are sent in the buyer’s words', () => {
  const state = reply(restoreState(), 'Miata', 'New or lightly used', '2021 or newer');
  assert.equal(state.answers.condition, 'New or lightly used');
  assert.equal(formValues(state, 'concierge').condition, 'New or lightly used');
  assert.equal(nextQuestion(state, 'concierge').key, 'max_mileage', 'anything but “New” asks about mileage');
});

for (const tier of ['full_service', 'concierge']) {
  test(`every ${tier} chat answer is kept by the server, none dropped`, () => {
    let state = restoreState();
    for (const question of stepsFor({ condition: 'Used', payment_method: 'Financing', trade_in: 'Maybe' }, tier)) state.answers[question.key] = normalizeAnswer(question.key, {
      preferred_makes: 'Mazda MX-5 Miata', condition: 'Used', model_years: '2019–2023', max_mileage: 'Under 40,000 mi', budget: '$30,000', payment_method: 'Financing', financing_status: 'Not yet',
      trade_in: 'Maybe', trade_vehicle: '2018 Civic, 70k miles', timeline: 'Within 2 weeks', city: '78701', search_radius: '250 miles', needs: 'Two car seats', colors: 'Any',
      delivery_address: '100 Congress Ave, Austin', name: 'Jane Smith', phone: '512-555-0100', email: 'jane@example.com', contact_preference: 'Call', notes: 'Soft top',
    }[question.key]);
    assert.equal(isComplete(state, tier), true);
    const fields = Object.fromEntries(Object.entries(formValues(state, tier)).filter(([, value]) => value));
    const result = validateOnboardingPayload({ tier, session_id: 'cs_test_abc12345', fields });
    const kept = { ...result.fields, name: result.name, email: result.email, phone: result.phone, city: result.city };
    assert.deepEqual(Object.keys(fields).filter(key => !(key in kept)), [], 'the server allowlist drops these');
    assert.equal(kept.budget, 'Up to $30,000 out the door');
  });
}

test('form controls lead back to the question that fills them', () => {
  assert.equal(questionForControl('year_min').key, 'model_years');
  assert.equal(questionForControl('email').key, 'email');
  assert.equal(questionForControl('features'), null);
});

test('no question or hint says “brief”', () => {
  assert.doesNotMatch(JSON.stringify(questions), /brief/i);
});

test('Private Client asks the Pro questions with its own prompts and no 200-mile cap', () => {
  const steps = stepsFor({}, 'private_client');
  const byKey = key => steps.find(question => question.key === key);
  assert.ok(byKey('delivery_address'), 'delivery is asked');
  assert.match(byKey('budget').placeholder, /\$140,000/);
  assert.match(byKey('preferred_makes').placeholder, /Porsche 911/);
  assert.deepEqual(byKey('search_radius').choices, ['Within 50 miles', 'Within 250 miles', 'Anywhere in the US']);
  assert.match(stepsFor({ trade_in: 'Maybe' }, 'private_client').find(question => question.key === 'trade_vehicle').hint, /trade-in support/);
  // The shared questions are untouched for the other plans.
  assert.match(stepsFor({}, 'concierge').find(question => question.key === 'budget').placeholder, /\$42,000/);
});
