# Titles, descriptions and alt text

December 3, 2026. A Bing Webmaster Tools audit found 58 titles over 70 characters, 74 meta descriptions over 160 and blank alt text on the homepage photos. All were fixed that day. `scripts/_tests/seo-metadata.test.mjs` now fails the build if any of it comes back.

## The limits

Lengths are counted after decoding HTML entities (`&amp;` is one character). They apply to every indexable root page; `noindex` pages are exempt.

| Field | Write to | The test fails at |
| --- | --- | --- |
| `<title>` | 50 to 65 characters | over 65 |
| `<meta name="description">` | 120 to 155 characters | under 120 or over 160 |
| `alt` on a photo | about 5 to 15 words, 125 characters or fewer | empty, missing, or over 180 |

No two indexable pages may share a title or a description.

## Writing a title

- Start with the phrase people search for: "2026 Honda Civic Price", "Toyota RAV4 vs Honda CR-V", "Car Buying Service in Denver".
- If it does not fit, drop " | Steer Me Right" before cutting the search phrase. The homepage and `about.html` keep the brand.
- The title and the H1 are separate fields in every generated family. Do not shorten the H1 to fix a title.

## Writing a description

- One or two whole sentences. No trailing ellipsis, no keyword lists.
- Shorten by cutting, not by adding. Every figure left in must still match the page's own data.
- Car-versus-car pages keep "our Reddit Sentiment Index" in the description (Mason, December 3, 2026). Cut other items from the list first. The test checks this.
- The description is copied into `og:description`, `twitter:description` and the JSON-LD `description`. Generated families do this for you. On a hand-written page, change all four. The homepage's `og:` and `twitter:` tags differ from its description on purpose and must not carry prices.

## Where the strings live

| Pages | Edit | Then run |
| --- | --- | --- |
| `<make>-<model>-price.html` | `title`, `description` in `data/vehicle-pages.json` | `npm run build:vehicles` |
| Car `-vs-` pages | `title`, `description` in `data/comparison-pages.json` | `npm run build:vehicles` |
| `-problems.html` | `data/problems-pages/<car>.json` | `npm run build:problems` |
| `-hybrid-vs-gas.html` | `data/hybrid-pages/<car>.json` | `npm run build:hybrids` |
| Deal pages | `pages.*` in `data/deal-pages.json` | `npm run build:deals` |
| Roundups | `data/roundup-pages.json` | `npm run build:roundups` |
| City pages | the template near the end of `market()` in `scripts/render-market-pages.mjs`; it drops the brand from a title over 65 and "Dealers pay us nothing." from a description over 155 | `npm run build:markets` |
| Everything else | the page's own `<head>` | nothing |

The price-page and deal-page descriptions name the month, so they change in the monthly refresh. Check the length again after that edit.

## Alt text on photos

- Open the image and describe what is in it: the car, its color and the setting. "Red Jaguar F-Type parked on gravel beside a river at dusk."
- Do not start with "Photo of" or "Image of". Do not name a trim, model year or owner the page does not already state.
- `alt=""` is only for brand marks and icons that sit beside text saying the same thing: `/assets/logos/`, the `plan-steering-wheel-*` badges and `google-g.svg`. To add another decorative image, add its path to `DECORATIVE` in the test.

## Check

```sh
node --test scripts/_tests/seo-metadata.test.mjs
```

It runs with `npm test` and in CI.
