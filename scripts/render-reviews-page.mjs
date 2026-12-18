// Builds reviews.html (served at /reviews) from data/reviews.json: the Google rating, review
// count and review quotes live only in that file. The page chrome (head assets, header, footer,
// inquiry dialog and scripts) is copied from about.html, so rebuild after changing about.html.
// Whatever sits between the two widget marker comments in reviews.html survives a rebuild, so
// a pasted Google reviews widget stays put. Run `npm run build:reviews`; `--check` fails when stale.
// No Review or AggregateRating markup (owner left it to us on 2026-12-17; see the doc).
// Rules: docs/seo/2026-12-17-reviews-page.md
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://www.steermeright.com';
export const pageFile = 'reviews.html';
export const pageUrl = `${origin}/reviews`;
export const widgetStart = '<!-- PASTE GOOGLE REVIEWS WIDGET EMBED HERE -->';
export const widgetEnd = '<!-- END GOOGLE REVIEWS WIDGET -->';

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function slice(html, pattern, label) {
  const matches = html.match(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`));
  if (!matches || matches.length !== 1) {
    throw new Error(`about.html: expected exactly one ${label}, found ${matches ? matches.length : 0}. Update scripts/render-reviews-page.mjs.`);
  }
  return matches[0];
}

export function chromeFrom(aboutHtml) {
  return {
    headAssets: slice(aboutHtml, /[ \t]*<link rel="icon"[\s\S]*?(?=<\/head>)/, 'head asset block').trimEnd(),
    header: slice(aboutHtml, /<header class="site-header wz-header">[\s\S]*?<\/header>/, 'header').replace(/ aria-current="page"/g, ''),
    footer: slice(aboutHtml, /<footer class="site-footer wz-footer"[\s\S]*?<\/footer>/, 'footer'),
    tail: slice(aboutHtml, /<dialog id="car-search-inquiry"[\s\S]*?(?=<\/body>)/, 'dialog and scripts').trimEnd(),
  };
}

export function metadata(data) {
  return {
    title: `Steer Me Right Reviews: Rated ${data.rating} Across ${data.reviewCount} Google Reviews`,
    description: `Rated ${data.rating} across ${data.reviewCount} Google reviews. Read what car buyers say about Steer Me Right finding their car, working the dealers and saving them money.`,
  };
}

function reviewCard(review) {
  const photo = review.photo
    ? `\n            <picture><source type="image/avif" srcset="${escapeHtml(review.photo.base)}.avif"><img src="${escapeHtml(review.photo.base)}.webp" alt="${escapeHtml(review.photo.alt)}" width="640" height="480" loading="lazy" decoding="async"></picture>`
    : '';
  const date = review.date ? ` · <time datetime="${escapeHtml(review.date)}">${escapeHtml(new Date(`${review.date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }))}</time>` : '';
  return `          <li><figure>${photo}
            <div class="wz-greviews-top"><span class="wz-stars" role="img" aria-label="5 out of 5 stars">★★★★★</span><img class="wz-google-g" src="/assets/buying/google-g.svg" alt="Google review" width="18" height="18" decoding="async"></div>
            <blockquote><p>“${escapeHtml(review.text)}”</p></blockquote>
            <figcaption><b>${escapeHtml(review.name)}</b>${date}</figcaption>
          </figure></li>`;
}

export function render(data, aboutHtml, currentHtml) {
  const chrome = chromeFrom(aboutHtml);
  const { title, description } = metadata(data);
  const kept = currentHtml?.match(new RegExp(`${widgetStart}([\\s\\S]*?)${widgetEnd}`))?.[1] ?? '';
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: title,
        description,
        publisher: { '@id': `${origin}/#organization` },
        about: { '@id': `${origin}/#organization` },
        breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Steer Me Right Reviews', item: pageUrl },
        ],
      },
    ],
  };
  const socialImage = `${origin}/assets/external/social/let-us-deal-with-the-dealer-1200x630.png`;
  const socialAlt = 'Steer Me Right: 5.0 stars on Google Reviews. Let us deal with the dealer.';
  const profile = escapeHtml(data.profileUrl);

  return `<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <meta name="robots" content="index, follow">
    <link rel="canonical" href="${pageUrl}">

    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="website">
    <meta property="og:url" content="${pageUrl}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:image" content="${socialImage}">
    <meta property="og:locale" content="en_US">
    <meta property="og:site_name" content="Steer Me Right">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${socialAlt}">

    <!-- Twitter -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:url" content="${pageUrl}">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    <meta name="twitter:image" content="${socialImage}">
    <meta name="twitter:image:alt" content="${socialAlt}">

    <!-- JSON-LD: reviews page. Generated by scripts/render-reviews-page.mjs; no Review or AggregateRating markup. -->
    <script type="application/ld+json">
${JSON.stringify(schema, null, 2)}
    </script>

${chrome.headAssets}
</head>

<body class="dr wz" data-buying-page="reviews">
    <a class="skip-link" href="#main-content">Skip to main content</a>
${chrome.header}
<main id="main-content" tabindex="-1">

  <section class="wz-hero wz-hero--page" aria-labelledby="reviews-title">
    <div class="wz-wrap wz-hero-inner">
      <p class="wz-hero-rating"><a href="${profile}" target="_blank" rel="noopener" data-cta-location="reviews-google-profile"><span class="wz-google-badge"><img class="wz-google-g" src="/assets/buying/google-g.svg" alt="Google" width="15" height="15" decoding="async"></span><strong>${escapeHtml(data.rating)}</strong><span class="wz-sr"> out of 5 stars,</span><span class="wz-stars" aria-hidden="true">★★★★★</span><span>${data.reviewCount} Google reviews</span></a></p>
      <h1 id="reviews-title" class="wz-display wz-display--xl">Steer Me Right Reviews</h1>
      <p class="wz-hero-lead">Every review below comes from Google, in the buyer’s own words. If we helped you buy a car, leave yours there too.</p>
      <div class="wz-actions wz-actions--center"><a class="wz-btn wz-btn--forest" href="${escapeHtml(data.reviewLink)}" target="_blank" rel="noopener" data-cta-location="reviews-leave-review">Leave a review</a></div>
    </div>
  </section>

  <section class="wz-section" aria-labelledby="quotes-title">
    <div class="wz-wrap">
      <h2 id="quotes-title" class="wz-display wz-display--md wz-display--left">What buyers wrote on Google.</h2>
      <ul class="wz-review-wall" role="list">
${data.reviews.map(reviewCard).join('\n')}
      </ul>
      <p class="wz-review-more"><a class="wz-text-link" href="${profile}" target="_blank" rel="noopener" data-cta-location="reviews-all-on-google">Read all ${data.reviewCount} reviews on Google</a></p>
      <div class="wz-reviews-widget">${widgetStart}${kept}${widgetEnd}</div>
    </div>
  </section>

  <section class="wz-band" aria-labelledby="band-title">
    <picture class="wz-band-bg"><source type="image/avif" srcset="/assets/external/optimized/home-dealership-showroom-960.avif 960w, /assets/external/optimized/home-dealership-showroom-1440.avif 1440w" sizes="100vw"><img src="/assets/external/optimized/home-dealership-showroom-1440.webp" srcset="/assets/external/optimized/home-dealership-showroom-960.webp 960w, /assets/external/optimized/home-dealership-showroom-1440.webp 1440w" sizes="100vw" alt="Indoor car dealership showroom filled with rows of sedans and SUVs under a steel roof" width="1440" height="960" loading="lazy" decoding="async"></picture>
    <div class="wz-wrap">
      <div class="wz-band-card">
        <h2 id="band-title" class="wz-display wz-display--xl">Tell us the car. We’ll handle the dealer.</h2>
        <div class="wz-actions wz-actions--center"><a href="/#plans" class="wz-btn wz-btn--forest" data-cta-location="reviews-closing">See plans &amp; pricing</a><button type="button" class="wz-btn wz-btn--outline" data-open-inquiry data-cta-location="reviews-closing">Talk to Mason first</button></div>
      </div>
    </div>
  </section>
</main>
${chrome.footer}
${chrome.tail}
</body>
</html>
`;
}

async function main() {
  const data = JSON.parse(await readFile(path.join(root, 'data/reviews.json'), 'utf8'));
  const aboutHtml = await readFile(path.join(root, 'about.html'), 'utf8');
  const target = path.join(root, pageFile);
  const current = await readFile(target, 'utf8').catch(() => null);
  const html = render(data, aboutHtml, current);
  if (process.argv.includes('--check')) {
    if (current !== html) {
      console.error(`${pageFile} is stale. Run npm run build:reviews.`);
      process.exit(1);
    }
    console.log(`Reviews page is current: ${pageFile} (${data.reviews.length} quotes).`);
    return;
  }
  await writeFile(target, html);
  console.log(`Wrote ${pageFile}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
