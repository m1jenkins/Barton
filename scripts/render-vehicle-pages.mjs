// Builds the vehicle price pages (<make>-<model>-price.html) from data/vehicle-pages.json.
// The page chrome and the plan cards come from render-market-pages.mjs, so asset hashes follow
// car-negotiation-service.html. Run `npm run build:vehicles` after changing the data, this script,
// buying/price-guide.css or the chrome page; `npm run check:vehicles` fails when the files drift.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { shell, askMason } from './render-market-pages.mjs';
import { summarize, summarizeCar, topics as sentimentTopics } from './reddit-sentiment.mjs';
import { renderDashboardVehiclePage } from './render-vehicle-dashboard.mjs';
import { yearColumn, derivedYear } from './vehicle-columns.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://www.steermeright.com';
const chromePage = 'car-negotiation-service.html';
const stylesheet = 'buying/price-guide.css';
const read = file => readFile(path.join(root, file), 'utf8');
const longDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const dollars = value => `$${value.toLocaleString('en-US')}`;
const paragraphs = list => list.map(text => `<p>${text}</p>`).join('\n');
const faq = entries => `<div class="vp-faq">\n${entries.map(([question, answer]) => `<details><summary>${question}</summary><p>${answer}</p></details>`).join('\n')}\n</div>`;

// A later-year price cell may be text ("Dropped" for a trim that does not carry over); an empty one renders "Ask us".
// A ruled table inside a scroll region. `head` and each row are arrays of cell HTML; the first cell of a row is its header.
function table(id, caption, head, rows) {
  return `<div class="vp-scroll" role="region" aria-labelledby="${id}" tabindex="0">
<table class="vp-table">
<caption id="${id}" class="sr-only">${caption}</caption>
<thead><tr>${head.map(cell => `<th scope="col">${cell}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('\n')}
</tbody>
</table>
</div>`;
}

// Photos are licensed (Wikimedia Commons). Each one is credited by name in the folded "Photo credits" line at the foot of the page.
const credit = (label, image) => `<li>${label}: <a href="${image.sourceUrl}" rel="noopener">${image.author}</a>, ${image.licenseUrl ? `<a href="${image.licenseUrl}" rel="noopener">${image.license}</a>` : image.license}${image.note ? `, ${image.note}` : ''}</li>`;
const picture = (image, widths, sizes, priority) => `<picture>${['avif', 'webp'].map(type => `<source type="image/${type}" srcset="${widths.map(width => `/assets/external/optimized/${image.file}-${width}.${type} ${width}w`).join(', ')}" sizes="${sizes}">`).join('')}<img src="/assets/external/source/${image.file}-original.jpg" alt="${image.alt}" width="${image.width}" height="${image.height}" decoding="async"${priority ? ' fetchpriority="high"' : ' loading="lazy"'}></picture>`;
// One large photo with the smaller ones stacked beside it.
const gallery = (main, rest) => `<div class="vp-gallery">
<figure class="vp-gallery__main">${picture(main, [640, 960, 1600], '(max-width: 1000px) 94vw, 680px', true)}<figcaption>${main.caption}</figcaption></figure>
${rest.map(item => `<figure>${picture(item, [480, 960], '(max-width: 1000px) 24vw, 180px', false)}<figcaption>${item.caption}</figcaption></figure>`).join('\n')}
</div>`;
const credits = (main, rest) => `<details class="vp-credits"><summary>Photo credits</summary>
<ul>${[credit('Main photo', main), ...rest.map(item => credit(item.caption, item))].join('')}</ul>
</details>`;

const percent = (value, max) => `${Math.round((value / max) * 1000) / 10}%`;
const stars = count => `<span class="vp-stars" role="img" aria-label="${count} out of 5 stars" style="--n:${count}"></span>`;
// IIHS grades a test Good, Acceptable, Marginal or Poor; the chip shows the letter and the word sits beside it.
const grade = word => `<span class="vp-grade vp-grade--${word.toLowerCase()}" aria-hidden="true">${word[0]}</span><span class="vp-grade__word">${word}</span>`;
// A safety rating is NHTSA stars (overall out of 5) or, before NHTSA has tested a car, a count of IIHS tests rated Good.
const safetyScore = safety => safety.outOf ? `${safety.overall}<small>/${safety.outOf}</small>` : '';
const safetyMark = safety => safety.outOf ? `<span class="vp-tally" role="img" aria-label="${safety.overall} of ${safety.outOf} rated Good">${Array.from({ length: safety.outOf }, (_, i) => `<i${i < safety.overall ? ' class="on"' : ''}></i>`).join('')}</span>` : stars(safety.overall);
const meter = (value, max) => `<span class="vp-meter" aria-hidden="true"><span style="--w:${percent(value, max)}"></span></span>`;
// Horizontal bars: label, a bar scaled to the largest value, and the value printed beside it.
const bars = rows => { const max = Math.max(...rows.map(row => row.value)); return `<ul class="vp-bars" role="list">
${rows.map(row => `<li><span class="vp-bars__label">${row.label}</span>${meter(row.value, max)}<span class="vp-bars__value">${row.display ?? row.value}</span></li>`).join('\n')}
</ul>`; };
// Vertical columns for a count per year.
const columns = rows => { const max = Math.max(...rows.map(row => row.value)); return `<ol class="vp-cols" role="list">
${rows.map(row => `<li><span class="vp-cols__value">${row.display ?? row.value}</span><span class="vp-cols__bar" aria-hidden="true" style="--h:${Math.round((row.value / max) * 1000) / 10}"></span><span class="vp-cols__label">${row.label}</span></li>`).join('\n')}
</ol>`; };
// Short versions of the Steer Me Right and Pro cards; the full cards are on the homepage (index.html, #plans). The
// buttons link to those cards and carry data-service-tier, which script.js turns into checkout. Do not add data-plan.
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

// Cash or 0%: how much less each Ford deal costs than full price at the average new-car rate, from the loan inputs in the data.
// Copied from Aave's "Unmatched savings rates" card (Mobbin): text on the left, one pill bar per option with its figure at the end.
const totalPaid = (amount, apr, months) => { if (!apr) return amount; const r = apr / 1200; return (amount * r / (1 - (1 + r) ** -months)) * months; };
const round50 = value => Math.round(value / 50) * 50;
function cashOrRate(choice) {
  const base = totalPaid(choice.price, choice.baseRate, choice.months);
  const rows = choice.options.map(option => ({ ...option, saved: round50(base - totalPaid(choice.price - option.cash, option.rate, choice.months)) }));
  const best = Math.max(...rows.map(row => row.saved));
  const gap = dollars(Math.round((rows[0].saved - rows[rows.length - 1].saved) / 100) * 100);
  return `<div class="vp-cash">
<div class="vp-cash__copy"><p class="vp-cash__eyebrow">${choice.eyebrow}</p><h3>${choice.title.replace('{gap}', gap)}</h3><p>${choice.text}</p></div>
<ul class="vp-cash__bars" role="list">
${rows.map(row => `<li${row.saved === best ? ' class="vp-cash__best"' : ''}><p class="vp-cash__label"><strong>${row.name}</strong> ${row.detail}</p><p class="vp-cash__row"><span class="vp-cash__bar" aria-hidden="true" style="--w:${percent(row.saved, best)}"></span><span class="vp-cash__value">${dollars(row.saved)}<small> less</small></span></p></li>`).join('\n')}
</ul>
</div>`;
}

// "What to pay": one glass card per trim group with its fair and strong deal as big figures, in dollars off a named trim
// (owner, November 16, 2026, after a percent-axis ruler proved hard to read twice). A discount reads "2–3% under",
// "4% under", "4% or more", "MSRP" or "Any discount".
const discountRange = text => {
  if (text === 'MSRP') return [0, 0];
  if (text === 'Any discount') return [0, null];
  const found = text.match(/^(\d+(?:\.\d+)?)(?:–(\d+(?:\.\d+)?))?% (under|or more)$/);
  if (!found) throw new Error(`Unreadable discount "${text}"`);
  const from = Number(found[1]);
  return [from, found[3] === 'or more' ? null : Number(found[2] ?? found[1])];
};
const roundTo50 = value => Math.round(value / 50) * 50;
function dealTile(kind, label, text, price, base = 'MSRP') {
  const [from, to] = discountRange(text);
  let figure, unit, off;
  if (text === 'MSRP') [figure, unit, off] = ['MSRP', 'no markup', 'Pay the sticker price'];
  else if (text === 'Any discount') [figure, unit, off] = ['Any', 'discount', 'Anything under sticker'];
  else {
    figure = to === null ? `${from}%+` : from === to ? `${from}%` : `${from}–${to}%`;
    unit = `under ${base}`;
    off = to === null ? `${dollars(roundTo50(price * from / 100))} or more off` : from === to ? `About ${dollars(roundTo50(price * from / 100))} off` : `About ${dollars(roundTo50(price * from / 100))}–${dollars(roundTo50(price * to / 100))} off`;
  }
  return `<div class="vp-deal__tile vp-deal__tile--${kind}"><dt>${label}</dt><dd><strong>${figure}</strong><span>${unit}</span><em>${off}</em></dd></div>`;
}
function dealCards(pay, trims) {
  return `<h3 class="vp-deals__title">${pay.tableTitle}</h3>
<ul class="vp-deals" role="list">
${pay.rows.map(row => {
    const price = trims.find(trim => trim.name === row.example).prices[0];
    return `<li class="vp-deal">
<div class="vp-deal__name"><h4>${row.trims}</h4>${row.why ? `<p>${row.why}</p>` : ''}${[row.fair, row.strong].some(text => !['MSRP', 'Any discount'].includes(text)) ? `<p class="vp-deal__basis">Dollars are for a ${dollars(price)} ${row.example}.</p>` : ''}</div>
<dl class="vp-deal__tiles">${dealTile('fair', 'Fair deal', row.fair, price, pay.base)}${dealTile('strong', 'Strong deal', row.strong, price, pay.base)}</dl>
</li>`;
  }).join('\n')}
