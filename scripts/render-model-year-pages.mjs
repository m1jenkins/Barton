// Builds the model-year change pages (toyota-2027-changes.html) from data/model-year-pages.json. A page covers one
// make's new model year: which models get which driver-assistance suite, what changed, trims and prices, the Reddit
// Sentiment Index for the make's cars that have a price guide, dealer markups, port-installed and distributor add-ons,
// and how to negotiate. Trims, prices, discount ranges and photos for cars with a price guide are read from
// data/vehicle-pages.json, and every Reddit figure from data/reddit-sentiment/cars/, at build time, so the page cannot
// drift from the guides. The page chrome comes from render-market-pages.mjs (car-negotiation-service.html).
// Run `npm run build:model-years` after changing the data, this script, buying/model-year.css, buying/price-guide.css,
// buying/roundup.css, a Toyota price guide's data or the chrome page; `npm run check:model-years` fails when files drift.
// See docs/seo/2026-12-06-model-year-pages.md.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { shell, askMason } from './render-market-pages.mjs';
import { summarizeCar } from './reddit-sentiment.mjs';
import { yearColumn } from './vehicle-columns.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://www.steermeright.com';
const chromePage = 'car-negotiation-service.html';
const sheets = ['buying/price-guide.css', 'buying/roundup.css', 'buying/model-year.css'];
const read = file => readFile(path.join(root, file), 'utf8');
const longDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const monthYear = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dollars = value => `$${value.toLocaleString('en-US')}`;
const count = value => value.toLocaleString('en-US');
const faq = entries => `<div class="vp-faq">\n${entries.map(([question, answer]) => `<details><summary>${question}</summary><p>${answer}</p></details>`).join('\n')}\n</div>`;

// ---- helpers shared with render-vehicle-pages.mjs and render-roundup-pages.mjs (keep them in step) ----
const credit = (label, image) => `<li>${label}: <a href="${image.sourceUrl}" rel="noopener">${image.author}</a>, ${image.licenseUrl ? `<a href="${image.licenseUrl}" rel="noopener">${image.license}</a>` : image.license}${image.note ? `, ${image.note}` : ''}</li>`;
const picture = (image, widths, sizes, priority) => `<picture>${['avif', 'webp'].map(type => `<source type="image/${type}" srcset="${widths.map(width => `/assets/external/optimized/${image.file}-${width}.${type} ${width}w`).join(', ')}" sizes="${sizes}">`).join('')}<img src="/assets/external/source/${image.file}-original.jpg" alt="${image.alt}" width="${image.width}" height="${image.height}" decoding="async"${priority ? ' fetchpriority="high"' : ' loading="lazy"'}></picture>`;
const percent = (value, max) => `${Math.round((value / max) * 1000) / 10}%`;
const meter = (value, max) => `<span class="vp-meter" aria-hidden="true"><span style="--w:${percent(value, max)}"></span></span>`;
const bars = rows => { const max = Math.max(...rows.map(row => row.value)); return `<ul class="vp-bars" role="list">
${rows.map(row => `<li><span class="vp-bars__label">${row.label}</span>${meter(row.value, max)}<span class="vp-bars__value">${row.display ?? row.value}</span></li>`).join('\n')}
</ul>`; };
const logo = (name, width, height, alt) => `<img class="vp-logo" src="/assets/logos/${name}.webp" alt="${alt}" width="${width}" height="${height}" decoding="async" loading="lazy">`;
const headRow = (title, label, mark) => `<div class="vp-headrow"><h2>${title}</h2><p class="vp-from"><span>${label}</span>${mark}</p></div>`;
// Short versions of the Steer Me Right and Pro cards (planCards in render-vehicle-pages.mjs). The buttons link to the
// cards on the homepage and carry data-service-tier, which script.js turns into checkout. Do not add data-plan.
const planCards = [
  { name: 'Steer Me Right', fit: 'Best if the car is within 200 miles of you.', price: '$395', photo: 'plan-steering-wheel-toyota-192.webp', href: '/#full-service', tier: 'full_service',
    items: ['One model, with any trims, colors and packages', 'We contact dealers within 200 miles that have it in stock', 'We negotiate the price and fees'] },
  { name: 'Steer Me Right Pro', fit: 'Best if you want the best deal anywhere in the country.', price: '$695', photo: 'plan-steering-wheel-porsche-192.webp', href: '/#concierge', tier: 'concierge', pro: true,
    items: ['Dealers nationwide, with shipping quotes on long-distance deals', 'Trade-in support: we compare offers and negotiate it with the deal', 'Offers on up to three models'] },
];
const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const planCard = (card, location) => `<article class="vp-plan${card.pro ? ' vp-plan--pro' : ''}">
<span class="vp-plan__photo"><img src="/assets/external/optimized/${card.photo}" alt="" width="64" height="64" loading="lazy" decoding="async"></span>
<h3>${card.name}</h3>
<p class="vp-plan__fit">${card.fit}</p>
<p class="vp-plan__price">${card.price} <span>one-time</span></p>
<ul role="list">
${card.items.map(item => `<li>${tick}${item}</li>`).join('\n')}
</ul>
<a class="vp-plan__button" href="${card.href}" data-service-tier="${card.tier}" data-cta-location="${location}">Get ${card.name}</a>
</article>`;

