#!/usr/bin/env node
// Copies Buyer Texts (docs/adr/0004) from the Messages app on Mason's Mac to
// Neon, so agents can read what a buyer said:
//
//   node scripts/imessage-sync.mjs            sync once
//   node scripts/imessage-sync.mjs --dry-run  show which numbers and how many texts would go, sending nothing
//   node scripts/imessage-sync.mjs install    run it every 10 minutes (a LaunchAgent), and once now
//   node scripts/imessage-sync.mjs uninstall  stop the schedule
//
// It asks /api/car-search which deals are open, with each intake's phone and
// email, and reads only those one-to-one threads, from a week before the intake,
// and the group chats with that buyer that began in the same window (adr/0007).
// No other thread on the Mac is read or sent. A number two open deals share is
// skipped. Needs CAR_SEARCH_TOKEN in .env.local, and macOS Full Disk Access for
// the Node binary that runs it. The log holds names and counts, never message text.
//
// Dealer Texts (docs/adr/0005) go the same way. A dealer's Contacts card keeps
// a dealer-only name ("Ruben · Hamer Toyota") and says which client it is for
// in Notes, on a line like "SMR: Ace" or "SMR: Ace, Charles". Each name must
// match exactly one open deal's buyer (first name, or more of the name when two
// buyers share it). A shortened name of four letters or more ("Alex" for
// "Alexandra") counts when it fits one open deal and no closed one. A name one
// letter off is only suggested to Mason on the ops page; anything else is skipped
// and logged, never guessed. A card whose tags name no open deal is synced only if
// its number is on a deal's dealer_text_contacts list in Neon. A buyer's own
// number is never a dealer.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { localEnv } from './car-search.mjs';
import { contactDatabases, contactName, findGroups, handleKey, loadContacts, readGroup, readThread } from './imessage-thread.mjs';

const LABEL = 'com.steermeright.imessage-sync';
const INTERVAL_SECONDS = 600;
const MAX_BATCH_BYTES = 200000; // the endpoint reads at most 262144
const MAX_BATCH_COUNT = 500;

// A ten-digit US number that can't be real: one digit repeated (0000000000),
// or an area code or exchange starting with 0 or 1, which US numbers never do.
export function fakePhone(key) {
  return /^\d{10}$/.test(key) && (/^(\d)\1{9}$/.test(key) || !/^[2-9]\d{2}[2-9]\d{6}$/.test(key));
}

// Which handles to read for each open deal. A phone with fewer than ten digits,
// or a fake one, is ignored; a number or email two deals share is dropped from both.
export function planThreads(threads) {
  const owners = new Map();
  const plans = threads.map((thread) => {
    const phone = handleKey(thread.phone);
    const keys = [...new Set([fakePhone(phone) ? null : phone, handleKey(thread.email)].filter(Boolean))];
    for (const key of keys) owners.set(key, (owners.get(key) ?? 0) + 1);
    return { intake_id: thread.intake_id, keys, since: new Date(thread.since) };
  });
  const ready = [];
  const skipped = [];
  for (const plan of plans) {
    const keys = plan.keys.filter((key) => owners.get(key) === 1);
    if (keys.length) ready.push({ ...plan, keys });
    else skipped.push({ intake_id: plan.intake_id, reason: plan.keys.length ? 'shares its number with another open deal' : 'has no usable phone or email' });
  }
  return { ready, skipped };
}

// One message as the endpoint takes it. Unsent texts go with no words.
export function toPayload(message) {
  if (!message.guid || !message.date) return null;
  return {
    guid: message.guid,
    sent_at: message.date.toISOString(),
    from_buyer: !message.fromMe,
    body: message.unsent ? '' : message.text.slice(0, 20000),
    service: message.service ? message.service.slice(0, 20) : null,
    unsent: message.unsent,
    edited: message.edited,
    attachments: message.attachments.slice(0, 20).map((file) => ({
      name: (file.name || (file.path ? basename(file.path) : '') || '').slice(0, 200) || null,
      mime: file.mime ? file.mime.slice(0, 100) : null
    }))
  };
}

const cardsByKey = (contacts) => new Map(contacts.flatMap((card) => card.keys.map((key) => [key, card])));

