import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { csvRows, htmlDocument } from '../metro-release.mjs';
import { renderModelYearPages } from '../render-model-year-pages.mjs';
import { summarizeCar } from '../reddit-sentiment.mjs';
import { yearColumn } from '../vehicle-columns.mjs';

const root = new URL('../../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const origin = 'https://www.steermeright.com';
const data = JSON.parse(await read('data/model-year-pages.json'));
const vehicles = JSON.parse(await read('data/vehicle-pages.json')).vehicles;
const dollars = value => `$${value.toLocaleString('en-US')}`;

test('model-year pages on disk match data/model-year-pages.json, the price guides, the Reddit files and the page chrome', async () => {
  for (const { slug, html } of await renderModelYearPages()) assert.equal(await read(slug), html, `${slug} is stale; run npm run build:model-years`);
});

test('model-year pages are indexable, dated, registered and carry the approved plan lines', async () => {
  const sitemap = await read('sitemap.xml');
  const inventory = csvRows(await read('data/content-inventory.csv'));
  const queries = csvRows(await read('docs/seo-execution/query-map.csv'));
  const blog = await read('blog.html');
  const resources = htmlDocument(blog).links;
  const llms = await read('llms.txt');
  for (const page of data.pages) {
    const name = page.slug, html = await read(name), document = htmlDocument(html);
    assert.equal(document.noindex, false, name);
    assert.deepEqual(document.canonical, [`${origin}/${name}`], name);
    assert.ok(sitemap.includes(`<loc>${origin}/${name}</loc>`), `${name} sitemap entry`);
    assert.equal(document.h1.length, 1, name);
    const article = document.schemas.flatMap(schema => schema['@graph'] || [schema]).find(node => node['@type'] === 'Article');
    assert.equal(article?.headline, document.h1[0], `${name} Article headline`);
    assert.equal(article.dateModified, html.match(/<time datetime="(\d{4}-\d{2}-\d{2})">/)?.[1], `${name} visible date matches Article.dateModified`);
    for (const line of [/\$395/, /\$695/, /Full refund if you cancel before negotiations begin\./, /our estimate[^.]*, not a promise\./i]) assert.match(document.visibleText, line, name);
    assert.doesNotMatch(JSON.stringify(document.schemas), /AggregateRating|"Review"/, name);
    assert.doesNotMatch(document.visibleText, /\bbrief\b|\bbrokers?\b|average savings|guaranteed|lowest price|best price|upgrade to/i, name);
    assert.ok(document.links.includes('/#full-service') && document.links.includes('/#concierge'), `${name} links both plans`);
    assert.ok(resources.includes(`/${name}`), `blog.html links /${name}`);
    assert.ok(blog.includes(`"url": "${origin}/${name}"`), `blog.html ItemList has ${name}`);
    assert.equal(inventory.find(row => row.canonical_url === `${origin}/${name}`)?.lifecycle_status, 'indexable_owner_publication', name);
    assert.ok(queries.some(row => row.preferred_url === `${origin}/${name}`), `${name} has query-map rows`);
    assert.ok(llms.includes(`${origin}/${name}`), `llms.txt lists ${name}`);
    for (const href of document.links.filter(link => /^\/[a-z0-9-]+\.html(?:#[a-z-]+)?$/.test(link))) assert.ok((await read(href.slice(1).replace(/#.*/, '')).catch(() => null)) !== null, `${name} links ${href}, which exists`);
    // Each price guide whose trims the page shows links back to it.
    for (const slug of page.trims.guides) assert.ok(htmlDocument(await read(slug)).links.includes(`/${name}`), `${slug} links /${name}`);
  }
});

test('prices and trims come from the price guides, and Reddit figures from the coded files', async () => {
  for (const page of data.pages) {
    const text = htmlDocument(await read(page.slug)).visibleText;
    for (const slug of page.trims.guides) {
      const guide = vehicles.find(vehicle => vehicle.slug === slug);
      assert.ok(guide, `${page.slug} names the price guide ${slug}`);
      const col = yearColumn(guide, page.year);
      assert.ok(guide.trims.columns[col].startsWith(`${page.year} `), `${slug} has a ${page.year} column`);
      for (const trim of guide.trims.rows) if (typeof trim.prices[col] === 'number') assert.ok(text.includes(dollars(trim.prices[col])), `${page.slug} shows ${guide.name} ${trim.name} at ${dollars(trim.prices[col])}`);
    }
    for (const key of page.reddit.cars) {
      const sentiment = summarizeCar(JSON.parse(await read(`data/reddit-sentiment/cars/${key}.json`)));
      const guide = vehicles.find(vehicle => vehicle.slug === `${key}-price.html`);
      const guideText = htmlDocument(await read(guide.slug)).visibleText;
      assert.match(guideText, new RegExp(`Reddit Sentiment Index\\s*${sentiment.index}`), `${guide.slug} shows the same index`);
      assert.match(text, new RegExp(`${guide.name.replace(/^\S+ /, '')}\\s*${sentiment.index}\\b`), `${page.slug} shows ${key} at ${sentiment.index}`);
    }
  }
});

test('every outside link on a model-year page is a registered, dated source or a photo credit', async () => {
  const registry = csvRows(await read('data/source-registry.csv'));
  for (const page of data.pages) {
    const document = htmlDocument(await read(page.slug));
    const photos = page.photos.map(item => vehicles.find(vehicle => vehicle.slug === item.guide).photo).flatMap(image => [image.sourceUrl, image.licenseUrl]).filter(Boolean);
    const outside = [...new Set(document.links.filter(href => /^https?:/.test(href) && new URL(href).origin !== origin))];
    assert.deepEqual(outside.toSorted(), [...new Set([...page.sources.map(source => source.url), ...photos])].toSorted(), `${page.slug} outside links`);
    for (const source of page.sources) {
      assert.match(source.id, new RegExp(`^VEH-MY-${page.code}-\\d{2}$`), source.id);
      const row = registry.find(entry => entry.source_id === source.id);
      assert.equal(row?.source_url, source.url, `${source.id} is in data/source-registry.csv`);
      assert.equal(row.article_url, `${origin}/${page.slug}`, source.id);
      assert.match(row.next_review, /^\d{4}-\d{2}-\d{2}$/, `${source.id} has a review date`);
    }
  }
});
