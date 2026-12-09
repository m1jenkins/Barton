# Used and CPO cars are Pro only (2026-11-29)

Mason's decision of November 29, 2026: "Steer Me Right Pro [is] now the only plan that offers new, used, and certified pre-owned vehicles. I no longer want to provide used vehicle support on the $395 Steer Me Right plan." Prices, reach and the other plan lines in `2026-11-26-plan-reach.md` do not change. Private Client ($995 since December 9, 2026) still covers new or used cars; the decision is about the $395 plan versus Pro.

Claim row: `USED-PRO-ONLY-2026-11-29`. It replaces "New, used and CPO dealer inventory" in `STEER-ME-RIGHT-SCOPE-2026-11-26`.

## Done on November 29, 2026

Plan cards (every copy, 28 pages and `scripts/render-market-pages.mjs`):

- Steer Me Right: "New, used and CPO dealer inventory" became "New cars from dealer inventory".
- Steer Me Right Pro: "Everything in Steer Me Right" became "Everything in Steer Me Right, plus used and CPO cars". The cards keep six bullets.
- Homepage fee bars: "New, used, cars & trucks" under $395 became "New cars & trucks"; the Pro bar's "Dealers nationwide" became "New, used & CPO, nationwide".

Stripe (live), product descriptions only; names, prices, tax codes and payment links unchanged:

- Steer Me Right (`prod_UGAAjsCtQNRd28`): "For buyers who know the new car they want. One model, with any trims, colors and packages. We search new-car dealer inventory within 200 miles of your ZIP code, negotiate the price and check the fees. One dedicated advisor, start to finish, and written recommendations. Used and certified pre-owned cars are covered by Steer Me Right Pro. Full refund if you cancel before negotiations begin. Dealers and lenders pay us nothing." (This also dropped "within a day's drive", which the site had already dropped.)
- Steer Me Right Pro (`prod_UHctPBgsLqlPea`): now opens "For buyers who want the best deal anywhere in the country. Everything in Steer Me Right, plus used and certified pre-owned (CPO) cars, with dealers nationwide instead of within 200 miles." The rest is unchanged.
- Add Steer Me Right Pro, the $300 upsell on the $395 link (`prod_VhdDfeMMXZrNJI`): "Make this Steer Me Right Pro for $300 more. Adds used and certified pre-owned cars, dealers nationwide instead of within 200 miles, shipping quotes on long-distance deals, trade-in support, and offers on up to three models priced side by side."

## The rest of the site (same day, Mason: "Yes, fix the rest")

- Service and competitor pages: every "$395 … for new, used and CPO cars" closing box now reads "$395 for new cars, and Steer Me Right Pro is $695 for new, used and CPO cars"; "every plan" used-car answers now name Pro; comparison-table cells for the $395 plan say new-car dealer inventory. Pages: `car-buying-service.html`, `car-buying-help.html`, `car-buying-concierge.html`, `car-finder-service.html`, `car-negotiation-service.html`, `car-buying-service-cost.html`, `car-broker-vs-car-buying-service.html`, `new-car-buying-service.html`, `compare-car-buying-services.html`, `caredge-alternatives.html`, `delivrd-alternatives.html` (including its meta descriptions), `delivrd-review.html`, `is-caredge-concierge-worth-it.html`, `blog-private-party-vs-dealership.html`.
- `used-car-buying-service.html`: rewritten around Pro, which is now the featured card. The $395 card stays, saying new cars, and the closing box links Pro checkout only. Its "Updated" date stays November 10, 2026: a test ties it to the last Delivrd recheck, and Delivrd was not rechecked.
- City pages (`scripts/render-market-pages.mjs`, `data/market-pages.json`, `npm run build:markets`): the "We find the cars" step and the closing boxes, plus the Atlanta used-car FAQ.
- `austin.html` (pinned legacy Texas page, `legacyTexas[].sha256` re-pinned), `policy.html` Terms of Service (updated November 29, 2026), `pricing.md`, `llms.txt`, `data/services.json`, and the Tesla Model 3 and Model Y "negotiate" answers in `data/vehicle-pages.json` (all five vehicle families rebuilt).
- Terms of Service add "Steer Me Right plans bought before November 29, 2026": those buyers keep used and CPO cars. This was a default chosen in the session; Mason can drop it.
- Intake (`buying/intake.js`): the new-or-used question is Pro and Private Client only; a Steer Me Right intake always sends `condition=new` and never asks model years or mileage. The fallback form on `payment-success-fullservice.html` and `payment-success.html` offers New only. New test in `buying/intake.test.js`.
- `/car-search` skill: Steer Me Right searches `car_type=new`, and a used or CPO request goes to Mason in the run summary.
- Welcome email (`api/_lib/customer-emails/welcome.js`): the $395 plan line is "New-car dealer inventory" and the Pro list opens with "New, used and certified pre-owned dealer inventory". The `TODAY` welcome hash in `api/_tests/customer-email.test.mjs` moved to the new copy; Mason's OK on the preview (`npm run customer-emails:preview`) comes before deploy.

Left alone: city-page tips about checking a used car (rust, sun, floods). They describe a used search and name no plan.