// "2–3% under", "4% or more", "MSRP" or "Any discount", as on the price guides' What to pay cards.
const discountRange = text => {
  if (text === 'MSRP') return [0, 0];
  if (text === 'Any discount') return [0, null];
  const found = text.match(/^(\d+(?:\.\d+)?)(?:–(\d+(?:\.\d+)?))?% (under|or more)$/);
  if (!found) throw new Error(`Unreadable discount "${text}"`);
  return [Number(found[1]), found[3] === 'or more' ? null : Number(found[2] ?? found[1])];
};

// ---- data lookups ----
const guideOf = (vehicles, slug) => { const guide = vehicles.find(vehicle => vehicle.slug === slug); if (!guide) throw new Error(`No price guide ${slug}`); return guide; };
const shortName = guide => guide.name.replace(/^Toyota /, '');
// A guide's price column for a model year, or null when it has none (yearColumn falls back to the first column).
const column = (guide, year) => { const index = yearColumn(guide, year); return guide.trims.columns[index]?.startsWith(`${year} `) ? index : null; };
const basePrice = (guide, year) => { const col = column(guide, year); if (col === null) throw new Error(`${guide.slug} has no ${year} column`); return guide.trims.rows[0].prices[col]; };

// ---- page pieces ----
function overview(page, vehicles) {
  const photos = page.photos.map((item, i) => { const image = guideOf(vehicles, item.guide).photo; return `<figure>${picture(image, [640, 960], i === 0 ? '(max-width: 760px) 94vw, 460px' : '(max-width: 760px) 94vw, 300px', i === 0)}<figcaption>${item.caption}</figcaption></figure>`; }).join('\n');
  return `<section id="overview" class="vp-section vp-section--first">
<p class="vp-lead">${page.lead}</p>
<div class="my-photos">
${photos}
</div>
<ul class="vp-ic-offers my-glance" role="list">
${page.glance.map(card => `<li><p class="vp-ic-offers__label">${card.label}</p><p class="vp-ic-offers__big">${card.figure} <span>${card.word}</span></p><p class="vp-ic-offers__text">${card.text}</p></li>`).join('\n')}
</ul>
</section>`;
}