// How a group's other people are named: by their Contacts card, or by the last
// four digits, so a stranger's full number isn't copied.
export function personName(key, cards) {
  const card = cards.get(key);
  if (card) return contactName(card).slice(0, 200);
  return /^\d{10}$/.test(key ?? '') ? `number ending ${key.slice(-4)}` : 'someone not in Contacts';
}

// Which of a buyer's group chats go with the deal. One that began before the
// deal's window is a personal chat, and one with two open deals' buyers belongs
// to neither, so both stay on the Mac. otherBuyers: the other open deals' keys.
export function planGroups(plan, groups, otherBuyers, cards) {
  const ready = [];
  const skipped = [];
  for (const group of groups) {
    const others = group.people.filter((key) => !plan.keys.includes(key));
    const name = others.map((key) => personName(key, cards)).join(', ').slice(0, 200);
    if (others.some((key) => otherBuyers.has(key))) skipped.push({ name, reason: 'has two open deals\' buyers in it' });
    else if (!group.started || group.started < plan.since) skipped.push({ name, reason: 'began before this deal' });
    else ready.push({ ...group, name });
  }
  return { ready, skipped };
}

// A group message as the texts action takes it: from_buyer only from the buyer's
// own number or email, and everyone else but Mason named in sender.
export function toGroupPayload(message, { group, keys, cards }) {
  const payload = toPayload(message);
  if (!payload) return null;
  const fromBuyer = !message.fromMe && keys.includes(message.sender);
  // A chat with only the buyer, by phone and email, has no one else to name.
  if (!group) return { ...payload, from_buyer: fromBuyer };
  return { ...payload, from_buyer: fromBuyer, group, sender: message.fromMe || fromBuyer ? null : personName(message.sender, cards) };
}

// Splits messages so each request stays under the endpoint's body limit.
export function batches(messages, { maxBytes = MAX_BATCH_BYTES, maxCount = MAX_BATCH_COUNT } = {}) {
  const out = [];
  let current = [];
  let size = 0;
  for (const message of messages) {
    const bytes = Buffer.byteLength(JSON.stringify(message)) + 1;
    if (current.length && (size + bytes > maxBytes || current.length >= maxCount)) {
      out.push(current);
      current = [];
      size = 0;
    }
    current.push(message);
    size += bytes;
  }
  if (current.length || !out.length) out.push(current);
  return out;
}

// The client names a contact's Notes file it under: every "SMR: ..." line,
// split on commas, semicolons, "&" and "and". Case and spacing don't matter.
export function smrTags(note) {
  const names = [];
  for (const match of String(note ?? '').matchAll(/\bSMR\s*:\s*([^\r\n]*)/gi)) {
    for (const name of match[1].split(/[,;&]|\band\b/i)) {
      const clean = name.replace(/\s+/g, ' ').trim();
      if (clean && !names.some((seen) => seen.toLowerCase() === clean.toLowerCase())) names.push(clean);
    }
  }
  return names;
}

const words = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .split(/[^a-z0-9']+/).filter(Boolean);

// A tag names a buyer when each of its words is one of the buyer's name words:
// "Ace" and "Ace Aguilera" both name "Ace Aguilera"; "Al" doesn't name "Alex".
export function tagNamesBuyer(tag, buyerName) {
  const have = new Set(words(buyerName));
  const want = words(tag);
  return want.length > 0 && want.every((word) => have.has(word));
}

// A shortened name: each word is a name word, or the first four letters or more
// of one. "Alex" is short for "Alexandra"; "Al" is too short to say.
export function tagShortensBuyer(tag, buyerName) {
  const have = words(buyerName);
  const want = words(tag);
  return want.length > 0 && want.every((word) => have.some((name) => name === word || (word.length >= 4 && name.startsWith(word))));
}

// One letter added, left out, changed or swapped with the next.
function oneLetterOff(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  const restA = a.slice(start);
  const restB = b.slice(start);
  return restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1)
    || (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2));
}

// A likely typo, for names of five letters or more that start the same. "Maria"
// and "Marie" are one letter apart too, so this is only ever a suggestion.
export function tagMisspellsBuyer(tag, buyerName) {
  const have = words(buyerName);
  const want = words(tag);
  return want.length > 0 && want.every((word) => have.some((name) => name === word
    || (word.length >= 5 && name.length >= 5 && word[0] === name[0] && oneLetterOff(word, name))));
}

