import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { htmlDocument } from '../metro-release.mjs';

const root = new URL('../../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const guides = ['blog-buy-new-car-below-msrp.html', 'blog-dealership-addons-complete-guide.html', 'blog-used-car-inspection-checklist.html'];

test('released guides preserve their URLs, source links, examples, byline and ordinary discovery', async () => {
  const hub = htmlDocument(await read('blog.html')), sitemap = await read('sitemap.xml');
  for (const name of guides) {
    const html = await read(name), document = htmlDocument(html);
    assert.equal(document.noindex, false);
    assert.equal(document.h1.length, 1);
    assert.deepEqual(document.canonical, [`https://www.steermeright.com/${name}`]);
    assert.match(html, /<body class="dr" data-buying-page="guide">/);
    assert.ok(document.links.some(url => /consumer\.ftc\.gov|consumerfinance\.gov|nhtsa\.gov/.test(url)));
    assert.ok(document.links.includes('/compare-car-quotes.html'));
    assert.ok(hub.links.includes(`/${name}`));
    assert.ok(sitemap.includes(`/${name}</loc>`));
    assert.match(document.visibleText, /Mason/);
    assert.match(document.visibleText, /hypothetical/i);
    assert.match(document.visibleText, /\$395 USD/);
    assert.doesNotMatch(document.visibleText, /\bbrief\b|review pending|draft|guaranteed savings|saved \$7,000/i);
    const article = document.schemas.find(schema => schema['@type'] === 'Article');
    assert.equal(article.dateModified, '2026-10-04');
    assert.equal(article.headline, document.h1[0]);
  }
});

test('public worksheet has no tracking or capture scripts and uses the shared tested calculations', async () => {
  const html = await read('compare-car-quotes.html'), document = htmlDocument(html);
  assert.equal(document.noindex, false);
  assert.match(document.visibleText, /Entries stay in this tab and are not saved or submitted/);
  assert.doesNotMatch(html, /googletagmanager|openai-ads|web-analytics|src="\/script\.js|buying\/app\.js|<form[^>]+action=/);
  assert.match(html, /buying\/quote-comparison\.js/);
  assert.match(await read('buying/quote-comparison.js'), /\.\/quote-worksheet\.js/);
  assert.match(await read('draft-artifacts/quote-comparison/worksheet.mjs'), /\.\.\/\.\.\/buying\/quote-worksheet\.js/);
});

test('the used-EV guide is indexable, sourced row by row and sells used cars on Pro only', async () => {
  const name = 'blog-used-ev-pros-cons-risks.html', url = `https://www.steermeright.com/${name}`;
  const html = await read(name), document = htmlDocument(html);
  assert.equal(document.noindex, false);
  assert.equal(document.h1.length, 1);
  assert.deepEqual(document.canonical, [url]);
  assert.match(html, /<body class="dr" data-buying-page="guide">/);
  assert.ok(htmlDocument(await read('blog.html')).links.includes(`/${name}`));
  assert.ok((await read('sitemap.xml')).includes(`/${name}</loc>`));
  const article = document.schemas.find(schema => schema['@type'] === 'Article');
  assert.equal(article.headline, document.h1[0]);
  assert.match(html, new RegExp(`<time datetime="${article.dateModified}">`));

  // Every outside link has its own dated row in the source registry, and no row is left without a link.
  const rows = (await read('data/source-registry.csv')).split('\n').filter(line => line.startsWith('ARTICLE-USEDEV-'));
  const outside = [...new Set(document.links.filter(href => /^https?:/.test(href) && new URL(href).host !== 'www.steermeright.com'))];
  assert.ok(outside.length >= 25);
  for (const href of outside) assert.ok(rows.some(row => row.includes(`,${href},`) && row.includes(`,${url},`) && /retrieved \d{4}-\d{2}-\d{2}/.test(row)), `${href} has a dated registry row`);
  assert.equal(rows.length, outside.length);

  // Used cars are Pro only (2026-11-29): the checkout link is Pro's, and the $395 plan is named as new cars.
  assert.ok(html.includes('data-service-tier="concierge"'));
  assert.ok(!html.includes('data-service-tier="full_service"'));
  assert.match(document.visibleText, /Steer Me Right Pro is \$695 USD/);
  assert.match(document.visibleText, /\$395 USD Steer Me Right plan is for new cars/);
  assert.match(document.visibleText, /hypothetical/i);
  assert.doesNotMatch(document.visibleText, /\bbrief\b|review pending|draft|guaranteed savings|by federal mandate/i);
  // The federal used-EV credit ended for cars acquired after September 30, 2025; the guide must never offer it.
  assert.match(document.visibleText, /isn’t available for a car acquired after September 30, 2025/);
});