const versions = ['2.0', '2.5', '3.0', '4.0'];
const stop = version => { const i = versions.indexOf(version); if (i < 0) throw new Error(`Unknown TSS version ${version}`); return Math.round((i / (versions.length - 1)) * 10000) / 100; };
const statusTag = status => `<span class="my-status my-status--${status.toLowerCase()}">${status}</span>`;
function tssSection(page) {
  const tss = page.tss;
  const jumps = tss.jumps.map(row => `<li><span class="my-jump__name">${row.name}<small>${row.year}</small></span><span class="my-jump__track" role="img" aria-label="From TSS ${row.from} to TSS ${row.to}" style="--a:${stop(row.from)}%;--b:${stop(row.to)}%"><i></i></span><span class="my-jump__value">${row.from} <span aria-hidden="true">→</span><span class="sr-only">to</span> ${row.to}</span></li>`).join('\n');
  const rows = tss.rows.map(row => `<tr><th scope="row">${row.feature}<span>${row.gloss}</span></th><td>${row.v3}</td><td>${row.v4}</td><td>${statusTag(row.status)}</td></tr>`).join('\n');
  return `<section id="tss" class="vp-section">
${headRow(`Toyota Safety Sense 4.0: what’s new`, 'From', logo('toyota', 151, 96, 'Toyota'))}
<p>${tss.intro}</p>
<h3 class="rp-sub">How far each model jumps</h3>
<ol class="my-jump" role="list">
${jumps}
<li class="my-jump__axis" aria-hidden="true"><span></span><span>${versions.map(version => `<b style="--x:${stop(version)}%">TSS ${version}</b>`).join('')}</span><span></span></li>
</ol>
<p class="vp-note">${tss.jumpNote}</p>
<h3 class="rp-sub">TSS 3.0 against TSS 4.0, feature by feature</h3>
<div class="vp-scroll" role="region" aria-labelledby="tss-caption" tabindex="0">
<table class="vp-table my-matrix">
<caption id="tss-caption" class="sr-only">Toyota Safety Sense 3.0 and 4.0 compared, feature by feature</caption>
<thead><tr><th scope="col">Feature</th><th scope="col">TSS 3.0</th><th scope="col">TSS 4.0</th><th scope="col">For 4.0</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
</div>
<p class="vp-note">${tss.matrixNote}</p>
<p class="my-verdict">${tss.verdict}</p>
</section>`;
}

function lineupSection(page, vehicles) {
  const year = page.year;
  const cells = page.lineup.map(entry => {
    const guide = entry.guide ? guideOf(vehicles, entry.guide) : null;
    const msrp = guide ? basePrice(guide, year) : entry.msrp;
    if (typeof msrp !== 'number') throw new Error(`${entry.key} has no price`);
    const tag = `<span class="my-tss my-tss--${entry.tss.replace('.', '')}">TSS ${entry.tss}${entry.since ? ` <small>${entry.since}</small>` : ''}</span>`;
    return `<li class="my-model${entry.tss === '4.0' ? ' my-model--four' : ''}">
<h3>${entry.name}</h3>
${tag}
<p class="my-model__price">${dollars(msrp)} <small>from</small></p>
<p class="my-model__change">${entry.change}</p>
${guide ? `<a class="my-model__link" href="/${guide.slug}">${shortName(guide)} price guide</a>` : ''}
</li>`;
  }).join('\n');
  const rises = page.rises.map(row => {
    if (row.guide) {
      const guide = guideOf(vehicles, row.guide), trim = guide.trims.rows[0];
      const from = basePrice(guide, year - 1), to = basePrice(guide, year);
      return { label: `${shortName(guide)} ${trim.name} <small>${dollars(from)} → ${dollars(to)}</small>`, value: to - from };
    }
    const value = row.delta ?? row.to - row.from;
    return { label: `${row.name} <small>${row.from ? `${dollars(row.from)} → ${dollars(row.to)}` : row.note}</small>`, value };
  }).sort((a, b) => b.value - a.value);
  return `<section id="lineup" class="vp-section">
<h2>Every ${year} ${page.make} we checked, and what changed</h2>
<ul class="my-lineup" role="list">
${cells}
</ul>
<p class="vp-note">${page.lineupNote}</p>
<h3 class="rp-sub">What the cheapest ${year} costs over the ${year - 1}</h3>
${bars(rises.map(row => ({ ...row, display: `+${dollars(row.value)}` })))}
<p class="vp-note">Starting MSRP of the cheapest trim, before destination unless marked. Our price guides read both years on toyota.com; the Sienna compares Toyota’s two launch prices.</p>
</section>`;
}