// The open deal one tag names: { deal }, or { reason } when it isn't filed. open
// is true when the tag may still mean an open deal, and suggest is the deal of a
// likely typo. closedBuyers are the closed deals' buyer names; without them (a
// site that doesn't send them yet) only whole names match.
export function matchTag(tag, deals, closedBuyers = null) {
  const said = `"SMR: ${tag}"`;
  const exact = deals.filter((deal) => tagNamesBuyer(tag, deal.buyer_name));
  if (exact.length === 1) return { deal: exact[0], open: true };
  if (exact.length) return { open: true, reason: `${said} matches ${exact.length} open deals; add the client's last name to the tag` };
  const none = { open: false, reason: `${said} matches no open deal` };
  if (!closedBuyers) return none;
  // A client back for a second car is open under the same name, not a past client.
  const openNames = new Set(deals.map((deal) => words(deal.buyer_name).join(' ')));
  const past = closedBuyers.some((name) => !openNames.has(words(name).join(' ')) && tagShortensBuyer(tag, name));
  const short = deals.filter((deal) => tagShortensBuyer(tag, deal.buyer_name));
  if (past && short.length) return { open: true, reason: `${said} could be a past client or an open deal; use the client's full name` };
  if (past) return { open: false, reason: `${said} names a client whose deal is closed` };
  if (short.length === 1) return { deal: short[0], open: true };
  if (short.length) return { open: true, reason: `${said} is short for ${short.length} open deals' buyers; use the client's full name` };
  const typo = deals.filter((deal) => tagMisspellsBuyer(tag, deal.buyer_name));
  return typo.length === 1 ? { ...none, suggest: typo[0] } : none;
}

const usableKey = (value) => {
  const key = handleKey(value);
  return key && !fakePhone(key) ? key : null;
};

// Which dealer threads to send, from the open deals (GET ?texts=dealers) and the
// Mac's contacts. Returns { ready: [{ intake_id, since, contact: { key, name,
// how }, keys }], skipped: [{ who, reason }], suggested: [{ intake_id, number,
// contact_name, reason }] }. A card whose tag names an open deal, or might, is
// filed only by its tags. The deal lists cover every other card, so a dealer
// still tagged for a past client can be listed for a new one.
export function planDealerThreads(deals, contacts, { closedBuyers = null } = {}) {
  const buyerKeys = new Set(deals.flatMap((deal) => [usableKey(deal.buyer_phone), usableKey(deal.buyer_email)]).filter(Boolean));
  const ready = new Map();
  const skipped = [];
  const suggested = [];
  const listedKeys = new Set(deals.flatMap((deal) => (deal.dealer_contacts ?? []).map((listed) => listed.key)));
  const add = (deal, contact, keys) => {
    const id = `${deal.intake_id}|${contact.key}`;
    if (!ready.has(id)) ready.set(id, { intake_id: deal.intake_id, since: new Date(deal.since), contact, keys });
  };
  const taggedKeys = new Set();
  for (const card of contacts) {
    const tags = smrTags(card.note);
    if (!tags.length) continue;
    const name = contactName(card);
    const keys = [...new Set(card.keys.filter((key) => !fakePhone(key)))];
    if (!keys.length) { skipped.push({ who: name, reason: 'has an SMR tag but no usable phone or email' }); continue; }
    if (keys.some((key) => buyerKeys.has(key))) { skipped.push({ who: name, reason: 'has an SMR tag but is an open deal\'s buyer, so it is never synced as a dealer' }); continue; }
    for (const tag of tags) {
      const match = matchTag(tag, deals, closedBuyers);
      if (match.open) keys.forEach((key) => taggedKeys.add(key));
      if (match.deal) { add(match.deal, { key: keys[0], name, how: 'contact_tag' }, keys); continue; }
      skipped.push({ who: name, reason: match.reason });
      if (match.suggest && !listedKeys.has(keys[0])) {
        suggested.push({ intake_id: match.suggest.intake_id, number: keys[0], contact_name: name?.slice(0, 200) ?? null,
          reason: `Its Contacts card says "SMR: ${tag}", one letter off this buyer's name`.slice(0, 200) });
      }
    }
  }
  const cardOf = cardsByKey(contacts);
  for (const deal of deals) {
    for (const listed of deal.dealer_contacts ?? []) {
      const key = usableKey(listed.key);
      if (!key || taggedKeys.has(key)) continue;
      const card = cardOf.get(key);
      const name = card ? contactName(card) : [listed.contact_name, listed.dealer_name].filter(Boolean).join(' · ') || null;
      if (buyerKeys.has(key)) { skipped.push({ who: name || `…${key.slice(-4)}`, reason: 'is on a dealer list but is an open deal\'s buyer' }); continue; }
      add(deal, { key, name, how: 'dealer_list' }, [key]);
    }
  }
  return { ready: [...ready.values()], skipped, suggested };
}

