// The Agreement gate on games, end to end against the local Firebase emulators with the real security rules:
// an account whose saved version is older is asked, the dialog keeps the keyboard, Accept and continue saves the
// version and time on progress/{uid}, and Sign out leaves. Checked at 390, 768, 820 and 1280 wide. Fake accounts only.
//
//   a folder with PAAssessment's firestore.rules and a firebase.json naming the auth (9099) and Firestore (8080) emulators
//   npx firebase emulators:exec --only auth,firestore --project demo-otc "node <this repo>/tests/agreement-gate.mjs"
import { createRequire } from 'node:module'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(path.join(process.cwd(), 'x.js'))('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8793);
let fails = 0; const check = (n, ok, d = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ' ' + d)); if (!ok) fails++; };
const b = await chromium.launch();
let i = 0;
for (const w of [390, 768, 820, 1280]) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 800 ? 844 : 900 } });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errs.push(m.text()); });
  await p.route(/googleapis\.com\/css|fonts\.gstatic|posthog|google-analytics|googletagmanager/, r => r.abort());
  await p.goto('http://127.0.0.1:8793/?emulator'); await p.waitForFunction(() => window.otcCloud && window.otcCloud.ok, null, { timeout: 20000 });
  // a fake account that accepted an older version, made "a day ago" so the new account grace period does not apply
  await p.evaluate(async (e) => {
    const c = window.otcCloud; await c.m.createUserWithEmailAndPassword(c.auth, e, 'fake-pass-123');
    await c.m.setDoc(c.ref('progress', c.user.uid), { courses: {}, agreedToTermsAt: '2026-01-01T00:00:00.000Z', acceptedAgreementVersion: 'Version 3' }, { merge: true });
    window.otcAgreement.check({ uid: c.user.uid, metadata: { creationTime: new Date(Date.now() - 864e5).toUTCString() } });
  }, `agree${++i}@example.test`);
  await p.waitForSelector('#agreeDlg[open]', { timeout: 10000 });
  const r = await p.evaluate(() => {
    const d = document.querySelector('#agreeDlg'), rc = d.getBoundingClientRect(), de = document.documentElement, body = d.querySelector('.agr-body');
    const bars = [...document.querySelectorAll('body *')].filter(el => /(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 40).length;
    return { title: d.querySelector('h2').textContent, date: d.querySelector('.agr-date').textContent, items: d.querySelectorAll('.agr-list li').length,
      links: [...d.querySelectorAll('.agr-links a')].map(a => a.getAttribute('href')), fits: rc.left >= 0 && rc.right <= innerWidth && rc.top >= 0 && rc.bottom <= innerHeight,
      over: de.scrollWidth > innerWidth + 1, locked: getComputedStyle(de).overflowY === 'hidden', bars, inner: body.scrollHeight > body.clientHeight ? 'scrolls' : 'fits',
      focus: document.activeElement && document.activeElement.dataset.agr, dash: /[\u2010-\u2015-]/.test(d.innerText) };
  });
  check(`@${w} an older version is asked again, with the version and date`, r.title === 'We have updated our Agreement' && r.date === 'Version 4, effective December 31, 2026', JSON.stringify(r));
  check(`@${w} it lists what changed and links to the Agreement and Subprocessors`, r.items === 5 && r.links.join() === 'https://www.productadvisory.co/agreement,https://www.productadvisory.co/subprocessors');
  check(`@${w} it fits, with no sideways scroll, the page locked and one scrollbar at most`, r.fits && !r.over && r.locked && r.bars <= 1, JSON.stringify(r));
  check(`@${w} Accept and continue has the focus, and the text has no dashes`, r.focus === 'yes' && !r.dash);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  check(`@${w} Escape does not close it`, await p.evaluate(() => document.querySelector('#agreeDlg').open));
  if (w === 820) {
    p.once('dialog', d => d.dismiss()); await p.click('[data-agr="out"]'); await p.waitForTimeout(400);
    check('saying no to "Sign out?" keeps the gate and the account', await p.evaluate(() => document.querySelector('#agreeDlg').open && !!window.otcCloud.user));
    p.once('dialog', d => d.accept()); await p.click('[data-agr="out"]'); await p.waitForFunction(() => !window.otcCloud.user, null, { timeout: 10000 });
    check('Sign out signs them out and closes it, saving nothing', await p.evaluate(() => !document.querySelector('#agreeDlg').open));
  } else {
    await p.click('[data-agr="yes"]'); await p.waitForFunction(() => !document.querySelector('#agreeDlg').open, null, { timeout: 10000 });
    const saved = await p.evaluate(async () => { const c = window.otcCloud, x = await c.m.getDoc(c.ref('progress', c.user.uid)); return x.data(); });
    check(`@${w} Accept and continue saves the version and time, keeping the rest`, saved.acceptedAgreementVersion === 'Version 4' && !!Date.parse(saved.acceptedAgreementAt) && saved.courses && typeof saved.courses === 'object', JSON.stringify(saved));
    const again = await p.evaluate(async () => { const c = window.otcCloud, x = await c.m.getDoc(c.ref('progress', c.user.uid)); return window.otcAgreement.needed(x.data(), { metadata: { creationTime: new Date(Date.now() - 864e5).toUTCString() } }, Date.now()); });
    check(`@${w} and is not asked again`, again === false);
  }
  check(`@${w} no page errors`, !errs.length, errs.join(' | '));
  await ctx.close();
}
await b.close(); srv.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
