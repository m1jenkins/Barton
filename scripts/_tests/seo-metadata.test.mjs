import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

// Search results cut a title past about 65 characters and a description past about 160, and Bing Webmaster Tools
// reports longer ones as errors (audit of December 3, 2026). Photos need alt text. The writing rules, and where each
// family's strings live when one of these fails, are in docs/seo/2026-12-03-titles-descriptions-alt.md.
const root = new URL('../../', import.meta.url);
const TITLE_MAX = 65;
const DESCRIPTION_MIN = 120;
const DESCRIPTION_MAX = 160;
const ALT_MAX = 180;
// The only images that may carry alt="": brand marks and icons that sit beside text saying the same thing.
const DECORATIVE = [/^\/assets\/logos\//, /^\/assets\/external\/optimized\/plan-steering-wheel-/, /^\/assets\/buying\/google-g\.svg$/];

const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const pages = [];
for (const file of (await readdir(root)).filter((name) => name.endsWith('.html')).sort()) {
  const html = await readFile(new URL(file, root), 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  pages.push({
    file,
    html,
    indexable: !/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(head),
    title: decode((head.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim()),
    description: decode((head.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ?? '').trim()),
  });
}
const indexable = pages.filter((page) => page.indexable);

test('every indexable page has a title that fits a search result', () => {
  assert.ok(indexable.length > 100, 'found the public pages');
  for (const { file, title } of indexable) {
    assert.ok(title, `${file} has a <title>`);
    assert.ok(title.length <= TITLE_MAX, `${file} title is ${title.length} characters; keep it to ${TITLE_MAX} or fewer (drop " | Steer Me Right" before cutting the search phrase): ${title}`);
  }
});

test('every indexable page has a meta description that fits a search result', () => {
  for (const { file, description } of indexable) {
    assert.ok(description, `${file} has a meta description`);
    assert.ok(description.length >= DESCRIPTION_MIN && description.length <= DESCRIPTION_MAX, `${file} description is ${description.length} characters; write ${DESCRIPTION_MIN} to 155 (never over ${DESCRIPTION_MAX}): ${description}`);
  }
});

test('no two indexable pages share a title or a meta description', () => {
  for (const field of ['title', 'description']) {
    const seen = new Map();
    for (const page of indexable) {
      assert.ok(!seen.has(page[field]), `${page.file} and ${seen.get(page[field])} have the same ${field}: ${page[field]}`);
      seen.set(page[field], page.file);
    }
  }
});

test('every image has alt text, and only brand marks and icons leave it empty', () => {
  for (const { file, html } of pages) {
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
      const src = tag.match(/\ssrc="([^"]*)"/)?.[1] ?? '';
      const alt = tag.match(/\salt="([^"]*)"/)?.[1];
      assert.notEqual(alt, undefined, `${file}: ${src} has no alt attribute`);
      if (alt === '') {
        assert.ok(DECORATIVE.some((pattern) => pattern.test(src.replace(/\?.*$/, ''))), `${file}: ${src} is a photo with alt=""; describe what is in it`);
        continue;
      }
      const text = decode(alt);
      assert.ok(text.length <= ALT_MAX, `${file}: alt for ${src} is ${text.length} characters; aim for 125 or fewer`);
      assert.doesNotMatch(text, /^(?:image|photo|picture|graphic) of\b/i, `${file}: alt for ${src} should start with what is shown, not "${text.slice(0, 12)}…"`);
    }
  }
});

test('car-versus-car descriptions name the Reddit Sentiment Index', async () => {
  // Owner, December 3, 2026: keep "Reddit Sentiment Index" in these descriptions when shortening them.
  const { comparisons } = JSON.parse(await readFile(new URL('data/comparison-pages.json', root), 'utf8'));
  assert.ok(comparisons.length >= 20);
  for (const comparison of comparisons) {
    if (comparison.reddit) assert.match(comparison.description, /Reddit Sentiment Index/, `${comparison.slug} description names the Reddit Sentiment Index`);
  }
});