// A message as the dealer_texts action takes it: from_dealer in place of from_buyer.
export function toDealerPayload(message) {
  const payload = toPayload(message);
  if (!payload) return null;
  const { from_buyer: fromOther, ...rest } = payload;
  return { ...rest, from_dealer: fromOther };
}

// Sends the dealer threads. Problems with one dealer or with the server are
// logged and counted; they never stop the Buyer Texts sync.
async function syncDealerTexts({ base, headers, fetchImpl, chatDb, home, contacts, contactsError, dryRun, log }) {
  const result = { dealers: 0, texts: 0, skipped: [], suggested: [], failed: [] };
  const listed = await fetchImpl(`${base}/api/car-search?texts=dealers`, { headers });
  const list = await listed.json().catch(() => ({}));
  if (!listed.ok || !list.ok || !Array.isArray(list.deals)) {
    result.unavailable = `couldn't get the open deals for dealer texts (HTTP ${listed.status}); the site may not have the update yet`;
    return result;
  }
  if (contactsError) {
    result.unavailable = contactsError;
    return result;
  }
  const { ready, skipped, suggested } = planDealerThreads(list.deals, contacts, { closedBuyers: Array.isArray(list.closed_buyers) ? list.closed_buyers : null });
  result.skipped = skipped;
  result.suggested = suggested;
  // The site keeps one suggestion per number and deal, so sending it again every
  // run changes nothing, and one Mason dismissed stays dismissed.
  for (const { intake_id: intakeId, ...suggestion } of dryRun ? [] : suggested) {
    try {
      const response = await fetchImpl(`${base}/api/car-search`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ intake_id: intakeId, action: 'suggest_dealers', source: 'contact_tag', suggestions: [suggestion] })
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      result.failed.push({ intake_id: intakeId, dealer: suggestion.contact_name, error: `suggestion not sent: ${error.message}` });
    }
  }
  for (const plan of ready) {
    result.dealers += 1;
    try {
      const thread = readThread(chatDb, plan.keys, { since: plan.since, home });
      const messages = thread.messages.map(toDealerPayload).filter(Boolean);
      if (dryRun) {
        log(`${plan.intake_id.slice(0, 8)}  dealer ${plan.contact.name ?? plan.contact.key} (${plan.contact.how})  ${messages.length} texts since ${plan.since.toISOString().slice(0, 10)}`);
        result.texts += messages.length;
        continue;
      }
      for (const batch of batches(messages)) {
        const response = await fetchImpl(`${base}/api/car-search`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ intake_id: plan.intake_id, action: 'dealer_texts', contact: plan.contact, messages: batch })
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok || !body.ok) throw new Error(body.error || `HTTP ${response.status}`);
        result.texts += body.saved;
      }
    } catch (error) {
      result.failed.push({ intake_id: plan.intake_id, dealer: plan.contact.name, error: error.message });
    }
  }
  return result;
}

// One thread's messages to the texts action, in batches. Returns how many it saved.
async function postTexts({ base, headers, fetchImpl, intakeId, messages }) {
  let saved = 0;
  for (const batch of batches(messages)) {
    const response = await fetchImpl(`${base}/api/car-search`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ intake_id: intakeId, action: 'texts', messages: batch })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.ok) throw new Error(body.error || `HTTP ${response.status}`);
    saved += body.saved;
  }
  return saved;
}