function trimsSection(page, vehicles) {
  const year = page.year;
  const ladders = page.trims.guides.map(slug => {
    const guide = guideOf(vehicles, slug), col = column(guide, year);
    if (col === null) throw new Error(`${slug} has no ${year} column`);
    const rows = guide.trims.rows.filter(trim => typeof trim.prices[col] === 'number');
    const top = Math.max(...rows.map(trim => trim.prices[col]));
    return `<section class="my-ladder">
<h3>${shortName(guide)}</h3>
<table class="vp-trims">
<caption class="sr-only">${year} ${guide.name} starting MSRP by trim</caption>
<thead><tr><th scope="col">Trim</th><th scope="col">${year} MSRP</th></tr></thead>
<tbody>
${rows.map(trim => `<tr><th scope="row">${trim.name}${trim.pick ? ' <span class="vp-tag">Our pick</span>' : ''}</th><td class="vp-trims__price"><span>${dollars(trim.prices[col])}</span>${meter(trim.prices[col], top)}</td></tr>`).join('\n')}
</tbody>
</table>
<p class="my-ladder__link"><a href="/${guide.slug}">What to pay for each ${shortName(guide)} trim</a></p>
</section>`;
  }).join('\n');
  const sienna = page.trims.sienna;
  return `<section id="trims" class="vp-section">
<h2>${year} trims and starting prices</h2>
<div class="my-ladders">
${ladders}
<section class="my-ladder">
<h3>Sienna</h3>
<table class="vp-trims">
<caption class="sr-only">${year} Toyota Sienna grades</caption>
<thead><tr><th scope="col">Grade</th><th scope="col">${year} MSRP</th></tr></thead>
<tbody>
${sienna.grades.map(([grade, price]) => `<tr><th scope="row">${grade}</th><td class="my-ladder__plain">${price}</td></tr>`).join('\n')}
</tbody>
</table>
<p class="my-ladder__text">${sienna.text}</p>
</section>
</div>
<p class="vp-note">Starting MSRP before Toyota’s destination charge, from our price guides. “Our pick” is the trim each guide recommends.</p>
</section>`;
}

