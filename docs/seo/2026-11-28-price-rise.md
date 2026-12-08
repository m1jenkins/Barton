# Price rise on January 15, 2027

Owner decision, November 28, 2026: Steer Me Right goes from $395 to $495 and Pro from $695 to $895 on January 15, 2027. Private Client stays at $1,995. The new prices are the regular prices from then on. Seasonal sales back to $395 and $695 come later, a few short windows a year (research: the "Higher prices with seasonal sales" doc in the project).

## Until January 15: the notice

The homepage's Steer Me Right and Pro cards carry `<p class="wz-plan-rise">Price goes to $… on January&nbsp;15</p>` under the price (`wz-plan-pricing` in `index.html`, styles in `buying/home-wise.css`). Two tests (`scripts/_tests/seo-release.test.mjs`, `scripts/_tests/seo-content-pages.test.mjs`) still forbid the retired $495 and $895 everywhere except that exact notice.

## On January 15: the switch-over

Nothing here happens without the owner's go-ahead on the day.

1. Stripe: add $495 and $895 prices to the two payment links, and update the Steer Me Right link's optional Pro item to the new difference ($400).
2. Site config: change the Steer Me Right and Pro amounts in `SERVICE_TIERS` (`api/_lib/config.js`) in the same deploy, or new checkouts go to review.
3. Copy: replace $395 and $695 on every page that names them (homepage cards, hero and sticky buttons, plan FAQ, metadata, schema offers, city and vehicle pages via their builds, the plan box and "What these numbers don't tell you" on `car-buying-service-results.html`, `data/services.json`, `docs/seo/2026-11-26-plan-reach.md`, `AGENTS.md`). `car-buying-service-worth-it.html` also has percentages and a dollar figure worked out from $395 and $695 (short answer, break-even table, FAQ, and its `llms.txt` line); redo that arithmetic for $495 and $895, since a find-and-replace on the prices will miss it. `car-pal-vs-steer-me-right.html` likewise says Car Pal's $1,195 is "$800 more than our $395 plan and $500 more than Steer Me Right Pro"; that becomes $700 and $300. `delivrd-vs-car-pal.html` (December 7, 2026) carries Car Pal's own $495 retainer and $1,695 truck price; those are Car Pal's figures, not ours, so leave them alone and change only our $395 and $695 there. `car-concierge-vs-steer-me-right.html` (December 7, 2026) says we're a lower flat fee than Car Concierge's $900; at $895 that's still true by $5, so reread its fit section and CTA. `your-car-buying-advocate-vs-steer-me-right.html` (December 7, 2026) says Pro is "still under its $899 starting price"; at $895 that holds by $4, so reread it and its CTA ("Want a lower posted price?") the same way. `car-buyers-advocate-minnesota-vs-steer-me-right.html` (December 7, 2026) lists Car Buyer's Advocate at $695 next to our $695 Pro; after the switch Pro is $200 more, and the page makes no "cheaper" or "same price" claim, so the find-and-replace is enough, but reread its fit section. `car-concierge-pro-vs-steer-me-right.html` (December 7, 2026) asks "Want a lower flat fee?" against Car Concierge Pro's $998; at $895 Pro is still $103 under, so the find-and-replace is enough, but reread its fit section and CTA. `caredge-vs-authority-auto.html` (December 7, 2026) says our posted fee is below CarEdge's $999; at $895 Pro is still $104 under, so the find-and-replace is enough. `delivrd-vs-costco-auto-program.html` and `delivrd-vs-truecar.html` (December 7, 2026) say our flat fee is lower than Delivrd's $1,000; at $895 that still holds. Remove the `wz-plan-rise` notice and its test exceptions, and drop $495 from the tests' retired-price lists.
4. Run `npm test`, `npm run check:buying` and every `check:` build, then `npm run indexnow` after the deploy.

## Before any sale

- Retire the live Stripe codes with no end date: `50OFF` (50% off, unlimited) and `SPRING150` (minimum $500, so it would start applying to Pro at $895).
- `expectedPaidAmount` in `api/_lib/checkout-offer.js` only approves percent-off coupons. A $100 or $200 off sale coupon needs amount-off support and a test first.
- A crossed-out "was" price is only honest once buyers have actually paid the new price for a real stretch. Run no sale before mid-February 2027, and keep sales short (about 7 to 8 weeks a year in total).