export async function syncTexts({
  environment = { ...localEnv(), ...process.env }, fetchImpl = fetch, home = homedir(),
  chatDb = join(home, 'Library/Messages/chat.db'), addressBookDir = join(home, 'Library/Application Support/AddressBook'),
  dryRun = false, log = console.log
} = {}) {
  const token = environment.CAR_SEARCH_TOKEN?.trim();
  if (!token) throw new Error('CAR_SEARCH_TOKEN is not set. Add it to .env.local (see "Car search" in docs/implementation-operations.md).');
  const base = (environment.CAR_SEARCH_URL?.trim() || 'https://www.steermeright.com').replace(/\/+$/, '');
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };

  const listed = await fetchImpl(`${base}/api/car-search?texts=threads`, { headers });
  const list = await listed.json().catch(() => ({}));
  if (!listed.ok || !list.ok || !Array.isArray(list.threads)) throw new Error(`Couldn't get the open deals (HTTP ${listed.status}); nothing was sent.`);
  const { ready, skipped } = planThreads(list.threads);

  // Contacts name the people in a group and hold the dealers' tags. Without them
  // a group's people show by the end of their number, and dealer texts wait.
  let contacts = [];
  let contactsError = null;
  try {
    contacts = loadContacts(contactDatabases(addressBookDir));
  } catch (error) {
    contactsError = /authoriz|not permitted|unable to open/i.test(error.message)
      ? `macOS blocked reading Contacts. Give Full Disk Access to ${process.execPath}.`
      : `couldn't read Contacts: ${error.message}`;
  }
  const cards = cardsByKey(contacts);
  const buyers = list.threads.map((thread) => ({ intake_id: thread.intake_id, keys: [usableKey(thread.phone), usableKey(thread.email)].filter(Boolean) }));

  const summary = { deals: ready.length, texts: 0, groups: 0, group_texts: 0, skipped, skipped_groups: [], failed: [] };
  for (const plan of ready) {
    let thread;
    try {
      thread = readThread(chatDb, plan.keys, { since: plan.since, home });
    } catch (error) {
      if (/authoriz|not permitted|unable to open/i.test(error.message)) {
        throw new Error(`macOS blocked reading Messages. Give Full Disk Access to ${process.execPath} (System Settings > Privacy & Security > Full Disk Access).`);
      }
      throw error;
    }
    const messages = thread.messages.map(toPayload).filter(Boolean);
    const short = plan.intake_id.slice(0, 8);
    if (dryRun) {
      const first = messages[0]?.sent_at.slice(0, 10) ?? '-';
      log(`${short}  ${plan.keys.join(', ')}  ${messages.length} texts since ${plan.since.toISOString().slice(0, 10)} (first ${first})`);
      summary.texts += messages.length;
    } else {
      try {
        summary.texts += await postTexts({ base, headers, fetchImpl, intakeId: plan.intake_id, messages });
      } catch (error) {
        summary.failed.push({ intake_id: plan.intake_id, error: error.message });
      }
    }
    // A site that can't label a group's senders yet would show everyone else's
    // texts as Mason's, so it gets no group texts until it says it can.
    if (!list.groups && !dryRun) continue;
    const otherBuyers = new Set(buyers.filter((buyer) => buyer.intake_id !== plan.intake_id).flatMap((buyer) => buyer.keys));
    const groups = planGroups(plan, findGroups(chatDb, plan.keys), otherBuyers, cards);
    summary.skipped_groups.push(...groups.skipped.map((skip) => ({ intake_id: plan.intake_id, ...skip })));
    for (const group of groups.ready) {
      summary.groups += 1;
      try {
        const texts = readGroup(chatDb, group, { since: plan.since, home })
          .map((message) => toGroupPayload(message, { group: group.name, keys: plan.keys, cards })).filter(Boolean);
        if (dryRun) log(`${short}  group with ${group.name}  ${texts.length} texts since ${group.started.toISOString().slice(0, 10)}`);
        summary.group_texts += dryRun ? texts.length : await postTexts({ base, headers, fetchImpl, intakeId: plan.intake_id, messages: texts });
      } catch (error) {
        summary.failed.push({ intake_id: plan.intake_id, error: `group with ${group.name}: ${error.message}` });
      }
    }
  }
  for (const skip of skipped) log(`skipped ${skip.intake_id.slice(0, 8)}: ${skip.reason}`);
  for (const skip of summary.skipped_groups) log(`group skipped ${skip.intake_id.slice(0, 8)}: with ${skip.name}: ${skip.reason}`);
  for (const failure of summary.failed) log(`failed ${failure.intake_id.slice(0, 8)}: ${failure.error}`);
  log(`${new Date().toISOString()} ${dryRun ? 'would sync' : 'synced'} ${summary.texts} texts for ${summary.deals} open deals`);
  if (list.groups || dryRun) log(`${new Date().toISOString()} ${dryRun ? 'would sync' : 'synced'} ${summary.group_texts} texts from ${summary.groups} group chats${list.groups ? '' : ' once the site takes them'}`);

  const dealers = await syncDealerTexts({ base, headers, fetchImpl, chatDb, home, contacts, contactsError, dryRun, log });
  summary.dealer = dealers;
  if (dealers.unavailable) log(`dealer texts skipped: ${dealers.unavailable}`);
  for (const skip of dealers.skipped) log(`dealer skipped: ${skip.who}: ${skip.reason}`);
  for (const item of dealers.suggested) log(`dealer ${dryRun ? 'would be suggested' : 'suggested'} for ${item.intake_id.slice(0, 8)}: ${item.contact_name}: ${item.reason}`);
  for (const failure of dealers.failed) log(`dealer failed ${failure.intake_id.slice(0, 8)} ${failure.dealer ?? ''}: ${failure.error}`);
  if (!dealers.unavailable) log(`${new Date().toISOString()} ${dryRun ? 'would sync' : 'synced'} ${dealers.texts} dealer texts from ${dealers.dealers} dealer threads`);
  return summary;
}

