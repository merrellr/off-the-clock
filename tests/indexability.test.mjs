// Indexability and route checks for games.productadvisory.co (see the Search Console checklist in the
// productadvisory-site repo, docs/search_console_audit.md). Every sitemap address is a real public page with its own
// canonical, robots.txt names this host's sitemap, old game links in 404.html land on a real game in one hop, and the
// removed link to Learning stays gone from the header, footer, menus, cards and the search list.
// Run:  node tests/indexability.test.mjs        (no dependencies)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const has = (f) => fs.existsSync(path.join(root, f));
const host = read('CNAME').trim(), SITE = 'https://' + host + '/';
let pass = 0, fail = 0;
const t = (label, ok, extra) => { if (ok) { pass++; console.log('PASS  ' + label); } else { fail++; console.log('FAIL  ' + label + (extra ? '   [' + extra + ']' : '')); } };
const fileFor = (u) => { const p = u.slice(SITE.length).split(/[?#]/)[0].replace(/\/$/, ''); return [p ? p + '.html' : 'index.html', p + '/index.html', p].find((f) => f && has(f) && fs.statSync(path.join(root, f)).isFile()); };
const noindex = (h) => /<meta name="robots" content="[^"]*noindex/.test(h);
const canon = (h) => (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];

console.log('== sitemap addresses are public routes ==');
const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
t('the sitemap has entries, all on this host', locs.length > 0 && locs.every((u) => u.startsWith(SITE)), host);
t('every sitemap address is a page that exists', locs.every(fileFor), locs.filter((u) => !fileFor(u)).join());
t('no sitemap address says noindex', locs.filter(fileFor).every((u) => !noindex(read(fileFor(u)))));
t('each sitemap address is its own page\u2019s canonical', locs.filter(fileFor).every((u) => canon(read(fileFor(u))) === u));
t('every sitemap entry has a lastmod', [...read('sitemap.xml').matchAll(/<url>[\s\S]*?<\/url>/g)].every((m) => /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(m[0])));
t('the not found page says noindex and has no canonical', noindex(read('404.html')) && !canon(read('404.html')));

console.log('== robots.txt and llms.txt ==');
const robots = read('robots.txt');
t('robots.txt names this host\u2019s sitemap', robots.includes('Sitemap: ' + SITE + 'sitemap.xml'));
t('robots.txt does not block the whole site', !/^Disallow:\s*\/\s*$/m.test(robots));
if (has('llms.txt')) t('llms.txt links only real pages here', [...read('llms.txt').matchAll(new RegExp(SITE.replace(/[./]/g, '\\$&') + '[^\\s)]*', 'g'))].every((m) => fileFor(m[0])));
else console.log('NOTE  llms.txt is not configured for this host, so there is nothing to check');

console.log('== old game links (404.html) ==');
const ok404 = (read('404.html').match(/var ok = \[([^\]]*)\]/) || [])[1];
const games = ok404 ? [...ok404.matchAll(/"([a-z]+)"/g)].map((m) => m[1]) : [];
const page = read('index.html');
t('the redirect list was found', games.length > 0);
t('each old game link lands on a game that is on the page, in one hop', games.every((g) => new RegExp('["\'#]' + g + '["\']').test(page)), games.join());

console.log('== the link to Learning stays removed ==');
const anchors = [...page.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]);
t('no link points to Learning (assessment.productadvisory.co)', !anchors.some((a) => /assessment\.productadvisory\.co/.test(a)) && !/location\.href\s*=\s*["']https:\/\/assessment\.productadvisory\.co/.test(page),
  anchors.filter((a) => /assessment\.productadvisory\.co/.test(a)).map((a) => a.slice(0, 80)).join(' | '));
t('no header, footer or menu link is labelled Learning', !anchors.some((a) => />\s*(<[^>]+>\s*)*(<b>)?\s*Learning\b/.test(a)));
t('the search list has no Learning page', !/t:\s*"Learning[:"]/.test(page));
t('the 404 page has no link to Learning', !/href="https:\/\/assessment\.productadvisory\.co/.test(read('404.html')));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