</ul>`;
}
const priceMath = walk => `<div class="vp-math">
<h3>${walk.title}</h3>
<div class="vp-math__terms">
<p><span>${walk.stickerLabel}</span><strong>${dollars(walk.sticker)}</strong></p>
${walk.steps.map(step => `<span class="vp-math__op" aria-hidden="true">−</span>
<p><span>${step.label}</span><strong><span class="sr-only">minus </span>${dollars(step.amount)}</strong></p>`).join('\n')}
<span class="vp-math__op" aria-hidden="true">=</span>
<p class="vp-math__total"><span>${walk.totalLabel}</span><strong>${dollars(walk.total)}</strong><em>${dollars(walk.sticker - walk.total)} ${walk.under ?? 'under sticker'}</em></p>
</div>
</div>`;

// An optional section on one version of the model that buyers shop on its own (the GR Corolla on the Corolla page):
// its photo, four figures, its trims, what to pay and two comparison charts, all from `vehicle.spotlight`.
function spotlight(spot, checked) {
  const top = Math.max(...spot.trims.rows.map(trim => trim.prices[0]));
  return `<section id="${spot.id}" class="vp-section vp-spotlight">
<h2>${spot.heading}</h2>
${paragraphs(spot.intro)}
<figure class="vp-spotlight__photo">${picture(spot.photo, [640, 960, 1600], '(max-width: 1000px) 94vw, 680px', false)}<figcaption>${spot.photo.caption}</figcaption></figure>
<ul class="vp-ic-offers" role="list">
${spot.stats.map(card => `<li><p class="vp-ic-offers__label">${card.label}</p><p class="vp-ic-offers__big">${card.figure} <span>${card.word}</span></p><p class="vp-ic-offers__text">${card.text}</p></li>`).join('\n')}
</ul>
<table class="vp-trims">
<caption class="sr-only">${spot.trims.caption}, checked ${checked}</caption>
<thead><tr><th scope="col">Trim</th>${spot.trims.columns.map(column => `<th scope="col">${column}</th>`).join('')}</tr></thead>
<tbody>
${spot.trims.rows.map(trim => `<tr><th scope="row">${trim.name}<span>${trim.gets}</span></th><td class="vp-trims__price"><span>${dollars(trim.prices[0])}</span>${meter(trim.prices[0], top)}</td></tr>`).join('\n')}
</tbody>
</table>
${paragraphs(spot.pay.intro)}
<div class="vp-pay-glass">
${dealCards(spot.pay, spot.trims.rows)}
</div>
<div class="vp-charts vp-charts--${spot.charts.length}">
${spot.charts.map(chart => `<section><h3>${chart.title}</h3>
${bars(chart.bars)}
<p class="vp-charts__source">${chart.source}</p></section>`).join('\n')}
</div>
${paragraphs(spot.after)}
</section>`;
}

// Logos on a price guide (owner, November 22, 2026: the guides were "missing logos"). `mark` prints a file from
// assets/logos (see `logoFiles` below) at a height set in CSS. A make or source with no file falls back to type.
const mark = (name, { alt = logoFiles[name][2], cls = '', eager = false } = {}) => `<img class="vp-logo${cls ? ` ${cls}` : ''}" src="/assets/logos/${name}.webp" alt="${alt}" width="${logoFiles[name][0]}" height="${logoFiles[name][1]}" decoding="async"${eager ? '' : ' loading="lazy"'}>`;
const sourceLogos = { Edmunds: 'edmunds', 'Kelley Blue Book': 'kbb', 'U.S. News': 'us-news', 'J.D. Power': 'jd-power', 'Consumer Reports': 'consumer-reports' };
const makeNames = ['Chevrolet', 'Ford', 'GMC', 'Honda', 'Hyundai', 'Kia', 'Mazda', 'Nissan', 'Ram', 'Subaru', 'Tesla', 'Toyota', 'Volkswagen', 'Jeep'];
// The make a model name starts with, as a logo file name, or null when assets/logos has no file for it.
const makeOf = name => { const make = makeNames.find(entry => name.startsWith(`${entry} `) || name === entry)?.toLowerCase(); return make && logoFiles[make] ? make : null; };
// A section heading with the logos of the sources behind it on the right.
const headRow = (title, label, names) => `<div class="vp-headrow"><h2>${title}</h2><p class="vp-from"><span>${label}</span>${names.map(name => mark(name)).join('')}</p></div>`;

// "The trim we'd buy" as a card instead of paragraphs: the trim and its price, three or four reasons, then the trims
// to step up to or skip. `pick.price` overrides the starting MSRP of the trims row marked `pick`.
function pickCard(pick, vehicle) {
  const row = vehicle.trims.rows.find(trim => trim.pick);
  const price = pick.price ?? (row ? dollars(row.prices[0]) : null);
  if (!price) throw new Error(`${vehicle.slug}: pick needs a price or a trims row marked pick`);
  return `<div class="vp-pick">
<div class="vp-pick__main"><p class="vp-pick__label">Our pick</p><p class="vp-pick__name">${pick.trim}</p><p class="vp-pick__price">${price} <span>${pick.priceNote ?? 'starting MSRP'}</span></p></div>
<ul class="vp-pick__why" role="list">
${pick.reasons.map(item => `<li>${tick}${item}</li>`).join('\n')}
</ul>
</div>
${pick.text ? `<p>${pick.text}</p>\n` : ''}<ul class="vp-pick__also" role="list">
${pick.also.map(item => `<li class="vp-pick__alt${/^skip/i.test(item.label) ? ' vp-pick__alt--skip' : ''}"><p class="vp-pick__kind">${item.label}</p><p class="vp-pick__alt-name">${item.name}${item.price ? ` <span>${item.price}</span>` : ''}</p><p>${item.text}</p></li>`).join('\n')}
</ul>`;
}

// Rivals as a price chart instead of a paragraph: this car's comparison trim first, then each rival with its make's
// logo, one figure (mpg, towing) and a line on how it differs. Bars are starting MSRP (or `priceLabel`, for the used-car guides), scaled to the dearest.
function rivalsChart(rivals, vehicle) {
  const pro = '<p>Torn between two or three? <a href="#plans">Steer Me Right Pro</a> prices up to three models side by side and gives you our pick.</p>';
  // A guide whose sources price fewer than two rivals says what it knows in a line instead of drawing a chart.
  if (rivals.cars.length < 2) return `<p>${rivals.note}</p>\n${pro}`;
  const priceLabel = rivals.priceLabel ?? 'Starting MSRP';
  const rows = [{ ...rivals.self, self: true }, ...rivals.cars];
  const top = Math.max(...rows.map(row => row.price));
  const badge = row => { const make = makeOf(row.self ? vehicle.name : row.name); return make ? mark(make, { alt: '' }) : `<span class="vp-rivals__mono" aria-hidden="true">${row.name[0]}</span>`; };
  return `<table class="vp-rivals">
