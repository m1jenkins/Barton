// Dealer suggestions (docs/adr/0008, db/020): a number that looks like a dealer on
// an open deal, waiting for Mason's yes or no on the ops page. The /patch-dealers
// skill finds them in his Patch calls and texts, and the Mac sync sends a Contacts
// tag that is one letter off a buyer's name. Nothing is filed until Mason approves
// one: that adds the number to the deal's dealer_text_contacts, and the next Mac
// sync copies its one-to-one thread as Dealer Texts (dealer-texts.js). Nothing here
// reaches the buyer's page.

import { KEEP_DAYS, listTextThreads } from './buyer-texts.js';
import { wantsNow } from './deal-board.js';
import { contactKey } from './dealer-texts.js';
import { display } from './intake-email.js';

const DAY = 86400000;
const SOURCES = Object.freeze(['patch', 'contact_tag']);
export const MAX_SUGGESTIONS = 50;
export const MAX_REASON = 200;

export class SuggestionError extends Error {
  constructor(problems) {
    super(`Fix these and send again:\n- ${problems.join('\n- ')}`);
    this.problems = problems;
  }
}

const oneLine = value => value.trim().replace(/\s+/g, ' ');

function line(value, path, problems, max, required = false) {
  if (value == null || value === '') {
    if (required) problems.push(`${path} is required`);
    return null;
  }
  if (typeof value !== 'string' || oneLine(value).length > max) { problems.push(`${path} must be text up to ${max} characters`); return null; }
  if (required && !oneLine(value)) problems.push(`${path} is required`);
  return oneLine(value) || null;
}

// { source, suggestions: [{ number, dealer_name, contact_name, reason }] },
// checked. Throws SuggestionError with every problem.
export function parseSuggestions({ source, suggestions } = {}) {
  const problems = [];
  if (!SOURCES.includes(source)) problems.push(`source must be one of ${SOURCES.join(', ')}`);
  if (!Array.isArray(suggestions) || !suggestions.length || suggestions.length > MAX_SUGGESTIONS) {
    throw new SuggestionError([...problems, `suggestions must be a list of 1 to ${MAX_SUGGESTIONS}`]);
  }
  const items = suggestions.map((suggestion, index) => {
    const path = `suggestions[${index}]`;
    const item = suggestion && typeof suggestion === 'object' && !Array.isArray(suggestion) ? suggestion : {};
    const key = typeof item.number === 'string' ? contactKey(item.number) : null;
    if (!key) problems.push(`${path}.number must be a phone number with its area code, or an email`);
    const dealer = line(item.dealer_name, `${path}.dealer_name`, problems, 200);
    const contact = line(item.contact_name, `${path}.contact_name`, problems, 200);
    return { key, dealer_name: dealer, contact_name: contact, reason: line(item.reason, `${path}.reason`, problems, MAX_REASON, true) };
  });
  if (problems.length) throw new SuggestionError(problems);
  return { source, suggestions: items };
}

const buyerKeys = threads => new Set(threads.flatMap(thread => [contactKey(thread.phone), contactKey(thread.email)]).filter(Boolean));

// What an agent is told about each number it sent. Only the first asks Mason anything.
const OUTCOMES = Object.freeze({
  suggested: 'Waiting for Mason on the ops page.',
  waiting: 'Already waiting for Mason on the ops page.',
  approved: 'Mason already approved it.',
  dismissed: 'Mason already said no, so it was not asked again.',
  already_filed: 'Already filed under this deal.',
  tagged_elsewhere: 'Its Contacts card is tagged for another open deal, and the tag wins. If the dealer works both deals, Mason adds this client to the tag.',
  buyer: 'An open deal\'s buyer has this number, so it is never filed as a dealer.'
});

// Saves the new ones as pending. Returns one result per suggestion, in order,
// with the end of its number and what happened, or { error: 'not_syncing' } for a
// deal that isn't open.
export async function saveSuggestions(sql, intakeId, { source, suggestions }) {
  const open = await listTextThreads(sql);
  if (!open.some(thread => thread.intake_id === intakeId)) return { error: 'not_syncing' };
  const buyers = buyerKeys(open);
  const openIds = new Set(open.map(thread => thread.intake_id));
  const threads = await sql`SELECT onboarding_id, contact_key, how FROM dealer_text_threads`;
  const listed = await sql`SELECT phone_key FROM dealer_text_contacts WHERE onboarding_id = ${intakeId}`;
  const filed = new Set([...listed.map(row => row.phone_key), ...threads.filter(row => row.onboarding_id === intakeId).map(row => row.contact_key)]);
  const elsewhere = new Set(threads.filter(row => row.onboarding_id !== intakeId && openIds.has(row.onboarding_id) && row.how === 'contact_tag')
    .map(row => row.contact_key));
  const results = [];
  for (const item of suggestions) {
    let outcome = buyers.has(item.key) ? 'buyer' : filed.has(item.key) ? 'already_filed' : elsewhere.has(item.key) ? 'tagged_elsewhere' : null;
    if (!outcome) {
      const [added] = await sql`INSERT INTO dealer_suggestions (onboarding_id, phone_key, dealer_name, contact_name, reason, source)
        VALUES (${intakeId}, ${item.key}, ${item.dealer_name}, ${item.contact_name}, ${item.reason}, ${source})
        ON CONFLICT (onboarding_id, phone_key) DO NOTHING RETURNING id`;
      if (added) outcome = 'suggested';
      else {
        const [row] = await sql`SELECT status FROM dealer_suggestions WHERE onboarding_id = ${intakeId} AND phone_key = ${item.key}`;
        outcome = row?.status === 'pending' ? 'waiting' : row?.status ?? 'waiting';
      }
    }
    results.push({ ending: item.key.slice(-4), outcome, means: OUTCOMES[outcome] });
  }
  return { results };
}