// The Reddit Sentiment Index for each car, as on its price guide (summarizeCar in reddit-sentiment.mjs). Topics with
// fewer than 15 mentions aren't scored, the guides' rule.
const redditMinimum = 15;
const netBar = figure => {
  if (figure.mentions < redditMinimum || figure.net === null) return `<span class="vp-rd-bar vp-rd-bar--none"><b>Too few to score</b></span>`;
  const value = figure.net;
  return `<span class="vp-rd-bar vp-rd-bar--${value >= 0 ? 'pos' : 'neg'}" style="--w:${Math.abs(value)}%"><i aria-hidden="true"></i><b>${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}<span class="sr-only"> net, from ${figure.mentions} mentions</span></b></span>`;
};
const signed = value => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}`;
function redditSection(page, vehicles, cars) {
  const r = page.reddit;
  const byKey = Object.fromEntries(cars.map(car => [car.key, car]));
  const fill = text => text.replace(/\{\{safety:([a-z0-9-]+)\}\}/g, (all, key) => {
    const figure = byKey[key]?.sentiment.topics.safety;
    if (!figure || figure.mentions < redditMinimum) throw new Error(`${all}: too few mentions to score`);
    return `${signed(figure.net)} net from ${figure.mentions} mentions`;
  });
  for (const car of cars) if (car.key !== 'toyota-rav4' && car.sentiment.topics.safety.mentions >= redditMinimum) throw new Error(`${car.key} now scores on driver aids; update reddit.safetyText`);
  const ordered = cars.toSorted((a, b) => b.sentiment.index - a.sentiment.index);
  const homeText = coded => { const subs = [coded.home].flat().map(sub => `r/${sub}`); return subs.length > 1 ? `${subs.slice(0, -1).join(', ')} and ${subs.at(-1)}` : subs[0]; };
  const index = ordered.map(car => {
    const s = car.sentiment;
    return `<li><a class="my-rd__name" href="/${car.guide.slug}#reddit">${car.name}</a><span class="my-rd__big">${s.index}</span><span class="vp-rd-scale" aria-hidden="true"><i style="--w:${s.index}%"></i></span><span class="my-rd__detail">${homeText(car.coded)}: ${s.venues.home.index}. Rest of Reddit: ${s.venues.neutral.index}. ${count(s.opinions)} opinions.</span></li>`;
  }).join('\n');
  const dealer = ordered.map(car => `<li><span class="vp-rd-net__label">${car.name}<small>${count(car.sentiment.topics.dealer.mentions)} mentions</small></span>${netBar(car.sentiment.topics.dealer)}</li>`).join('\n');
  // The coders' first note on buying, not servicing: add-ons, fees, markups, packages, discounts or quotes.
  const buying = /add-on|add accessor|fees?\b|markup|package|option|discount|quote/i;
  const note = (car, side) => (car.coded.themes?.dealer?.[side] ?? []).find(text => buying.test(text) && !/service/i.test(text));
  const gripes = ordered.filter(car => note(car, 'neg')).map(car => `<li><b>${car.name}.</b> ${note(car, 'neg')}</li>`).join('');
  const praise = ordered.filter(car => note(car, 'pos')).map(car => `<li><b>${car.name}.</b> ${note(car, 'pos')}</li>`).join('');
  const comments = cars.reduce((sum, car) => sum + car.sentiment.comments, 0), threads = cars.reduce((sum, car) => sum + car.sentiment.threads, 0);
  const from = cars.map(car => car.coded.threadsFrom).sort()[0], to = cars.map(car => car.coded.threadsTo).sort().at(-1);
  const collected = cars.map(car => car.coded.collected).sort().at(-1);
  return `<section id="reddit" class="vp-section">
