// Chess parents and groups end to end, against the local Firebase emulators with the real security rules (the Chess
// section of PAAssessment's firestore.rules). A kid links a parent with a code; the parent approves a new opponent,
// turns messages and invites by tag off; a family group with a join code, one tap challenges and this month's table;
// a removed member can't rejoin. Also checks the rules refuse what the screens never offer. Obvious fake accounts only.
//
//   same setup as tests/chess-online.mjs:
//   npx firebase emulators:exec --only auth,firestore --project demo-otc "node <this repo>/tests/chess-family.mjs"
import { createRequire } from 'node:module'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(path.join(process.cwd(), 'x.js'))('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), S = process.env.SHOTS ? process.env.SHOTS + '/' : '';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8793);
const base = 'http://127.0.0.1:8793/?emulator';
let fails = 0; const check = (n, ok, d = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ' ' + d)); if (!ok) fails++; };
// several players at once: keep every window drawing, so waits and clicks don't stall in the background
const b = await chromium.launch({ args: ['--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }), errs = [];
async function player(nick, email, hash = '#chess') {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript((n) => { localStorage.setItem('otc-nick', JSON.stringify(n)); localStorage.setItem('otc-pvp-ok', 'false'); }, nick);
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(nick + ': ' + e.message));
  p.on('dialog', d => d.accept());
  await p.route(/googleapis\.com\/css|fonts\.gstatic|posthog|google-analytics|googletagmanager/, r => r.abort());
  await p.goto(base + hash); await p.waitForFunction(() => window.otcCloud && window.otcCloud.ok, null, { timeout: 20000 });
  await p.evaluate(async (e) => { const c = window.otcCloud; await c.m.createUserWithEmailAndPassword(c.auth, e, 'fake-pass-123'); }, email);
  await p.waitForSelector('.ch-tagid', { timeout: 30000 }); await p.waitForFunction(() => /^[A-Z]+ [A-Z]+ \d\d$/.test(document.querySelector('.ch-tagid')?.textContent || ''), null, { timeout: 30000 });
  return p;
}
// run a Firestore call straight from the page, to see what the rules allow
const tryFs = (p, fn, arg) => p.evaluate(async ([src, a]) => { const c = window.otcCloud, m = c.m, db = c.db; try { await (new Function('m', 'db', 'a', 'uid', 'return (' + src + ')(m, db, a, uid)'))(m, db, a, c.user.uid); return 'allowed'; } catch (e) { return e.code || e.message; } }, [fn.toString(), arg]);
const uidOf = (p) => p.evaluate(() => window.otcCloud.user.uid);
const statusOf = (p) => p.textContent('#chStatus');
const sq = n => 'abcdefgh'.indexOf(n[0]) + (n[1] - 1) * 8;
const move = async (p, m) => { await p.click(`.ch-sq[data-sq="${sq(m.slice(0, 2))}"]`); await p.click(`.ch-sq[data-sq="${sq(m.slice(2, 4))}"]`); };
const home = async (p) => { await p.click('[data-ch=home]'); await p.waitForSelector('#chFam .ch-mode'); };

const kid = await player('Knight', 'kid@example.test'), mum = await player('Mum', 'mum@example.test'), pal = await player('Pal', 'pal@example.test');
const kidUid = await uidOf(kid), kidTag = await kid.textContent('.ch-tagid');

// 1. the kid gets a code, the parent links with it
await kid.waitForSelector('[data-ch=mklink]'); await kid.click('[data-ch=mklink]');
await kid.waitForFunction(() => /^[A-Z2-9]{4} [A-Z2-9]{4}$/.test(document.querySelector('#chFam section:last-child .ch-tagid')?.textContent || ''), null, { timeout: 30000 });
const code = (await kid.textContent('#chFam section:last-child .ch-tagid')).replace(' ', '');
check('the kid gets an 8 character code for a parent', /^[A-Z2-9]{8}$/.test(code), code);
await mum.goto(base + '#chess/parent'); await mum.waitForSelector('#chLinkIn', { timeout: 30000 });
await mum.fill('#chLinkIn', 'ABCD EFGH'); await mum.click('[data-ch-form=link] button[type=submit]'); await mum.waitForTimeout(1200);
check('a wrong code says so', /didn't work/.test(await mum.textContent('#chLinkMsg')), await mum.textContent('#chLinkMsg'));
await mum.fill('#chLinkIn', code.slice(0, 4).toLowerCase() + ' ' + code.slice(4)); await mum.fill('#chCallMe', 'Mum'); await mum.click('[data-ch-form=link] button[type=submit]');
await mum.waitForSelector('.ch-kid h2', { timeout: 30000 }); await mum.waitForFunction(() => /Knight/.test(document.querySelector('.ch-kid h2').textContent), null, { timeout: 30000 });
check('the parent page shows the linked child', true);
await kid.waitForFunction(() => /Linked to Mum/.test(document.querySelector('#chFam').textContent), null, { timeout: 30000 });
check('the kid sees who is linked and what they choose', /New opponents: need their OK/.test(await kid.textContent('#chFam')));
check('the kid can no longer change their own tag switch', await kid.isDisabled('#chTagOk'));
check('rules: the kid cannot change their parent settings', 'permission-denied' === await tryFs(kid, (m, db, a, uid) => m.updateDoc(m.doc(db, 'chessKids', uid), { ap: false, t: m.serverTimestamp() })));
check('rules: the kid cannot unlink', 'permission-denied' === await tryFs(kid, (m, db, a, uid) => m.deleteDoc(m.doc(db, 'chessKids', uid))));
check('rules: someone else cannot read the kid\'s settings', 'permission-denied' === await tryFs(pal, (m, db, a) => m.getDoc(m.doc(db, 'chessKids', a)), kidUid));
check('rules: an old or used code cannot link a stranger', 'permission-denied' === await tryFs(pal, (m, db, a) => m.updateDoc(m.doc(db, 'chessKids', a.k), { ['ps.' + 'x']: 'Pal', c: a.c, t: m.serverTimestamp() }), { k: kidUid, c: code }));

// 2. a new opponent waits for the parent's OK
await pal.check('input[name=chCol][value=w]'); await pal.fill('#chTagIn', kidTag); await pal.click('.ch-byTag button[type=submit]');
await kid.waitForSelector('[data-ch=accept]', { timeout: 30000 }); await kid.click('[data-ch=accept]'); await kid.waitForSelector('.ch-board');
check('the kid\'s board says it waits for the parent', /Waiting for your parent to say OK to playing Pal/.test(await statusOf(kid)), await statusOf(kid));
await pal.waitForSelector('[data-ch=open]', { timeout: 30000 }); await pal.click('[data-ch=open]'); await pal.waitForSelector('.ch-board');
await move(pal, 'e2e4'); await pal.waitForTimeout(1500);
check('rules: the opponent\'s move is refused until then', (await pal.textContent('.ch-moves summary')).includes('(0)') || !(await pal.textContent('.ch-moves summary')).includes('(1)'));
await mum.waitForSelector('[data-ch=kok]', { timeout: 30000 });
check('the parent sees who wants to play', /Pal wants to play/.test(await mum.textContent('.ch-kid')));
await mum.click('[data-ch=kok]');
await kid.waitForFunction(() => /Pal's move/.test(document.querySelector('#chStatus').textContent), null, { timeout: 30000 });
check('after the OK the game starts', true);
await move(pal, 'e2e4'); await kid.waitForFunction(() => /Your move/.test(document.querySelector('#chStatus').textContent), null, { timeout: 30000 });
check('and moves go through', true);

// 3. messages off, invites by tag off
check('messages show while they are on', !!(await kid.$('[data-ch=say]')));
await mum.uncheck('[data-kset=kms]'); await kid.waitForFunction(() => !document.querySelector('[data-ch=say]'), null, { timeout: 30000 });
check('the parent turns messages off: they leave the kid\'s board', true);
await pal.click('[data-ch=say][data-k="1"]'); await pal.waitForTimeout(1200);
check('rules: the opponent can\'t send one either', !(await kid.$('.ch-bubble')));
await mum.uncheck('[data-kset=ktag]'); await mum.waitForTimeout(1200);
const rook = await player('Rook', 'rook@example.test');
await rook.fill('#chTagIn', kidTag); await rook.click('.ch-byTag button[type=submit]'); await rook.waitForTimeout(1500);
check('the parent turns invites by tag off', /isn't taking invites/.test(await rook.textContent('#chTagMsg')), await rook.textContent('#chTagMsg'));
check('rules: the kid cannot turn their tag back on themselves', 'permission-denied' === await tryFs(kid, (m, db, a) => m.updateDoc(m.doc(db, 'chessTags', a.replace(/ /g, '-')), { ok: true, t: m.serverTimestamp() }), kidTag));
await home(kid); await kid.waitForFunction(() => /Invites by tag: off/.test(document.querySelector('#chFam').textContent), null, { timeout: 30000 });
check('the kid sees invites by tag are off', !(await kid.isChecked('#chTagOk')));
await kid.click('[data-ch=open]');  await kid.waitForSelector('.ch-board');
check('the parent sees the games and results', /vs Pal/.test(await mum.textContent('.ch-kid')));
await kid.click('[data-ch=resign]'); await mum.waitForFunction(() => /vs Pal . lost/.test(document.querySelector('.ch-kid').textContent.replace(/\s+/g, ' ')), null, { timeout: 30000 });
check('and who won', true);

// 4. a family group: join code, one tap challenges, this month's table
await home(kid); await kid.fill('#chGrpName', 'Knights'); await kid.click('[data-ch-form=mkgrp] button[type=submit]');
await kid.waitForSelector('.ch-grp', { timeout: 30000 });
const jc = (await kid.textContent('.ch-grp .ch-tagid')).replace(' ', '');
check('a group gets an 8 character join code', /^[A-Z2-9]{8}$/.test(jc), jc);
await pal.goto(base + '#chess/join/' + jc); await pal.waitForFunction(() => document.querySelectorAll('.ch-grp tbody tr').length === 2, null, { timeout: 30000 });
check('opening the join link joins the group', true);
await kid.waitForFunction(() => document.querySelectorAll('.ch-grp tbody tr').length === 2, null, { timeout: 30000 });
check('every member sees the member list', /Pal/.test(await kid.textContent('.ch-grp')));
check('rules: someone outside can\'t read the group', 'permission-denied' === await tryFs(rook, (m, db, a) => m.getDocs(m.query(m.collection(db, 'chessGames'), m.where('gp', '==', a))), (await kid.evaluate(() => document.querySelector('[data-ch=gplay]').dataset.g))));
await pal.click('[data-ch=gplay]'); await kid.waitForSelector('[data-ch=accept]', { timeout: 30000 });
check('one tap challenges a member', true);
await kid.click('[data-ch=accept]'); await kid.waitForSelector('.ch-board'); await kid.click('[data-ch=resign]'); await kid.waitForTimeout(800); await home(kid);
await kid.waitForFunction(() => { const r = document.querySelector('.ch-grp tbody tr'); return r && /Pal/.test(r.textContent) && r.children[2].textContent.trim() === '1'; }, null, { timeout: 30000 });
check('the table counts wins this month', true);
await rook.goto(base + '#chess/join/' + jc); await rook.waitForFunction(() => document.querySelectorAll('.ch-grp tbody tr').length === 3, null, { timeout: 30000 });
await kid.waitForFunction(() => document.querySelectorAll('.ch-grp tbody tr').length === 3, null, { timeout: 30000 });
await kid.click('.ch-grp tr:has-text("Rook") [data-ch=gkick]'); await kid.waitForFunction(() => document.querySelectorAll('.ch-grp tbody tr').length === 2, null, { timeout: 30000 });
check('the maker removes a member', true);
const gid = await kid.evaluate(() => document.querySelector('[data-ch=gplay]').dataset.g);
check('rules: a removed member can\'t rejoin', 'permission-denied' === await tryFs(rook, (m, db, a) => m.updateDoc(m.doc(db, 'chessGroups', a), { ['m.' + window.otcCloud.user.uid]: 'Rook' }), gid));
check('rules: nobody outside can challenge inside the group', 'permission-denied' === await tryFs(rook, (m, db, a, uid) => m.setDoc(m.doc(m.collection(db, 'chessGames')), { w: uid, wn: 'Rook', b: a.k, bn: 'Knight', by: uid, tg: '', pv: '', gp: a.g, st: 'open', mv: {}, res: '', why: '', dr: '', mw: { k: -1, n: 0 }, mb: { k: -1, n: 0 }, t: m.serverTimestamp(), lt: m.serverTimestamp() }), { k: kidUid, g: gid }));
if (S) { await kid.screenshot({ path: S + 'ch-family-kid.png', fullPage: true }); await mum.screenshot({ path: S + 'ch-family-parent.png', fullPage: true }); }
check('no page errors', !errs.length, errs.join(' | '));
await b.close(); srv.close();
process.exit(fails ? 1 : 0);
