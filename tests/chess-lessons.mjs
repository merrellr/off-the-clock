// The lobby, the chess card, the lessons and learning mode, in a real browser (no network): chess opens from its tile under the
// others, every lesson can be finished with Show me, a wrong checkmate resets, learning mode warns before a move that
// loses the queen, Hint gives a reason, and another tile brings the game back.
//   npm install --no-save playwright@1 && npx playwright install chromium && node tests/chess-lessons.mjs
import { createRequire } from 'node:module'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
let chromium; try { ({ chromium } = createRequire(path.join(process.cwd(), 'x.js'))('playwright')); } catch (e) { console.log('Playwright is needed: npm install --no-save playwright@1 && npx playwright install chromium'); process.exit(1); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
await new Promise((r) => srv.on('listening', r)); const base = 'http://127.0.0.1:' + srv.address().port;
let pass = 0, fail = 0; const check = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : '  (got ' + JSON.stringify(got) + ')')); };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); const p = await ctx.newPage();
await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
const sq = (n) => 'abcdefgh'.indexOf(n[0]) + (Number(n[1]) - 1) * 8;
await p.goto(base + '/'); await p.waitForTimeout(600);
check('the lobby comes first', await p.evaluate(() => 'lobby' in document.documentElement.dataset && !location.hash), 'no lobby');
await p.click('.gcard[data-l=chess]'); await p.waitForSelector('.ch-learn');
check('chess opens from its card', await p.evaluate(() => location.hash === '#chess' && getComputedStyle(document.querySelector('#stage')).display === 'none' && !document.querySelector('#chess').hidden), await p.evaluate(() => location.hash));
const count = await p.$$eval('.ch-lessons li', (l) => l.length);
await p.click('.ch-learn .btn.primary');
for (let L = 0; L < count; L++) {
  await p.waitForSelector('.ch-play'); const title = await p.textContent('#chTitle');
  for (let k = 0; k < 8 && !(await p.$('[data-ch=nextlesson], .ch-ctl [data-ch=bot]')); k++) {
    await p.click('[data-ch=showme]');
    const to = await p.$eval('.ch-sq.hint:not(.sel)', (e) => e.dataset.sq).catch(() => null); if (to == null) break;
    await p.click(`.ch-sq[data-sq="${to}"]`);
    if (await p.$('[data-ch=promo]')) await p.click('[data-ch=promo][data-k=q]');
    await p.waitForTimeout(60);
  }
  check('finish ' + title, !!(await p.$('[data-ch=nextlesson], .ch-ctl [data-ch=bot]')), await p.textContent('#chStatus'));
  if (L < count - 1) { if (!(await p.$('[data-ch=nextlesson]'))) break; await p.click('[data-ch=nextlesson]'); }
}
await p.click('[data-ch=home]');
check('every lesson is ticked', await p.$$eval('.ch-lessons .ch-chip.done', (l) => l.length) === count, 'not all');
// a move that isn't checkmate in the checkmate lesson resets the board
const mate = await p.$$eval('.ch-lessons .ch-chip', (l) => l.findIndex((e) => /^\S+ Checkmate(, done)?$/.test(e.textContent.trim())));
await p.click(`[data-ch=lesson][data-k="${mate}"]`); await p.click(`.ch-sq[data-sq="${sq('a1')}"]`); await p.click(`.ch-sq[data-sq="${sq('a2')}"]`);
check('a wrong move says try again', /Try again/.test(await p.textContent('#chStatus')), await p.textContent('#chStatus'));
await p.waitForTimeout(1700);
check('and the board resets', /white rook/.test(await p.getAttribute(`.ch-sq[data-sq="${sq('a1')}"]`, 'aria-label')), 'not reset');
// learning mode on one device: the queen to g4 after 1. e4 d5 is marked and warned about
await p.click('[data-ch=home]'); await p.click('[data-ch=local]');
const mv = async (a, c) => { await p.click(`.ch-sq[data-sq="${sq(a)}"]`); await p.click(`.ch-sq[data-sq="${sq(c)}"]`); await p.waitForTimeout(60); };
await mv('e2', 'e4'); await mv('d7', 'd5');
check('the coach points at the attacked pawn', /pawn on e4 can be taken/.test(await p.textContent('.ch-coach')), await p.textContent('.ch-coach'));
await p.click(`.ch-sq[data-sq="${sq('d1')}"]`);
check('a risky square is marked', await p.$eval(`.ch-sq[data-sq="${sq('g4')}"]`, (e) => e.classList.contains('risk')), 'not marked');
await p.click(`.ch-sq[data-sq="${sq('g4')}"]`);
check('learning mode warns before losing the queen', /queen on g4 can be taken by a bishop/.test(await p.textContent('.ch-warnbox').catch(() => '')), 'no warning');
await p.click('[data-ch=rethink]');
check('choosing again keeps the queen at home', /white queen/.test(await p.getAttribute(`.ch-sq[data-sq="${sq('d1')}"]`, 'aria-label')), 'moved');
await p.click('[data-ch=hint]');
check('Hint suggests a move and says why', /^\?Hint: .+\. It .+/.test(await p.textContent('.ch-coach')), await p.textContent('.ch-coach'));
await p.click('[data-ch=coach]');
check('learning mode can be turned off', !(await p.$('.ch-coach')) && await p.getAttribute('[data-ch=coach]', 'aria-pressed') === 'false', 'still on');
await p.click('[data-ch=coach]');
// another tile brings its game back
await p.click('#backBtn'); await p.waitForTimeout(300);
check('All games goes back to the lobby', await p.evaluate(() => 'lobby' in document.documentElement.dataset && document.querySelector('#chess').hidden), 'not back');
await p.click('.gcard[data-l=strata]'); await p.waitForTimeout(300);
check('another game opens from the lobby', await p.evaluate(() => location.hash === '#strata' && document.querySelector('#chess').hidden && getComputedStyle(document.querySelector('#stage')).display !== 'none'), await p.evaluate(() => location.hash));
check('no page errors', !errs.length, errs);
await b.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
