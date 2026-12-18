# A dealer's number found in Patch is suggested, and Mason confirms it

Mason decided this on December 18, 2026. Under [0005](0005-dealer-texts-filed-by-contact-notes.md) a dealer stays invisible to agents until Mason tags the Contacts card, and most dealers who call are never tagged. Patch, his phone assistant, holds his calls with what was said, so it can often show which deal a number belongs to.

**How.** Mason runs `/patch-dealers` in a Claude session with Patch connected. It weighs each dealer who called or texted against the open deals and sends the matches through `/api/car-search` (`"action": "suggest_dealers"`). Each is one question on the ops page: is this number a dealer on this buyer's deal? A yes adds the number to that deal's `dealer_text_contacts`, and the next Mac sync files its thread. A no is remembered, so the same number isn't asked about again on that deal. Suggestions live in `dealer_suggestions` (db/020) and go 30 days after the deal closes.

**What leaves Patch.** The number, who it is and one line of why, and only for a match. Patch holds Mason's personal calls too, so a call that matches no open deal is not sent, stored or mentioned. Nothing is copied from a transcript or a recording.

**Tags in Contacts.** The same screen settles a likely typo: a tag one letter off one open buyer's name becomes a suggestion, never a match. A shortened name, four letters or more, does match when it fits one open deal and no past client (the rule is in 0005).

## Considered options

- **File a match without asking**: rejected. A wrong file puts one buyer's dealer, with prices, under another buyer's deal, and neither the call summaries nor a one-letter typo is sure enough. Patch's remembered facts have credited one speaker's words to the other.
- **Let Patch replace the Mac sync**: rejected. It sees only the chats its number is in or that Mason allowed, and often has no name for the caller.
- **Run it on a schedule**: not possible today. Patch is reached through a Claude session's connector, which neither the website nor the Mac sync can use. If Patch adds a webhook for finished calls or a deal tag on a call, this can run by itself and still ask Mason.

## Consequences

- Nothing is suggested until Mason runs the skill.
- A yes files the number's whole one-to-one thread from a week before the intake, including anything in it about another buyer.
- The reason line is written by an agent from a call, so it can be wrong. It is there for Mason to judge, and is never treated as a price or a fact about the deal.