<caption class="sr-only">${vehicle.name} and its rivals: ${rivals.statLabel ? `${rivals.statLabel.toLowerCase()} and ` : ''}${priceLabel.toLowerCase()}</caption>
<thead><tr><th scope="col">Model</th>${rivals.statLabel ? `<th scope="col">${rivals.statLabel}</th>` : ''}<th scope="col">${priceLabel}</th></tr></thead>
<tbody>
${rows.map(row => `<tr${row.self ? ' class="vp-rivals__self"' : ''}><th scope="row"><span class="vp-rivals__badge">${badge(row)}</span><span class="vp-rivals__name">${row.href ? `<a href="${row.href}">${row.name}</a>` : row.name}${row.self ? ' <span class="vp-tag">This guide</span>' : ''}<small>${row.text}</small></span></th>${rivals.statLabel ? `<td class="vp-rivals__stat">${row.stat ?? '–'}</td>` : ''}<td class="vp-trims__price"><span>${dollars(row.price)}</span>${meter(row.price, top)}</td></tr>`).join('\n')}
</tbody>
</table>
${rivals.note ? `<p class="vp-note">${rivals.note}</p>\n` : ''}${pro}`;
}

// ---- Reddit section of a price guide, from the car's own coded file (data/reddit-sentiment/cars/<key>.json) ----
// Every figure is worked out at build time by summarizeCar(), so the page cannot drift from the data. Model names come
// from data/reddit-sentiment/models.json. A cross-shopped model links to our comparison when there is one, else to its
// price guide. Praise and complaints are the coders' paraphrased notes for the topics with the most positive and the
// most negative opinions; the page quotes no comments.
const monthYear = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const redditMinimum = 15;
function redditSection(vehicle, coded, sentiment, { models, vehicles, comparisons }) {
  const name = vehicle.name, short = vehicle.reddit?.short ?? name.split(' ').slice(1).join(' ');
  const count = value => value.toLocaleString('en-US');
  const homeSubs = [coded.home].flat().map(sub => `r/${sub}`);
  const homeText = homeSubs.length > 1 ? `${homeSubs.slice(0, -1).join(', ')} and ${homeSubs.at(-1)}` : homeSubs[0];
  const modelName = key => { if (!models[key]) throw new Error(`data/reddit-sentiment/models.json has no name for ${key}`); return models[key]; };
  const guide = key => vehicles.find(entry => entry.slug === `${key}-price.html`);
  const versus = key => comparisons.find(cmp => cmp.cars.map(car => car.slug).toSorted().join() === [vehicle.slug, `${key}-price.html`].toSorted().join());
  const rows = Object.entries(sentiment.topics).filter(([, figure]) => figure.mentions).sort((x, y) => y[1].mentions - x[1].mentions);
  const netBar = figure => {
    if (figure.mentions < redditMinimum || figure.net === null) return `<span class="vp-rd-bar vp-rd-bar--none"><b>Too few to score</b></span>`;
    const value = figure.net;
    return `<span class="vp-rd-bar vp-rd-bar--${value >= 0 ? 'pos' : 'neg'}" style="--w:${Math.abs(value)}%"><i aria-hidden="true"></i><b>${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}<span class="sr-only"> net, from ${figure.mentions} mentions</span></b></span>`;
  };
  // The topics with the most praise and the most complaints, each with the coders' leading note for it.
  const themeList = side => Object.entries(sentiment.topics)
    .filter(([topic, figure]) => figure[side] >= 5 && coded.themes?.[topic]?.[side]?.length)
    .sort((x, y) => y[1][side] - x[1][side]).slice(0, 4)
    .map(([topic]) => `<li><b>${sentimentTopics[topic]}.</b> ${coded.themes[topic][side][0]}</li>`).join('');
  const picks = sentiment.picks;
  const rival = Object.entries(picks.by).filter(([key]) => key !== sentiment.car).sort((x, y) => y[1] - x[1])[0];
  const enoughPicks = picks.all >= 20;
  const cross = sentiment.crossShopped;
  const crossTop = Math.max(...cross.map(item => item.threads), 1);
  const crossItem = item => {
    const cmp = versus(item.key), other = guide(item.key);
    const label = cmp ? `<a href="/${cmp.slug}">${modelName(item.key)}</a><small>Our head-to-head</small>` : other ? `<a href="/${other.slug}">${modelName(item.key)}</a><small>Price guide</small>` : modelName(item.key);
    return `<li><span>${label}</span>${meter(item.threads, crossTop)}<span class="vp-rd-cross__value">${item.threads} thread${item.threads === 1 ? '' : 's'}</span></li>`;
  };
  const praise = themeList('pos'), gripes = themeList('neg');
  // Optional: one version of the car scored on its own threads (vehicle.reddit.focus names a key in the car file's
  // `focus`, which lists those threads and their own theme notes). Same coding and formula, computed here.
  const focusKey = vehicle.reddit?.focus;
  let focusBlock = '';
  if (focusKey) {
    const focus = coded.focus?.[focusKey];
    if (!focus) throw new Error(`${coded.car.key}.json has no focus "${focusKey}"`);
    const ids = new Set(focus.threads);
    const threads = coded.threads.filter(entry => ids.has(entry.id));
    if (threads.length !== ids.size) throw new Error(`${coded.car.key}.json focus "${focusKey}" lists threads the file doesn’t have`);
    const sub = summarizeCar({ ...coded, threads, comments: coded.comments.filter(comment => ids.has(comment.thread)) });
    const dates = threads.map(entry => entry.created).sort();
    const focusRows = Object.entries(sub.topics).filter(([, figure]) => figure.mentions >= redditMinimum).sort((x, y) => y[1].net - x[1].net);
    const focusNotes = side => Object.entries(sub.topics)
      .filter(([topic, figure]) => figure[side] >= 5 && focus.themes?.[topic]?.[side]?.length)
      .sort((x, y) => y[1][side] - x[1][side]).slice(0, 3)
      .map(([topic]) => `<li><b>${sentimentTopics[topic]}.</b> ${focus.themes[topic][side][0]}</li>`).join('');
    focusBlock = `<section id="reddit-focus" class="vp-rd-focus">
<h3>The ${focus.name} on Reddit</h3>
<p>${count(sub.threads)} threads and ${count(sub.comments)} comments about ${focus.scope}, ${monthYear(dates[0])} to ${monthYear(dates.at(-1))}, scored the same way.</p>
<div class="vp-rd-focus__grid">
<div><p class="vp-rd-label">Sentiment in these threads</p><p class="vp-rd-big">${sub.index}<small> / 100</small></p><div class="vp-rd-scale" aria-hidden="true"><i style="--w:${sub.index}%"></i></div><p class="vp-rd-detail">Against ${sentiment.index} across every ${short} thread. From ${count(sub.opinions)} opinions.</p></div>
<ul class="vp-rd-net" role="list">
${focusRows.map(([topic, figure]) => `<li><span class="vp-rd-net__label">${sentimentTopics[topic]}<small>${count(figure.mentions)} mentions</small></span>${netBar(figure)}</li>`).join('\n')}
</ul>
</div>
<div class="vp-rd-themes">
<section><h3>What they like</h3><ul role="list">${focusNotes('pos')}</ul></section>
<section><h3>What worries them</h3><ul class="vp-rd-themes__neg" role="list">${focusNotes('neg')}</ul></section>
</div>
</section>
`;
  }
  return `<section id="reddit" class="vp-section">
${headRow(`What Reddit says about the ${short}`, 'Opinions from', ['reddit'])}
<p class="vp-rd-method">${count(sentiment.comments)} comments in ${count(sentiment.threads)} threads, ${monthYear(coded.threadsFrom)} to ${monthYear(coded.threadsTo)}. A score of 50 means praise and complaints balance.</p>
<div class="vp-rd-top">
<div><p class="vp-rd-label">Reddit Sentiment Index</p><p class="vp-rd-big">${sentiment.index}<small> / 100</small></p><div class="vp-rd-scale" aria-hidden="true"><i style="--w:${sentiment.index}%"></i></div><p class="vp-rd-ends" aria-hidden="true"><span>All negative</span><span>50 = even</span><span>All positive</span></p><p class="vp-rd-detail">${homeText}: ${sentiment.venues.home.index ?? 'too few to score'}. Rest of Reddit: ${sentiment.venues.neutral.index ?? 'too few to score'}. From ${count(sentiment.opinions)} opinions.</p></div>
<div><p class="vp-rd-label">Picked when it was an option</p>${enoughPicks ? `<p class="vp-rd-big">${picks.share}%</p><div class="vp-rd-scale vp-rd-scale--plain" aria-hidden="true"><i style="--w:${picks.share}%"></i></div><p class="vp-rd-detail">${count(picks.car)} of ${count(picks.all)} picks in ${count(picks.threads)} threads outside ${homeText} that weighed it against another model.${rival ? ` The ${modelName(rival[0])} got ${count(rival[1])}.` : ''}</p>` : `<p class="vp-rd-big">${count(picks.all)}<small> picks</small></p><p class="vp-rd-detail">Too few picks outside ${homeText} to give a share: ${count(picks.car)} of ${count(picks.all)} went to the ${short}.</p>`}</div>
</div>
${focusBlock}<section class="vp-rd-topics">
<h3>Net opinion by topic${focusBlock ? `, every ${short} thread` : ''}</h3>
<p>Praise minus complaints as a share of all opinions on the topic, from −100 to +100.</p>
<ul class="vp-rd-net" role="list">
${rows.map(([topic, figure]) => `<li><span class="vp-rd-net__label">${sentimentTopics[topic]}<small>${count(figure.mentions)} mentions</small></span>${netBar(figure)}</li>`).join('\n')}
<li class="vp-rd-net__axis" aria-hidden="true"><span></span><span><span>All negative</span><span>Even</span><span>All positive</span></span></li>
</ul>
</section>
${praise || gripes ? `<div class="vp-rd-themes">
<section><h3>What people praise</h3><ul role="list">${praise}</ul></section>
<section><h3>What people complain about</h3><ul class="vp-rd-themes__neg" role="list">${gripes}</ul></section>
</div>\n` : ''}${cross.length ? `<section class="vp-rd-cross">
<h3>Cross-shopped with</h3>
<p>Models named with the ${short} in ${count(sentiment.neutralThreads)} threads outside ${homeText}.</p>
<ol role="list">
${cross.map(crossItem).join('\n')}
</ol>
</section>\n` : ''}<p class="vp-note">Our own reading of public Reddit comments from the Arctic Shift archive, collected ${longDate(coded.collected)}: comments of 15 characters or more, coded by AI to a fixed rubric and checked by a second coder on a sample. ${homeSubs.length > 1 ? 'The car’s own subreddits' : homeText} and the rest of Reddit count equally, topics with fewer than ${redditMinimum} mentions aren’t scored, and each person gets one pick per thread. It isn’t a survey, and complaints are what owners report, not confirmed defects.</p>
</section>`;
}

function vehiclePage(vehicle, updated, reddit, sentiment) {
  const checked = longDate(vehicle.checkedOn);
  const name = vehicle.name;
  const ask = `<a href="/#plans">Ask us</a>`;
  const topPrice = Math.max(...vehicle.trims.rows.map(trim => trim.prices[0]));
  const walk = vehicle.pay.walk;
  // Headings and fixed lines. A page about used cars (the Tesla Model Y, which Tesla sells new only direct) overrides them in `labels`.
  const text = {
    crumb: `${name} price`,
    payHeading: 'What to pay: how far under MSRP',
    trimsTab: 'Trims and MSRP',
    trimsHeading: `${vehicle.modelYear} ${name} trims and MSRP`,
    trimsCaption: `${vehicle.modelYear} ${name} starting MSRP by trim, checked ${checked}`,
    trimsColumn: 'Trim',
    trimsMore: 'Engines and what each trim adds',
    trimsMoreCaption: `${vehicle.modelYear} ${name} trims with starting MSRP, checked ${checked}`,
    engineColumn: 'Engines',
    pickHeading: 'The trim we’d buy',
    incentivesTab: 'Incentives',
    incentivesHeading: `${name} incentives right now`,
    incentivesMore: 'Every offer, with dates and regions',
    incentivesCaption: `Manufacturer offers on the ${name}, checked ${checked}`,
    incentivesColumns: ['Offer', 'What it is', 'Applies to', 'Ends'],
    conditionTab: 'New, used or CPO',
    conditionHeading: 'New, used or CPO?',
    conditionCaption: `Buying a ${name} new, certified pre-owned or used`,
    negotiate: `Yes. Steer Me Right charges a flat $395 for one model or $695 for up to three. We find it in dealer stock, get written out-the-door offers and negotiate for a price below MSRP. We can’t promise a specific discount: the market for a given car sets what a dealer will do.`,
    related: '<a href="/new-car-buying-service.html">new car buying service</a>, <a href="/blog-buy-new-car-below-msrp.html">comparing complete new-car quotes</a> and <a href="/car-negotiation-service.html">car negotiation service</a>',
    ...vehicle.labels,
  };
  // vehicle.reddit.first moves the Reddit section up to sit under the overview; .strip adds its index to the score strip.
  const make = makeOf(name);
  const sourceMark = (source, eager) => sourceLogos[source] ? mark(sourceLogos[source], { alt: source, eager }) : source;
  const safetyLogo = /IIHS/.test(vehicle.safety.label) ? 'iihs-hldi' : 'nhtsa';
  const safetySources = [.../NHTSA/.test(vehicle.safety.label) || vehicle.safety.rows.some(row => row.stars) ? ['nhtsa'] : [], ...safetyLogo === 'iihs-hldi' || vehicle.safety.rows.some(row => row.grade) ? ['iihs-hldi'] : []];
  const redditFirst = Boolean(reddit && vehicle.reddit?.first), redditStrip = Boolean(reddit && vehicle.reddit?.strip);
  const tabs = [['overview', 'Overview'], ...(redditFirst ? [['reddit', 'Reddit']] : []), ['pay', 'What to pay'], ['reviews', 'Review scores'], ...(reddit && !redditFirst ? [['reddit', 'Reddit']] : []), ['trims', text.trimsTab], ['pick', 'Our pick'], ['incentives', text.incentivesTab], ['new-used', text.conditionTab], ['watch', 'What to watch for'], ['faq', 'Questions'], ['safety', 'Safety']];
  if (vehicle.spotlight) tabs.splice(tabs.findIndex(([id]) => id === 'pick') + 1, 0, [vehicle.spotlight.id, vehicle.spotlight.tab]);
  const body = `<article class="vp">
