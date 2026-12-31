// Chess for Off the Clock (games.productadvisory.co/#chess): a tile on the games page, loaded the first time it opens.
// Short hands-on lessons teach the moves. A coach can help during a game (squares that are risky, a warning before a
// move that loses a piece, what the computer threatens, and a hint with its reason).
// Three ways to play: two people on one device, against an easy computer, or online with a friend, invited by an
// easy tag the site makes up (BRAVE-OWL-42) or by a link. Online, the only messages are a fixed list of friendly
// phrases: nothing typed is ever sent. The rules of chess live in chess-core.js; who can read and write each game
// is set by the Chess section of firestore.rules (in the PAAssessment repository).
import * as C from "./chess-core.js?v=1";

export const SAYINGS = ["Hi!", "Good luck!", "Your turn", "Nice move!", "Oops!", "Hmm, thinking…", "Wow!", "Good game!", "Rematch?", "Thanks!", "Be right back", "Well played"];
const ADJ = ["BRAVE", "QUICK", "CALM", "BOLD", "LUCKY", "HAPPY", "CLEVER", "SUNNY", "MIGHTY", "SWIFT", "JOLLY", "NOBLE", "WISE", "COSMIC", "TURBO", "STEADY"];
const ANIMAL = ["OWL", "FOX", "BEAR", "TIGER", "PANDA", "OTTER", "EAGLE", "WOLF", "KOALA", "LLAMA", "DRAGON", "FALCON", "BADGER", "PENGUIN", "RHINO", "LION"];
const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const NAME = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const ENDING = { mate: "checkmate", stalemate: "stalemate, a draw", fifty: "a draw by the 50 move rule", repetition: "a draw: the same position three times",
  material: "a draw: not enough pieces left to checkmate", resign: "resigned", agreed: "a draw, agreed" };
const LEVELS = [["1", "Gentle"], ["2", "Steady"], ["3", "Tricky"]];
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const colorOf = (p) => (p ? (p === p.toUpperCase() ? "w" : "b") : "");
const otherC = (c) => (c === "w" ? "b" : "w");

// The lessons: a real board, one idea each. "stars": land on every star (only your pieces move); "capture": take every
// black piece; "check" / "mate" / "castle": make a move that does it; "any": any legal move does (the lesson is the
// reading). "only" limits which piece moves.
const LESSONS = [
  { t: "The rook", fen: "8/8/8/8/8/8/8/R7 w - - 0 1", goal: "stars", stars: ["a5", "e5", "e8"], only: "R",
    say: "The rook moves in straight lines: up, down, left or right, as far as it likes. Tap the rook, then tap a square to move it. Land on every star.",
    tip: "Try a5 first: straight up the edge." },
  { t: "The bishop", fen: "8/8/8/8/8/8/8/2B5 w - - 0 1", goal: "stars", stars: ["e3", "h6", "f8"], only: "B",
    say: "The bishop moves diagonally, as far as it likes. It stays on squares of one colour all game. Collect the stars.",
    tip: "From c1, go up and to the right to e3." },
  { t: "The queen", fen: "8/8/8/8/8/8/8/3Q4 w - - 0 1", goal: "stars", stars: ["d6", "h2", "a2"], only: "Q",
    say: "The queen is the strongest piece: she moves like a rook and a bishop together, straight or diagonal. Collect the stars.",
    tip: "Straight up to d6, then diagonally down to h2." },
  { t: "The knight", fen: "8/8/8/8/8/8/PPP5/1N6 w - - 0 1", goal: "stars", stars: ["c3", "e4", "f6"], only: "N",
    say: "The knight jumps in an L: two squares one way, then one square to the side. It is the only piece that can jump over others. Collect the stars.",
    tip: "Two up and one right takes the knight from b1 to c3." },
  { t: "The king", fen: "8/8/8/8/8/8/8/4K3 w - - 0 1", goal: "stars", stars: ["e2", "f3", "g3"], only: "K",
    say: "The king moves one square in any direction. He is slow, but he is the piece the whole game is about. Collect the stars.",
    tip: "One step at a time: e2, then f3." },
  { t: "The pawn", fen: "8/8/8/3n4/8/8/4P3/8 w - - 0 1", goal: "stars", stars: ["e4", "d5"], only: "P",
    say: "A pawn moves straight forward one square, or two on its very first move. It captures differently: one square diagonally forward. Move to e4, then capture the knight.",
    tip: "Two squares on the first move: e2 to e4." },
  { t: "A new queen", fen: "8/P7/8/8/8/8/8/8 w - - 0 1", goal: "stars", stars: ["a8"], only: "P",
    say: "A pawn that reaches the far side becomes a new piece of your choice. Almost everyone picks a queen. Move the pawn to a8.",
    tip: "One step forward, then choose the queen." },
  { t: "Capturing", fen: "8/8/p4p2/8/8/8/5p2/R7 w - - 0 1", goal: "capture", only: "R",
    say: "You capture by moving onto a square with an enemy piece: it leaves the board. Take all three black pawns with your rook.",
    tip: "Up to a6 first." },
  { t: "Check", fen: "4k3/8/8/8/8/8/8/R3K3 w - - 0 1", goal: "check",
    say: "When a king is attacked, it is in check, and its side must deal with that at once. Put the black king in check with one move.",
    tip: "The rook can attack along the 8th rank, or along the e file." },
  { t: "Out of check", fen: "4r3/8/8/8/8/8/3B4/4K3 w - - 0 1", goal: "any",
    say: "Your king is in check from the rook on e8. There are three ways out: move the king, block the line, or capture the attacker. The board only lets you make a move that gets out of check. Pick one.",
    tip: "Moving the bishop to e3 blocks the rook." },
  { t: "Checkmate", fen: "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", goal: "mate",
    say: "Checkmate wins the game: the king is in check and has no way out. Find the move that checkmates. Look at the black king's own pawns.",
    tip: "The rook can reach the back row: a8." },
  { t: "Checkmate with the queen", fen: "7k/8/6K1/8/8/8/8/Q7 w - - 0 1", goal: "mate",
    say: "Your king and queen work together. The white king already guards g7 and h7. Find the queen move that checkmates.",
    tip: "The black king can only run along the back row. Close it." },
  { t: "Castling", fen: "4k3/8/8/8/8/8/8/4K2R w K - 0 1", goal: "castle",
    say: "Castling is a special move to keep your king safe: the king steps two squares toward a rook, and the rook hops over to his other side. Tap the king, then g1.",
    tip: "Tap the king on e1, then the square g1." },
];

let X = null;            // what the page gives us: { root, Cloud, myName, toast, say, Sound, signIn, setHash }
let screen = "home";     // home | board
let G = null;            // the game on the board
let mine = { tag: null, list: [], offs: [], watching: false, seen: new Set() };

