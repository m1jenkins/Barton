import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { csvRows, htmlDocument } from '../metro-release.mjs';

const root = new URL('../../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const origin = 'https://www.steermeright.com';
const hub = 'compare-car-buying-services.html';
const competitorPages = [hub, 'caredge-alternatives.html', 'delivrd-alternatives.html', 'used-car-buying-service.html', 'is-caredge-concierge-worth-it.html', 'delivrd-review.html', 'caredge-vs-delivrd.html', 'caredge-vs-truecar.html', 'costco-auto-program-vs-car-buying-service.html', 'car-pal-vs-steer-me-right.html', 'navy-federal-vs-usaa-car-buying-service.html', 'aaa-vs-costco-auto-buying-program.html', 'authority-auto-vs-steer-me-right.html', 'consumer-reports-build-and-buy-vs-car-buying-service.html', 'car-buying-program-vs-car-buying-service.html', 'carvana-vs-car-buying-service.html', 'carmax-vs-car-buying-service.html', 'sams-club-vs-costco-auto-buying-program.html', 'carvana-vs-carmax.html', 'carsaver-vs-car-buying-service.html', 'carbargains-vs-car-buying-service.html', 'capital-one-auto-navigator-vs-car-buying-service.html', 'vroom-vs-car-buying-service.html', 'rolo-rides-vs-steer-me-right.html', 'cargurus-vs-car-buying-service.html', 'caredge-vs-costco-auto-program.html', 'penfed-vs-navy-federal-car-buying-service.html', 'delivrd-vs-car-pal.html', 'deal-drvn-vs-steer-me-right.html', 'car-concierge-vs-steer-me-right.html', 'car-buying-service-refund-policy.html', 'delivrd-vs-authority-auto.html', 'your-car-buying-advocate-vs-steer-me-right.html', 'car-buyers-advocate-minnesota-vs-steer-me-right.html', 'car-concierge-pro-vs-steer-me-right.html', 'caredge-vs-authority-auto.html', 'delivrd-vs-costco-auto-program.html', 'delivrd-vs-truecar.html', 'car-haggle-helper-vs-steer-me-right.html', 'car-buying-buddy-vs-steer-me-right.html', 'chicago-auto-consulting-vs-steer-me-right.html', 'real-deal-coach-vs-steer-me-right.html', 'top-car-negotiators-vs-steer-me-right.html', 'carbuy-ing-vs-steer-me-right.html', 'truecar-vs-car-buying-service.html', 'costco-auto-program-vs-truecar.html', 'cargurus-vs-truecar.html', 'fighting-chance-vs-car-buying-service.html', 'caredge-vs-car-pal.html', 'cargurus-vs-carvana.html', 'car-buying-service-extra-fees.html', 'automatch-consulting-vs-steer-me-right.html', 'car-buying-service-who-pays.html', 'carmax-vs-cargurus.html', 'truecar-vs-carmax.html', 'carvana-alternatives.html'];
const servicePages = ['car-negotiation-service.html', 'car-buyers-advocate.html', 'car-buying-service-cost.html', 'car-broker-vs-car-buying-service.html', 'car-buying-service-worth-it.html', 'car-buying-service-questions.html', 'car-buying-service-out-of-state.html', 'dealer-doc-fees.html', 'can-you-return-a-car.html'];
const pages = [...competitorPages, ...servicePages];

test('comparison pages are indexable guides with matching dates, byline and approved Steer Me Right claims', async () => {
  const sitemap = await read('sitemap.xml');
  for (const name of pages) {
    const html = await read(name), document = htmlDocument(html);
    assert.equal(document.noindex, false, name);
    assert.deepEqual(document.canonical, [`${origin}/${name}`], name);
    assert.ok(sitemap.includes(`<loc>${origin}/${name}</loc>`), `${name} sitemap entry`);
    assert.match(html, /<body class="dr" data-buying-page="guide">/, name);
    assert.equal(document.h1.length, 1, name);

    const article = document.schemas.flatMap(schema => schema['@graph'] || [schema]).find(node => node['@type'] === 'Article');
    assert.equal(article?.headline, document.h1[0], `${name} Article headline`);
    assert.equal(article.author?.url, `${origin}/about.html`, `${name} byline`);
    const shown = html.match(/<time datetime="(\d{4}-\d{2}-\d{2})">/)?.[1];
    assert.equal(article.dateModified, shown, `${name} visible date matches Article.dateModified`);
    assert.match(document.visibleText, new RegExp(`checked[^.]*${new Date(`${shown}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`, 'i'), `${name} states when competitor facts were checked`);

    // Steer Me Right facts reuse approved claim rows word for word (SEO-PRICE-2026-09-27, PLAN-NAMES-2026-10-23, COMPENSATION-COPY-2026-10-05, REFUND-LINE-2026-10-05).
    assert.match(document.visibleText, /\$395/, name);
    assert.match(document.visibleText, /\$695/, name);
    assert.match(document.visibleText, /Steer Me Right Pro/, name);
    assert.doesNotMatch(document.visibleText, /Ultimate Concierge|auctions, forums|forums, private sellers/, name);
    assert.match(document.visibleText, /Dealers and lenders pay us nothing\./, name);
    assert.match(document.visibleText, /Full refund if you cancel before negotiations begin\./, name);
    assert.match(document.visibleText, /not affiliated with/i, `${name} non-affiliation notice`);
    assert.doesNotMatch(document.visibleText, /\bbrief\b|average savings|guaranteed savings/i, name);
  }
});

// Facts about other companies go stale, so every outside link on these pages must trace to a dated row in data/source-registry.csv.
test('every outside source is registered with a dated primary-source check, and no registered source goes unused', async () => {
  const sources = csvRows(await read('data/source-registry.csv'));
  for (const name of pages) {
    const pageUrl = `${origin}/${name}`;
    const linked = new Set(htmlDocument(await read(name)).links
      .map(href => new URL(href, pageUrl))
      .filter(url => /^https?:$/.test(url.protocol) && url.origin !== origin)
      .map(url => url.href));
    const registered = sources.filter(row => row.article_url === pageUrl);
    assert.ok(linked.size > 0, `${name} links to the companies it describes`);
    for (const href of linked) {
      const row = registered.find(entry => new URL(entry.source_url).href === href);
      assert.ok(row, `${name} links ${href} without a source-registry row`);
      assert.equal(row.verification_status, 'primary_source_checked', `${row.source_id} status`);
      assert.match(row.effective_date, /retrieved \d{4}-\d{2}-\d{2}/, `${row.source_id} retrieval date`);
      assert.match(row.next_review, /^\d{4}-\d{2}-\d{2}$/, `${row.source_id} next review`);
    }
    for (const row of registered) assert.ok(linked.has(new URL(row.source_url).href), `${row.source_id} is registered but not linked from ${name}`);
  }
});

test('the competitor pages link to each other, every page links the hub, and all are discoverable from Resources and the explainer', async () => {
  for (const name of pages) {
    const links = htmlDocument(await read(name)).links;
    const required = competitorPages.includes(name) ? competitorPages : [hub];
    for (const other of required.filter(page => page !== name)) assert.ok(links.includes(`/${other}`), `${name} links /${other}`);
    assert.ok(links.includes('/#full-service'), `${name} links the Steer Me Right plan`);
  }
  const resources = htmlDocument(await read('blog.html')).links;
  for (const name of pages) assert.ok(resources.includes(`/${name}`), `blog.html links /${name}`);
  assert.ok(htmlDocument(await read('car-buying-service.html')).links.includes(`/${hub}`));

  const inventory = csvRows(await read('data/content-inventory.csv'));
  for (const name of pages) {
    const row = inventory.find(entry => entry.canonical_url === `${origin}/${name}`);
    assert.equal(row?.source_file, name);
    assert.equal(row.lifecycle_status, 'indexable_owner_publication');
  }
});
