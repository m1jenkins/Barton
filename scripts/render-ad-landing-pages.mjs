// Builds the paid-search landing pages as noindex copies of a source page, identical
// except for the head metadata and the hero title and lead. instead-of-caredge.html copies
// index.html; instead-of-delivrd.html copies delivrd-alternatives.html (Mason, December 10,
// 2026: match the redesigned Delivrd page's look).
// Run `npm run build:adpages` after any change to a source page; `--check` fails when stale.
// Rules: docs/seo/2026-12-10-ad-landing-pages.md
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://www.steermeright.com';

const pages = [
  {
    file: 'instead-of-delivrd.html',
    source: 'delivrd-alternatives.html',
    title: 'A Delivrd Alternative for Used Cars, From $395 | Steer Me Right',
    description: 'Delivrd charges $1,000 and takes new cars only. Steer Me Right is a flat $395, or $695 for Pro, which adds used and CPO cars from dealers nationwide.',
    h1: 'Delivrd won&rsquo;t find you a used or CPO car. We will.',
    lead: 'Delivrd charges $1,000 and takes new cars only. Steer Me Right is a flat $395 for a new car, or $695 for Pro, which adds used and CPO cars from dealers nationwide. We work the dealers by phone and email and negotiate the price, add-ons and fees.',
  },
  {
    file: 'instead-of-caredge.html',
    source: 'index.html',
    title: 'A CarEdge Concierge Alternative From $395 | Steer Me Right',
    description: 'CarEdge&rsquo;s concierge service costs up to $999. Steer Me Right does the same job for a flat $395, or $695 for Pro with used cars and dealers nationwide.',
    h1: 'CarEdge charges up to $999. We start at $395.',
    lead: 'Same job, lower fee. We find the car, work the dealers by phone and email, and negotiate the price, add-ons and fees. A flat $395 for a new car, or $695 for Pro with used and CPO cars and dealers nationwide. Dealers pay us nothing.',
  },
];

function render(sourceHtml, page) {
  const replaceOnce = (html, pattern, replacement, label) => {
    const matches = html.match(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`));
    if (!matches || matches.length !== 1) {
      throw new Error(`${page.source}: expected exactly one ${label}, found ${matches ? matches.length : 0}. Update scripts/render-ad-landing-pages.mjs.`);
    }
    return html.replace(pattern, replacement);
  };
  const url = `${origin}/${page.file}`;
  let html = sourceHtml;
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${page.title}</title>`, '<title>');
  html = replaceOnce(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${page.description}">`, 'meta description');
  html = replaceOnce(html, /<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, follow">', 'robots meta');
  html = replaceOnce(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`, 'canonical');
  for (const property of ['og:url', 'og:title', 'og:description']) {
    const value = property === 'og:url' ? url : property === 'og:title' ? page.title : page.description;
    html = replaceOnce(html, new RegExp(`<meta property="${property}" content="[^"]*">`), `<meta property="${property}" content="${value}">`, property);
  }
  // delivrd-alternatives.html has no twitter:url tag; index.html does.
  for (const name of ['twitter:url', 'twitter:title', 'twitter:description'].filter(name => name !== 'twitter:url' || html.includes('<meta name="twitter:url"'))) {
    const value = name === 'twitter:url' ? url : name === 'twitter:title' ? page.title : page.description;
    html = replaceOnce(html, new RegExp(`<meta name="${name}" content="[^"]*">`), `<meta name="${name}" content="${value}">`, name);
  }
  // The homepage's structured data describes the homepage; a noindex copy must not repeat it.
  const before = html;
  html = html.replace(/[ \t]*(?:<!--[^\n]*JSON-LD[^\n]*-->\s*)?<script type="application\/ld\+json">[\s\S]*?<\/script>\s*\n/g, '');
  if (html === before) throw new Error(`${page.source}: no JSON-LD blocks found to strip.`);
  // Each source keeps its own hero classes: wz- on the homepage, cmp- on the alternatives page.
  html = replaceOnce(html, /<h1 id="hero-title" class="([^"]*)">[^<]*<\/h1>/, (_, cls) => `<h1 id="hero-title" class="${cls}">${page.h1}</h1>`, 'hero h1');
  html = replaceOnce(html, /<p class="(wz|cmp)-hero-lead">[^<]*<\/p>/, (_, prefix) => `<p class="${prefix}-hero-lead">${page.lead}</p>`, 'hero lead');
  return html;
}

const check = process.argv.includes('--check');
let stale = 0;
for (const page of pages) {
  const html = render(await readFile(path.join(root, page.source), 'utf8'), page);
  const target = path.join(root, page.file);
  if (check) {
    const current = await readFile(target, 'utf8').catch(() => null);
    if (current !== html) { stale += 1; console.error(`${page.file} is stale. Run npm run build:adpages.`); }
  } else {
    await writeFile(target, html);
    console.log(`Wrote ${page.file}`);
  }
}
if (stale) process.exit(1);
if (check) console.log(`Ad landing pages are current: ${pages.length} files.`);