<header class="vp-head vp-width${make ? ' vp-head--make' : ''}">
<div><p class="vp-crumb"><a href="/blog.html">Resources</a> / ${text.crumb}</p>
<h1>${vehicle.h1}</h1>
<p class="vp-byline">By <a href="/about.html">Mason</a> · Updated <time datetime="${updated}">${longDate(updated)}</time></p></div>
${make ? mark(`${make}-white`, { alt: '', cls: 'vp-head__make', eager: true }) : ''}</header>
<nav class="vp-tabs" aria-label="Article contents"><ul class="vp-width" role="list">${tabs.map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`).join('')}</ul></nav>

<div class="vp-stage">
<div class="vp-layout vp-width">
<div class="vp-hero">
${gallery(vehicle.photo, vehicle.gallery)}
<ul class="vp-strip${redditStrip ? ' vp-strip--6' : ''}" role="list">
${vehicle.scores.cards.map(card => `<li><a href="#reviews"><span class="vp-strip__source">${sourceMark(card.source, true)}</span><span class="vp-strip__score">${card.display}<small>/${card.scale}</small></span></a></li>`).join('\n')}
${redditStrip ? `<li class="vp-strip__reddit"><a href="#reddit"><span class="vp-strip__source">${mark('reddit', { alt: 'Reddit Sentiment Index', eager: true })}</span><span class="vp-strip__score">${sentiment.index}<small>/100</small></span></a></li>\n` : ''}<li><a href="#safety"><span class="vp-strip__source">${mark(safetyLogo, { eager: true })}<span class="vp-strip__what">${vehicle.safety.label.replace(/^NHTSA | by IIHS$/g, '')}</span></span>${vehicle.safety.outOf ? `<span class="vp-strip__score">${safetyScore(vehicle.safety)}</span>` : stars(vehicle.safety.overall)}</a></li>
</ul>
</div>

<aside class="vp-rail">
<ul class="vp-glance" role="list" aria-label="${name} at a glance">
${vehicle.glance.map(tile => `<li><a href="#${tile.section}"><span class="vp-glance__label">${tile.label}</span><span class="vp-glance__figure">${tile.value}</span></a></li>`).join('\n')}
</ul>
<a class="vp-button" href="#plans">See the plans</a>
<p class="vp-rail__fine">Dealers and lenders pay us nothing.</p>
</aside>

<div class="vp-body">
<section id="overview" class="vp-section vp-section--first">
<p class="vp-lead">${vehicle.summary}</p>
<div class="vp-verdict">
<section class="vp-verdict__pros"><h2>What we like</h2><ul role="list">${vehicle.pros.map(item => `<li>${item}</li>`).join('')}</ul></section>
<section class="vp-verdict__cons"><h2>What we’d think twice about</h2><ul role="list">${vehicle.cons.map(item => `<li>${item}</li>`).join('')}</ul></section>
</div>
</section>
${redditFirst ? `\n${reddit}\n` : ''}
<section id="pay" class="vp-section vp-section--band">
<h2>${text.payHeading}</h2>
${paragraphs(vehicle.pay.intro)}
<div class="vp-pay-glass">
${dealCards(vehicle.pay, vehicle.trims.rows)}
${priceMath(walk)}
</div>
<p class="vp-note">${vehicle.pay.note}</p>
${vehicle.pay.evidence ? `<details class="vp-more"><summary>How we set these ranges</summary>
${paragraphs(vehicle.pay.evidence.intro)}
<ul>
${vehicle.pay.evidence.rows.map(row => `<li><strong>${row.trims}.</strong> ${row.why}</li>`).join('\n')}
</ul>
</details>\n` : ''}${paragraphs(vehicle.pay.after)}
</section>

<section id="reviews" class="vp-section">
<h2>What the reviewers say</h2>
${vehicle.scores.intro ? `<p>${vehicle.scores.intro}</p>\n` : ''}<ul class="vp-scorecard" role="list">
${vehicle.scores.cards.map(card => `<li><a href="${card.url}" rel="noopener">${sourceMark(card.source)}</a><p class="vp-scorecard__score">${card.display}<span> out of ${card.scale}</span></p>${meter(card.value, card.scale)}<p class="vp-scorecard__detail">${card.detail}</p></li>`).join('\n')}
</ul>
<p class="vp-note">${vehicle.scores.note}</p>
</section>
${reddit && !redditFirst ? `\n${reddit}\n` : ''}
<aside class="vp-cta" aria-label="Steer Me Right plans"><div><p><strong>Don’t overpay, or lose weeks calling dealers.</strong>We contact dozens of dealers, negotiate the price and fees, and bring you the offers.</p><p class="vp-cta__fine">From $395. Full refund if you cancel before negotiations begin.</p></div><a class="vp-cta__button" href="#plans">Let us do the work</a></aside>

<section id="trims" class="vp-section">
<h2>${text.trimsHeading}</h2>
${vehicle.trims.intro ? `${paragraphs(vehicle.trims.intro)}\n` : ''}<table class="vp-trims">
<caption class="sr-only">${text.trimsCaption}</caption>
<thead><tr><th scope="col">${text.trimsColumn}</th>${vehicle.trims.columns.map(column => `<th scope="col">${column}</th>`).join('')}</tr></thead>
<tbody>
${vehicle.trims.rows.map(trim => `<tr><th scope="row">${trim.name}${trim.pick ? ' <span class="vp-tag">Our pick</span>' : ''}<span>${trim.short}</span></th><td class="vp-trims__price"><span>${dollars(trim.prices[0])}</span>${meter(trim.prices[0], topPrice)}</td>${trim.prices.slice(1).map(price => `<td>${typeof price === 'string' ? price : price ? dollars(price) : ask}</td>`).join('')}</tr>`).join('\n')}
</tbody>
</table>
${paragraphs(vehicle.trims.after)}
<details class="vp-more"><summary>${text.trimsMore}</summary>
${table('trim-caption', text.trimsMoreCaption, [text.trimsColumn, ...vehicle.trims.columns, text.engineColumn],
    vehicle.trims.rows.map(trim => [`${trim.name}<span>${trim.gets}</span>`, ...trim.prices.map(price => typeof price === 'string' ? price : price ? `<strong>${dollars(price)}</strong>` : ask), trim.engine || ask]))}
</details>
</section>

<section id="pick" class="vp-section vp-section--band">
<h2>${text.pickHeading}</h2>
${pickCard(vehicle.pick, vehicle)}
</section>
${vehicle.spotlight ? `\n${spotlight(vehicle.spotlight, checked)}\n` : ''}
<section id="plans" class="vp-section vp-plans">
<h2>Pick how much help you want</h2>
<div class="vp-plans__grid">
${planCards.map(card => planCard(card, `vehicle-${vehicle.slug.replace(/-price\.html$/, '')}`)).join('\n')}
</div>
<p class="vp-note">The Steer Me Right plan covers dealers within 200 miles of you; Steer Me Right Pro covers dealers nationwide. The fee doesn’t cover the car, taxes or registration. <a href="/policy.html#refund-policy">Refund policy</a></p>
</section>

<section id="incentives" class="vp-section vp-section--band">
<h2>${text.incentivesHeading}</h2>
${paragraphs(vehicle.incentives.intro)}
<ul class="vp-ic-offers" role="list">
${vehicle.incentives.cards.map(card => `<li><p class="vp-ic-offers__label">${card.label}</p><p class="vp-ic-offers__big">${card.figure} <span>${card.word}</span></p><p class="vp-ic-offers__text">${card.text}</p></li>`).join('\n')}
</ul>
<p class="vp-note">${vehicle.incentives.note}</p>
${vehicle.incentives.choice ? cashOrRate(vehicle.incentives.choice) : ''}
${vehicle.incentives.addons.length ? `<div class="vp-ic-addons${vehicle.incentives.addons.length === 1 ? ' vp-ic-addons--one' : ''}">
${vehicle.incentives.addons.map(card => `<article><h3>${card.title}</h3><p>${card.text}</p><p class="vp-ic-addons__foot"><span><strong>${card.figure}</strong> ${card.unit}<span>${card.detail}</span></span><a href="${card.href}">${card.link}</a></p></article>`).join('\n')}
</div>\n` : ''}<details class="vp-more"><summary>${text.incentivesMore}</summary>
${table('incentive-caption', text.incentivesCaption, text.incentivesColumns,
    vehicle.incentives.rows.map(row => [row.offer, row.detail, row.applies, row.ends || ask]))}
</details>
</section>

<section id="new-used" class="vp-section">
<h2>${text.conditionHeading}</h2>
${paragraphs(vehicle.condition.intro)}
<div class="vp-charts">
${vehicle.condition.charts.map(chart => `<section><h3>${chart.title}</h3>
${bars(chart.bars)}
<p class="vp-charts__source">${chart.source}</p></section>`).join('\n')}
</div>
${paragraphs(vehicle.condition.after)}
<details class="vp-more"><summary>Which route fits you, and what to check</summary>
${table('condition-caption', text.conditionCaption, ['Route', 'Best when', 'What to check'],
    vehicle.condition.rows.map(row => [row.route, row.when, row.check]))}
</details>
</section>

<section id="rivals" class="vp-section vp-section--band">
<h2>Rivals worth pricing against it</h2>
${rivalsChart(vehicle.rivals, vehicle)}
</section>

<section id="watch" class="vp-section">
<h2>What to watch for at the dealer</h2>
<ul class="vp-watch" role="list">
${vehicle.watch.map(item => `<li>${item}</li>`).join('\n')}
</ul>
<p>Compare dealers on the whole price in writing. The free <a href="/compare-car-quotes.html">quote comparison worksheet</a> lines offers up side by side, and the <a href="/blog-dealership-addons-complete-guide.html">dealership add-ons guide</a> covers what to ask about each extra.</p>
</section>

${moreLinks(vehicle, text.moreName ?? name)}
<section id="faq" class="vp-section vp-section--band">
<h2>Common questions</h2>
${faq([
    ...vehicle.faq,
    [`Can you negotiate a ${text.negotiateName ?? name} for me?`, text.negotiate],
    ['Do dealers pay you?', 'No. Dealers and lenders pay us nothing. You’re the only one we work for.'],
    ['What if I change my mind?', 'Cancel before negotiations begin and you get a full refund. During negotiations, refund eligibility depends on the work already done. Read the <a href="/policy.html#refund-policy">refund policy</a>.'],
  ])}
</section>

<section id="safety" class="vp-section">
${headRow('Safety report card', 'Ratings from', safetySources)}
<div class="vp-safety">
<div class="vp-safety__overall"><p class="vp-safety__score">${vehicle.safety.overall}<span> ${vehicle.safety.outOf ? `of ${vehicle.safety.outOf}` : 'out of 5'}</span></p>${safetyMark(vehicle.safety)}<p>${vehicle.safety.label}</p><p class="vp-safety__vehicle">${vehicle.safety.vehicle}</p></div>
<dl class="vp-safety__tests">
${vehicle.safety.rows.map(row => `<div><dt>${row.label}</dt><dd>${row.grade ? `<span class="vp-grade__pair">${grade(row.grade)}</span>` : stars(row.stars)}${row.note ? `<span>${row.note}</span>` : ''}</dd></div>`).join('\n')}
</dl>
</div>
<div class="vp-recalls"><h3>${vehicle.safety.recallsTitle}</h3>
${columns(vehicle.safety.recalls)}
<p>${vehicle.safety.reliability}</p></div>
<p class="vp-note">${vehicle.safety.note}</p>
</section>

<section class="vp-sources" aria-labelledby="guide-sources"><h2 id="guide-sources">Sources and updates</h2><p>Written by <a href="/about.html">Mason</a>, Steer Me Right’s founder and lead advisor. Prices, incentives and market figures were checked on ${checked} and change often, so confirm them with the dealer before you sign. The discount ranges are our estimate from the sources below, not a promise. If something is out of date or wrong, email <a href="mailto:hello@steermeright.com">hello@steermeright.com</a> and we will correct it.</p>
<details class="vp-more"><summary>All ${vehicle.sources.length} sources</summary>
<ul>
${vehicle.sources.map(source => `<li><a href="${source.url}" rel="noopener">${source.title}</a>${source.note ? `: ${source.note}` : ''}</li>`).join('\n')}
</ul>
</details>
<p>Related: ${text.related}.</p>
${credits(vehicle.photo, vehicle.spotlight ? [...vehicle.gallery, vehicle.spotlight.photo] : vehicle.gallery)}</section>
</div>
</div>
</div>
</article>`;
  return { slug: vehicle.slug, title: vehicle.title, description: vehicle.description, h1: vehicle.h1, crumbs: [['Resources', `${origin}/blog.html`], [text.crumb, `${origin}/${vehicle.slug}`]], body };
}

