// Online chess end to end: three players in their own browsers, against the local Firebase emulators with the real
// security rules (the Chess section of PAAssessment's firestore.rules). Checks tags, invites by tag and by link,
// moves on each side, preset messages, draw offers, checkmate, a rematch and resigning. Uses obvious fake accounts.
//
//   npm install --no-save playwright@1 firebase-tools@13 && npx playwright install chromium
//   a folder with PAAssessment's firestore.rules and a firebase.json naming the auth (9099) and Firestore (8080) emulators
//   npx firebase emulators:exec --only auth,firestore --project demo-otc "node <this repo>/tests/chess-online.mjs"
import { createRequire } from 'node:module'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(path.join(process.cwd(), 'x.js'))('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), S = process.env.SHOTS ? process.env.SHOTS + '/' : '';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8792);
const base = 'http://127.0.0.1:8792/?emulator';
let fails = 0; const check = (n, ok, d = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ' ' + d)); if (!ok) fails++; };
const b = await chromium.launch(), errs = [];
async function player(nick, email) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript((n) => { localStorage.setItem('otc-nick', JSON.stringify(n)); localStorage.setItem('otc-pvp-ok', 'false'); }, nick);
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(nick + ': ' + e.message));
  p.on('dialog', d => d.accept());
  await p.route(/googleapis\.com\/css|fonts\.gstatic|posthog|google-analytics|googletagmanager/, r => r.abort());
  await p.goto(base + '#chess'); await p.waitForFunction(() => window.otcCloud && window.otcCloud.ok, null, { timeout: 20000 });
  await p.evaluate(async (e) => { const c = window.otcCloud; await c.m.createUserWithEmailAndPassword(c.auth, e, 'fake-pass-123'); }, email);
  await p.waitForSelector('.ch-tagid', { timeout: 15000 }); await p.waitForFunction(() => /^[A-Z]+ [A-Z]+ \d\d$/.test(document.querySelector('.ch-tagid')?.textContent || ''), null, { timeout: 15000 });
  return p;
}
const kid = await player('Knight', 'kid@example.test'), pal = await player('Pal', 'pal@example.test');
const kidTag = await kid.textContent('.ch-tagid');
check('each player gets an easy tag, shown without dashes', /^[A-Z]+ [A-Z]+ \d\d$/.test(kidTag), kidTag);

// Pal invites Knight by tag, playing white
await pal.check('input[name=chCol][value=w]'); await pal.fill('#chTagIn', kidTag.toLowerCase()); await pal.click('.ch-byTag button[type=submit]');
await kid.waitForSelector('[data-ch=accept]', { timeout: 15000 });
check('the invite shows up for the friend', true);
await pal.fill('#chTagIn', 'NOPE-NOPE-00'); await pal.click('.ch-byTag button[type=submit]'); await pal.waitForTimeout(1500);
check('an unknown tag says so', /No player has that tag/.test(await pal.textContent('#chTagMsg')), await pal.textContent('#chTagMsg'));
await kid.click('[data-ch=accept]'); await kid.waitForSelector('.ch-board');
await pal.waitForSelector('[data-ch=open]', { timeout: 10000 }); await pal.click('[data-ch=open]'); await pal.waitForSelector('.ch-board');
const sq = n => 'abcdefgh'.indexOf(n[0]) + (n[1] - 1) * 8;
const move = async (p, m) => { await p.click(`.ch-sq[data-sq="${sq(m.slice(0, 2))}"]`); await p.click(`.ch-sq[data-sq="${sq(m.slice(2, 4))}"]`); };
check('black waits for white', /Pal's move/.test(await kid.textContent('#chStatus')), await kid.textContent('#chStatus'));
await move(pal, 'e2e4');
await kid.waitForFunction(() => /Your move/.test(document.querySelector('#chStatus').textContent), null, { timeout: 10000 });
check('the move reaches the other player', (await kid.textContent('.ch-moves summary')).includes('(1)'));
await move(kid, 'e2e4'); await kid.waitForTimeout(500);
check('black cannot move white pieces', (await kid.textContent('.ch-moves summary')).includes('(1)'));
await move(kid, 'e7e5'); await pal.waitForFunction(() => /Your move/.test(document.querySelector('#chStatus').textContent), null, { timeout: 10000 });
await pal.click('[data-ch=say][data-k="3"]');
await kid.waitForSelector('.ch-bubble', { timeout: 10000 });
check('a preset message arrives', (await kid.textContent('.ch-bubble')) === 'Nice move!');
await pal.click('[data-ch=draw]'); await kid.waitForSelector('[data-ch=drawyes]', { timeout: 10000 });
check('a draw offer arrives', true);
await move(kid, 'd7d6').catch(() => {}); await kid.waitForTimeout(300);
check('it is not black\'s turn, so the offer stays', !!(await kid.$('[data-ch=drawyes]')));
await pal.click('[data-ch=drawno]'); await kid.waitForFunction(() => !document.querySelector('[data-ch=drawyes]'), null, { timeout: 10000 });
check('and can be taken back', true);
for (const [p, m] of [[pal, 'f1c4'], [kid, 'b8c6'], [pal, 'd1h5'], [kid, 'g8f6'], [pal, 'h5f7']]) {
  await p.waitForFunction(() => /Your move/.test(document.querySelector('#chStatus').textContent), null, { timeout: 10000 }); await move(p, m);
}
await kid.waitForFunction(() => /Checkmate/.test(document.querySelector('#chStatus').textContent), null, { timeout: 10000 });
check('scholar\'s mate ends it for both', /Pal wins/.test(await kid.textContent('#chStatus')) && /You win/.test(await pal.textContent('#chStatus')), await kid.textContent('#chStatus') + ' / ' + await pal.textContent('#chStatus'));
if (S) await kid.screenshot({ path: S + 'ch-online-kid.png', fullPage: true });
// rematch, colours swapped
await kid.click('[data-ch=rematch]'); await pal.waitForTimeout(2500);
await pal.click('[data-ch=home]'); await pal.waitForSelector('[data-ch=accept]', { timeout: 10000 }); await pal.click('[data-ch=accept]'); await pal.waitForSelector('.ch-board');
check('a rematch swaps colours', /Knight's move/.test(await pal.textContent('#chStatus')), await pal.textContent('#chStatus'));
await kid.waitForFunction(() => /Your move/.test(document.querySelector('#chStatus').textContent), null, { timeout: 10000 });
await kid.click('[data-ch=resign]'); await pal.waitForFunction(() => /resigned/.test(document.querySelector('#chStatus').textContent), null, { timeout: 10000 });
check('resigning ends it', /Knight resigned. You win/.test(await pal.textContent('#chStatus')), await pal.textContent('#chStatus'));

// invite link: Knight makes one, a third player opens it
await kid.click('[data-ch=home]'); await kid.waitForSelector('[data-ch=link]'); await kid.click('[data-ch=link]'); await kid.waitForTimeout(1500);
const link = await kid.evaluate(() => navigator.clipboard.readText());
check('an invite link is made', /#chess\/\w+/.test(link), link);
const sis = await player('Sis', 'sis@example.test');
await sis.goto(link.replace('http://127.0.0.1:8792/', base)); await sis.waitForSelector('.ch-board', { timeout: 15000 });
await kid.waitForTimeout(2000);
check('opening the link joins the game', /vs Sis|vs Knight/.test(await sis.textContent('#chTitle')), await sis.textContent('#chTitle'));
if (S) await sis.screenshot({ path: S + 'ch-online-sis.png', fullPage: true });
check('no page errors', !errs.length, errs.join(' | '));
await b.close(); srv.close();
process.exit(fails ? 1 : 0);
