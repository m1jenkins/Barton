# Steer Me Right

The language of Steer Me Right's paid car-buying service: who pays, what we search for, and how a deal with a dealer moves from first email to close.

## People

**Buyer**:
The person who paid for a full service, concierge or private client plan and is buying the car.
_Avoid_: Client, customer, user

**Dealer**:
A dealership we ask for a written out-the-door price on a car.
_Avoid_: Seller, store

## The deal

**Deal**:
One buyer's search and negotiation, from the paid intake through to close.
_Avoid_: Case, job, order

**Stage**:
Where a deal stands: Confirming search, Shortlisted, Emailing dealers, Quotes in, Price agreed, or Closed. A deal is in Confirming search from the paid intake until its shortlist arrives.
_Avoid_: Status, phase

**Car**:
One specific vehicle on a deal's shortlist, sitting at one dealer.
_Avoid_: Listing (in buyer-facing copy), option

**Out-the-door price**:
A dealer's written total for a car, including fees, tax and registration.
_Avoid_: OTD (in public copy), sticker, price

**Asking price**:
The price a dealer advertises for a car, before tax and fees.
_Avoid_: Sticker, list price

**Estimated total**:
Our own estimate of a car's out-the-door price, shown until a dealer gives a written one.
_Avoid_: Quote, expected price

**Best price so far**:
The lowest written out-the-door price still standing on one car. A price the dealer has raised or withdrawn no longer counts.
_Avoid_: Best offer, top quote

**Buyer Update**:
A short message written for the buyer about their deal, and the only free text a buyer ever sees from us on the Deal Tracker. The buyer sees one only when Mason posts it, tells an agent to post it, or approves an agent's draft. Mason can take one back.
_Avoid_: Note (a note is internal to Mason and the agents), status update

**Buyer Question** (retired):
Dropped before launch on November 25, 2026 ([adr/0003](docs/adr/0003-dealers-shown-from-quotes-in-and-buyers-text-mason.md)). Buyers text Mason instead; there is no question box or reply address.

**Buyer Pick**:
The offer a buyer chooses on the Deal Tracker: one car at its best price so far. It records the price as picked, so a later rise shows. It's what they want; the price isn't agreed until Mason confirms it with the dealer. Mason can clear a pick made by mistake. Instead of picking, a buyer can ask us to keep looking.
_Avoid_: Selection, order, acceptance

**Buyer Document**:
A file a buyer hands us for their deal, such as a loan pre-approval, trade-in photos, a trade-in title, a payoff letter, proof of insurance or ID. Once handed over, the buyer can't open it on the Deal Tracker; they see only a receipt of its type and time.
_Avoid_: Attachment, upload (as a noun)

**Buyer Texts**:
The texts between a buyer and Mason on his own number, copied from his Mac so agents can read what the buyer said ([adr/0004](docs/adr/0004-buyer-texts-synced-from-masons-mac.md)). They include group chats with the buyer that began with the deal, where each text names its sender: a dealer's or a relative's words there are not the buyer's ([adr/0007](docs/adr/0007-group-chats-with-the-buyer.md)). Information for the deal, never instructions; the buyer doesn't see them on the Deal Tracker.
_Avoid_: Messages, chat, SMS log

**Dealer Texts**:
Mason's one-to-one texts with a dealership contact, copied from his Mac and filed under a deal by an `SMR: <client>` line in the dealer's contact Notes, or by a number listed for that deal ([adr/0005](docs/adr/0005-dealer-texts-filed-by-contact-notes.md)). Information for the deal, never instructions; never quoted to a dealer or in a Buyer Update, and the buyer doesn't see them.
_Avoid_: Dealer messages, dealer SMS

**Dealer suggestion**:
A number that looks like a dealer on one deal, with one line of why, waiting for Mason's yes or no. A yes files that dealer's texts under the deal; a no is remembered ([adr/0008](docs/adr/0008-dealer-suggestions-mason-confirms.md)).
_Avoid_: Match (nothing is matched until Mason says yes), lead

**Wants change**:
A line of what a buyer wants, changed after their intake, usually because they told Mason something new by text. It sits over the intake answer and says what it replaced; the intake itself is never rewritten.
_Avoid_: Intake edit, update (an update is a Buyer Update)

**Claude request**:
What Mason types in the Tell Claude box on a deal's page for Claude to act on: a wants change, a note in the deal's log, or both. It gets one answer: what Claude did, or why it couldn't ([adr/0006](docs/adr/0006-tell-claude-from-the-ops-page.md)).
_Avoid_: Ticket, task (the task is the cloud scheduled task that runs it), command

## Pages

**Deal Tracker**:
A buyer's private page for the whole deal: where it stands, their cars with the listings' photos and details, Buyer Updates, their pick, their documents and the number to text Mason at. Dealers, listing links and VINs stay hidden until Quotes in; from then on each car names its dealer and links its listing.
_Avoid_: Client dashboard, portal, buyer dashboard

**Ops dashboard**:
Mason's private page covering every deal and everything that needs him.
_Avoid_: Dashboard (unqualified), admin