// ---- Car-versus-car pages (data/comparison-pages.json), e.g. toyota-rav4-vs-honda-cr-v.html ----
// Each car's trims, photo and review scores come from its own entry in data/vehicle-pages.json (`cars[].slug`), so a
// price change there reaches the comparison on the next build. Everything else is in the comparison's own data.
// Charts use two colors, one per car (--car-a, --car-b in buying/versus.css), and always print the value beside the mark.
const key = side => `<span class="vs-key${side === 'b' ? ' vs-key--b' : ''}" aria-hidden="true"></span>`;
// Brand and source logos in assets/logos: [width, height] in pixels, and the name screen readers hear. CSS sets the shown height.
const logoFiles = {
  toyota: [151, 96, 'Toyota'], 'toyota-white': [151, 96, 'Toyota'], honda: [119, 96, 'Honda'], 'honda-white': [119, 96, 'Honda'],
  ford: [267, 96, 'Ford'], 'ford-white': [267, 96, 'Ford'], chevrolet: [301, 96, 'Chevrolet'], 'chevrolet-white': [301, 96, 'Chevrolet'],
  gmc: [343, 96, 'GMC'], 'gmc-white': [343, 96, 'GMC'],
  subaru: [161, 96, 'Subaru'], 'subaru-white': [161, 96, 'Subaru'],
  mazda: [396, 96, 'Mazda'], 'mazda-white': [396, 96, 'Mazda'],
  hyundai: [189, 96, 'Hyundai'], 'hyundai-white': [189, 96, 'Hyundai'], kia: [408, 96, 'Kia'], 'kia-white': [408, 96, 'Kia'],
  nissan: [115, 96, 'Nissan'], 'nissan-white': [115, 96, 'Nissan'], ram: [1018, 96, 'Ram'], 'ram-white': [1018, 96, 'Ram'],
  tesla: [96, 96, 'Tesla'], 'tesla-white': [96, 96, 'Tesla'],
  'rav4-white': [402, 64, 'RAV4'], 'cr-v-white': [379, 64, 'CR-V'], 'corolla-white': [550, 64, 'Corolla'], 'camry-white': [442, 64, 'Camry'], edmunds: [414, 72, 'Edmunds'], 'edmunds-icon': [107, 72, 'Edmunds'],
  reddit: [343, 96, 'Reddit'], 'reddit-snoo': [96, 96, 'Reddit'], 'iihs-hldi': [178, 120, 'IIHS-HLDI'], nhtsa: [407, 96, 'NHTSA'],
  kbb: [399, 108, 'Kelley Blue Book'], 'us-news': [291, 72, 'U.S. News'], 'jd-power': [409, 60, 'J.D. Power'], 'consumer-reports': [376, 96, 'Consumer Reports'],
};
const logo = (name, { alt = logoFiles[name][2], cls = '', eager = false } = {}) => `<img class="vs-logo${cls ? ` ${cls}` : ''}" src="/assets/logos/${name}.webp" alt="${alt}" width="${logoFiles[name][0]}" height="${logoFiles[name][1]}" decoding="async"${eager ? '' : ' loading="lazy"'}>`;
// A section heading with the logos of the sources its figures come from, e.g. { label: 'Crash tests by', names: ['iihs-hldi', 'nhtsa'] }.
const sectionHead = (title, from) => from ? `<div class="vs-head"><h2>${title}</h2><p class="vs-from"><span>${from.label}</span>${from.names.map(name => logo(name)).join('')}</p></div>` : `<h2>${title}</h2>`;
const legend = cars => `<ul class="vs-legend" role="list">${cars.map(car => `<li>${key(car.side)}${car.short}</li>`).join('')}</ul>`;
const pct = (value, max) => `${Math.round((value / max) * 1000) / 10}%`;
// Paired bars. A null value prints "Not published" in place of a bar.
function pairChart(chart, cars) {
  const max = chart.max ?? Math.max(...chart.rows.flatMap(row => [row.a, row.b]).filter(value => typeof value === 'number'));
  const bar = (row, car) => {
    const value = row[car.side], text = row[`${car.side}Text`] ?? value;
    if (value === null || value === undefined) return `<span class="vs-bar vs-bar--none"><span class="vs-bar__who">${car.short}: </span>${text ?? 'Not published'}</span>`;
    return `<span class="vs-bar vs-bar--${car.side}"><span class="vs-bar__who">${car.short}: </span><i style="--w:${pct(value, max)}" aria-hidden="true"></i>${text}</span>`;
  };
  return `<section class="vs-chart">
<h3>${chart.title}</h3>
${chart.note ? `<p class="vs-chart__note">${chart.note}</p>\n` : ''}${legend(cars)}
<ul class="vs-pairs" role="list">
${chart.rows.map(row => `<li><span class="vs-pairs__label">${row.logo ? `<a href="${row.href}" rel="noopener">${logo(row.logo, { cls: 'vs-pairs__logo' })}</a>` : row.label}${row.sub ? `<small>${row.sub}</small>` : ''}</span><span class="vs-pairs__bars">${cars.map(car => bar(row, car)).join('')}</span></li>`).join('\n')}
</ul>
</section>`;
}
// Paired columns, one pair per model year.
function pairColumns(chart, cars) {
  const max = Math.max(...chart.rows.flatMap(row => [row.a, row.b]));
  return `<section class="vs-chart">
<h3>${chart.title}</h3>
${chart.note ? `<p class="vs-chart__note">${chart.note}</p>\n` : ''}${legend(cars)}
<ol class="vs-cols" role="list">
${chart.rows.map(row => `<li><span class="vs-cols__pair">${cars.map(car => `<span class="vs-cols__bar${car.side === 'b' ? ' vs-cols__bar--b' : ''}"><b><span class="sr-only">${car.short} </span>${row[`${car.side}Text`] ?? row[car.side]}</b><i style="--h:${Math.round((row[car.side] / max) * 1000) / 10}" aria-hidden="true"></i></span>`).join('')}</span><span class="vs-cols__label">${row.label}</span></li>`).join('\n')}
</ol>
</section>`;
}
// Both cars' trims in one table, cheapest first, from each car's starting MSRP in data/vehicle-pages.json. The picked trim is marked.
function trimTable(prices, cars) {
  const rows = cars.flatMap(car => car.vehicle.trims.rows.map(trim => ({ car, trim, price: trim.prices[yearColumn(car.vehicle, derivedYear)] })).filter(row => typeof row.price === 'number')).sort((x, y) => x.price - y.price);
  return `<section class="vs-chart">
<h3>${prices.title}</h3>
<p class="vs-chart__note">${prices.note}</p>
<details class="vp-more"><summary>Show all ${rows.length} trims and prices</summary>
${table('trims-caption', prices.caption, ['Trim', 'Car', 'Starting MSRP'], rows.map(({ car, trim, price }) => [`${trim.name}<span>${trim.name === car.pick ? '<b>The one we’d buy.</b> ' : ''}${trim.short}</span>`, `${key(car.side)} ${car.short}`, `<strong>${dollars(price)}</strong>`]))}
</details>
</section>`;
}
// What to pay for the trims we'd buy: each target range in data is percent under MSRP, turned into dollars here from the
// picked trim's starting MSRP in data/vehicle-pages.json (rounded to $50), so a price change there reaches the table.
function priceTargets(targets, cars) {
  const msrp = car => car.vehicle.trims.rows.find(trim => trim.name === car.pick).prices[yearColumn(car.vehicle, derivedYear)];
  const at = (car, percent) => dollars(Math.round((msrp(car) * (1 - percent / 100)) / 50) * 50);
  const range = (car, [low, high]) => `${at(car, high)}–${at(car, low).replace('$', '')}`;
  return `<section class="vs-chart">
<h3>${targets.title}</h3>
<p class="vs-chart__note">${targets.note}</p>
<div class="vp-scroll" role="region" aria-labelledby="targets-caption" tabindex="0">
<table class="vs-board vs-targets">
<caption id="targets-caption" class="sr-only">${targets.caption}</caption>
<thead><tr><td></td>${cars.map(car => `<th scope="col"><span>${key(car.side)}${car.short}</span><small>${car.pick}</small></th>`).join('')}</tr></thead>
<tbody>
<tr class="vs-targets__msrp"><th scope="row">Sticker price</th>${cars.map(car => `<td><strong>${dollars(msrp(car))}</strong></td>`).join('')}</tr>
${targets.rows.map(row => `<tr><th scope="row">${row.label}</th>${cars.map(car => `<td><strong>${range(car, row[car.side])}</strong><span>${row[car.side][0]}–${row[car.side][1]}% under sticker</span></td>`).join('')}</tr>`).join('\n')}
<tr class="vs-targets__paid"><th scope="row">${targets.paid.label}</th>${cars.map(car => `<td>${targets.paid[car.side]}</td>`).join('')}</tr>
</tbody>
</table>
</div>
</section>`;
}
// Net sentiment per topic, from −100 (all negative) to +100 (all positive), as worked out by scripts/reddit-sentiment.mjs.
// A car with fewer than `minimum` mentions on a topic shows its count instead of a bar.
function divergeChart(chart, cars, rows, minimum) {
  const net = (figure, car) => {
    if (figure.mentions < minimum || figure.net === null) return `<span class="vs-net vs-net--${car.side} vs-net--none"><span class="sr-only">${car.short}: </span><b>${figure.mentions} mentions, too few to score</b></span>`;
    const value = figure.net;
    return `<span class="vs-net vs-net--${car.side} vs-net--${value >= 0 ? 'pos' : 'neg'}" style="--w:${Math.abs(value)}%"><span class="sr-only">${car.short}: </span><i aria-hidden="true"></i><b>${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}<span class="sr-only"> net, from ${figure.mentions} mentions</span></b></span>`;
  };
  return `<section class="vs-chart">
<h3>${chart.title}</h3>
<p class="vs-chart__note">${chart.note}</p>
${legend(cars)}
<ul class="vs-diverge" role="list">
${rows.map(row => `<li><span class="vs-diverge__label">${row.label}<small>${cars.map(car => `${car.short} ${row[car.side].mentions}`).join(' · ')} mentions</small></span><span class="vs-diverge__bars">${cars.map(car => net(row[car.side], car)).join('')}</span></li>`).join('\n')}
<li class="vs-diverge__axis" aria-hidden="true"><span></span><span><span>All negative</span><span>Even</span><span>All positive</span></span></li>
</ul>
</section>`;
}
// Who each venue tells people to buy: one split bar per venue (the cars' own subreddits and the neutral ones).
function splitBars(split, cars, venues) {
  const bar = row => {
    const picks = venues[row.venue].recommend, all = picks.a + picks.b;
    const share = side => Math.round((picks[side] / all) * 100);
    return `<div class="vs-split${row.venue === 'neutral' ? ' vs-split--lead' : ''}"><p class="vs-split__title">${row.label} <small>${all.toLocaleString('en-US')} picks in ${venues[row.venue].threads} threads</small></p>
<div class="vs-split__bar" role="img" aria-label="${row.label}: ${cars.map(car => `${car.short} ${share(car.side)}%`).join(', ')}">${cars.map(car => `<span style="--w:${share(car.side)}%">${share(car.side)}%</span>`).join('')}</div>
<p class="vs-split__labels" aria-hidden="true">${cars.map(car => `<span>${key(car.side)}${car.short} · ${picks[car.side]}</span>`).join('')}</p></div>`;
  };
  return `<section class="vs-chart">
<h3>${split.title}</h3>
<p class="vs-chart__note">${split.note}</p>
${split.rows.map(bar).join('\n')}
</section>`;
}