// The ones waiting for Mason on open deals, oldest first; onboardingId keeps it
// to one deal. No table yet (db/020 not applied) means none.
export async function loadSuggestions(sql, onboardingId = null) {
  try {
    return await sql`SELECT s.id, s.onboarding_id, s.phone_key, s.dealer_name, s.contact_name, s.reason, s.source, s.created_at, o.name
      FROM dealer_suggestions s JOIN onboarding_submissions o ON o.id = s.onboarding_id
      WHERE s.status = 'pending' AND (${onboardingId}::uuid IS NULL OR s.onboarding_id = ${onboardingId}::uuid)
        AND (SELECT e.kind FROM deal_events e WHERE e.onboarding_id = s.onboarding_id AND e.kind IN ('closed', 'reopened')
          ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) IS DISTINCT FROM 'closed'
      ORDER BY s.created_at, s.id`;
  } catch (error) {
    if (error?.code === '42P01') return [];
    throw error;
  }
}

// Mason's answer. Approving adds the number to the deal's dealer list in the same
// transaction. A repeated tap changes nothing. Returns an error message instead
// when the number can't be filed any more.
export async function decideSuggestion(sql, id, decision) {
  if (!['approve', 'dismiss'].includes(decision)) return { error: 'Unknown choice' };
  const open = await listTextThreads(sql);
  return sql.begin(async tx => {
    const [row] = await tx`SELECT id, onboarding_id, phone_key, dealer_name, contact_name FROM dealer_suggestions
      WHERE id = ${id} AND status = 'pending' FOR UPDATE`;
    if (!row) return { ok: true };
    if (decision === 'approve') {
      if (!open.some(thread => thread.intake_id === row.onboarding_id)) return { error: 'That deal is closed, so its dealers\' texts are no longer synced' };
      if (buyerKeys(open).has(row.phone_key)) return { error: 'That number belongs to an open deal\'s buyer, so it can\'t be filed as a dealer' };
      await tx`INSERT INTO dealer_text_contacts (onboarding_id, phone_key, dealer_name, contact_name, added_by)
        VALUES (${row.onboarding_id}, ${row.phone_key}, ${row.dealer_name}, ${row.contact_name}, 'mason')
        ON CONFLICT (onboarding_id, phone_key) DO NOTHING`;
    }
    await tx`UPDATE dealer_suggestions SET status = ${decision === 'approve' ? 'approved' : 'dismissed'}, decided_at = now() WHERE id = ${row.id}`;
    return { ok: true };
  });
}

// What the /patch-dealers skill matches a call against: each open deal with its
// buyer's name, what they want now (changes since the intake included, db/017),
// the cars and the dealers in its log. No phone numbers or emails: the skill
// sends a number and is told if it's already filed.
export async function listOpenDeals(sql) {
  const ids = new Set((await listTextThreads(sql)).map(thread => thread.intake_id));
  if (!ids.size) return [];
  const deals = await sql`SELECT d.id, d.onboarding_id, o.name, o.city, o.created_at, o.fields
    FROM deals d JOIN onboarding_submissions o ON o.id = d.onboarding_id ORDER BY o.created_at, o.id`;
  const changes = await sql`SELECT id, onboarding_id, kind, itemized, occurred_at FROM deal_events WHERE kind = 'wants_changed'`;
  const cars = await sql`SELECT deal_id, title, dealer_name FROM deal_listings ORDER BY deal_id, rank`;
  const logged = await sql`SELECT DISTINCT onboarding_id, dealer_name FROM deal_events WHERE dealer_name IS NOT NULL ORDER BY dealer_name`;
  const wants = deal => display(wantsNow(deal, changes.filter(row => row.onboarding_id === deal.onboarding_id)).fields.preferred_makes) || null;
  return deals.filter(deal => ids.has(deal.onboarding_id)).map(deal => ({
    intake_id: deal.onboarding_id, buyer: deal.name, city: deal.city ?? null, wants: wants(deal), intake_sent: deal.created_at,
    cars: cars.filter(car => car.deal_id === deal.id).map(car => ({ title: car.title, dealer: car.dealer_name ?? null })),
    dealers_in_log: logged.filter(row => row.onboarding_id === deal.onboarding_id).map(row => row.dealer_name)
  }));
}

// A deal's suggestions go 30 days after its latest close, with its texts.
export async function cleanupSuggestions({ sql, now = Date.now() }) {
  const deleted = await sql`DELETE FROM dealer_suggestions s USING (
      SELECT d.onboarding_id FROM deals d
      JOIN LATERAL (SELECT e.kind, e.occurred_at FROM deal_events e
        WHERE e.onboarding_id = d.onboarding_id AND e.kind IN ('closed', 'reopened')
        ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) last ON true
      WHERE last.kind = 'closed' AND last.occurred_at < ${new Date(now - KEEP_DAYS * DAY).toISOString()}::timestamptz) due
    WHERE s.onboarding_id = due.onboarding_id
    RETURNING s.id`;
  return { deleted: deleted.length };
}