const $ = (s, el = X.root) => el.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const tagText = (id) => String(id || "").replace(/-/g, " ");   // tags are stored as BRAVE-OWL-42 and shown as BRAVE OWL 42
const cleanName = () => (X.myName() || "Player").replace(/[<>&"\x00-\x1f]/g, "").trim().slice(0, 12) || "Player";
const online = () => X.Cloud.signedIn;
const me = () => X.Cloud.user && X.Cloud.user.uid;
const play = (s) => { try { X.Sound.play(s); } catch (e) {} };
const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const movesOf = (mv) => { const out = []; for (let i = 0; mv && mv[String(i)]; i++) out.push(mv[String(i)]); return out; };

export function mount(ctx) {
  X = ctx;
  if (!document.getElementById("chessStyle")) { const st = document.createElement("style"); st.id = "chessStyle"; st.textContent = CSS; document.head.appendChild(st); }
  X.root.addEventListener("click", onClick);
  X.root.addEventListener("keydown", onKey);
  X.root.addEventListener("change", onChange);
}

// open the chess page: "" for the start, or a game id from an invite link
export async function show(sub) {
  if (sub === "parent") {
    if (G && G.off) G.off(); G = null; screen = "parent"; render();
    if (await X.Cloud.init() && online()) { await ensureTag(); watch(); syncKids(); }
    render(); return;
  }
  if (sub && sub.startsWith("join/")) {
    const code = sub.slice(5); screen = "home"; G = null; render();
    if (!(await X.Cloud.init())) return;
    const go = async () => { await ensureTag(); watch(); render(); X.setHash("chess"); joinGroup(code); };
    if (online()) go(); else X.signIn(go);
    return;
  }
  if (sub && sub !== "new") { await openOnline(sub); return; }
  if (G && G.mode !== "online" && screen === "board") { render(); return; }
  screen = "home"; G = null; render();
  if (await X.Cloud.init() && online()) { await ensureTag(); watch(); render(); }
}

// signed in: keep an eye on invites and your games, even while you play something else
export async function watch() {
  if (!online() || mine.watching === me()) return;
  stopWatch(); mine.watching = me(); watchFam();
  const m = X.Cloud.m, col = m.collection(X.Cloud.db, "chessGames"), uid = me(), parts = { w: [], b: [] };
  const merge = () => {
    const byId = new Map(); [...parts.w, ...parts.b].forEach((g) => byId.set(g.id, g));
    mine.list = [...byId.values()].sort((a, b) => (b.lt || 0) - (a.lt || 0));
    for (const g of mine.list) {
      const fresh = !mine.seen.has(g.id + g.st + movesOf(g.mv).length);
      mine.seen.add(g.id + g.st + movesOf(g.mv).length);
      if (!fresh || !mine.ready || (G && G.id === g.id)) continue;
      if (g.st === "open" && g.by !== uid) X.toast((g.by === g.w ? g.wn : g.bn) + " invited you to chess");
      else if (g.st === "play" && turnUid(g) === uid && movesOf(g.mv).length) X.toast("Your move against " + oppName(g));
    }
    mine.ready = true;
    if (screen === "home") renderGames();
  };
  for (const side of ["w", "b"]) {
    mine.offs.push(m.onSnapshot(m.query(col, m.where(side, "==", uid)), (snap) => {
      parts[side] = snap.docs.map((d) => ({ id: d.id, ...d.data(), lt: d.data().lt && d.data().lt.toMillis ? d.data().lt.toMillis() : Date.now() }));
      merge();
    }, (e) => console.warn("Off the Clock: chess games", e.code || e.message)));
  }
}
// the player picked another game: stop following an online game (the list of games keeps watching)
export function leave() { if (G && G.off) { G.off(); G = null; screen = "home"; } }
export function stopWatch() { mine.offs.forEach((f) => f()); mine.offs = []; mine.watching = false; mine.ready = false; stopFam(); }

const turnUid = (g) => (movesOf(g.mv).length % 2 ? g.b : g.w);
const myColor = (g) => (g.w === me() ? "w" : "b");
const oppName = (g) => (myColor(g) === "w" ? g.bn : g.wn) || "your friend";

// your tag: made up once, from friendly words and a number
async function ensureTag() {
  if (mine.tag) return mine.tag;
  const m = X.Cloud.m, col = m.collection(X.Cloud.db, "chessTags");
  try {
    const snap = await m.getDocs(m.query(col, m.where("u", "==", me()), m.limit(1)));
    if (!snap.empty) { const d = snap.docs[0]; mine.tag = { id: d.id, ...d.data() }; if (d.data().n !== cleanName()) m.updateDoc(d.ref, { n: cleanName(), t: m.serverTimestamp() }).catch(() => {}); return mine.tag; }
  } catch (e) { console.warn("Off the Clock: chess tag", e.code || e.message); return null; }
  for (let i = 0; i < 6; i++) {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const id = pick(ADJ) + "-" + pick(ANIMAL) + "-" + String(Math.floor(Math.random() * 100)).padStart(2, "0");
    try {
      const ref = m.doc(col, id);
      if ((await m.getDoc(ref)).exists()) continue;
      await m.setDoc(ref, { u: me(), n: cleanName(), ok: true, t: m.serverTimestamp() });
      mine.tag = { id, u: me(), n: cleanName(), ok: true }; return mine.tag;
    } catch (e) { /* taken a moment ago: try another */ }
  }
  return null;
}

/* ---------------------------------------------------------------- the start page */
function render() {
  if (screen === "board") return renderBoard();
  if (screen === "parent") return renderParent();
  const signed = online(), t = mine.tag, local = LS.get("otc-chess-local", null);
  X.root.innerHTML = `
    <div class="card ch-home">
      <div class="eyebrow">Off the Clock &middot; New</div>
      <h2 id="chTitle" class="ch-title">Chess</h2>
      <p class="note ch-lede">Play a friend online, someone next to you, or a friendly computer. Online, you can only send cheerful preset messages, never typed ones.</p>
      ${local ? `<p class="ch-resume"><button type="button" class="btn primary" data-ch="resume">Carry on your game</button> <span class="note">${local.mode === "bot" ? "against the computer" : "on this device"}, ${local.moves.length} moves in</span></p>` : ""}
      <section class="ch-learn" aria-labelledby="chLearnH">
        <div><h2 id="chLearnH">New to chess? Learn to play</h2>
        <p class="note">${LESSONS.length} short lessons on a real board, a minute or two each: how every piece moves, capturing, check, checkmate and castling.</p>
        <ol class="ch-lessons">${LESSONS.map((l, i) => `<li><button type="button" class="ch-chip${lessonsDone().includes(i) ? " done" : ""}" data-ch="lesson" data-k="${i}"><span aria-hidden="true">${lessonsDone().includes(i) ? "✓" : i + 1}</span> ${esc(l.t)}${lessonsDone().includes(i) ? '<span class="sr">, done</span>' : ""}</button></li>`).join("")}</ol></div>
        <button type="button" class="btn primary" data-ch="lesson" data-k="${nextLesson()}">${lessonsDone().length ? (lessonsDone().length >= LESSONS.length ? "Play the lessons again" : "Carry on: " + esc(LESSONS[nextLesson()].t)) : "Start the lessons"}</button>
      </section>
      <div class="ch-modes">
        <section class="ch-mode" aria-labelledby="chOn">
          <h2 id="chOn">Play a friend online</h2>
          ${signed ? `
            <p class="note">Send an invite link, or type your friend's tag. Your tag is how friends find you. Friends see your nickname, <b>${esc(cleanName())}</b>, so use a made up one rather than your real name.</p>
            <div class="ch-tag"><span class="note">Your tag</span> <b class="ch-tagid">${t ? esc(tagText(t.id)) : "…"}</b>
              ${t ? `<button type="button" class="btn ch-sm" data-ch="copytag">Copy</button>` : ""}</div>
            ${t ? `<label class="chk ch-ok"><input type="checkbox" id="chTagOk" ${t.ok ? "checked" : ""} aria-describedby="chTagLock"> Friends can invite me with my tag</label><p class="note" id="chTagLock" hidden>Your parent chooses this.</p>` : ""}
            <fieldset class="ch-colors"><legend>You play</legend>
              ${[["w", "White"], ["b", "Black"], ["r", "Either"]].map(([v, l], i) => `<label><input type="radio" name="chCol" value="${v}" ${i === 2 ? "checked" : ""}> ${l}</label>`).join("")}
            </fieldset>
            <button type="button" class="btn primary" data-ch="link">Make an invite link</button>
            <form class="ch-byTag" data-ch-form="tag" novalidate>
              <label class="fld" for="chTagIn">Or invite by tag</label>
              <div class="ch-row"><input id="chTagIn" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="QUICK FOX 07" maxlength="20" aria-describedby="chTagMsg">
                <button type="submit" class="btn">Invite</button></div>
              <p class="saved" id="chTagMsg" role="status"></p>
            </form>` : `
            <p class="note">Sign in to invite friends and play them on their own phone or computer.</p>
            <button type="button" class="btn primary" data-ch="signin">Sign in to play online</button>`}
        </section>
        <section class="ch-mode" aria-labelledby="chHere">
          <h2 id="chHere">Play on this device</h2>
          <p class="note">Two players take turns on one screen. Learning mode helps both of you.</p>
          <button type="button" class="btn" data-ch="local">Start a game here</button>
        </section>
        <section class="ch-mode" aria-labelledby="chBot">
          <h2 id="chBot">Practice with the computer</h2>
          <p class="note">A friendly opponent that makes mistakes too.</p>
          <label class="chk ch-ok"><input type="checkbox" id="chCoach" ${coachOn() ? "checked" : ""}> Learning mode: a coach helps as you play</label>
          <div class="ch-row">${LEVELS.map(([v, l]) => `<button type="button" class="btn" data-ch="bot" data-lv="${v}">${l}</button>`).join("")}</div>
        </section>
      </div>
      <div id="chGames"></div>
      <div id="chFam" class="ch-fam"></div>
    </div>`;
  renderGames(); renderFam();
}

function renderGames() {
  const el = $("#chGames"); if (!el) return;
  if (!online() || !mine.list.length) { el.innerHTML = ""; return; }
  const uid = me(), rows = mine.list.filter((g) => g.st !== "cancelled" && g.st !== "declined" && !(g.st === "open" && g.by !== uid && saidNo(g))).slice(0, 20);
  const line = (g) => {
    const opp = oppName(g), n = movesOf(g.mv).length;
    if (g.st === "open" && g.by !== uid) return `<li><span><b>${esc(opp)}</b> invited you to play</span><span class="ch-row"><button type="button" class="btn primary ch-sm" data-ch="accept" data-id="${g.id}">Play</button><button type="button" class="btn ch-sm" data-ch="decline" data-id="${g.id}">Not now</button></span></li>`;
    if (g.st === "open") return `<li><span>Waiting for <b>${esc(g.tg || g.pv ? opp : "whoever opens your link")}</b></span><span class="ch-row">${!g.tg && !g.pv ? `<button type="button" class="btn ch-sm" data-ch="share" data-id="${g.id}">Share link</button>` : ""}<button type="button" class="btn ch-sm" data-ch="cancel" data-id="${g.id}">Cancel</button></span></li>`;
    const turn = g.st === "play" && needsOk(g) ? (saidNo(g) ? "your parent said no" : "waiting for your parent's OK") : g.st === "play" ? (turnUid(g) === uid ? "<b>your move</b>" : "their move") : g.res === "d" ? "a draw" : g.res === myColor(g) ? "you won" : "they won";
    return `<li><span>vs <b>${esc(opp)}</b> &middot; ${turn} &middot; ${n} move${n === 1 ? "" : "s"}</span><button type="button" class="btn ch-sm${g.st === "play" && turnUid(g) === uid ? " primary" : ""}" data-ch="open" data-id="${g.id}">${g.st === "play" ? "Open" : "Look back"}</button></li>`;
  };
  el.innerHTML = `<h2 class="ch-h">Your games</h2><ul class="ch-list">${rows.map(line).join("")}</ul>`;
}

/* ---------------------------------------------------------------- lessons */
const lessonsDone = () => LS.get("otc-chess-lessons", []);
const nextLesson = () => { const d = lessonsDone(); const i = LESSONS.findIndex((_, k) => !d.includes(k)); return i < 0 ? 0 : i; };
const coachOn = () => LS.get("otc-chess-coach", true);
const allowed = (st) => { const mv = C.legal(st); return G && G.mode === "lesson" && LESSONS[G.L].only ? mv.filter((m) => st.b[m.from] === LESSONS[G.L].only) : mv; };
const lessonR = () => ({ state: G.st, sans: [], last: G.last || null, bad: -1, check: C.inCheck(G.st), over: "", winner: "" });

function startLesson(i) {
  const L = LESSONS[i], st = C.fromFEN(L.fen);
  const at = st.b.findIndex((p) => p && colorOf(p) === "w" && (!L.only || p === L.only));
  G = { mode: "lesson", L: i, st, stars: new Set((L.stars || []).map(C.sqOf)), sel: -1, focus: at, flip: false, moves: [], me: "w", done: false, msg: L.say };
  G.r = lessonR(); screen = "board"; X.setHash("chess"); render(); focusBoard(); X.say(L.say);
}
function lessonMove(m) {
  const L = LESSONS[G.L], ns = C.make(G.st, m), took = !!G.st.b[m.to];
  G.sel = -1; G.promo = null; G.hint = null; G.focus = m.to; G.last = m;
  const keepWhite = () => { ns.turn = "w"; ns.ep = -1; G.st = ns; };
  const left = (n, one, many) => n === 1 ? one : n + " " + many;
  if (L.goal === "stars") {
    keepWhite(); G.stars.delete(m.to);
    if (!G.stars.size) return win(L.only === "P" && m.promo ? "Your pawn is a " + NAME[m.promo] + " now." : "Every star collected.");
    G.msg = left(G.stars.size, "One star to go.", "stars to go.");
  } else if (L.goal === "capture") {
    keepWhite(); const n = ns.b.filter((p) => p && colorOf(p) === "b").length;
    if (!n) return win("All three captured.");
    G.msg = "Captured! " + left(n, "One pawn to go.", "pawns to go.");
  } else if (L.goal === "check") {
    if (!C.inCheck(ns, "b")) return retry(ns, "That doesn't attack the black king. Try again.");
    G.st = ns; return win("Check! The black king is attacked.");
  } else if (L.goal === "mate") {
    if (C.status(ns).over !== "mate") return retry(ns, C.inCheck(ns, "b") ? "Check, but the king can still escape. Try again." : "Not checkmate yet. Try again.");
    G.st = ns; return win("Checkmate! The king can't escape, so white wins.");
  } else if (L.goal === "castle") {
    if (!m.castle) return retry(ns, "That's an ordinary move. To castle, tap the king, then g1.");
    G.st = ns; return win("Castled! The king is tucked in the corner and the rook is ready.");
  } else { G.st = ns; return win("Out of check, and safe."); }
  G.r = lessonR(); play(took ? "pop" : "tock"); render(); focusBoard(); X.say(G.msg);
}
function win(text) {
  const d = lessonsDone(); if (!d.includes(G.L)) LS.set("otc-chess-lessons", d.concat(G.L).sort((a, b) => a - b));
  G.done = true; G.r = lessonR();
  G.msg = text + (G.L + 1 < LESSONS.length ? " Lesson done!" : " That's every lesson. You know how to play: try a game against the computer next.");
  play("pop"); render(); focusFirst("[data-ch=nextlesson], [data-ch=bot]"); X.say(G.msg);
}
function retry(ns, text) {
  G.st = ns; G.r = lessonR(); G.wait = true; G.msg = text; play("sweep"); render(); X.say(text);
  const game = G;
  setTimeout(() => { if (G !== game) return; G.st = C.fromFEN(LESSONS[G.L].fen); G.last = null; G.wait = false; G.r = lessonR(); render(); focusBoard(); }, 1400);
}
function showMe() {
  const L = LESSONS[G.L], st = G.st, mv = allowed(st);
  const pick = L.goal === "stars" ? mv.find((m) => G.stars.has(m.to)) : L.goal === "capture" ? mv.find((m) => st.b[m.to])
    : L.goal === "check" ? mv.find((m) => C.inCheck(C.make(st, m), "b")) : L.goal === "mate" ? mv.find((m) => C.status(C.make(st, m)).over === "mate")
    : L.goal === "castle" ? mv.find((m) => m.castle) : mv[0];
  G.msg = L.tip; if (pick) { G.sel = pick.from; G.hint = { from: pick.from, to: pick.to }; G.focus = pick.from; }
  render(); focusBoard(); X.say(L.tip);
}

/* ---------------------------------------------------------------- the coach (learning mode) */
// what the other side could win next move: captures that gain material, biggest first
function threats(st, victim) {
  const t = { ...st, turn: otherC(victim), ep: -1 }, out = [];
  for (const m of C.legal(t)) {
    const v = t.b[m.to]; if (!v || colorOf(v) !== victim || v.toLowerCase() === "k") continue;
    const after = C.make(t, m), guarded = C.attacked(after, m.to, victim);
    const gain = VAL[v.toLowerCase()] - (guarded ? VAL[t.b[m.from].toLowerCase()] : 0);
    if (gain > 0) out.push({ sq: m.to, piece: v.toLowerCase(), by: t.b[m.from].toLowerCase(), gain });
  }
  return out.sort((a, b) => b.gain - a.gain);
}
const coaching = () => G && (G.mode === "bot" || G.mode === "local") && coachOn();
// a move that hands the other side a piece: the warning before it is played
function blunder(st, m) {
  const ns = C.make(st, m); if (C.status(ns).over === "mate") return null;
  const t = threats(ns, st.turn).filter((x) => x.gain >= 2 || x.sq === m.to)[0]; if (!t) return null;
  const before = threats(st, st.turn).some((x) => x.sq === t.sq && x.piece === t.piece && x.sq !== m.from);
  return before ? null : "Careful: after that, your " + NAME[t.piece] + " on " + C.sqName(t.sq) + " can be taken by a " + NAME[t.by] + ".";
}
function coachLine() {
  if (!coaching() || !G.r || over() || G.thinking) return "";
  const st = G.r.state, side = st.turn; if (G.mode === "bot" && side !== G.me) return "";
  if (G.hintMsg) return G.hintMsg;
  const lead = G.mode === "local" ? colorWord(side) + ", " : "", say = (t) => lead ? lead + t[0].toLowerCase() + t.slice(1) : t;
  if (G.r.check) return say("You're in check. Move the king, block the line, or capture the attacker.");
  const t = threats(st, side)[0];
  if (t) return say("Your " + NAME[t.piece] + " on " + C.sqName(t.sq) + " can be taken by a " + NAME[t.by] + ". Move it, or protect it.");
  const n = G.moves.length;
  if (n < 2) return "Tip: pawns in the centre, on e4 or d4, give your pieces room to come out.";
  if (n < 8) return "Tip: bring out your knights and bishops, then castle to keep your king safe.";
  return "";
}
function reasonFor(st, m) {
  const ns = C.make(st, m), cap = st.b[m.to] || (m.ep ? "p" : ""), p = st.b[m.from].toLowerCase();
  if (C.status(ns).over === "mate") return "It's checkmate!";
  if (cap) return "It wins a " + NAME[cap.toLowerCase()] + (C.attacked(ns, m.to, otherC(st.turn)) ? "." : " for free.");
  if (C.inCheck(ns)) return "It puts the king in check.";
  if (m.castle) return "Castling keeps your king safe and brings a rook into play.";
  if (threats(st, st.turn).some((x) => x.sq === m.from)) return "It moves your " + NAME[p] + " out of danger.";
  const back = st.turn === "w" ? 0 : 7;
  if ((p === "n" || p === "b") && (m.from >> 3) === back) return "It brings a " + NAME[p] + " into the game, toward the centre.";
  if (p === "p" && ((m.to & 7) === 3 || (m.to & 7) === 4)) return "It claims space in the centre.";
  return "It keeps your pieces safe and improves your position.";
}
function hint() {
  const st = G.r.state, m = C.botMove(st, 3, () => 0); if (!m) return;
  G.sel = m.from; G.hint = { from: m.from, to: m.to }; G.focus = m.from;
  G.hintMsg = "Hint: " + spoken(C.san(st, m)) + ". " + reasonFor(st, m);
  render(); focusBoard(); X.say(G.hintMsg);
}

/* ---------------------------------------------------------------- starting games */
function startLocal(mode, level = "1", resume = null) {
  const color = resume ? resume.me : mode === "bot" ? (Math.random() < 0.5 ? "w" : "b") : "w";
  G = { mode, level: resume ? resume.level : level, me: color, moves: resume ? resume.moves.slice() : [], flip: color === "b", sel: -1, focus: color === "b" ? 3 : 60, done: false };
  screen = "board"; X.setHash("chess"); refresh(); render(); focusBoard();
  if (mode === "bot" && G.r.state.turn !== G.me && !G.r.over) botTurn();
}

async function createOnline(tagId) {
  if (!online()) return X.signIn();
  const m = X.Cloud.m, uid = me(), pick = (X.root.querySelector("input[name=chCol]:checked") || {}).value || "r";
  const color = pick === "r" ? (Math.random() < 0.5 ? "w" : "b") : pick;
  let tg = "", other = { u: "", n: "" };
  if (tagId) {
    const id = tagId.trim().toUpperCase().replace(/\s+/g, "-");
    const msg = (t) => { const e = $("#chTagMsg"); if (e) e.textContent = t; };
    if (!/^[A-Z]{3,8}-[A-Z]{3,8}-[0-9]{2}$/.test(id)) return msg("A tag looks like QUICK FOX 07: two words and a number.");
    if (mine.tag && id === mine.tag.id) return msg("That's your own tag. Ask your friend for theirs.");
    let d; try { d = await m.getDoc(m.doc(X.Cloud.db, "chessTags", id)); } catch (e) { return msg("Couldn't look that up. Check your connection and try again."); }
    if (!d.exists()) return msg("No player has that tag. Check the spelling with your friend.");
    if (!d.data().ok) return msg(d.data().n + " isn't taking invites by tag right now. Send them a link instead.");
    tg = id; other = { u: d.data().u, n: d.data().n };
  }
  const name = cleanName(), ref = m.doc(m.collection(X.Cloud.db, "chessGames"));
  const g = { w: color === "w" ? uid : other.u, wn: color === "w" ? name : other.n, b: color === "b" ? uid : other.u, bn: color === "b" ? name : other.n, by: uid, tg, pv: "",
    st: "open", mv: {}, res: "", why: "", dr: "", mw: { k: -1, n: 0 }, mb: { k: -1, n: 0 }, t: m.serverTimestamp(), lt: m.serverTimestamp() };
  try { await m.setDoc(ref, g); }
  catch (e) { console.warn("Off the Clock: chess invite", e.code || e.message); X.toast("Couldn't send that invite. Try again in a moment."); return; }
  if (tagId) { const e = $("#chTagIn"); if (e) e.value = ""; X.toast("Invite sent to " + other.n); play("pop"); }
  else share(ref.id);
}

const linkOf = (id) => location.origin + location.pathname + "#chess/" + id;
async function share(id) {
  const url = linkOf(id), text = "Play chess with me on Off the Clock";
  if (navigator.share) { try { await navigator.share({ title: "Chess", text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); X.toast("Invite link copied. Send it to your friend."); }
  catch (e) { window.prompt("Copy this link and send it to your friend:", url); }
}

// an invite link, or one of your games
async function openOnline(id) {
  if (!(await X.Cloud.init())) { screen = "home"; render(); X.toast("Online chess isn't available here."); return; }
  if (!online()) { screen = "home"; render(); X.signIn(() => openOnline(id)); return; }
  await ensureTag(); watch();
  const m = X.Cloud.m, ref = m.doc(X.Cloud.db, "chessGames", id);
  let d;
  try { d = await m.getDoc(ref); } catch (e) { d = null; }
  if (!d || !d.exists()) { screen = "home"; render(); X.toast("That game isn't open any more. Ask for a new link."); return; }
  const g = d.data(), uid = me();
  if (g.st === "open" && g.w !== uid && g.b !== uid) {
    const seat = g.w ? "b" : "w", host = g.w ? g.wn : g.bn;
    if (!window.confirm(host + " invited you to play chess. You play " + (seat === "w" ? "white" : "black") + ". Play now?")) { screen = "home"; render(); return; }
    try { await m.updateDoc(ref, seat === "w" ? { w: uid, wn: cleanName(), st: "play", lt: m.serverTimestamp() } : { b: uid, bn: cleanName(), st: "play", lt: m.serverTimestamp() }); }
    catch (e) { screen = "home"; render(); X.toast("Someone else took that seat first. Ask for a new link."); return; }
  }
  follow(id);
}

function follow(id) {
  if (G && G.off) G.off();
  const m = X.Cloud.m, ref = m.doc(X.Cloud.db, "chessGames", id);
  G = { mode: "online", id, ref, doc: null, moves: [], sel: -1, focus: 60, flip: false, said: {} };
  screen = "board"; X.setHash("chess/" + id);
  const me0 = G;
  G.off = m.onSnapshot(ref, (snap) => {
    if (G !== me0) return;
    const d = snap.data(); if (!d) return;
    const first = !G.doc, before = G.moves.length;
    G.doc = d; G.me = myColor(d); G.moves = movesOf(d.mv);
    if (first) { G.flip = G.me === "b"; G.focus = G.me === "b" ? 3 : 60; }
    // a message from the other player
    const theirs = G.me === "w" ? d.mb : d.mw;
    if (theirs && theirs.k >= 0 && G.said.n !== theirs.n) { if (!first) { G.bubble = SAYINGS[theirs.k] || ""; G.bubbleT = Date.now(); X.say(oppName(d) + " says: " + G.bubble); play("tick"); } G.said = { n: theirs.n }; }
    refresh();
    if (!first && G.moves.length > before) { play("tock"); X.say(announce()); }
    render();
    if (first) focusBoard();
  }, (e) => { console.warn("Off the Clock: chess", e.code || e.message); X.toast("Lost touch with that game. Check your connection."); });
}

/* ---------------------------------------------------------------- the board */
function refresh() {
  const r = C.replay(G.moves);
  G.r = r;
  if (r.bad >= 0) { G.moves = G.moves.slice(0, r.bad); G.broken = true; }
  if (G.mode !== "online") {
    G.done = !!r.over;
    if (!G.done) LS.set("otc-chess-local", { mode: G.mode, level: G.level, me: G.me, moves: G.moves });
    else LS.set("otc-chess-local", null);
  }
}

function myTurn() {
  if (G && G.mode === "lesson") return !G.done && !G.wait;
  if (!G || !G.r || G.r.over) return false;
  if (G.mode === "local") return true;
  if (G.mode === "bot") return G.r.state.turn === G.me && !G.thinking;
  return !!G.doc && G.doc.st === "play" && G.r.state.turn === G.me && !needsOk(G.doc);
}
function over() {
  if (G.mode === "lesson") return null;
  if (G.mode === "online") return G.doc && G.doc.st === "done" ? { res: G.doc.res, why: G.doc.why } : null;
  return G.r.over ? { res: G.r.winner || "d", why: G.r.over } : G.resigned || null;
}
const colorWord = (c) => (c === "w" ? "White" : "Black");
function playerName(c) {
  if (G.mode === "online" && G.doc) return (c === "w" ? G.doc.wn : G.doc.bn) || "Waiting…";
  if (G.mode === "bot") return c === G.me ? "You" : "Computer (" + LEVELS[Number(G.level) - 1][1] + ")";
  return colorWord(c);
}

function statusText() {
  if (G.mode === "lesson") return G.msg || "";
  const o = over(), s = G.r.state;
  if (G.mode === "online" && G.doc && G.doc.st === "open") return G.doc.tg || G.doc.pv ? "Waiting for " + oppName(G.doc) + " to accept." : "Waiting for your friend to open the link.";
  if (G.mode === "online" && G.doc && (G.doc.st === "declined" || G.doc.st === "cancelled")) return G.doc.st === "declined" ? oppName(G.doc) + " said not now." : "This invite was cancelled.";
  if (o) {
    if (o.res === "d") return "Game over: " + ENDING[o.why] + ".";
    const winner = G.mode === "local" ? colorWord(o.res) : o.res === G.me ? "You" : G.mode === "bot" ? "The computer" : oppName(G.doc);
    if (o.why !== "resign") return "Checkmate! " + winner + (winner === "You" ? " win!" : " wins.");
    if (G.mode === "local") return colorWord(o.res === "w" ? "b" : "w") + " resigned. " + winner + " wins.";
    return o.res === G.me ? oppName(G.doc) + " resigned. You win!" : "You resigned. " + winner + " wins.";
  }
  if (G.mode === "online" && G.doc && G.doc.st === "play" && needsOk(G.doc)) return saidNo(G.doc) ? "Your parent said no to games with " + oppName(G.doc) + ". You can resign to close this game." : "Waiting for your parent to say OK to playing " + oppName(G.doc) + ". The game starts once they do.";
  const who = G.mode === "local" ? colorWord(s.turn) + " to move" : s.turn === G.me ? "Your move" : G.mode === "bot" ? "The computer is thinking…" : oppName(G.doc) + "'s move";
  return who + (G.r.check ? ": check!" : ".");
}

function announce() {
  const last = G.r.sans[G.r.sans.length - 1]; if (!last) return "";
  const by = G.moves.length % 2 ? "White" : "Black";
  return by + " played " + spoken(last) + ". " + statusText();
}
function spoken(san) {
  if (san.startsWith("O-O-O")) return "castles queenside";
  if (san.startsWith("O-O")) return "castles kingside";
  const piece = { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight" }[san[0]] || "pawn";
  const to = san.replace(/[+#]/g, "").match(/([a-h][1-8])(=([QRBN]))?$/);
  return piece + (san.includes("x") ? " takes on " : " to ") + (to ? to[1] : "") + (to && to[3] ? ", becomes a " + { Q: "queen", R: "rook", B: "bishop", N: "knight" }[to[3]] : "") + (san.endsWith("#") ? ", checkmate" : san.endsWith("+") ? ", check" : "");
}

function renderBoard() {
  const s = G.r.state, o = over(), live = G.mode === "online", canAct = live && G.doc && G.doc.st === "play";
  const lesson = G.mode === "lesson", coach = coaching() && myTurn();
  const selMoves = G.sel >= 0 ? allowed(s).filter((m) => m.from === G.sel) : [], targets = selMoves.map((m) => m.to);
  const risky = coach ? new Set(selMoves.filter((m) => threats(C.make(s, m), s.turn).some((x) => x.sq === m.to)).map((m) => m.to)) : new Set();
  const last = G.r.last, kingInCheck = G.r.check ? s.b.indexOf(s.turn === "w" ? "K" : "k") : -1;
  const order = []; for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) order.push(r * 8 + f);
  if (G.flip) order.reverse();
  const top = G.flip ? "w" : "b", bottom = G.flip ? "b" : "w";
  const bubble = G.bubble && Date.now() - G.bubbleT < 6000 ? G.bubble : "";
  const lost = (c) => { const have = {}; s.b.forEach((p) => { if (p && (p === p.toUpperCase() ? "w" : "b") === c) have[p.toLowerCase()] = (have[p.toLowerCase()] || 0) + 1; });
    const full = { p: 8, n: 2, b: 2, r: 2, q: 1 }; let t = ""; for (const k of "qrbnp") for (let i = (have[k] || 0); i < full[k]; i++) t += GLYPH[k]; return t; };
  const taken = (c) => { const t = lost(c); return t ? `<span class="ch-taken ${c}"><span class="sr">${c === "w" ? "White" : "Black"} pieces taken: ${t.length}</span><span aria-hidden="true">${t}</span></span>` : ""; };
  const bar = (c) => `<div class="ch-player${s.turn === c && !o ? " on" : ""}"><span class="ch-dot ${c}" aria-hidden="true"></span><b>${esc(playerName(c))}</b>
      ${c !== G.me && bubble && live ? `<span class="ch-bubble" aria-hidden="true">${esc(bubble)}</span>` : ""}${taken(c === "w" ? "b" : "w")}</div>`;
  const cells = order.map((sq) => {
    const p = s.b[sq], light = ((sq & 7) + (sq >> 3)) % 2 === 1, col = p ? (p === p.toUpperCase() ? "w" : "b") : "";
    const star = lesson && G.stars && G.stars.has(sq), hinted = G.hint && (sq === G.hint.from || sq === G.hint.to);
    const cls = ["ch-sq", light ? "lt" : "dk", sq === G.sel ? "sel" : "", targets.includes(sq) ? (p ? "cap" : "dot") : "", risky.has(sq) ? "risk" : "", star ? "star" : "", hinted ? "hint" : "", last && (sq === last.from || sq === last.to) ? "last" : "", sq === kingInCheck ? "chk" : ""].filter(Boolean).join(" ");
    const label = C.sqName(sq) + ", " + (p ? (col === "w" ? "white " : "black ") + NAME[p.toLowerCase()] : "empty") + (star ? ", star" : "") + (targets.includes(sq) ? (risky.has(sq) ? ", you can move here, but it can be taken there" : ", you can move here") : "") + (hinted && G.hint.to === sq ? ", suggested" : "") + (sq === G.sel ? ", selected" : "");
    return `<button type="button" role="gridcell" class="${cls}" data-sq="${sq}" tabindex="${sq === G.focus ? 0 : -1}" aria-label="${label}">${p ? `<span class="ch-pc ${col}" data-g="${GLYPH[p.toLowerCase()]}&#xFE0E;" aria-hidden="true"></span>` : ""}</button>`;
  }).join("");
  const rows = []; for (let i = 0; i < 8; i++) rows.push(`<div role="row" class="ch-r">${cells.split("</button>").slice(i * 8, i * 8 + 8).map((c) => c + "</button>").join("")}</div>`);
  const files = (G.flip ? "hgfedcba" : "abcdefgh").split("").map((f) => `<span>${f}</span>`).join("");
  const ranks = (G.flip ? "12345678" : "87654321").split("").map((r) => `<span>${r}</span>`).join("");
  const sans = G.r.sans, pairs = []; for (let i = 0; i < sans.length; i += 2) pairs.push(`<li><span class="n">${i / 2 + 1}.</span> ${esc(sans[i])} ${sans[i + 1] ? esc(sans[i + 1]) : ""}</li>`);
  const drawOffered = live && G.doc && G.doc.dr && G.doc.dr !== G.me && !o;
  X.root.innerHTML = `
    <div class="card ch-play">
      <div class="ch-top"><button type="button" class="backbtn" data-ch="home">&larr; Chess</button><h2 class="ch-h1" id="chTitle">${G.mode === "lesson" ? "Lesson " + (G.L + 1) + " of " + LESSONS.length + ": " + esc(LESSONS[G.L].t) : live ? "vs " + esc(G.doc ? oppName(G.doc) : "…") : G.mode === "bot" ? "Practice" : "On this device"}</h2></div>
      ${lesson ? "" : bar(top)}
      <div class="ch-boardwrap"><div class="ch-ranks" aria-hidden="true">${ranks}</div><div class="ch-board" role="grid" aria-label="Chess board, ${G.flip ? "black" : "white"} at the bottom" aria-describedby="chStatus">${rows.join("")}</div>
        <div class="ch-files" aria-hidden="true">${files}</div></div>
      ${lesson ? "" : bar(bottom)}
      <p class="ch-status${lesson ? " ch-lessontext" : ""}" id="chStatus" role="status">${esc(statusText())}</p>
      ${coachLine() ? `<p class="ch-coach"><span class="ch-coach-i" aria-hidden="true">?</span><span>${esc(coachLine())}</span></p>` : ""}
      ${G.warn ? `<div class="ch-offer ch-warnbox" role="alertdialog" aria-labelledby="chWarnT"><span id="chWarnT">${esc(G.warn.text)}</span><button type="button" class="btn primary ch-sm" data-ch="rethink">Choose again</button><button type="button" class="btn ch-sm" data-ch="anyway">Play it anyway</button></div>` : ""}
      ${G.broken ? `<p class="note ch-warn">One move in this game couldn't be read, so the board stops before it.</p>` : ""}
      ${G.promo != null ? `<div class="ch-promo" role="group" aria-label="Choose a piece for your pawn">${"qrbn".split("").map((k) => `<button type="button" class="btn" data-ch="promo" data-k="${k}"><span class="ch-pc ${s.turn}" data-g="${GLYPH[k]}&#xFE0E;" aria-hidden="true"></span> ${NAME[k]}</button>`).join("")}</div>` : ""}
      ${drawOffered ? `<div class="ch-offer"><span>${esc(oppName(G.doc))} offers a draw.</span><button type="button" class="btn primary ch-sm" data-ch="drawyes">Accept</button><span class="note">or just make a move to keep playing</span></div>` : ""}
      <div class="ch-ctl">
        ${lesson ? `<button type="button" class="btn ch-sm" data-ch="showme"${G.done ? " hidden" : ""}>Show me</button><button type="button" class="btn ch-sm" data-ch="relesson">Start again</button>
          ${G.done && G.L + 1 < LESSONS.length ? `<button type="button" class="btn primary ch-sm" data-ch="nextlesson">Next lesson: ${esc(LESSONS[G.L + 1].t)}</button>` : ""}
          ${G.done && G.L + 1 >= LESSONS.length ? `<button type="button" class="btn primary ch-sm" data-ch="bot" data-lv="1">Play the computer</button>` : ""}` : ""}
        ${(G.mode === "bot" || G.mode === "local") && !o ? `<button type="button" class="btn ch-sm" data-ch="coach" aria-pressed="${coachOn()}">Learning mode</button>${coachOn() && myTurn() ? `<button type="button" class="btn ch-sm" data-ch="hint">Hint</button>` : ""}` : ""}
        ${!lesson && !o && (G.mode !== "online" || canAct) ? `<button type="button" class="btn ch-sm" data-ch="resign">Resign</button>` : ""}
        ${canAct && !o ? (G.doc.dr === G.me ? `<button type="button" class="btn ch-sm" data-ch="drawno">Take back draw offer</button>` : !G.doc.dr ? `<button type="button" class="btn ch-sm" data-ch="draw">Offer a draw</button>` : "") : ""}
        ${G.mode !== "online" && G.moves.length && !o ? `<button type="button" class="btn ch-sm" data-ch="undo">Undo</button>` : ""}
        ${lesson ? "" : `<button type="button" class="btn ch-sm" data-ch="flip">Turn the board</button>`}
        ${o ? (G.mode === "online" ? `<button type="button" class="btn primary ch-sm" data-ch="rematch">Rematch</button>` : `<button type="button" class="btn primary ch-sm" data-ch="again">Play again</button>`) : ""}
        ${live && G.doc && G.doc.st === "open" && G.doc.by === me() && !G.doc.tg && !G.doc.pv ? `<button type="button" class="btn primary ch-sm" data-ch="share" data-id="${G.id}">Share the invite link</button>` : ""}
      </div>
      ${live && G.doc && (G.doc.st === "play" || G.doc.st === "done") && !msgsOff() ? `<div class="ch-say" role="group" aria-label="Send a message"><span class="note">Say</span>${SAYINGS.map((t, i) => `<button type="button" class="ch-chip" data-ch="say" data-k="${i}">${esc(t)}</button>`).join("")}</div>` : ""}
      <details class="ch-moves"${sans.length ? "" : " hidden"}><summary>Moves (${sans.length})</summary><ol>${pairs.join("")}</ol></details>
    </div>`;
}

function focusBoard() { requestAnimationFrame(() => { const b = X.root.querySelector(`.ch-sq[data-sq="${G && G.focus}"]`); if (b) b.focus({ preventScroll: true }); }); }

function tapSquare(sq) {
  if (!myTurn() || G.promo != null || G.warn) return;
  const s = G.r.state, p = s.b[sq], mineHere = p && (p === p.toUpperCase() ? "w" : "b") === s.turn;
  if (G.sel >= 0) {
    const moves = allowed(s).filter((m) => m.from === G.sel && m.to === sq);
    if (moves.length) {
      if (moves.length > 1) { G.promo = { from: G.sel, to: sq }; G.focus = sq; render(); focusFirst(".ch-promo button"); return; }
      return tryMove(moves[0]);
    }
  }
  if (mineHere && allowed(s).some((m) => m.from === sq)) { G.sel = sq === G.sel ? -1 : sq; G.hint = null; play("tick"); }
  else G.sel = -1;
  G.focus = sq; render(); focusBoard();
}
const focusFirst = (sel) => requestAnimationFrame(() => { const b = X.root.querySelector(sel); if (b) b.focus(); });

// learning mode looks at the move first: one that loses a piece gets a warning and a chance to choose again
function tryMove(m) {
  if (coaching()) { const w = blunder(G.r.state, m); if (w) { G.warn = { m, text: w }; G.focus = m.to; render(); focusFirst("[data-ch=rethink]"); X.say(w); return; } }
  return doMove(m);
}
async function doMove(m) {
  G.warn = null; G.hint = null; G.hintMsg = "";
  if (G.mode === "lesson") return lessonMove(m);
  const before = G.r.state, captured = before.b[m.to] || m.ep;
  G.sel = -1; G.promo = null; G.focus = m.to;
  const next = G.moves.concat(C.uci(m)), r = C.replay(next);
  if (G.mode === "online") {
    const mm = X.Cloud.m, mv = {}; next.forEach((x, i) => { mv[String(i)] = x; });
    const end = r.over ? { st: "done", res: r.winner || "d", why: r.over } : { st: "play", res: "", why: "" };
    G.moves = next; refresh(); render(); focusBoard();
    try { await mm.updateDoc(G.ref, { mv, dr: "", ...end, lt: mm.serverTimestamp() }); }
    catch (e) { console.warn("Off the Clock: chess move", e.code || e.message); X.toast(e.code === "permission-denied" ? "That move didn't go through. If a parent approves new opponents for one of you, the game starts once they say OK." : "That move didn't go through. Try again."); G.moves = movesOf(G.doc.mv); refresh(); render(); return; }
  } else { G.moves = next; refresh(); render(); focusBoard(); }
  play(captured ? "pop" : "tock"); X.say(announce());
  if (G.mode === "bot" && !G.r.over) botTurn();
}

function botTurn() {
  G.thinking = true; render();
  const game = G;
  setTimeout(() => {
    if (G !== game) return;
    const m = C.botMove(G.r.state, Number(G.level));
    G.thinking = false;
    if (!m) { render(); return; }
    G.moves = G.moves.concat(C.uci(m)); refresh(); render(); focusBoard();
    play(G.r.state.b[m.to] ? "pop" : "tock"); X.say(announce());
  }, 450 + Math.random() * 400);
}

async function update(d, fail) {
  const m = X.Cloud.m;
  try { await m.updateDoc(G.ref, { ...d, lt: m.serverTimestamp() }); return true; }
  catch (e) { console.warn("Off the Clock: chess", e.code || e.message); X.toast(fail || "That didn't go through. Try again."); return false; }
}

async function rematch() {
  const d = G.doc, m = X.Cloud.m, uid = me(), name = cleanName(), ref = m.doc(m.collection(X.Cloud.db, "chessGames"));
  const oppUid = G.me === "w" ? d.b : d.w, oppN = oppName(d), color = G.me === "w" ? "b" : "w";   // swap colours
  const g = { w: color === "w" ? uid : oppUid, wn: color === "w" ? name : oppN, b: color === "b" ? uid : oppUid, bn: color === "b" ? name : oppN, by: uid, tg: "", pv: G.id,
    st: "open", mv: {}, res: "", why: "", dr: "", mw: { k: -1, n: 0 }, mb: { k: -1, n: 0 }, t: m.serverTimestamp(), lt: m.serverTimestamp() };
  try { await m.setDoc(ref, g); X.toast("Rematch sent to " + oppN); follow(ref.id); }
  catch (e) { console.warn("Off the Clock: rematch", e.code || e.message); X.toast("Couldn't start a rematch. Try again."); }
}

/* ---------------------------------------------------------------- parents, and family and club groups */
// Codes for parents and groups: 8 letters and digits with no look-alikes (no I, O, 0 or 1), so they are hard to guess.
// What each side can do is set by the Chess section of firestore.rules: chessLinks, chessKids, chessMine, chessGroups, chessJoin.
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode = () => { const a = new Uint32Array(8); crypto.getRandomValues(a); return [...a].map((n) => ABC[n % 32]).join(""); };
const showCode = (c) => c.slice(0, 4) + " " + c.slice(4);
const readCode = (t) => String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const LINK_MIN = 30;
const millis = (t) => (t && t.toMillis ? t.toMillis() : Date.now());
let fam = { kid: null, mine: { k: {}, g: {} }, groups: new Map(), kids: new Map(), code: null, offs: [], gOffs: new Map(), kOffs: new Map() };

function watchFam() {
  const m = X.Cloud.m, uid = me();
  fam.offs.push(m.onSnapshot(m.doc(X.Cloud.db, "chessKids", uid), (s) => {
    const was = fam.kid; fam.kid = s.exists() ? s.data() : null;
    if (fam.kid && fam.code) { m.deleteDoc(m.doc(X.Cloud.db, "chessLinks", fam.code.c)).catch(() => {}); fam.code = null; }
    if (fam.kid && (!was || Object.keys(fam.kid.ps).length > Object.keys(was.ps).length) && mine.ready) X.toast("Linked to " + Object.values(fam.kid.ps).join(" and "));
    redraw();
  }, (e) => console.warn("Off the Clock: chess parent", e.code || e.message)));
  // the tag's invite switch, live: a parent can change it from their own device
  const offs = fam.offs;
  (mine.tag ? Promise.resolve(mine.tag) : ensureTag()).then((t) => {
    if (!t || fam.offs !== offs) return;   // signed out meanwhile
    offs.push(m.onSnapshot(m.doc(X.Cloud.db, "chessTags", t.id), (s) => { if (s.exists() && mine.tag) { mine.tag.ok = s.data().ok; redraw(); } }, () => {}));
  });
  fam.offs.push(m.onSnapshot(m.doc(X.Cloud.db, "chessMine", uid), (s) => {
    const d = s.exists() ? s.data() : {}; fam.mine = { k: d.k || {}, g: d.g || {} };
    syncGroups(); if (screen === "parent") syncKids(); redraw();
  }, (e) => console.warn("Off the Clock: chess mine", e.code || e.message)));
}
function stopFam() {
  fam.offs.forEach((f) => f()); fam.gOffs.forEach((f) => f()); fam.kOffs.forEach((f) => f());
  fam = { kid: null, mine: { k: {}, g: {} }, groups: new Map(), kids: new Map(), code: null, offs: [], gOffs: new Map(), kOffs: new Map() };
}
const redraw = () => { if (screen === "home") renderFam(); else if (screen === "parent") render(); else if (screen === "board" && G && G.mode === "online" && G.r) render(); };
async function saveMine(change) {
  const m = X.Cloud.m, next = { k: { ...fam.mine.k }, g: { ...fam.mine.g } }; change(next);
  try { await m.setDoc(m.doc(X.Cloud.db, "chessMine", me()), { ...next, t: m.serverTimestamp() }); fam.mine = next; return true; }
  catch (e) { console.warn("Off the Clock: chess mine", e.code || e.message); return false; }
}

// a kid's own view: is this game waiting on my parent?
function needsOk(g) {
  const k = fam.kid; if (!k || !g || !g.w || !g.b) return false;
  const opp = g.w === me() ? g.b : g.w;
  return !!k.bk[opp] || (k.ap && !k.ok[opp]);
}
const saidNo = (g) => { const k = fam.kid; if (!k || !g) return false; const opp = g.w === me() ? g.b : g.w; return !!k.bk[opp]; };
const msgsOff = () => !!fam.kid && !fam.kid.ms;

/* groups */
function syncGroups() {
  const m = X.Cloud.m, want = new Set(Object.keys(fam.mine.g));
  for (const [gid, off] of fam.gOffs) if (!want.has(gid)) { off(); fam.gOffs.delete(gid); fam.groups.delete(gid); }
  for (const gid of want) {
    if (fam.gOffs.has(gid)) continue;
    const offs = [];
    offs.push(m.onSnapshot(m.doc(X.Cloud.db, "chessGroups", gid), (s) => {
      if (!s.exists()) { dropGroup(gid, "That group was closed."); return; }
      const cur = fam.groups.get(gid) || { games: [] }; fam.groups.set(gid, { ...cur, id: gid, ...s.data() }); redraw();
    }, () => dropGroup(gid, "")));
    offs.push(m.onSnapshot(m.query(m.collection(X.Cloud.db, "chessGames"), m.where("gp", "==", gid), m.limit(500)), (s) => {
      const cur = fam.groups.get(gid); if (!cur) return;
      cur.games = s.docs.map((d) => ({ id: d.id, ...d.data(), lt: millis(d.data().lt) })); redraw();
    }, (e) => console.warn("Off the Clock: group games", e.code || e.message)));
    fam.gOffs.set(gid, () => offs.forEach((f) => f()));
  }
}
function dropGroup(gid, why) {
  const off = fam.gOffs.get(gid); if (off) off(); fam.gOffs.delete(gid); fam.groups.delete(gid);
  if (fam.mine.g[gid]) { X.toast(why || "You're no longer in " + fam.mine.g[gid] + "."); saveMine((n) => { delete n.g[gid]; }); }
  redraw();
}
// this month's table: games and wins among members, from finished games inside the group
function table(grp) {
  const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
  const rows = Object.entries(grp.m).map(([u, n]) => ({ u, n, games: 0, wins: 0 }));
  const by = new Map(rows.map((r) => [r.u, r]));
  for (const g of grp.games || []) {
    if (g.st !== "done" || g.lt < start.getTime()) continue;
    for (const c of ["w", "b"]) { const r = by.get(g[c]); if (!r) continue; r.games++; if (g.res === c) r.wins++; }
  }
  return rows.sort((a, b) => b.wins - a.wins || b.games - a.games || a.n.localeCompare(b.n));
}
async function makeGroup(name, kind) {
  const m = X.Cloud.m, ref = m.doc(m.collection(X.Cloud.db, "chessGroups")), jc = makeCode();
  try {
    await m.setDoc(ref, { n: name, k: kind, o: me(), m: { [me()]: cleanName() }, bn: {}, op: true, jc, t: m.serverTimestamp() });
    await m.setDoc(m.doc(X.Cloud.db, "chessJoin", jc), { g: ref.id, n: name, k: kind, t: m.serverTimestamp() });
    await saveMine((n) => { n.g[ref.id] = name; });
    X.toast(name + " is ready. Share its join code."); play("pop"); return true;
  } catch (e) { console.warn("Off the Clock: new group", e.code || e.message); X.toast("Couldn't make that group. Try again."); return false; }
}
async function joinGroup(text) {
  const code = readCode(text), msg = (t) => { const e = $("#chJoinMsg"); if (e) e.textContent = t; else X.toast(t); };
  if (code.length !== 8) return msg("A join code has 8 letters and numbers, like K7QM 3XPD.");
  const m = X.Cloud.m; let j;
  try { j = await (m.getDocFromServer || m.getDoc)(m.doc(X.Cloud.db, "chessJoin", code)); } catch (e) { return msg("Couldn't look that up. Check your connection and try again."); }
  if (!j.exists()) return msg("No group has that code. Check it with whoever made the group.");
  const { g, n, k } = j.data();
  if (fam.mine.g[g] && fam.groups.has(g)) return msg("You're already in " + n + ".");
  if (!window.confirm("Join " + n + " (" + (k === "family" ? "family" : "club") + ")? Members see your nickname, " + cleanName() + ", and can challenge you to a game.")) return;
  try { await m.updateDoc(m.doc(X.Cloud.db, "chessGroups", g), { ["m." + me()]: cleanName() }); }
  catch (e) { return msg("You can't join " + n + " right now. Ask whoever made it."); }
  await saveMine((x) => { x.g[g] = n; }); const e = $("#chJoinIn"); if (e) e.value = "";
  X.toast("You joined " + n); play("pop");
}
async function groupAct(a, gid, uid) {
  const m = X.Cloud.m, grp = fam.groups.get(gid); if (!grp) return;
  const ref = m.doc(X.Cloud.db, "chessGroups", gid);
  try {
    if (a === "gplay") return challenge(grp, uid);
    if (a === "gcopy") {
      const url = location.origin + location.pathname + "#chess/join/" + grp.jc, text = "Join " + grp.n + " on Off the Clock chess";
      if (navigator.share) { try { await navigator.share({ title: "Chess", text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(url); X.toast("Join link copied. Code: " + showCode(grp.jc)); } catch (e) { window.prompt("Copy this link:", url); }
    } else if (a === "gopen") { await m.updateDoc(ref, { op: !grp.op }); X.toast(grp.op ? "Joining is closed. Members stay." : "Joining is open again."); }
    else if (a === "gcode") {
      const jc = makeCode();
      await m.updateDoc(ref, { jc }); await m.setDoc(m.doc(X.Cloud.db, "chessJoin", jc), { g: gid, n: grp.n, k: grp.k, t: m.serverTimestamp() });
      m.deleteDoc(m.doc(X.Cloud.db, "chessJoin", grp.jc)).catch(() => {}); X.toast("New code: " + showCode(jc) + ". The old one stops working.");
    } else if (a === "gkick") {
      if (!window.confirm("Remove " + grp.m[uid] + " from " + grp.n + "? They can't join again.")) return;
      await m.updateDoc(ref, { ["m." + uid]: m.deleteField(), ["bn." + uid]: grp.m[uid] }); X.toast(grp.m[uid] + " was removed.");
    } else if (a === "gleave") {
      if (!window.confirm("Leave " + grp.n + "?")) return;
      await m.updateDoc(ref, { ["m." + me()]: m.deleteField() }); await saveMine((n) => { delete n.g[gid]; }); X.toast("You left " + grp.n);
    } else if (a === "gdel") {
      if (!window.confirm("Delete " + grp.n + " for everyone? Games already played stay in each player's list.")) return;
      await m.deleteDoc(m.doc(X.Cloud.db, "chessJoin", grp.jc)).catch(() => {}); await m.deleteDoc(ref); await saveMine((n) => { delete n.g[gid]; }); X.toast(grp.n + " was deleted.");
    }
  } catch (e) { console.warn("Off the Clock: group", e.code || e.message); X.toast("That didn't go through. Try again."); }
}
async function challenge(grp, opp) {
  const m = X.Cloud.m, uid = me(), name = cleanName(), color = Math.random() < 0.5 ? "w" : "b", oppN = grp.m[opp];
  const ref = m.doc(m.collection(X.Cloud.db, "chessGames"));
  const g = { w: color === "w" ? uid : opp, wn: color === "w" ? name : oppN, b: color === "b" ? uid : opp, bn: color === "b" ? name : oppN, by: uid, tg: "", pv: "", gp: grp.id,
    st: "open", mv: {}, res: "", why: "", dr: "", mw: { k: -1, n: 0 }, mb: { k: -1, n: 0 }, t: m.serverTimestamp(), lt: m.serverTimestamp() };
  try { await m.setDoc(ref, g); X.toast("Challenge sent to " + oppN + ". You play " + (color === "w" ? "white" : "black") + "."); play("pop"); }
  catch (e) { console.warn("Off the Clock: challenge", e.code || e.message); X.toast("Couldn't send that challenge. Try again."); }
}

/* a kid gets a code for their parent */
async function makeLink() {
  const m = X.Cloud.m;
  for (let i = 0; i < 3; i++) {
    const c = makeCode();
    try { await m.setDoc(m.doc(X.Cloud.db, "chessLinks", c), { u: me(), n: cleanName(), tg: mine.tag ? mine.tag.id : "", t: m.serverTimestamp() }); fam.code = { c, until: Date.now() + LINK_MIN * 60000 }; renderFam(); return; }
    catch (e) { /* that code was just taken: try another */ }
  }
  X.toast("Couldn't make a code. Try again in a moment.");
}

// live updates redraw these sections: keep what was being typed, the radio picks and the keyboard focus
function keepUi(el, paint) {
  if (!el) return paint();
  const a = document.activeElement, inside = a && el.contains(a) && a !== el;
  const key = !inside ? "" : a.id ? "#" + a.id : ["ch", "kset", "kid", "u", "g"].map((k) => (a.dataset[k] ? `[data-${k}="${a.dataset[k]}"]` : "")).join("");
  const vals = [...el.querySelectorAll("input[id]:not([type=checkbox]):not([type=radio])")].map((i) => [i.id, i.value]);
  const picks = [...el.querySelectorAll("input[type=radio]:checked")].map((i) => [i.name, i.value]);
  paint();
  vals.forEach(([id, v]) => { const i = el.querySelector("#" + id); if (i && v) i.value = v; });
  picks.forEach(([n, v]) => { const i = el.querySelector(`input[name="${n}"][value="${v}"]`); if (i) i.checked = true; });
  if (key) { let n = null; try { n = el.querySelector(key); } catch (e) {} if (n) n.focus({ preventScroll: true }); }
}

/* the parent page */
function syncKids() {
  const m = X.Cloud.m, want = new Set(Object.keys(fam.mine.k));
  for (const [k, off] of fam.kOffs) if (!want.has(k)) { off(); fam.kOffs.delete(k); fam.kids.delete(k); }
  for (const kid of want) {
    if (fam.kOffs.has(kid)) continue;
    const st = { kid, doc: null, w: [], b: [], tag: null }, offs = [];
    fam.kids.set(kid, st);
    offs.push(m.onSnapshot(m.doc(X.Cloud.db, "chessKids", kid), (s) => {
      if (!s.exists() || !(me() in (s.data().ps || {}))) { st.doc = null; st.gone = true; render(); return; }
      st.doc = s.data(); st.gone = false;
      if (st.doc.tg && !st.tagOn) { st.tagOn = true; offs.push(m.onSnapshot(m.doc(X.Cloud.db, "chessTags", st.doc.tg), (t) => { st.tag = t.exists() ? t.data() : null; render(); }, () => {})); }
      render();
    }, () => { st.gone = true; render(); }));
    for (const side of ["w", "b"]) offs.push(m.onSnapshot(m.query(m.collection(X.Cloud.db, "chessGames"), m.where(side, "==", kid), m.limit(200)), (s) => {
      st[side] = s.docs.map((d) => ({ id: d.id, ...d.data(), lt: millis(d.data().lt) })); render();
    }, (e) => console.warn("Off the Clock: kid games", e.code || e.message)));
    fam.kOffs.set(kid, () => offs.forEach((f) => f()));
  }
}
async function linkKid(text, callMe) {
  const code = readCode(text), msg = (t) => { const e = $("#chLinkMsg"); if (e) e.textContent = t; };
  const pn = String(callMe || "").replace(/[<>&"\x00-\x1f]/g, "").trim().slice(0, 12) || "Parent";
  if (code.length !== 8) return msg("The code has 8 letters and numbers. Your child finds it under Parent or guardian on their chess page.");
  const m = X.Cloud.m; let l;
  try { l = await (m.getDocFromServer || m.getDoc)(m.doc(X.Cloud.db, "chessLinks", code)); } catch (e) { return msg("Couldn't look that up. Check your connection and try again."); }
  if (!l.exists() || millis(l.data().t) < Date.now() - LINK_MIN * 60000) return msg("That code didn't work. Codes last " + LINK_MIN + " minutes, so ask your child for a new one.");
  const d = l.data();
  if (d.u === me()) return msg("That's a code from this account. Sign in with your own account to link.");
  const ref = m.doc(X.Cloud.db, "chessKids", d.u);
  try { await m.setDoc(ref, { ps: { [me()]: pn }, kn: d.n, tg: d.tg, ap: true, ms: true, ok: {}, bk: {}, c: code, t: m.serverTimestamp() }); }
  catch (e) {
    // already linked to another parent: join as the second one
    try { await m.updateDoc(ref, { ["ps." + me()]: pn, c: code, t: m.serverTimestamp() }); }
    catch (e2) { console.warn("Off the Clock: link", e2.code || e2.message); return msg("Couldn't link with that code. Ask your child for a new one."); }
  }
  await saveMine((n) => { n.k[d.u] = d.n; }); const e = $("#chLinkIn"); if (e) e.value = "";
  X.toast("Linked to " + d.n + ". New opponents now need your OK."); play("pop"); syncKids(); render();
}
async function kidAct(a, kid, opp, val) {
  const m = X.Cloud.m, st = fam.kids.get(kid); if (!st || !st.doc) return;
  const ref = m.doc(X.Cloud.db, "chessKids", kid), d = st.doc, t = m.serverTimestamp();
  try {
    if (a === "kok") { const ok = { ...d.ok, [opp]: val }, bk = { ...d.bk }; delete bk[opp]; await m.updateDoc(ref, { ok, bk, t }); X.toast(st.doc.kn + " can play " + val); }
    else if (a === "kno") { const bk = { ...d.bk, [opp]: val }, ok = { ...d.ok }; delete ok[opp]; await m.updateDoc(ref, { ok, bk, t }); X.toast("OK. " + st.doc.kn + " won't play " + val); }
    else if (a === "kundo") { const ok = { ...d.ok }, bk = { ...d.bk }; delete ok[opp]; delete bk[opp]; await m.updateDoc(ref, { ok, bk, t }); }
    else if (a === "kap") await m.updateDoc(ref, { ap: val, t });
    else if (a === "kms") await m.updateDoc(ref, { ms: val, t });
    else if (a === "ktag") {
      const was = st.tag; st.tag = { ...st.tag, ok: val };   // shown at once; put back if it doesn't go through
      try { await m.updateDoc(m.doc(X.Cloud.db, "chessTags", d.tg), { ok: val, t }); } catch (e) { st.tag = was; throw e; }
      render();
    }
    else if (a === "kunlink") {
      const others = Object.keys(d.ps).filter((u) => u !== me());
      if (!window.confirm("Unlink " + d.kn + "? " + (others.length ? "Their other parent stays linked." : "Your controls end, and " + d.kn + " can change their own settings again."))) return;
      if (others.length) await m.updateDoc(ref, { ps: Object.fromEntries(others.map((u) => [u, d.ps[u]])), t }); else await m.deleteDoc(ref);
      await saveMine((n) => { delete n.k[kid]; }); X.toast(d.kn + " was unlinked.");
    }
  } catch (e) { console.warn("Off the Clock: parent", e.code || e.message); X.toast("That didn't go through. Try again."); render(); }
}

function renderParent() { keepUi(X.root, paintParent); }
function paintParent() {
  const kids = Object.keys(fam.mine.k);
  const res = (g, kid) => { const c = g.w === kid ? "w" : "b";
    if (g.st === "done") return g.res === "d" ? "a draw" : g.res === c ? "won" : "lost";
    return { open: "invited", play: "playing", declined: "said not now", cancelled: "cancelled" }[g.st] || g.st; };
  const day = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const card = (kid) => {
    const st = fam.kids.get(kid);
    if (!st || (!st.doc && !st.gone)) return `<section class="ch-mode ch-kid"><h2>${esc(fam.mine.k[kid])}</h2><p class="note">Loading…</p></section>`;
    if (st.gone) return `<section class="ch-mode ch-kid"><h2>${esc(fam.mine.k[kid])}</h2><p class="note">You're no longer linked to this account.</p><button type="button" class="btn ch-sm" data-ch="kforget" data-kid="${kid}">Remove from this page</button></section>`;
    const d = st.doc, games = [...new Map([...st.w, ...st.b].map((g) => [g.id, g])).values()].sort((a, b) => b.lt - a.lt);
    const oppOf = (g) => (g.w === kid ? [g.b, g.bn] : [g.w, g.wn]);
    const waiting = new Map(); if (d.ap) for (const g of games) { const [u, n] = oppOf(g); if (u && (g.st === "open" || g.st === "play") && !d.ok[u] && !d.bk[u]) waiting.set(u, n); }
    const chip = (u, n, undo) => `<li><span>${esc(n)}</span><button type="button" class="btn ch-sm" data-ch="kundo" data-kid="${kid}" data-u="${u}" aria-label="${undo} ${esc(n)}">${undo}</button></li>`;
    const others = Object.entries(d.ps).filter(([u]) => u !== me()).map(([, n]) => n);
    return `<section class="ch-mode ch-kid" aria-labelledby="chKid-${kid}">
      <h2 id="chKid-${kid}">${esc(d.kn)}</h2>
      <p class="note">Linked. ${esc(d.kn)} sees you as <b>${esc(d.ps[me()])}</b>${others.length ? ", and also " + esc(others.join(", ")) : ""}.</p>
      <fieldset class="ch-set"><legend>Settings</legend>
        ${d.tg ? `<label class="chk"><input type="checkbox" data-kset="ktag" data-kid="${kid}" ${st.tag && st.tag.ok ? "checked" : ""} ${st.tag ? "" : "disabled"}> Friends can invite ${esc(d.kn)} by tag (${esc(tagText(d.tg))})</label>` : ""}
        <label class="chk"><input type="checkbox" data-kset="kap" data-kid="${kid}" ${d.ap ? "checked" : ""}> New opponents need my OK before a game starts</label>
        <label class="chk"><input type="checkbox" data-kset="kms" data-kid="${kid}" ${d.ms ? "checked" : ""}> Preset messages in games (like "Good luck!")</label>
      </fieldset>
      ${waiting.size ? `<h3 class="ch-h3">Waiting for your OK</h3><ul class="ch-list">${[...waiting].map(([u, n]) => `<li><span><b>${esc(n)}</b> wants to play</span><span class="ch-row"><button type="button" class="btn primary ch-sm" data-ch="kok" data-kid="${kid}" data-u="${u}" data-n="${esc(n)}">OK</button><button type="button" class="btn ch-sm" data-ch="kno" data-kid="${kid}" data-u="${u}" data-n="${esc(n)}">Say no</button></span></li>`).join("")}</ul>` : ""}
      ${Object.keys(d.ok).length ? `<h3 class="ch-h3">OK to play</h3><ul class="ch-chips">${Object.entries(d.ok).map(([u, n]) => chip(u, n, "Remove")).join("")}</ul>` : ""}
      ${Object.keys(d.bk).length ? `<h3 class="ch-h3">You said no</h3><ul class="ch-chips">${Object.entries(d.bk).map(([u, n]) => chip(u, n, "Undo")).join("")}</ul>` : ""}
      <h3 class="ch-h3">Recent games</h3>
      ${games.length ? `<ul class="ch-list">${games.slice(0, 15).map((g) => `<li><span>vs <b>${esc(oppOf(g)[1] || "someone with a link")}</b> &middot; ${res(g, kid)} &middot; ${day(g.lt)}</span></li>`).join("")}</ul>` : `<p class="note">No games yet.</p>`}
      <button type="button" class="btn ch-sm" data-ch="kunlink" data-kid="${kid}">Unlink ${esc(d.kn)}</button>
    </section>`;
  };
  X.root.innerHTML = `
    <div class="card ch-home ch-parent">
      <div class="ch-top"><button type="button" class="backbtn" data-ch="home">&larr; Chess</button></div>
      <h2 id="chTitle" class="ch-title">Parent page</h2>
      <p class="note ch-lede">See who your child plays and who won, and choose who can play them. Chat in games is only a fixed list of friendly messages, never typing.</p>
      ${online() ? `
      <form class="ch-mode" data-ch-form="link" novalidate>
        <h2>Link a child</h2>
        <p class="note">On your child's device, open Chess and choose <b>Get a code for my parent</b>. Then enter the code here, signed in as yourself.</p>
        <label class="fld" for="chLinkIn">Your child's code</label>
        <input id="chLinkIn" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QM 3XPD" maxlength="12" aria-describedby="chLinkMsg">
        <label class="fld" for="chCallMe">What your child calls you</label>
        <input id="chCallMe" autocomplete="off" maxlength="12" placeholder="Mum, Dad, Grandma…">
        <button type="submit" class="btn primary">Link</button>
        <p class="saved" id="chLinkMsg" role="status"></p>
      </form>
      <div class="ch-kids">${kids.map(card).join("")}</div>` : `
      <p class="note">Sign in with your own account to link to your child's.</p><button type="button" class="btn primary" data-ch="signin">Sign in</button>`}
    </div>`;
}

/* the Family and clubs and Parent or guardian sections on the chess page */
function renderFam() { keepUi($("#chFam"), paintFam); }
function paintFam() {
  // a linked parent holds the tag switch
  const sw = $("#chTagOk"), lock = $("#chTagLock");
  if (sw) { sw.disabled = !!fam.kid; if (fam.kid && mine.tag) sw.checked = !!mine.tag.ok; } if (lock) lock.hidden = !fam.kid;
  const el = $("#chFam"); if (!el) return;
  if (!online()) { el.innerHTML = ""; return; }
  const k = fam.kid, kids = Object.keys(fam.mine.k).length;
  const grp = (g) => {
    const mineG = g.o === me(), rows = table(g);
    return `<div class="ch-grp" aria-labelledby="chG-${g.id}">
      <h3 class="ch-h3" id="chG-${g.id}">${esc(g.n)} <span class="note">${g.k === "family" ? "Family" : "Club"} &middot; ${rows.length} member${rows.length === 1 ? "" : "s"}</span></h3>
      <table class="ch-table"><caption class="sr">${esc(g.n)}: games and wins this month</caption>
        <thead><tr><th scope="col">Player</th><th scope="col">Games</th><th scope="col">Wins</th><th scope="col"><span class="sr">Actions</span></th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr><th scope="row">${i === 0 && r.wins ? '<span aria-hidden="true">🏆 </span>' : ""}${esc(r.n)}${r.u === me() ? " (you)" : ""}</th><td>${r.games}</td><td>${r.wins}</td><td class="ch-row">${r.u === me() ? "" : `<button type="button" class="btn ch-sm primary" data-ch="gplay" data-g="${g.id}" data-u="${r.u}" aria-label="Challenge ${esc(r.n)}">Play</button>${mineG ? `<button type="button" class="btn ch-sm" data-ch="gkick" data-g="${g.id}" data-u="${r.u}" aria-label="Remove ${esc(r.n)}">Remove</button>` : ""}`}</td></tr>`).join("")}</tbody></table>
      <p class="note ch-month">Wins this month, from games played inside the group.</p>
      ${mineG ? `<div class="ch-row"><span class="note">Join code</span> <b class="ch-tagid">${esc(showCode(g.jc))}</b>${g.op ? "" : ' <span class="note">(joining is closed)</span>'}</div>
        <div class="ch-row"><button type="button" class="btn ch-sm" data-ch="gcopy" data-g="${g.id}">Share join link</button><button type="button" class="btn ch-sm" data-ch="gopen" data-g="${g.id}">${g.op ? "Close joining" : "Open joining"}</button><button type="button" class="btn ch-sm" data-ch="gcode" data-g="${g.id}">New code</button><button type="button" class="btn ch-sm" data-ch="gdel" data-g="${g.id}">Delete group</button></div>`
        : `<button type="button" class="btn ch-sm" data-ch="gleave" data-g="${g.id}">Leave group</button>`}
    </div>`;
  };
  const groups = [...fam.groups.values()].sort((a, b) => a.n.localeCompare(b.n));
  el.innerHTML = `
    <section class="ch-mode ch-wide" aria-labelledby="chGrpH">
      <h2 id="chGrpH">Family and clubs</h2>
      <p class="note">A group for your family or chess club. Members challenge each other with one tap and see who won the most games this month.</p>
      ${groups.map(grp).join("")}
      <div class="ch-grpforms">
        <form data-ch-form="mkgrp" novalidate>
          <label class="fld" for="chGrpName">Make a group</label>
          <div class="ch-row"><input id="chGrpName" maxlength="24" autocomplete="off" placeholder="The Rivera family">
          <span class="ch-colors" role="radiogroup" aria-label="Kind of group"><label><input type="radio" name="chGrpK" value="family" checked> Family</label><label><input type="radio" name="chGrpK" value="club"> Club</label></span>
          <button type="submit" class="btn">Make it</button></div>
        </form>
        <form data-ch-form="join" novalidate>
          <label class="fld" for="chJoinIn">Join with a code</label>
          <div class="ch-row"><input id="chJoinIn" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QM 3XPD" maxlength="12" aria-describedby="chJoinMsg"><button type="submit" class="btn">Join</button></div>
          <p class="saved" id="chJoinMsg" role="status"></p>
        </form>
      </div>
    </section>
    <section class="ch-mode ch-wide" aria-labelledby="chParH">
      <h2 id="chParH">Parent or guardian</h2>
      ${k ? `<p class="note">Linked to <b>${esc(Object.values(k.ps).join(" and "))}</b>. They can see who you play and who won, and they choose:</p>
        <ul class="ch-rules">
          <li>Invites by tag: <b>${mine.tag && mine.tag.ok ? "on" : "off"}</b></li>
          <li>New opponents: <b>${k.ap ? "need their OK before the game starts" : "no OK needed"}</b></li>
          <li>Messages in games: <b>${k.ms ? "on" : "off"}</b></li>
        </ul>`
      : fam.code && fam.code.until > Date.now() ? `<p>Your code: <b class="ch-tagid">${esc(showCode(fam.code.c))}</b></p>
        <p class="note">Your parent enters it on their own device, on the parent page. It works for ${LINK_MIN} minutes. Only give it to your parent or guardian.</p>`
      : `<p class="note">A parent can link to your account to see your games and choose who can play you. Only give the code to your parent or guardian.</p>
        <button type="button" class="btn" data-ch="mklink">Get a code for my parent</button>`}
      <p class="note">${kids ? `You're linked to ${kids} child${kids === 1 ? "" : "ren"}. ` : "Are you the parent? "}<a href="#chess/parent" data-ch="parent">Open the parent page</a></p>
    </section>`;
}

/* ---------------------------------------------------------------- events */
async function onClick(e) {
  const sq = e.target.closest(".ch-sq");
  if (sq) { tapSquare(Number(sq.dataset.sq)); return; }
  const b = e.target.closest("[data-ch]"); if (!b) return;
  const a = b.dataset.ch, id = b.dataset.id, m = X.Cloud.m;
  if (a === "signin") X.signIn(() => show(""));
  else if (a === "local") startLocal("local");
  else if (a === "lesson") startLesson(Number(b.dataset.k));
  else if (a === "nextlesson") startLesson(G.L + 1);
  else if (a === "relesson") startLesson(G.L);
  else if (a === "showme") showMe();
  else if (a === "hint") hint();
  else if (a === "coach") { LS.set("otc-chess-coach", !coachOn()); G.hint = null; G.hintMsg = ""; render(); X.toast(coachOn() ? "Learning mode is on" : "Learning mode is off"); }
  else if (a === "rethink") { const sq = G.warn.m.from; G.warn = null; G.sel = sq; G.focus = sq; render(); focusBoard(); }
  else if (a === "anyway") doMove(G.warn.m);
  else if (a === "bot") startLocal("bot", b.dataset.lv);
  else if (a === "resume") { const l = LS.get("otc-chess-local", null); if (l) startLocal(l.mode, l.level, l); }
  else if (a === "link") createOnline("");
  else if (a === "copytag") { try { await navigator.clipboard.writeText(tagText(mine.tag.id)); X.toast("Tag copied: " + tagText(mine.tag.id)); } catch (err) { X.toast("Your tag is " + tagText(mine.tag.id)); } }
  else if (a === "share") share(id);
  else if (a === "open") follow(id);
  else if (a === "accept") { if (await updateRef(id, { st: "play" })) follow(id); }
  else if (a === "decline") updateRef(id, { st: "declined" });
  else if (a === "cancel") updateRef(id, { st: "cancelled" });
  else if (a === "home") { if (G && G.off) G.off(); G = null; screen = "home"; X.setHash("chess"); render(); if (online()) { await ensureTag(); render(); } focusFirst("#chTitle"); }
  else if (a === "flip") { G.flip = !G.flip; render(); }
  else if (a === "undo") { const n = G.mode === "bot" ? (G.r.state.turn === G.me ? 2 : 1) : 1; G.moves = G.moves.slice(0, Math.max(0, G.moves.length - n)); G.sel = -1; G.hint = null; G.hintMsg = ""; G.warn = null; refresh(); render(); play("sweep"); }
  else if (a === "promo") { const p = G.promo; tryMove(allowed(G.r.state).find((x) => x.from === p.from && x.to === p.to && x.promo === b.dataset.k)); }
  else if (a === "resign") {
    if (!window.confirm("Resign this game?")) return;
    if (G.mode === "online") update({ st: "done", res: G.me === "w" ? "b" : "w", why: "resign", dr: "" });
    else { const loser = G.mode === "local" ? G.r.state.turn : G.me; G.resigned = { res: loser === "w" ? "b" : "w", why: "resign" }; LS.set("otc-chess-local", null); render(); }
  }
  else if (a === "draw") { if (await update({ dr: G.me })) X.toast("Draw offered"); }
  else if (a === "drawno") update({ dr: "" });
  else if (a === "drawyes") update({ st: "done", res: "d", why: "agreed", dr: "" });
  else if (a === "say") {
    const k = Number(b.dataset.k), side = G.me === "w" ? "mw" : "mb", cur = G.doc[side] || { k: -1, n: 0 };
    if (G.lastSay && Date.now() - G.lastSay < 1500) return;   // a gentle limit, so nobody gets flooded
    G.lastSay = Date.now();
    if (await update({ [side]: { k, n: cur.n + 1 } }, "Messages are off in this game.")) X.toast("Sent: " + SAYINGS[k]);
  }
  else if (a === "rematch") rematch();
  else if (a === "mklink") makeLink();
  else if (/^g(play|copy|open|code|kick|leave|del)$/.test(a)) groupAct(a, b.dataset.g, b.dataset.u);
  else if (a === "kok" || a === "kno" || a === "kundo") kidAct(a, b.dataset.kid, b.dataset.u, b.dataset.n || "");
  else if (a === "kunlink") kidAct(a, b.dataset.kid);
  else if (a === "kforget") saveMine((n) => { delete n.k[b.dataset.kid]; }).then(() => { syncKids(); render(); });
  else if (a === "again") startLocal(G.mode, G.level);
}
async function updateRef(id, d) {
  const m = X.Cloud.m;
  try { await m.updateDoc(m.doc(X.Cloud.db, "chessGames", id), { ...d, lt: m.serverTimestamp() }); return true; }
  catch (e) { console.warn("Off the Clock: chess", e.code || e.message); X.toast("That didn't go through. Try again."); return false; }
}

async function onChange(e) {
  if (e.target.id === "chCoach") { LS.set("otc-chess-coach", e.target.checked); return; }
  if (e.target.dataset && e.target.dataset.kset) { kidAct(e.target.dataset.kset, e.target.dataset.kid, null, e.target.checked); return; }
  if (e.target.id !== "chTagOk" || !mine.tag) return;
  const m = X.Cloud.m, ok = e.target.checked;
  try { await m.updateDoc(m.doc(X.Cloud.db, "chessTags", mine.tag.id), { ok, t: m.serverTimestamp() }); mine.tag.ok = ok; X.toast(ok ? "Friends can invite you with your tag" : "Invites by tag are off. Links still work."); }
  catch (err) { e.target.checked = !ok; X.toast("Couldn't change that. Try again."); }
}

function onKey(e) {
  const sq = e.target.closest && e.target.closest(".ch-sq"); if (!sq || !G) return;
  const at = Number(sq.dataset.sq), sign = G.flip ? -1 : 1;
  const d = { ArrowLeft: -1 * sign, ArrowRight: 1 * sign, ArrowUp: 8 * sign, ArrowDown: -8 * sign }[e.key];
  if (d == null) { if (e.key === "Escape" && G.sel >= 0) { G.sel = -1; render(); focusBoard(); } return; }
  e.preventDefault();
  const to = at + d;
  if (to < 0 || to > 63 || (Math.abs(d) === 1 && (to >> 3) !== (at >> 3))) return;
  G.focus = to;
  X.root.querySelectorAll(".ch-sq").forEach((b) => { b.tabIndex = Number(b.dataset.sq) === to ? 0 : -1; });
  focusBoard();
}
document.addEventListener("submit", (e) => {
  const f = X && e.target.matches && e.target.dataset.chForm; if (!f) return;
  e.preventDefault();
  if (f === "tag") createOnline($("#chTagIn").value);
  else if (f === "join") joinGroup($("#chJoinIn").value);
  else if (f === "link") linkKid($("#chLinkIn").value, $("#chCallMe").value);
  else if (f === "mkgrp") {
    const n = $("#chGrpName").value.replace(/[<>&"\x00-\x1f]/g, "").trim().slice(0, 24), k = (X.root.querySelector("input[name=chGrpK]:checked") || {}).value || "family";
    if (!n) { X.toast("Give the group a name first."); $("#chGrpName").focus(); return; }
    makeGroup(n, k).then((ok) => { if (ok) { const el = $("#chGrpName"); if (el) el.value = ""; } });
  }
});

const CSS = `
#chess .ch-title{font:600 30px var(--display, var(--body));margin:2px 0 4px}
#chess .ch-learn{border:1px solid color-mix(in srgb,var(--accent) 45%,var(--line));border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;align-items:flex-start;background:color-mix(in srgb,var(--accent) 7%,var(--surface))}
#chess .ch-learn h2{font:600 18px var(--body);margin:0}
#chess .ch-learn .note{margin:4px 0 8px}
#chess .ch-lessons{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
#chess .ch-lessons .ch-chip span{font-variant-numeric:tabular-nums;color:var(--muted);margin-right:2px}
#chess .ch-lessons .ch-chip.done{border-color:var(--accent)}
#chess .ch-lessons .ch-chip.done span{color:var(--accent)}
#chess .ch-lessontext{font:500 16px/1.45 var(--body);text-align:left;max-width:576px;margin:8px auto 0}
#chess .ch-coach{display:flex;gap:10px;align-items:flex-start;max-width:576px;margin:4px auto 0;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,var(--accent) 10%,var(--surface));font:500 15px/1.4 var(--body)}
#chess .ch-coach-i{flex:none;width:22px;height:22px;border-radius:50%;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;font:700 13px var(--body)}
#chess .ch-warnbox{border-color:#c0392b;background:color-mix(in srgb,#c0392b 8%,var(--surface));max-width:576px;margin:0 auto}
#chess .ch-sq.star::after{content:"\\2605";position:absolute;font-size:min(6vw,30px);color:#d49b00;text-shadow:0 1px 0 rgba(0,0,0,.25);pointer-events:none}
#chess .ch-sq.star.dot::after{width:auto;height:auto;background:none;border-radius:0}
#chess .ch-sq.risk.dot::after{background:rgba(192,57,43,.6)}
#chess .ch-sq.risk.cap::after{box-shadow:inset 0 0 0 4px rgba(192,57,43,.7)}
#chess .ch-sq.hint{box-shadow:inset 0 0 0 4px #1a7f5a}
#chess .ch-lede{font-size:15px;margin:0 0 6px}
#chess .ch-modes{display:grid;gap:12px;margin-top:8px}
@media (min-width:700px){#chess .ch-modes{grid-template-columns:1fr 1fr}#chess .ch-modes .ch-mode:first-child{grid-row:span 2}}
#chess .ch-mode{border:1px solid var(--line);border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;align-items:flex-start;background:var(--surface)}
#chess .ch-mode h2,#chess .ch-h{font:600 18px var(--body);margin:0}
#chess .ch-h{margin:18px 0 8px}
#chess .ch-mode .note{margin:0}
#chess .ch-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#chess .btn.ch-sm{min-height:40px;padding:8px 14px}
#chess .ch-tag{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#chess .ch-tagid{font:700 17px var(--mono, monospace);letter-spacing:.04em}
#chess .ch-colors{border:0;padding:0;margin:0;display:flex;gap:14px;flex-wrap:wrap;align-items:center}
#chess .ch-colors legend{font-weight:600;margin-bottom:4px;float:left;margin-right:6px}
#chess .ch-colors label{display:inline-flex;align-items:center;gap:6px;min-height:32px}
#chess .ch-fam{display:grid;gap:12px;margin-top:14px}
#chess .ch-grp{border-top:1px solid var(--line);padding-top:12px;width:100%;display:flex;flex-direction:column;gap:8px}
#chess .ch-h3{font:600 16px var(--body);margin:6px 0 0}
#chess .ch-h3 .note{font-weight:400;font-size:14px;margin-left:6px}
#chess .ch-table{width:100%;border-collapse:collapse;font-size:15px}
#chess .ch-table th,#chess .ch-table td{text-align:left;padding:6px 6px;border-bottom:1px solid var(--line)}
#chess .ch-table thead th{font-size:13px;color:var(--muted);font-weight:600}
#chess .ch-table td:nth-child(2),#chess .ch-table td:nth-child(3){font-variant-numeric:tabular-nums;width:3.5em}
#chess .ch-table td.ch-row{justify-content:flex-end;gap:6px}
#chess .ch-month{font-size:13px}
#chess .ch-grpforms{display:grid;gap:12px;width:100%;border-top:1px solid var(--line);padding-top:12px}
@media (min-width:700px){#chess .ch-grpforms{grid-template-columns:1fr 1fr}}
#chess .ch-grpforms input[type=text],#chess .ch-grpforms input:not([type]){flex:1 1 160px;min-width:0}
#chess .ch-rules{margin:0;padding-left:20px;display:grid;gap:4px}
#chess .ch-set{border:0;padding:0;margin:0;display:grid;gap:6px}
#chess .ch-set legend{font-weight:600;margin-bottom:4px}
#chess .ch-chips{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
#chess .ch-chips li{display:flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:999px;padding:2px 4px 2px 12px}
#chess .ch-kids{display:grid;gap:12px;margin-top:12px}
#chess .ch-parent form.ch-mode input{width:100%;max-width:320px}
#chess .ch-colors input,#chess .ch-ok input{width:18px;height:18px;accent-color:var(--accent)}
#chess .ch-byTag{width:100%}
#chess .ch-fam input:not([type=radio]),#chess .ch-parent input:not([type=checkbox]){font:500 16px var(--body);padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);min-height:44px}
#chess #chJoinIn,#chess #chLinkIn{font-family:var(--mono, monospace);text-transform:uppercase;width:14ch}
#chess .ch-byTag input{font:600 16px var(--mono, monospace);text-transform:uppercase;padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);min-height:44px;width:14ch;max-width:100%}
#chess .ch-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
#chess .ch-list li{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--surface)}
#chess .ch-resume{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0}
#chess .ch-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#chess .ch-h1{font:600 20px var(--body);margin:0}
#chess .btn[aria-pressed="true"]{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,var(--surface))}
#chess .ch-player{display:flex;align-items:center;gap:8px;min-height:34px;padding:4px 8px;border-radius:10px;position:relative;flex-wrap:wrap}
#chess .ch-player.on{background:color-mix(in srgb,var(--accent) 14%,transparent)}
#chess .ch-dot{width:14px;height:14px;border-radius:50%;border:1.5px solid var(--ink)}
#chess .ch-dot.w{background:#fff}#chess .ch-dot.b{background:#222}
#chess .ch-taken{font-size:18px;line-height:1;letter-spacing:-2px;margin-left:auto}
#chess .ch-bubble{background:var(--accent);color:var(--accent-ink);border-radius:14px;padding:4px 10px;font:600 13px var(--body);animation:chPop .25s ease-out}
@keyframes chPop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
#chess .ch-boardwrap{width:min(100%, 576px);margin:0 auto;display:grid;grid-template-columns:16px 1fr;column-gap:2px}
#chess .ch-ranks{display:grid;grid-template-rows:repeat(8,1fr);align-items:center;text-align:center;font:600 12px var(--body);color:var(--muted)}
#chess .ch-board{display:grid;grid-template-rows:repeat(8,1fr);aspect-ratio:1;border-radius:10px;overflow:hidden;border:2px solid color-mix(in srgb,var(--ink) 35%,transparent);touch-action:manipulation}
#chess .ch-r{display:grid;grid-template-columns:repeat(8,1fr)}
#chess .ch-sq{appearance:none;border:0;margin:0;padding:0;position:relative;display:grid;place-items:center;cursor:pointer;aspect-ratio:1;min-width:0}
#chess .ch-sq.lt{background:#efe3c8}#chess .ch-sq.dk{background:#8aa58f}
#chess .ch-sq.last.lt{background:#f2dd8a}#chess .ch-sq.last.dk{background:#b9b866}
#chess .ch-sq.sel{box-shadow:inset 0 0 0 4px var(--accent)}
#chess .ch-sq.chk{background:radial-gradient(circle,#ff6b5b 0 40%,transparent 72%) , #e7a59a}
#chess .ch-sq.dot::after{content:"";width:28%;height:28%;border-radius:50%;background:rgba(20,40,30,.38)}
#chess .ch-sq.cap::after{content:"";position:absolute;inset:6%;border-radius:50%;box-shadow:inset 0 0 0 4px rgba(20,40,30,.4)}
#chess .ch-sq:focus-visible{outline:3px solid #1a5cff;outline-offset:-3px;z-index:1}
#chess .ch-pc::before{content:attr(data-g)}
#chess .ch-pc{font-size:min(9.4vw, 52px);line-height:1;font-family:"Segoe UI Symbol","Noto Sans Symbols 2","DejaVu Sans","Apple Symbols",sans-serif;font-variant-emoji:text;pointer-events:none;user-select:none}
#chess .ch-pc.w{color:#fff;-webkit-text-stroke:1.4px #2a2a2a;paint-order:stroke fill;text-shadow:0 1px 1px rgba(0,0,0,.35)}
#chess .ch-pc.b{color:#1d1d1d;-webkit-text-stroke:.6px #000;text-shadow:0 1px 0 rgba(255,255,255,.25)}
#chess .ch-taken .ch-pc,#chess .ch-taken{font-family:"Segoe UI Symbol","Noto Sans Symbols 2","DejaVu Sans",sans-serif}
#chess .ch-taken.w{color:#fff;-webkit-text-stroke:.8px #333;paint-order:stroke fill}#chess .ch-taken.b{color:#222}
#chess .ch-files{grid-column:2;display:grid;grid-template-columns:repeat(8,1fr);text-align:center;font:600 12px var(--body);color:var(--muted);margin-top:2px}
#chess .ch-status{font:600 16px var(--body);margin:6px 0 0;text-align:center}
#chess .ch-warn{text-align:center;color:var(--danger)}
#chess .ch-ctl,#chess .ch-promo,#chess .ch-offer{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center}
#chess .ch-promo .ch-pc{font-size:26px}
#chess .ch-offer{border:1px solid var(--accent);border-radius:12px;padding:8px 12px}
#chess .ch-say{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center}
@media (max-width:600px){#chess .ch-say{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;padding:2px 2px 6px;scrollbar-width:thin;-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 24px),transparent)}#chess .ch-chip{flex:none}#chess .ch-say .note{flex:none}}
#chess .ch-chip{appearance:none;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:6px 12px;min-height:34px;font:600 13px var(--body);cursor:pointer}
#chess .ch-chip:hover{border-color:var(--accent)}
#chess .ch-moves ol{columns:2;font:500 14px var(--mono, monospace);padding-left:0;list-style:none}
#chess .ch-moves .n{color:var(--muted)}
#chess .ch-moves summary{cursor:pointer;font-weight:600;min-height:32px;display:flex;align-items:center}
`;