${headRow(`What Reddit says about ${page.make}’s core five`, 'Opinions from', logo('reddit', 343, 96, 'Reddit'))}
<p>${r.intro}</p>
<p class="vp-rd-method">${count(comments)} comments in ${count(threads)} threads, ${monthYear(from)} to ${monthYear(to)}. A score of 50 means praise and complaints balance.</p>
<h3 class="rp-sub">Reddit Sentiment Index</h3>
<ol class="my-rd" role="list">
${index}
<li class="my-rd__axis" aria-hidden="true"><span></span><span></span><span><span>All negative</span><span>50 = even</span><span>All positive</span></span><span></span></li>
</ol>
<section class="vp-rd-topics">
<h3>Net opinion of ${page.make} dealers, by car</h3>
<p>Praise minus complaints about dealers and markups, as a share of all opinions on the topic, from −100 to +100.</p>
<ul class="vp-rd-net" role="list">
${dealer}
<li class="vp-rd-net__axis" aria-hidden="true"><span></span><span><span>All negative</span><span>Even</span><span>All positive</span></span></li>
</ul>
</section>
<p>${r.dealerText} ${fill(r.safetyText)}</p>
<div class="vp-rd-themes">
<section><h3>What buyers say about the sales desk</h3><ul class="vp-rd-themes__neg" role="list">${gripes}</ul></section>
<section><h3>And when it goes right</h3><ul role="list">${praise}</ul></section>
</div>
<p class="vp-note">Our own reading of public Reddit comments from the Arctic Shift archive, collected ${longDate(collected)}: comments of 15 characters or more, coded by AI to a fixed rubric and checked by a second coder on a sample. Each car’s own subreddits and the rest of Reddit count equally, topics with fewer than ${redditMinimum} mentions aren’t scored, and each person gets one pick per thread. It isn’t a survey, and complaints are what owners report, not confirmed defects. The method and every car’s full breakdown are on its price guide.</p>
</section>`;
}

const RANGE_MAX = 10;
function markupsSection(page, vehicles) {
  const m = page.markups;
  const rows = page.trims.guides.flatMap(slug => { const guide = guideOf(vehicles, slug); return guide.pay.rows.map(row => ({ guide, row })); });
  const pos = value => Math.round((Math.min(value, RANGE_MAX) / RANGE_MAX) * 10000) / 100;
  const label = text => text === 'MSRP' ? 'MSRP' : text.replace(' under', '');
  const ranges = rows.map(({ guide, row }) => {
    const [fa, fb] = discountRange(row.fair), [sa, sb] = discountRange(row.strong);
    const fairEnd = fb ?? RANGE_MAX, strongEnd = sb ?? RANGE_MAX;
    return `<li><span class="my-range__label"><a href="/${guide.slug}#pay">${shortName(guide)}</a><small>${row.trims}</small></span><span class="my-range__track" aria-hidden="true"><i class="my-range__fair" style="--a:${pos(fa)}%;--b:${pos(Math.max(fairEnd, fa + 0.15))}%"></i><i class="my-range__strong${sb === null ? ' my-range__strong--open' : ''}" style="--a:${pos(sa)}%;--b:${pos(Math.max(strongEnd, sa + 0.15))}%"></i></span><span class="my-range__value">Fair ${label(row.fair)} · strong ${label(row.strong)}</span></li>`;
  }).join('\n');
  const ticks = [0, 2, 4, 6, 8, 10].map(value => `<b style="--x:${pos(value)}%">${value === 0 ? 'MSRP' : `${value}%`}</b>`).join('');
  return `<section id="markups" class="vp-section">
<h2>Dealer markups on ${page.year} ${page.make}s</h2>
<p>${m.intro}</p>
<h3 class="rp-sub">${m.rangesTitle}</h3>
<p class="my-legend" aria-hidden="true"><span class="my-legend__fair">Fair deal</span><span class="my-legend__strong">Strong deal</span></p>
<ul class="my-range" role="list">
${ranges}
<li class="my-range__axis" aria-hidden="true"><span></span><span>${ticks}</span><span></span></li>
</ul>
<p class="vp-note">${m.rangesNote}</p>
<h3 class="rp-sub">${m.addOnsTitle}</h3>
${bars(m.addOns.map(row => ({ label: row.label, value: row.value, display: dollars(row.value) })))}
<p class="vp-note">${m.addOnsNote}</p>
</section>`;
}

function portSection(page) {
  const p = page.port;
  const top = Math.max(...p.pairs.flatMap(row => [row.port, row.dealer]));
  const pairs = p.pairs.map(row => `<li><span class="my-pairs__label">${row.label}</span><span class="my-pairs__bars"><span class="my-pairs__row my-pairs__row--port"><span class="vp-meter" aria-hidden="true"><span style="--w:${percent(row.port, top)}"></span></span><b><span class="sr-only">At the port: </span>${dollars(row.port)}</b></span><span class="my-pairs__row my-pairs__row--dealer"><span class="vp-meter" aria-hidden="true"><span style="--w:${percent(row.dealer, top)}"></span></span><b><span class="sr-only">By the dealer: </span>${dollars(row.dealer)}</b></span></span></li>`).join('\n');
  return `<section id="port" class="vp-section">
