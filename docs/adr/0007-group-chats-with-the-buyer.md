# Group chats with the buyer are Buyer Texts, each text with its sender

Mason decided this on December 18, 2026. It changes one rule of [0004](0004-buyer-texts-synced-from-masons-mac.md) and [0005](0005-dealer-texts-filed-by-contact-notes.md), that group chats never leave the Mac. One buyer's deal moved into a group chat on November 30, and the sync, which read only one-to-one threads, showed agents nothing of it for almost three weeks.

**Which groups.** A group is copied when the buyer is in it from the phone or email on their intake, it began within the deal's window (a week before the intake or later), and no other open deal's buyer is in it. An older group with the buyer is a personal chat, and a group with two buyers would put one buyer's words on the other's deal, so both stay on the Mac and the log says why. To choose, the sync reads who is in each of the buyer's groups and when it began, never what was said.

**Who said what.** Each text carries who is in the group and, when neither the buyer nor Mason sent it, the sender: the name on their Contacts card, or "number ending 0177" for someone with no card, so a stranger's full number stays on the Mac. `from_buyer` stays true only for the buyer's own number or email. A later run corrects a name once Mason saves the contact. Agents see `from: "other"` with the `sender`, and can log a dealer's price from a group by its `source_message_id`, as for an email reply.

**Where it lives.** With the buyer's other texts in `buyer_texts` (`group_name` and `sender`, db/019), so the 30-day cleanup and the rule that the buyer's page never shows them already cover it. A group is filed once, under the buyer, even when a tagged dealer is in it. The sync sends group texts only to a site that says it can label senders, because an older one would show everyone else's words as Mason's.

## Considered options

- **Keep one-to-one only, and ask Mason to keep deals out of groups**: rejected. Buyers and dealers start the groups.
- **Copy only the buyer's and Mason's own texts from a group**: rejected. Half a conversation misleads an agent, and a dealer's price in the group is what the deal needs.
- **File a group as Dealer Texts when a dealer is in it**: rejected. The same texts would sit under two headings, and the buyer's words would sit among a dealer's.
- **Let Mason pick each group**: rejected for now. Only a group that began with the deal can match, so there is little to pick.

## Consequences

- A relative or friend in a group with the buyer has their texts copied to Neon, where agents can read them, and they never agreed to that. The 30-day cleanup is the limit on it.
- Someone with the buyer's own phone in hand reads as the buyer, as in a one-to-one thread. A buyer texting the group from a number or email not on the intake shows under that contact's name, not as the buyer.
- A personal group started within the deal's window, such as a dinner plan with a buyer who is also a friend, is copied too.
- On the Mac, `node scripts/imessage-thread.mjs` still prints one-to-one threads only. `node scripts/car-search.mjs texts <intake ID>` has the groups.