function comparisonPage(cmp, vehicles, updated, sentiment) {
  const checked = longDate(cmp.checkedOn);
  const cars = cmp.cars.map((car, index) => ({ ...car, side: index ? 'b' : 'a', vehicle: vehicles.find(vehicle => vehicle.slug === car.slug) }));
  for (const car of cars) if (!car.vehicle) throw new Error(`${cmp.slug}: no vehicle ${car.slug}`);
  const [a, b] = cars;
  // Each car's problems-by-year and hybrid-vs-gas pages, where they exist.
  const pagesOf = kind => cars.flatMap(car => carPages(car.slug).filter(([, type]) => type === kind).map(([href]) => [car, href]));
  const problemLinks = pagesOf('problems').map(([car, href]) => `<a href="${href}">${car.name} problems by year</a>`);
  const hybridLinks = pagesOf('hybrid').map(([car, href]) => `<a href="${href}">${car.short} hybrid vs gas</a>`);
  const by = side => cars.find(car => car.side === side);
  const edge = win => win ? `<span class="vs-edge">${key(win)}<span>${by(win).short}</span></span>` : '<span class="vs-edge vs-edge--tie">Even</span>';
  const cell = (row, side) => row.win === side ? `<td class="vs-win">${row[side]}<span class="sr-only"> (edge)</span></td>` : `<td>${row[side]}</td>`;
  const r = cmp.reddit;
  const topicRows = Object.entries(sentiment.topics).map(([topic, figures]) => ({ label: sentimentTopics[topic], ...figures })).sort((x, y) => (y.a.mentions + y.b.mentions) - (x.a.mentions + x.b.mentions));
  // Reddit's pick for the hero strip: which car the neutral subreddits tell people to buy.
  const picks = sentiment.venues.neutral.recommend;
  // A car is Reddit's pick only with at least 52% of the neutral picks; closer than that reads as even.
  const share = picks.a / ((picks.a + picks.b) || 1);
  // `r.minimumPicks` (optional): with fewer neutral picks than this, the strip says so instead of naming a car.
  const tooFew = r.minimumPicks && picks.a + picks.b < r.minimumPicks;
  const pick = tooFew ? null : share >= 0.52 ? 'a' : share <= 0.48 ? 'b' : null;
  const redditPick = pick
    ? `<span class="vs-strip-pick"><span class="vs-strip-pick__car">${key(pick)}${by(pick).short}</span><small>Recommended more often<br> across ${Object.keys(sentiment.topics).length} topics</small></span>`
    : `<span class="vs-strip-pick"><span class="vs-strip-pick__car">${tooFew ? 'Too few to call' : 'Toss-up'}</span><small>${a.short} ${picks.a.toLocaleString('en-US')} picks,<br> ${b.short} ${picks.b.toLocaleString('en-US')}</small></span>`;
  const tabs = [['overview', 'Overview'], ['reddit', 'Reddit Sentiment Index'], ['price', 'Price'], ['mpg', 'Fuel economy'], ['space', 'Space and power'], ['reliability', 'Reliability'], ['resale', 'Resale and used'], ['safety', 'Safety'], ['faq', 'Questions']];
  const charts = list => list.map(chart => chart.type === 'cols' ? pairColumns(chart, cars) : pairChart(chart, cars)).join('\n');
  const body = `<article class="vp vs">
<header class="vp-head vp-width">
<p class="vp-crumb"><a href="/blog.html">Resources</a> / ${cmp.crumb}</p>
<h1>${cmp.h1}</h1>
<p class="vp-byline">By <a href="/about.html">Mason</a> · Updated <time datetime="${updated}">${longDate(updated)}</time></p>
</header>
<nav class="vp-tabs" aria-label="Article contents"><ul class="vp-width" role="list">${tabs.map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`).join('')}</ul></nav>

