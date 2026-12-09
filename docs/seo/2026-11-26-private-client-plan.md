# Steer Me Right Private Client (2026-11-26)

Mason's decision of November 26, 2026: a third plan for cars with an MSRP of $100,000 or more. Since December 9, 2026 it is $995 with no MSRP floor; see "Update 2026-12-09" below. The table shows the current plan. He asked for an "ultra concierge" tier, was shown a proposal (price, benefits, name, optional status, a cap on open searches) and answered "Yes, build it". Steer Me Right ($395) and Steer Me Right Pro ($695) do not change.

## The plan

| | Steer Me Right Private Client |
|---|---|
| Fee | $995 USD one time, flat ($1,995 until December 9, 2026) |
| For | Buyers who want their exact car, new or used, at any price |
| Models | No cap |
| Capacity | Four searches at a time. A buyer who pays when all four are taken is told within one business day and may wait or take a full refund |
| Reply promise | Same-day replies from Mason on business days |

What it adds over Pro:

- Allocation and build-slot search, and factory orders, when the car is not on a lot
- Negotiation of market adjustments and dealer-installed add-ons
- An independent inspection arranged on a used car; the buyer pays the shop
- A lease and loan check: money factor, residual and rate markup
- A review of the buyer's order and finance-office products before signing
- Enclosed transport quotes; the buyer pays the carrier
- A delivery-day checklist

Exact strings are in claim row `PRIVATE-CLIENT-2026-12-09` (it replaced the retired `PRIVATE-CLIENT-2026-11-26`). Mason approved them as written on November 26, 2026, with the cap of four, the wait-or-refund promise, the "new or used" scope and the Terms text.

## Rules

- The internal key is `private_client`. `concierge` stays the key for Pro, so never call this plan "concierge" in code or in public copy.
- The fee stays flat. No percentage of savings or of MSRP, and no promised allocation, build slot, price or discount.
- The lease, loan and paperwork checks are not legal, tax or financial advice. No tax or registration strategies.
- Nothing in the code counts open Private Client searches. Mason watches the count and queues or refunds a fifth buyer.
- No public offer to move up to Private Client later.
- Dealer emails, the Deal Tracker privacy rules and the Buyer Update rules apply as on every plan.

## Where it lives

- Plan card, Service schema and FAQ: `index.html` (`#private-client`), since `schedule.html` was retired on November 27, 2026 (`docs/seo/2026-11-27-plans-on-homepage.md`). The card is the third of three equal plan cards and has its own checkout button.
- Until November 27, 2026, `index.html` had only a slim white card under the two plan cards, on the same tray (`.wz-plan-private`: name, the $100,000 line, $1,995 and a "See Private Client" link to the card). Mason asked for it to be visible on the homepage without a third full card on mobile (November 26, 2026). It has no `data-plan`, so nobody pays $1,995 from a one-line summary; the homepage Service schema stayed at two plans. Both changed when the full card moved to the homepage.
- One line on `how-it-works.html` (`#plans`), linking to the card.
- Card design (November 27, 2026): Mason asked for a literal copy of Shopify's "Select a plan" cards from Mobbin, which replaced the swipe row, its arrows and the "What's included" fold from the day before. All three plans use one white card (`.wz-plan` in `buying/home-wise.css`; the rule is in `.ai_rules`). On phones the cards stack with the price and button above every included line (585 to 775px tall at 393px wide); from 1,101px they sit three across with shared rows and the price and buttons still above the lists, so they show without scrolling (`.wz-plan-grid--three`); in between they stack in a 560px column. The refund line sits once above the plans (`.wz-plan-guarantee`). `/#private-client` scrolls to the card, and so does an old `/schedule.html#private-client` link through the 301.
- Also named on `car-buying-service.html` (`#plans`) and `car-buying-concierge.html`. On the same day Mason said anything that assumed two plans could change: "Two plans. $395 or $695." became "Pick your plan.", "both plans" and "either plan" became "every plan" and "any plan" (city-page data and renderer included), and the `index.html` and `schedule.html` descriptions list all three fees.
- Still two-plan by choice: the "$395 or $695" price shorthand in the titles and descriptions of the city and service landing pages (they sell the two mainstream plans, and `seo-content-pages.test.mjs` wants both prices there), the homepage title, the fees chart, the footer plan links, the competitor comparison pages and the other generated families.
- Terms and refund policy: `policy.html`. Also `pricing.md`, `llms.txt`, `data/services.json`.
- Server: `SERVICE_TIERS.private_client` and `NEW_CHECKOUT_TIERS` in `api/_lib/config.js`; `INTAKE_PAGES` in `api/purchase-status.js`; `DEAL_TIERS` in `api/onboarding.js`; the plan names in `api/_lib/intake-email.js`, `api/_lib/car-search.js` and `api/_lib/ops-dashboard.js`.
- Database: `db/015_private_client_tier.sql` widens the three tier checks.
- Browser: `plans` in `buying/checkout.js`; `byTier.private_client` in `buying/intake.js`; `payment-success-private-client.html` (a copy of the Pro page).
- Buyer emails: the welcome and what-to-expect plan lines (`isPrivateClient`). The four older sample buyers still hash to the approved snapshot; the Private Client sample has its own test.
- `/car-search` skill, step 2: Private Client searches nationwide like Pro, with no cap on models.