export function launchAgentPlist({ node, script, workingDirectory, logFile, interval = INTERVAL_SECONDS }) {
  const xml = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array><string>${xml(node)}</string><string>${xml(script)}</string></array>
  <key>WorkingDirectory</key><string>${xml(workingDirectory)}</string>
  <key>StartInterval</key><integer>${interval}</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>${xml(logFile)}</string>
  <key>StandardErrorPath</key><string>${xml(logFile)}</string>
</dict>
</plist>
`;
}

function install() {
  const home = homedir();
  const plistFile = join(home, 'Library/LaunchAgents', `${LABEL}.plist`);
  const logFile = join(home, 'Library/Logs/steermeright-imessage-sync.log');
  const script = fileURLToPath(import.meta.url);
  mkdirSync(join(home, 'Library/LaunchAgents'), { recursive: true });
  mkdirSync(join(home, 'Library/Logs'), { recursive: true });
  writeFileSync(plistFile, launchAgentPlist({ node: process.execPath, script, workingDirectory: fileURLToPath(new URL('..', import.meta.url)), logFile }));
  const domain = `gui/${process.getuid()}`;
  try { execFileSync('launchctl', ['bootout', `${domain}/${LABEL}`], { stdio: 'ignore' }); } catch { /* not loaded yet */ }
  execFileSync('launchctl', ['bootstrap', domain, plistFile]);
  console.log(`Installed ${plistFile}: syncs every ${INTERVAL_SECONDS / 60} minutes while this Mac is awake.
Log: ${logFile}
Give Full Disk Access to ${process.execPath} (System Settings > Privacy & Security > Full Disk Access),
then check the log. Run install again after moving to a new Node version.`);
}

function uninstall() {
  const plistFile = join(homedir(), 'Library/LaunchAgents', `${LABEL}.plist`);
  try { execFileSync('launchctl', ['bootout', `gui/${process.getuid()}/${LABEL}`], { stdio: 'ignore' }); } catch { /* not loaded */ }
  if (existsSync(plistFile)) rmSync(plistFile);
  console.log('Stopped the texts sync. Texts already in Neon stay until the daily cleanup.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [command] = process.argv.slice(2);
  try {
    if (process.platform !== 'darwin') throw new Error('This reads the Messages app on Mason\'s Mac, so it only runs on macOS.');
    if (command === 'install') install();
    else if (command === 'uninstall') uninstall();
    else if (command === undefined || command === '--dry-run') {
      const summary = await syncTexts({ dryRun: command === '--dry-run' });
      if (summary.failed.length || summary.dealer?.failed.length) process.exitCode = 1;
    }
    else throw new Error('Usage: node scripts/imessage-sync.mjs [--dry-run] | install | uninstall');
  } catch (error) {
    console.error(`${new Date().toISOString()} ${error.message}`);
    process.exitCode = 1;
  }
}
