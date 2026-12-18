import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { htmlDocument } from '../metro-release.mjs';
import { metadata, pageUrl, render, widgetEnd, widgetStart } from '../render-reviews-page.mjs';

const root = new URL('../../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const origin = 'https://www.steermeright.com';
const data = JSON.parse(await read('data/reviews.json'));
const decode = value => value.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

test('reviews.html on disk matches data/reviews.json and the about.html chrome', async () => {
  const current = await read('reviews.html');
  assert.equal(current, render(data, await read('about.html'), current), 'reviews.html is stale; run npm run build:reviews');
});

test('the reviews data file holds the only rating, count and quotes', () => {
  assert.match(data.rating, /^[1-5]\.\d$/);
  assert.ok(Number.isInteger(data.reviewCount) && data.reviewCount >= data.reviews.length);
  assert.equal(data.profileUrl, 'https://maps.google.com/?cid=14692427625443379224');
  assert.match(data.reviewLink, /^https:\/\/g\.page\/r\/[A-Za-z0-9_-]+\/review$/);
  for (const review of data.reviews) {
    assert.ok(review.name && review.text, 'every review has a name and text');
    assert.doesNotMatch(review.text, /^[“"]|[”"]$/, `${review.name}: store the quote without its quotation marks`);
    // Dates only where Mason supplied one (Google shows only relative ages).
    if (review.date !== undefined) assert.match(review.date, /^\d{4}-\d{2}-\d{2}$/, review.name);
  }
});

test('the reviews page shows the rating, count, quotes and widget slot', async () => {
  const html = await read('reviews.html');
  const document = htmlDocument(html);
  const { title, description } = metadata(data);
  assert.equal(document.noindex, false);
  assert.deepEqual(document.canonical, [pageUrl]);
  assert.equal(pageUrl, `${origin}/reviews`);
  assert.match(title, /^Steer Me Right Reviews/);
  assert.ok(title.length <= 65, `title is ${title.length} characters`);
  assert.ok(description.length >= 120 && description.length <= 155, `description is ${description.length} characters`);
  assert.deepEqual(document.h1, ['Steer Me Right Reviews']);
  assert.match(html, new RegExp(`<strong>${data.rating.replace('.', '\\.')}</strong>`));
  assert.match(document.visibleText, new RegExp(`${data.reviewCount} Google reviews`));
  assert.ok(document.links.includes(data.profileUrl), 'links the Google Business Profile');
  assert.ok(document.links.includes(data.reviewLink), 'links the leave-a-review page');
  let last = -1;
  for (const review of data.reviews) {
    const at = decode(html).indexOf(`“${review.text}”</p></blockquote>\n            <figcaption><b>${review.name}</b>`);
    assert.ok(at > last, `${review.name} quote appears once, in data order`);
    last = at;
  }
  assert.equal((html.match(/<blockquote>/g) ?? []).length, data.reviews.length);
  assert.equal(html.split(widgetStart).length, 2, 'one widget start marker');
  assert.equal(html.split(widgetEnd).length, 2, 'one widget end marker');
  assert.ok(document.links.includes('/#plans'), 'closing link to the plans');
  assert.doesNotMatch(JSON.stringify(document.schemas), /AggregateRating|"Review"|reviewCount|ratingValue/);
  assert.doesNotMatch(document.visibleText, /\bbrief\b/i);
});

test('the homepage review cards match the reviews data file', async () => {
  const html = await read('index.html');
  const list = html.match(/<ul class="wz-greviews-list"[\s\S]*?<\/ul>/)?.[0] ?? '';
  const cards = [...list.matchAll(/<blockquote><p>“([\s\S]*?)”<\/p><\/blockquote>\s*<figcaption><b>([^<]*)<\/b><\/figcaption>/g)]
    .map(([, text, name]) => ({ name, text }));
  // The homepage shows a selection: every card must be a review from the data file, word for word, in the same order.
  assert.ok(cards.length > 0, 'homepage review cards found');
  let last = -1;
  for (const card of cards) {
    const at = data.reviews.findIndex(review => review.name === card.name && review.text === card.text);
    assert.ok(at > last, `${card.name}: the homepage card must match data/reviews.json, in data order`);
    last = at;
  }
  assert.match(html, new RegExp(`class="wz-hero-rating"[\\s\\S]*?<strong>${data.rating.replace('.', '\\.')}</strong>`));
  assert.match(html, /<p class="wz-greviews-more"><a href="\/reviews"[^>]*>See all reviews<\/a><\/p>/);
  for (const file of ['index.html', 'about.html', 'how-it-works.html', 'reviews.html']) {
    assert.match(await read(file), /<nav aria-label="Company"><h2>Company<\/h2><a href="\/about.html">About<\/a><a href="\/reviews">Reviews<\/a>/, `${file} footer links /reviews`);
  }
});

test('/reviews is routed, listed and measured', async () => {
  const vercel = JSON.parse(await read('vercel.json'));
  assert.ok(vercel.rewrites.some(rule => rule.source === '/reviews' && rule.destination === '/reviews.html'));
  assert.ok(vercel.redirects.some(rule => rule.source === '/reviews.html' && rule.destination === '/reviews' && rule.statusCode === 301));
  assert.match(await read('sitemap.xml'), /<loc>https:\/\/www\.steermeright\.com\/reviews<\/loc>/);
  assert.match(await read('web-analytics.js'), /'\/reviews'/);
});

test('the homepage Organization node carries the approved identity facts', async () => {
  const document = htmlDocument(await read('index.html'));
  const entities = JSON.parse(await read('data/entities.json')).organization;
  const nodes = document.schemas.flatMap(schema => schema['@graph'] || [schema]);
  const organizations = nodes.filter(node => [].concat(node['@type']).includes('Organization'));
  assert.equal(organizations.length, 1);
  const [org] = organizations;
  assert.equal(org['@id'], `${origin}/#organization`);
  assert.equal(org.telephone, entities.telephone);
  assert.equal(org.email, entities.email);
  assert.deepEqual(org.address, { '@type': 'PostalAddress', addressLocality: 'Austin', addressRegion: 'TX', addressCountry: 'US' });
  assert.deepEqual(org.areaServed, { '@type': 'Country', name: 'United States' });
  assert.equal(org.logo.url, entities.logo);
  assert.deepEqual(org.founder, { '@id': `${origin}/#mason` });
  const person = nodes.find(node => node['@id'] === `${origin}/#mason`);
  assert.deepEqual(person, { '@type': 'Person', '@id': `${origin}/#mason`, name: 'Mason Jenkins', jobTitle: 'Founder', worksFor: { '@id': `${origin}/#organization` } });
  assert.deepEqual(nodes.filter(node => node['@type'] === 'Service').map(node => node['@id']),
    [`${origin}/#service-full`, `${origin}/#service-concierge`, `${origin}/#service-private-client`]);
});