## Launch record (2026-11-26)

Done on Mason's "Yes, launch it":

1. `db/015_private_client_tier.sql` applied to Neon (`barton-checkout-db`); the three tier checks now accept `private_client`.
2. Stripe (live): product `prod_VhXyyvtYZ6gKb8` "Steer Me Right Private Client", price `price_1Ug8sn2RwNuweXRLfzb7in8V` ($1,995 USD, one time), payment link `plink_1Ug8sv2RwNuweXRLQp9LMSV9`. Promotion codes are off, automatic tax is on like the other links, and it redirects to `payment-success-private-client.html?session_id={CHECKOUT_SESSION_ID}`.
3. Vercel Production: `STRIPE_PAYMENT_LINK_PRIVATE_CLIENT_URL` set to that link.
4. Pushed to main.

Still to do by hand: one real or sandbox payment through the link, to see the buyer land on the Private Client intake and the purchase row say `private_client`. No payment has been made on this plan yet.

## Not done

- Promotion codes are off on the link. The approved codes in `APPROVED_DISCOUNTS` would be accepted by the server if the link ever allowed them, so leave them off unless Mason wants them.
- The competitor fee chart on the homepage and the comparison pages still show two plans.

## Update 2026-12-09: $995, no MSRP floor

Mason, December 9, 2026: "Make private client $995. Drop the MSRP requirement. The tag line can be something else. This plan is going to be tailored towards clients who want their exact car, shopping build quotes, national shipping, etc."

- Fee $995 (`SERVICE_TIERS.private_client.amount` 99500). The MSRP floor and the "Optional" line that went with it are gone everywhere. Earlier the same day the floor had been raised from $100,000 to $150,000 (commit 077eed7c, #113); this change replaces that.
- New card lines on `index.html` and `how-it-works.html`: "Best if you want your exact car, not whatever’s on the lot" and "We shop your build with dealers nationwide, handle the factory order and price the shipping to your door." The included list, the cap of four, the wait-or-refund promise and same-day replies did not change. Shipping is still quotes only; the buyer pays the carrier.
- Also changed: the homepage meta and JSON-LD descriptions, Service schema and "Which plan" FAQ; `how-it-works.html` step 1 and fee notes; `car-buying-service.html`; `car-buying-concierge.html`; `policy.html`; `pricing.md`; `llms.txt`; `data/services.json`; the plan names in the intake email, car search and buyer emails; `buying/checkout.js`. The intake no longer suggests a $140,000 budget to Private Client buyers.
- Claim row `PRIVATE-CLIENT-2026-12-09` replaces `PRIVATE-CLIENT-2026-11-26` (retired).
- From January 15, 2027, when Pro goes to $895, Private Client sits $100 above it.

Launch steps, in this order, so the site never shows $995 while the link charges $1,995:

1. Stripe (live): a new $995 one-time price on product `prod_VhXyyvtYZ6gKb8` and a new payment link with the same settings as the old one (promotion codes off, automatic tax on, redirect to `payment-success-private-client.html?session_id={CHECKOUT_SESSION_ID}`).
2. Vercel Production: point `STRIPE_PAYMENT_LINK_PRIVATE_CLIENT_URL` at the new link.
3. Push to main, which deploys the code with the new amount.
4. Deactivate the old $1,995 link `plink_1Ug8sv2RwNuweXRLQp9LMSV9`.
5. `npm run indexnow` for the changed public pages.

Launch record (2026-12-09), on Mason's "Yes, launch it":

1. Stripe (live): price `price_1UkpAc2RwNuweXRLjty6z4PM` ($995 USD, one time) on `prod_VhXyyvtYZ6gKb8`; payment link `plink_1UkpAo2RwNuweXRLh1RyUDco` with the old link's settings (promotion codes off, automatic tax on, customer creation always, same redirect).
2. Vercel Production: `STRIPE_PAYMENT_LINK_PRIVATE_CLIENT_URL` now points at that link.
3. Pushed to main.
4. Old link `plink_1Ug8sv2RwNuweXRLQp9LMSV9` deactivated. The old $1,995 price stays on the product, unused.