<h2>Port-installed options: the add-ons already on the sticker</h2>
<p>${p.intro}</p>
<ol class="my-flow" role="list">
${p.stages.map((stage, i) => `<li><span class="my-flow__step">${i + 1}. ${stage.step}</span><span class="my-flow__adds">${stage.adds}</span><span class="my-flow__where">${stage.where}</span></li>`).join('\n')}
</ol>
<div class="my-states">
${p.distributors.map(group => `<div><p class="my-states__name">${group.name}<small>${group.dealers}</small></p><ul role="list">${group.states.map(state => `<li>${state}</li>`).join('')}</ul></div>`).join('\n')}
</div>
<h3 class="rp-sub">${p.pairsTitle}</h3>
<p class="my-legend" aria-hidden="true"><span class="my-legend__port">At the port</span><span class="my-legend__dealer">By the dealer</span></p>
<ul class="my-pairs" role="list">
${pairs}
</ul>
<p class="vp-note">${p.pairsNote}</p>
<h3 class="rp-sub">What you can do about them</h3>
<ul class="vp-watch" role="list">
${p.moves.map(move => `<li><strong>${move.title}</strong>${move.text}</li>`).join('\n')}
</ul>
</section>`;
}

function negotiateSection(page) {
  return `<section id="negotiate" class="vp-section">
<h2>How to negotiate a ${page.year} ${page.make}</h2>
<ol class="my-steps" role="list">
${page.steps.map(step => `<li><h3>${step.title}</h3><p>${step.text}</p></li>`).join('\n')}
</ol>
</section>`;
}

function pageFrame(page, updated, tabs, inner, credits) {
  const checked = longDate(page.checkedOn);
  const location = `model-year-${page.slug.replace(/\.html$/, '')}`;
  return `<article class="vp rp my">
<header class="vp-head vp-width">
<p class="vp-crumb"><a href="/blog.html">Resources</a> / ${page.crumb}</p>
<h1>${page.h1}</h1>
<p class="vp-byline">By <a href="/about.html">Mason</a> · Updated <time datetime="${updated}">${longDate(updated)}</time></p>
</header>
<nav class="vp-tabs" aria-label="Article contents"><ul class="vp-width" role="list">${tabs.map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`).join('')}</ul></nav>
<div class="vp-width rp-main">
<div class="vp-body">
${inner}

<aside class="vp-cta" aria-label="Steer Me Right plans"><div><p><strong>Rather we do the haggling?</strong>We contact dozens of dealers, negotiate the price and fees, and bring you the offers.</p><p class="vp-cta__fine">From $395. Full refund if you cancel before negotiations begin.</p></div><a class="vp-cta__button" href="#plans">Let us do the work</a></aside>

<section id="plans" class="vp-section vp-plans">
<h2>Hire us to negotiate your ${page.year} ${page.make}</h2>
<div class="vp-plans__grid">
${planCards.map(card => planCard(card, location)).join('\n')}
</div>
${askMason(location)}
<p class="vp-note">The Steer Me Right plan covers dealers within 200 miles of you; Steer Me Right Pro covers dealers nationwide. The fee doesn’t cover the car, taxes or registration. <a href="/policy.html#refund-policy">Refund policy</a></p>
</section>

<section id="faq" class="vp-section vp-section--band">
<h2>Common questions</h2>
${faq(page.faq)}
</section>

<section class="vp-sources" aria-labelledby="guide-sources"><h2 id="guide-sources">Sources and updates</h2><p>Written by <a href="/about.html">Mason</a>, Steer Me Right’s founder and lead advisor. Prices, features and market figures were checked on ${checked} and change often, so confirm them with the dealer before you sign. The discount ranges are our estimate from the sources in each price guide, not a promise. ${page.sourcesNote} If something is out of date or wrong, email <a href="mailto:hello@steermeright.com">hello@steermeright.com</a> and we will correct it.</p>
<details class="vp-more"><summary>All ${page.sources.length} sources</summary>
<ul>
${page.sources.map(source => `<li><a href="${source.url}" rel="noopener">${source.title}</a>${source.note ? `: ${source.note}` : ''}</li>`).join('\n')}
</ul>
</details>
<p>Related: ${page.related}.</p>
${credits}</section>
</div>
</div>
</article>`;
}

