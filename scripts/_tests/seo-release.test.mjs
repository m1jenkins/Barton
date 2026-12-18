import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { htmlDocument } from '../metro-release.mjs';
import { SERVICE_TIERS, NEW_CHECKOUT_TIERS } from '../../api/_lib/config.js';
import { plans } from '../../buying/checkout.js';
const root=new URL('../../',import.meta.url);
const read=file=>readFile(new URL(file,root),'utf8');
const origin='https://www.steermeright.com';
// reviews.html is served at /reviews through a vercel.json rewrite (2026-12-17).
const cleanUrls={'/reviews':'reviews.html'};
const fileFor=href=>{const path=new URL(href,origin).pathname;return path==='/'?'index.html':cleanUrls[path]??path.slice(1);};

const RISE_NOTICE=/<p class="wz-plan-rise">Price goes to \$(?:495|895) on January&nbsp;15<\/p>/g;

test('active server, browser, registry, visible cards and schema agree on the three authorized offers',async()=>{
 const registry=JSON.parse(await read('data/services.json'));
 assert.deepEqual(Object.keys(plans),NEW_CHECKOUT_TIERS);
 assert.deepEqual(registry.services.map(s=>s.price),[395,695,995]);
 for(const tier of NEW_CHECKOUT_TIERS)assert.equal(plans[tier].fee*100,SERVICE_TIERS[tier].amount);
 for(const file of ['index.html','how-it-works.html']) {
  const html=await read(file),doc=htmlDocument(html);
  // Both index.html and how-it-works.html carry all three plan cards, each with its own checkout: side by side on wide
  // screens, stacked on phones with every included line showing (no swipe row, no arrows, no "What's included" fold),
  // plus a free "Talk to Mason" band.
  const ids=[...html.matchAll(/<article class="wz-plan[^"]*" id="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(ids,['full-service','concierge','private-client'],file);
  for(const id of ids)assert.match(html,new RegExp(`<ul class="wz-plan-list" role="list" id="${id}-includes">`),file);
  assert.match(html,/<div class="wz-plan-grid wz-plan-grid--three">/,file);
  assert.doesNotMatch(html,/wz-plan-row|wz-plan-more|wz-plan-nav|wz-plan-private|data-includes-toggle|data-plans-nav|See what’s included/,file);
  assert.equal((html.match(/class="wz-plan(?: [^"]*)?"/g)||[]).length,3,file);
  assert.deepEqual([...html.matchAll(/<article class="wz-plan[\s\S]*?<\/article>/g)].map(([card])=>card.match(/data-plan="([^"]+)"/)[1]),NEW_CHECKOUT_TIERS,file);
  assert.match(html,/<div class="wz-plan-band">[\s\S]*?data-open-inquiry data-cta-location="plans">Talk to Mason first<\/button>/,file);
  assert.doesNotMatch(html,/schedule\.html/,file);
  // The January 15, 2027 price-rise notice on the plan cards is the only place $495 may appear (owner, 2026-11-28).
  assert.doesNotMatch(html.replace(RISE_NOTICE,''),/data-(?:plan|service-tier)="consultation"|#service-consultation|\$495|\$195/);
  assert.match(doc.visibleText,/\$395/);assert.match(doc.visibleText,/\$695/);assert.match(doc.visibleText,/\$995/);
 }
 const services=htmlDocument(await read('index.html')).schemas.flatMap(s=>s['@graph']||[]).filter(n=>n['@type']==='Service');
 assert.deepEqual(services.map(s=>Number(s.offers.price)),[395,695,995]);
 assert.deepEqual(services.map(s=>s.url),['full-service','concierge','private-client'].map(id=>`${origin}/#${id}`));
 for(const s of services)assert.equal(s.areaServed.name,'United States');
});
test('every indexable sitemap landing page is reachable through ordinary homepage links',async()=>{
 const sitemap=await read('sitemap.xml');const expected=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>fileFor(m[1]));
 const pending=['index.html'],visited=new Set();
 while(pending.length){
  const file=pending.shift();if(visited.has(file))continue;visited.add(file);
  const html=await read(file),doc=htmlDocument(html);
  for(const href of doc.links){const u=new URL(href,`${origin}/${file}`);if(u.origin!==origin)continue;const next=fileFor(u.href);if(expected.includes(next)&&!visited.has(next))pending.push(next);}
 }
 for(const file of expected){assert.ok(visited.has(file),`${file} orphan`);assert.equal(htmlDocument(await read(file)).noindex,false);}
 assert.equal(expected.includes('ai-car-buying-agent.html'),false);assert.equal(expected.includes('tesla-fsd-for-sale.html'),false);
});
test('retirement redirects and existing noindex decisions remain consistent',async()=>{
 const config=JSON.parse(await read('vercel.json'));
 assert.ok(config.redirects.some(r=>r.source==='/ai-car-buying-agent.html'&&r.destination==='/'&&[301,308].includes(r.statusCode??(r.permanent===true?308:0))));
 assert.ok(config.redirects.some(r=>r.source==='/payment-success-consultant.html'&&r.destination==='/'&&r.statusCode===301));
 // The old pricing page (retired 2026-11-27) 301s to the homepage, whose cards keep its #full-service, #concierge and
 // #private-client ids, so a browser that carries an old link's fragment through the 301 lands on the card. Nothing on
 // the site links it any more.
 assert.ok(config.redirects.some(r=>r.source==='/schedule.html'&&r.destination==='/'&&r.statusCode===301));
 assert.ok(!config.redirects.some(r=>r.source.includes('schedule')&&r.destination!=='/'));
 for(const file of (await readdir(root)).filter(name=>name.endsWith('.html')))assert.doesNotMatch(await read(file),/href="[^"]*schedule\.html/,file);
 assert.equal(htmlDocument(await read('tesla-fsd-for-sale.html')).noindex,true);
 for(const file of ['index.html','how-it-works.html','about.html','blog.html'])assert.ok(!htmlDocument(await read(file)).links.some(h=>/ai-car-buying-agent|tesla-fsd-for-sale/.test(h)),file);
});
test('payment adapter and checkout module URLs invalidate cached old offers',async()=>{
 const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
 const scriptHash=hash(await read('script.js')),appHash=hash(await read('buying/app.js')),checkoutHash=hash(await read('buying/checkout.js'));
 for(const file of ['index.html','how-it-works.html'])assert.ok((await read(file)).includes(`/script.js?v=${scriptHash}`),file);
 assert.ok((await read('buying/app.js')).includes(`./checkout.js?v=${checkoutHash}`));
 // Any root page that versions the shared script or buying app must load the current build.
 let versioned=0;
 for(const file of (await readdir(root)).filter(name=>name.endsWith('.html'))){
  const html=await read(file);
  for(const [pattern,current] of [[/src="\/script\.js\?v=([0-9a-f]+)"/g,scriptHash],[/src="\/buying\/app\.js\?v=([0-9a-f]+)"/g,appHash]]){
   for(const [,version] of html.matchAll(pattern)){versioned++;assert.equal(version,current,`${file} ${pattern.source}`);}
  }
 }
 assert.ok(versioned>=24,`${versioned} versioned page references`);
});
test('every root page loads the current header mascot and gates its intro before first paint',async()=>{
 const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
 const cssHash=hash(await read('logo-motion.css')),jsHash=hash(await read('logo-motion.js'));
 for(const file of (await readdir(root)).filter(name=>name.endsWith('.html'))){
  const html=await read(file),head=html.slice(0,html.indexOf('</head>'));
  assert.match(html,/class="(?:wordmark|nav__wordmark)"/,`${file} header wordmark`);
  assert.ok(head.includes(`<link rel="stylesheet" href="/logo-motion.css?v=${cssHash}">`),`${file} logo-motion.css`);
  assert.ok(head.includes(`<script type="module" src="/logo-motion.js?v=${jsHash}"></script>`),`${file} logo-motion.js`);
  assert.match(head,/sessionStorage\.getItem\('dr-logo-intro'\)[\s\S]*?classList\.add\('logo-intro'\)/,`${file} intro gate`);
 }
 for(const name of ['side','wheel','q','side-lg','wheel-lg','q-lg','front'])await readFile(new URL(`assets/mascot/${name}.webp`,root));
 assert.match(await read('.vercelignore'),/^assets\/mascot\/reference$/m,'mascot reference sheets stay out of the deployment');
});