<div class="vp-stage">
<div class="vp-layout vp-width">
<div class="vp-hero">
<div class="vs-photos">
${cars.map(car => `<figure>${picture(car.vehicle.photo, [640, 960, 1600], '(max-width: 760px) 94vw, (max-width: 1000px) 47vw, 340px', true)}<figcaption>${key(car.side)}${car.logos ? `<strong class="vs-photos__brand">${logo(`${car.logos.make}-white`, { alt: '', cls: 'vs-photos__make', eager: true })}${car.logos.model ? logo(`${car.logos.model}-white`, { alt: car.name, cls: 'vs-photos__model', eager: true }) : `<span class="vs-photos__name"><span class="sr-only">${car.name.replace(car.short, '')}</span>${car.short}</span>`}</strong>` : `<strong>${car.name}</strong>`}</figcaption></figure>`).join('\n')}
</div>
<ul class="vp-strip" role="list">
${cmp.strip.map(item => `<li><a href="#${item.section}"><span class="vp-strip__source">${item.wordmark ? logo(item.logo, { alt: item.label, cls: 'vp-strip__logo vp-strip__wordmark', eager: true }) : `${item.logo ? logo(item.logo, { alt: '', cls: `vp-strip__logo${item.logoSize === 'large' ? ' vp-strip__logo--large' : ''}`, eager: true }) : ''}${item.label}`}</span><span class="vp-strip__score">${item.value ?? redditPick}</span></a></li>`).join('\n')}
</ul>
</div>

<aside class="vp-rail">
<p class="vs-glance__cars">${cars.map(car => `<span>${key(car.side)}${car.logos ? logo(car.logos.make, { alt: '', cls: 'vs-glance__make', eager: true }) : ''}${car.short}</span>`).join('')}</p>
<ul class="vs-glance" role="list" aria-label="${a.short} and ${b.short} at a glance">
${cmp.glance.map(row => `<li><a href="#${row.section}"><span class="vs-glance__label">${row.label}</span><span class="vs-glance__pair">${cars.map(car => `<span><span class="sr-only">${car.short}: </span>${row[car.side]}</span>`).join('')}</span></a></li>`).join('\n')}
</ul>
<a class="vp-button" href="#plans">Have us price both</a>
<p class="vp-rail__fine">Dealers and lenders pay us nothing.</p>
</aside>

<div class="vp-body">
<section id="overview" class="vp-section vp-section--first">
<p class="vp-lead">${cmp.summary}</p>
<div class="vp-verdict vs-verdict">
${cars.map(car => `<section><h2>${key(car.side)} Buy the ${car.short} if…</h2><ul role="list">${cmp.choose[car.side].map(item => `<li>${item}</li>`).join('')}</ul></section>`).join('\n')}
</div>
<h3 class="vs-board__title" style="margin-top:34px">Head to head</h3>
<div class="vp-scroll" role="region" aria-labelledby="board-caption" tabindex="0">
<table class="vs-board">
<caption id="board-caption" class="sr-only">${a.name} and ${b.name} compared by category, checked ${checked}</caption>
<thead><tr><th scope="col">Category</th>${cars.map(car => `<th scope="col"><span>${key(car.side)}${car.short}</span></th>`).join('')}</tr></thead>
<tbody>
${cmp.board.map(row => `<tr><th scope="row"><a href="#${row.section}">${row.label}</a></th>${cars.map(car => cell(row, car.side)).join('')}</tr>`).join('\n')}
</tbody>
</table>
</div>
<div id="reviews">${pairChart(cmp.reviews, cars)}</div>
</section>

<section id="reddit" class="vp-section vp-section--band">
${sectionHead('Reddit Sentiment Index', r.from)}
${paragraphs(r.intro)}
<div class="vs-index">
${cars.map(car => `<div><p class="vs-index__car">${key(car.side)}${car.name}</p><p class="vs-index__score">${sentiment.index[car.side]}<small> / 100</small></p><div class="vs-index__scale" aria-hidden="true"><i style="--w:${sentiment.index[car.side]}%"></i></div><p class="vs-index__ends" aria-hidden="true"><span>All negative</span><span>50 = even</span><span>All positive</span></p><p class="vs-index__detail">${r.indexDetail[car.side]}</p></div>`).join('\n')}
</div>
${splitBars(r.split, cars, sentiment.venues)}
${divergeChart(r.topics, cars, topicRows, r.minimum)}
<div class="vs-themes">
${cars.map(car => `<section><h3>${key(car.side)}What Reddit says about the ${car.short}</h3><h4>Praised most for</h4><ul role="list">${r.themes[car.side].praise.map(item => `<li>${item}</li>`).join('')}</ul><h4>Criticized most for</h4><ul class="vs-themes__neg" role="list">${r.themes[car.side].gripes.map(item => `<li>${item}</li>`).join('')}</ul></section>`).join('\n')}
</div>
${paragraphs(r.after)}
</section>

<section id="price" class="vp-section">
<h2>Price, and how far under sticker each sells</h2>
${paragraphs(cmp.price.intro)}
${trimTable({ ...cmp.price.trims, caption: `${a.name} and ${b.name} trims by starting MSRP, checked ${checked}` }, cars.map(car => ({ ...car, pick: cmp.price.picks[car.side] })))}
${priceTargets({ ...cmp.price.targets, caption: `What to pay for the ${a.name} ${cmp.price.picks.a} and ${b.name} ${cmp.price.picks.b}, checked ${checked}` }, cars.map(car => ({ ...car, pick: cmp.price.picks[car.side] })))}
${charts(cmp.price.charts)}
${paragraphs(cmp.price.after)}
</section>

<section id="mpg" class="vp-section vp-section--band">
<h2>Fuel economy and running costs</h2>
${paragraphs(cmp.mpg.intro)}
${charts(cmp.mpg.charts)}
${paragraphs(cmp.mpg.after)}
</section>

<aside class="vp-cta" aria-label="Steer Me Right plans"><div><p><strong>Still torn? We’ll price both.</strong>Steer Me Right Pro gets written offers on up to three models from dealers that have them in stock, negotiates them, and gives you our pick.</p><p class="vp-cta__fine">$695 one-time. Full refund if you cancel before negotiations begin.</p></div><a class="vp-cta__button" href="#plans">See the plans</a></aside>

<section id="space" class="vp-section">
<h2>${cmp.space.title ?? 'Space, power and towing'}</h2>
${paragraphs(cmp.space.intro)}
${charts(cmp.space.charts)}
${paragraphs(cmp.space.after)}
</section>

<section id="reliability" class="vp-section vp-section--band">
${sectionHead('Expected reliability', cmp.reliability.from)}
${paragraphs(cmp.reliability.intro)}
<h3 style="margin-top:24px">Reliability signals</h3>
<ul class="vs-signals" role="list">
<li><span>Signal</span>${cars.map(car => `<span>${key(car.side)} ${car.short}</span>`).join('')}<span>Favors</span></li>
${cmp.reliability.signals.map(row => `<li><span>${row.label}${row.note ? `<small>${row.note}</small>` : ''}</span>${cars.map(car => `<span><span class="sr-only">${car.short}: </span>${row[car.side]}</span>`).join('')}${edge(row.win)}</li>`).join('\n')}
</ul>
<div class="vs-tally">${cars.map(car => `<p>${key(car.side)}<strong>${cmp.reliability.signals.filter(row => row.win === car.side).length}</strong><span>of ${cmp.reliability.signals.length} signals favor the ${car.short}</span></p>`).join('')}</div>
${charts(cmp.reliability.charts)}
<h3 style="margin-top:28px">Known problems worth checking</h3>
<ul class="vs-issues" role="list">
${cmp.reliability.issues.map(issue => `<li><strong>${key(issue.car)}${issue.title}</strong>${issue.text}</li>`).join('\n')}
</ul>
${paragraphs(cmp.reliability.after)}
${problemLinks.length ? `<p class="vp-note">Every model year’s complaints, recalls and our verdict: ${problemLinks.join(' and ')}.</p>\n` : ''}</section>


<section id="resale" class="vp-section">
<h2>Resale value and buying used</h2>
${paragraphs(cmp.resale.intro)}
${charts(cmp.resale.charts)}
${paragraphs(cmp.resale.after)}
</section>

<section id="safety" class="vp-section vp-section--band">
${sectionHead('Safety', cmp.safety.from)}
${paragraphs(cmp.safety.intro)}
<div class="vp-scroll" role="region" aria-labelledby="safety-caption" tabindex="0">
<table class="vs-board">
<caption id="safety-caption" class="sr-only">${a.name} and ${b.name} crash-test results, checked ${checked}</caption>
<thead><tr><th scope="col">Test</th>${cars.map(car => `<th scope="col"><span>${key(car.side)}${car.short}</span></th>`).join('')}</tr></thead>
<tbody>
${cmp.safety.rows.map(row => `<tr><th scope="row">${row.label}</th>${cars.map(car => cell(row, car.side)).join('')}</tr>`).join('\n')}
</tbody>
</table>
</div>
${charts(cmp.safety.charts)}
</section>

<section id="plans" class="vp-section vp-plans">
<h2>Let us price both for you</h2>
<p>${cmp.plansIntro}</p>
<div class="vp-plans__grid">
${[...planCards].reverse().map(card => planCard(card, `comparison-${cmp.slug.replace(/\.html$/, '')}`)).join('\n')}
</div>
${askMason(`comparison-${cmp.slug.replace(/\.html$/, '')}`, cmp.cars.map(car => car.name).join(' or '))}
<p class="vp-note">The Steer Me Right plan covers dealers within 200 miles of you; Steer Me Right Pro covers dealers nationwide. The fee doesn’t cover the car, taxes or registration. <a href="/policy.html#refund-policy">Refund policy</a></p>
</section>