const sheetLink = (file, css) => `<link rel="stylesheet" href="/${file}?v=${createHash('sha256').update(css).digest('hex').slice(0, 12)}">`;

export async function renderModelYearPages() {
  const [chrome, data, vehicleData] = await Promise.all([read(chromePage), read('data/model-year-pages.json').then(JSON.parse), read('data/vehicle-pages.json').then(JSON.parse)]);
  const css = await Promise.all(sheets.map(file => readFile(path.join(root, file))));
  const links = sheets.map((file, i) => sheetLink(file, css[i])).join('\n    ');
  const vehicles = vehicleData.vehicles;
  const out = [];
  for (const page of data.pages) {
    // Every source id the data names exists, and every source is used somewhere.
    const ids = new Set(page.sources.map(source => source.id));
    if (ids.size !== page.sources.length) throw new Error(`${page.slug}: duplicate source ids`);
    const named = JSON.stringify(page).match(/VEH-MY-[A-Z0-9]+-\d{2}/g) ?? [];
    for (const id of named) if (!ids.has(id)) throw new Error(`${page.slug}: ${id} is not in its sources`);
    const cars = await Promise.all(page.reddit.cars.map(async key => {
      const coded = JSON.parse(await read(`data/reddit-sentiment/cars/${key}.json`));
      const guide = guideOf(vehicles, `${key}-price.html`);
      return { key, coded, guide, name: shortName(guide), sentiment: summarizeCar(coded) };
    }));
    const updated = page.checkedOn > data.updated ? page.checkedOn : (data.updated ?? page.checkedOn);
    const tabs = [['overview', 'Overview'], ['tss', 'TSS 4.0'], ['lineup', 'Lineup'], ['trims', 'Trims'], ['reddit', 'Reddit'], ['markups', 'Markups'], ['port', 'Port options'], ['negotiate', 'Negotiate'], ['plans', 'Hire us'], ['faq', 'Questions']];
    const inner = [overview(page, vehicles), tssSection(page), lineupSection(page, vehicles), trimsSection(page, vehicles), redditSection(page, vehicles, cars), markupsSection(page, vehicles), portSection(page), negotiateSection(page)].join('\n\n');
    const photos = page.photos.map(item => { const guide = guideOf(vehicles, item.guide); return [guide.name, guide.photo]; });
    const credits = `<details class="vp-credits"><summary>Photo credits</summary>
<ul>${photos.map(([label, image]) => credit(label, image)).join('')}</ul>
</details>`;
    const frame = pageFrame(page, updated, tabs, inner, credits);
    // Every outside link is a registered source or a photo credit.
    const allowed = new Set([...page.sources.map(source => source.url), ...photos.flatMap(([, image]) => [image.sourceUrl, image.licenseUrl])]);
    for (const [, href] of frame.matchAll(/href="(https?:[^"]+)"/g)) if (!allowed.has(href)) throw new Error(`${page.slug} links ${href}, which is not in its sources`);
    const image = `${origin}/assets/external/source/${guideOf(vehicles, page.photos[0].guide).photo.file}-original.jpg`;
    const html = shell(chrome, { slug: page.slug, title: page.title, description: page.description, h1: page.h1, published: page.published, updated, image, crumbs: [['Resources', `${origin}/blog.html`], [page.crumb, `${origin}/${page.slug}`]] }, frame);
    out.push({ slug: page.slug, html: html.replace('</head>', `    ${links}\n</head>`) });
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const { slug, html } of await renderModelYearPages()) {
    if (check) {
      const current = await read(slug).catch(() => null);
      if (current !== html) { stale++; console.error(`${slug} is out of date. Run npm run build:model-years.`); }
    } else {
      await writeFile(path.join(root, slug), html);
      console.log(`wrote ${slug}`);
    }
  }
  if (stale) process.exit(1);
  if (check) console.log('Model-year pages match data/model-year-pages.json.');
}