<section id="faq" class="vp-section vp-section--band">
<h2>Common questions</h2>
${faq([
    ...cmp.faq,
    [`Can you get me prices on both the ${a.short} and the ${b.short}?`, `Yes. Steer Me Right Pro is $695 and covers up to three models: we find each in dealer stock, get written out-the-door offers, negotiate for a price below MSRP and give you our pick. Steer Me Right is $395 for one model. We can’t promise a specific discount: the market for a given car sets what a dealer will do.`],
    ['Do dealers pay you?', 'No. Dealers and lenders pay us nothing. You’re the only one we work for.'],
    ['What if I change my mind?', 'Cancel before negotiations begin and you get a full refund. During negotiations, refund eligibility depends on the work already done. Read the <a href="/policy.html#refund-policy">refund policy</a>.'],
  ])}
</section>

<section class="vp-sources" aria-labelledby="guide-sources"><h2 id="guide-sources">Sources and updates</h2><p>Written by <a href="/about.html">Mason</a>, Steer Me Right’s founder and lead advisor. Prices, incentives and market figures were checked on ${checked} and change often, so confirm them with the dealer before you sign. The discount ranges are our estimate from the sources below, not a promise. The Reddit Sentiment Index is our own reading of public comments, not a survey of owners. NHTSA complaints are unverified owner reports: a higher rate is a reason to look closer, not proof of a defect. If something is out of date or wrong, email <a href="mailto:hello@steermeright.com">hello@steermeright.com</a> and we will correct it.</p>
<details class="vp-more"><summary>All ${cmp.sources.length} sources</summary>
<ul>
${cmp.sources.map(source => `<li><a href="${source.url}" rel="noopener">${source.title}</a>${source.note ? `: ${source.note}` : ''}</li>`).join('\n')}
</ul>
</details>
<p>Related: ${cars.map(car => `<a href="/${car.slug}">${car.short} price guide</a>`).join(', ')}, ${[...hybridLinks, cmp.related].join(', ')}.</p>
<details class="vp-credits"><summary>Photo credits</summary>
<ul>${cars.map(car => credit(car.name, car.vehicle.photo)).join('')}</ul>
</details></section>
</div>
</div>
</div>
</article>`;
  return { slug: cmp.slug, title: cmp.title, description: cmp.description, h1: cmp.h1, crumbs: [['Resources', `${origin}/blog.html`], [cmp.crumb, `${origin}/${cmp.slug}`]], body };
}

// A price guide's coded Reddit file: data/reddit-sentiment/cars/<slug stem>.json (toyota-camry-price.html → toyota-camry).
// Links from a price guide to the other pages about the same car: its problems-by-year page (when ready), its
// hybrid-vs-gas page, the roundups that rank it, and the two cross-model deal pages. Read at build time, so a new
// page in any of those families shows up here on the next build.
// The problems-by-year and hybrid-vs-gas pages that exist for a price guide's car, as [href, kind] pairs.
function carPages(slug) {
  const key = slug.replace(/-price\.html$/, ''), pages = [];
  const problems = path.join(root, 'data/problems-pages', `${key}.json`);
  if (existsSync(problems) && JSON.parse(readFileSync(problems, 'utf8')).status === 'ready') pages.push([`/${key}-problems.html`, 'problems']);
  if (existsSync(path.join(root, 'data/hybrid-pages', `${key}.json`))) pages.push([`/${key}-hybrid-vs-gas.html`, 'hybrid']);
  return pages;
}
function moreLinkItems(vehicle, name) {
  const key = vehicle.slug.replace(/-price\.html$/, ''), items = [];
  const problems = path.join(root, 'data/problems-pages', `${key}.json`);
  if (existsSync(problems) && JSON.parse(readFileSync(problems, 'utf8')).status === 'ready') items.push(`<strong><a href="/${key}-problems.html">${name} problems by year</a></strong>Owner complaints per 100,000 sold, recalls and the used years to avoid`);
  if (existsSync(path.join(root, 'data/hybrid-pages', `${key}.json`))) items.push(`<strong><a href="/${key}-hybrid-vs-gas.html">Is the ${name} hybrid worth it?</a></strong>The price gap, the fuel savings and how long it takes to pay back`);
  const roundups = path.join(root, 'data/roundup-pages.json');
  if (existsSync(roundups)) for (const page of JSON.parse(readFileSync(roundups, 'utf8')).pages) if (page.entries.some(entry => entry.guide === vehicle.slug)) items.push(`<strong><a href="/${page.slug}">${page.blogTitle ?? page.h1}</a></strong>Where the ${name} ranks against its rivals`);
  // Model-year change pages (scripts/render-model-year-pages.mjs) that show this guide's trims.
  const modelYears = path.join(root, 'data/model-year-pages.json');
  if (existsSync(modelYears)) for (const page of JSON.parse(readFileSync(modelYears, 'utf8')).pages) if (page.trims.guides.includes(vehicle.slug)) items.push(`<strong><a href="/${page.slug}">${page.blogTitle}</a></strong>${page.guideLink}`);
  items.push(`<strong><a href="/cars-selling-below-msrp.html">New cars selling below MSRP</a></strong>How the ${name}’s discount compares with every other model we cover`, '<strong><a href="/new-car-deals-this-month.html">New-car deals this month</a></strong>Every current offer on the models we cover');
  return items;
}
function moreLinks(vehicle, name) {
  const items = moreLinkItems(vehicle, name);
  return `<section id="more" class="vp-section">
<h2>More on the ${name}</h2>
<ul class="vp-watch vp-watch--links" role="list">
${items.map(item => `<li>${item}</li>`).join('\n')}
</ul>
</section>
`;
}

export const carSentimentFile = vehicle => `data/reddit-sentiment/cars/${vehicle.slug.replace(/-price\.html$/, '')}.json`;
const versusSheet = 'buying/versus.css';
const dashboardSheet = 'buying/vehicle-dashboard.css';
const dashboardScript = 'buying/vehicle-dashboard.js';
const sheetLink = (file, css) => `<link rel="stylesheet" href="/${file}?v=${createHash('sha256').update(css).digest('hex').slice(0, 12)}">`;
const scriptTag = (file, js) => `<script type="module" src="/${file}?v=${createHash('sha256').update(js).digest('hex').slice(0, 12)}"></script>`;

export async function renderVehiclePages() {
  const [chrome, data, comparisons, css, versusCss, dashCss, dashJs] = await Promise.all([
    read(chromePage),
    read('data/vehicle-pages.json').then(JSON.parse),
    read('data/comparison-pages.json').then(JSON.parse),
    readFile(path.join(root, stylesheet)),
    readFile(path.join(root, versusSheet)),
    readFile(path.join(root, dashboardSheet)),
    readFile(path.join(root, dashboardScript)),
  ]);
  const link = sheetLink(stylesheet, css);
  const dashLink = sheetLink(dashboardSheet, dashCss);
  const dashScriptTag = scriptTag(dashboardScript, dashJs);
  const models = JSON.parse(await read('data/reddit-sentiment/models.json'));
  // `{from}` in a title or description is the cheapest trim's first listed price, so the search snippet moves with the trim table.
  const withTitle = vehicle => {
    const from = '$' + Math.min(...vehicle.trims.rows.map(row => row.prices[0]).filter(Number.isFinite)).toLocaleString('en-US');
    return { ...vehicle, title: vehicle.title.replace('{from}', from), description: vehicle.description.replace('{from}', from) };
  };
  const pages = data.vehicles.map(withTitle).map(vehicle => {
    // A page checked after the file-wide date carries its own date; `pricesCheckedOn` is a later re-read of the trim prices
    // alone (a model-year changeover), which dates the page without claiming the offers were read again.
    const updated = [data.updated, vehicle.checkedOn, vehicle.pricesCheckedOn].filter(Boolean).sort().at(-1);
    const carFile = path.join(root, carSentimentFile(vehicle));
    const coded = existsSync(carFile) ? JSON.parse(readFileSync(carFile, 'utf8')) : null;
    const sentiment = coded && summarizeCar(coded);
    if (vehicle.layout !== 'legacy') {
      const page = renderDashboardVehiclePage({
        vehicle,
        updated,
        coded,
        sentiment,
        origin,
        models,
        vehicles: data.vehicles,
        comparisons: comparisons.comparisons,
        planCards,
        mark,
        makeOf,
        sourceLogos,
        sentimentTopics,
        moreItems: moreLinkItems(vehicle, vehicle.labels?.moreName ?? vehicle.name),
      });
      const html = shell(chrome, { ...page, published: vehicle.published, updated }, page.body)
        .replace('</head>', `    ${dashLink}\n</head>`)
        .replace('</body>', `${dashScriptTag}\n</body>`);
      return { slug: page.slug, html };
    }
    const reddit = coded && redditSection(vehicle, coded, sentiment, { models, vehicles: data.vehicles, comparisons: comparisons.comparisons });
    const page = vehiclePage(vehicle, updated, reddit, sentiment);
    const html = shell(chrome, { ...page, published: vehicle.published, updated }, page.body);
    return { slug: page.slug, html: html.replace('</head>', `    ${link}\n</head>`) };
  });
  for (const cmp of comparisons.comparisons) {
    const sentiment = summarize(JSON.parse(await read(cmp.reddit.dataFile)));
    const cmpUpdated = cmp.checkedOn > comparisons.updated ? cmp.checkedOn : comparisons.updated;
    const page = comparisonPage(cmp, data.vehicles, cmpUpdated, sentiment);
    const html = shell(chrome, { ...page, published: cmp.published, updated: cmpUpdated }, page.body);
    pages.push({ slug: page.slug, html: html.replace('</head>', `    ${link}\n    ${sheetLink(versusSheet, versusCss)}\n</head>`) });
  }
  return pages;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const { slug, html } of await renderVehiclePages()) {
    if (check) {
      const current = await read(slug).catch(() => null);
      if (current !== html) { stale++; console.error(`${slug} is out of date. Run npm run build:vehicles.`); }
    } else {
      await writeFile(path.join(root, slug), html);
      console.log(`wrote ${slug}`);
    }
  }
  if (stale) process.exit(1);
  if (check) console.log('Vehicle price pages match data/vehicle-pages.json.');
}
