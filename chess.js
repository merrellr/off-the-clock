// Chess for Off the Clock (games.productadvisory.co/#chess), loaded the first time someone opens it.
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

let X = null;            // what the page gives us: { root, Cloud, myName, toast, say, Sound, signIn, setHash }
let screen = "home";     // home | board
let G = null;            // the game on the board
let mine = { tag: null, list: [], offs: [], watching: false, seen: new Set() };

const $ = (s, el = X.root) => el.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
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
  if (sub && sub !== "new") { await openOnline(sub); return; }
  if (G && G.mode !== "online" && screen === "board") { render(); return; }
  screen = "home"; G = null; render();
  if (await X.Cloud.init() && online()) { await ensureTag(); watch(); render(); }
}

// signed in: keep an eye on invites and your games, even while you play something else
export async function watch() {
  if (!online() || mine.watching === me()) return;
  stopWatch(); mine.watching = me();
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
export function stopWatch() { mine.offs.forEach((f) => f()); mine.offs = []; mine.watching = false; mine.ready = false; }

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
  const signed = online(), t = mine.tag, local = LS.get("otc-chess-local", null);
  X.root.innerHTML = `
    <div class="card ch-home">
      <div class="eyebrow">Off the Clock &middot; New</div>
      <h1 id="chTitle">Chess</h1>
      <p class="note ch-lede">Play a friend online, someone next to you, or a friendly computer. Online, you can only send cheerful preset messages, never typed ones.</p>
      ${local ? `<p class="ch-resume"><button type="button" class="btn primary" data-ch="resume">Carry on your game</button> <span class="note">${local.mode === "bot" ? "against the computer" : "on this device"}, ${local.moves.length} moves in</span></p>` : ""}
      <div class="ch-modes">
        <section class="ch-mode" aria-labelledby="chOn">
          <h2 id="chOn">Play a friend online</h2>
          ${signed ? `
            <p class="note">Send an invite link, or type your friend's tag. Your tag is how friends find you. Friends see your nickname, <b>${esc(cleanName())}</b>, so use a made up one rather than your real name.</p>
            <div class="ch-tag"><span class="note">Your tag</span> <b class="ch-tagid">${t ? esc(t.id) : "…"}</b>
              ${t ? `<button type="button" class="btn ch-sm" data-ch="copytag">Copy</button>` : ""}</div>
            ${t ? `<label class="chk ch-ok"><input type="checkbox" id="chTagOk" ${t.ok ? "checked" : ""}> Friends can invite me with my tag</label>` : ""}
            <fieldset class="ch-colors"><legend>You play</legend>
              ${[["w", "White"], ["b", "Black"], ["r", "Either"]].map(([v, l], i) => `<label><input type="radio" name="chCol" value="${v}" ${i === 2 ? "checked" : ""}> ${l}</label>`).join("")}
            </fieldset>
            <button type="button" class="btn primary" data-ch="link">Make an invite link</button>
            <form class="ch-byTag" data-ch-form="tag" novalidate>
              <label class="fld" for="chTagIn">Or invite by tag</label>
              <div class="ch-row"><input id="chTagIn" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="QUICK-FOX-07" maxlength="20" aria-describedby="chTagMsg">
                <button type="submit" class="btn">Invite</button></div>
              <p class="saved" id="chTagMsg" role="status"></p>
            </form>` : `
            <p class="note">Sign in to invite friends and play them on their own phone or computer.</p>
            <button type="button" class="btn primary" data-ch="signin">Sign in to play online</button>`}
        </section>
        <section class="ch-mode" aria-labelledby="chHere">
          <h2 id="chHere">Play on this device</h2>
          <p class="note">Two players take turns on one screen.</p>
          <button type="button" class="btn" data-ch="local">Start a game here</button>
        </section>
        <section class="ch-mode" aria-labelledby="chBot">
          <h2 id="chBot">Practice with the computer</h2>
          <p class="note">A friendly opponent that makes mistakes too.</p>
          <div class="ch-row">${LEVELS.map(([v, l]) => `<button type="button" class="btn" data-ch="bot" data-lv="${v}">${l}</button>`).join("")}</div>
        </section>
      </div>
      <div id="chGames"></div>
    </div>`;
  renderGames();
}

function renderGames() {
  const el = $("#chGames"); if (!el) return;
  if (!online() || !mine.list.length) { el.innerHTML = ""; return; }
  const uid = me(), rows = mine.list.filter((g) => g.st !== "cancelled" && g.st !== "declined").slice(0, 20);
  const line = (g) => {
    const opp = oppName(g), n = movesOf(g.mv).length;
    if (g.st === "open" && g.by !== uid) return `<li><span><b>${esc(opp)}</b> invited you to play</span><span class="ch-row"><button type="button" class="btn primary ch-sm" data-ch="accept" data-id="${g.id}">Play</button><button type="button" class="btn ch-sm" data-ch="decline" data-id="${g.id}">Not now</button></span></li>`;
    if (g.st === "open") return `<li><span>Waiting for <b>${esc(g.tg || g.pv ? opp : "whoever opens your link")}</b></span><span class="ch-row">${!g.tg && !g.pv ? `<button type="button" class="btn ch-sm" data-ch="share" data-id="${g.id}">Share link</button>` : ""}<button type="button" class="btn ch-sm" data-ch="cancel" data-id="${g.id}">Cancel</button></span></li>`;
    const turn = g.st === "play" ? (turnUid(g) === uid ? "<b>your move</b>" : "their move") : g.res === "d" ? "a draw" : g.res === myColor(g) ? "you won" : "they won";
    return `<li><span>vs <b>${esc(opp)}</b> &middot; ${turn} &middot; ${n} move${n === 1 ? "" : "s"}</span><button type="button" class="btn ch-sm${g.st === "play" && turnUid(g) === uid ? " primary" : ""}" data-ch="open" data-id="${g.id}">${g.st === "play" ? "Open" : "Look back"}</button></li>`;
  };
  el.innerHTML = `<h2 class="ch-h">Your games</h2><ul class="ch-list">${rows.map(line).join("")}</ul>`;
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
    if (!/^[A-Z]{3,8}-[A-Z]{3,8}-[0-9]{2}$/.test(id)) return msg("A tag looks like QUICK-FOX-07: two words and a number.");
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
  if (!G || !G.r || G.r.over) return false;
  if (G.mode === "local") return true;
  if (G.mode === "bot") return G.r.state.turn === G.me && !G.thinking;
  return !!G.doc && G.doc.st === "play" && G.r.state.turn === G.me;
}
function over() {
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
  const targets = G.sel >= 0 ? C.legal(s).filter((m) => m.from === G.sel).map((m) => m.to) : [];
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
    const cls = ["ch-sq", light ? "lt" : "dk", sq === G.sel ? "sel" : "", targets.includes(sq) ? (p ? "cap" : "dot") : "", last && (sq === last.from || sq === last.to) ? "last" : "", sq === kingInCheck ? "chk" : ""].filter(Boolean).join(" ");
    const label = C.sqName(sq) + ", " + (p ? (col === "w" ? "white " : "black ") + NAME[p.toLowerCase()] : "empty") + (targets.includes(sq) ? ", you can move here" : "") + (sq === G.sel ? ", selected" : "");
    return `<button type="button" role="gridcell" class="${cls}" data-sq="${sq}" tabindex="${sq === G.focus ? 0 : -1}" aria-label="${label}">${p ? `<span class="ch-pc ${col}" data-g="${GLYPH[p.toLowerCase()]}&#xFE0E;" aria-hidden="true"></span>` : ""}</button>`;
  }).join("");
  const rows = []; for (let i = 0; i < 8; i++) rows.push(`<div role="row" class="ch-r">${cells.split("</button>").slice(i * 8, i * 8 + 8).map((c) => c + "</button>").join("")}</div>`);
  const files = (G.flip ? "hgfedcba" : "abcdefgh").split("").map((f) => `<span>${f}</span>`).join("");
  const ranks = (G.flip ? "12345678" : "87654321").split("").map((r) => `<span>${r}</span>`).join("");
  const sans = G.r.sans, pairs = []; for (let i = 0; i < sans.length; i += 2) pairs.push(`<li><span class="n">${i / 2 + 1}.</span> ${esc(sans[i])} ${sans[i + 1] ? esc(sans[i + 1]) : ""}</li>`);
  const drawOffered = live && G.doc && G.doc.dr && G.doc.dr !== G.me && !o;
  X.root.innerHTML = `
    <div class="card ch-play">
      <div class="ch-top"><button type="button" class="backbtn" data-ch="home">&larr; Chess</button><h1 class="ch-h1" id="chTitle">${live ? "vs " + esc(G.doc ? oppName(G.doc) : "…") : G.mode === "bot" ? "Practice" : "On this device"}</h1></div>
      ${bar(top)}
      <div class="ch-boardwrap"><div class="ch-ranks" aria-hidden="true">${ranks}</div><div class="ch-board" role="grid" aria-label="Chess board, ${G.flip ? "black" : "white"} at the bottom" aria-describedby="chStatus">${rows.join("")}</div>
        <div class="ch-files" aria-hidden="true">${files}</div></div>
      ${bar(bottom)}
      <p class="ch-status" id="chStatus" role="status">${esc(statusText())}</p>
      ${G.broken ? `<p class="note ch-warn">One move in this game couldn't be read, so the board stops before it.</p>` : ""}
      ${G.promo != null ? `<div class="ch-promo" role="group" aria-label="Choose a piece for your pawn">${"qrbn".split("").map((k) => `<button type="button" class="btn" data-ch="promo" data-k="${k}"><span class="ch-pc ${s.turn}" data-g="${GLYPH[k]}&#xFE0E;" aria-hidden="true"></span> ${NAME[k]}</button>`).join("")}</div>` : ""}
      ${drawOffered ? `<div class="ch-offer"><span>${esc(oppName(G.doc))} offers a draw.</span><button type="button" class="btn primary ch-sm" data-ch="drawyes">Accept</button><span class="note">or just make a move to keep playing</span></div>` : ""}
      <div class="ch-ctl">
        ${!o && (G.mode !== "online" || canAct) ? `<button type="button" class="btn ch-sm" data-ch="resign">Resign</button>` : ""}
        ${canAct && !o ? (G.doc.dr === G.me ? `<button type="button" class="btn ch-sm" data-ch="drawno">Take back draw offer</button>` : !G.doc.dr ? `<button type="button" class="btn ch-sm" data-ch="draw">Offer a draw</button>` : "") : ""}
        ${G.mode !== "online" && G.moves.length && !o ? `<button type="button" class="btn ch-sm" data-ch="undo">Undo</button>` : ""}
        <button type="button" class="btn ch-sm" data-ch="flip">Turn the board</button>
        ${o ? (G.mode === "online" ? `<button type="button" class="btn primary ch-sm" data-ch="rematch">Rematch</button>` : `<button type="button" class="btn primary ch-sm" data-ch="again">Play again</button>`) : ""}
        ${live && G.doc && G.doc.st === "open" && G.doc.by === me() && !G.doc.tg && !G.doc.pv ? `<button type="button" class="btn primary ch-sm" data-ch="share" data-id="${G.id}">Share the invite link</button>` : ""}
      </div>
      ${live && G.doc && (G.doc.st === "play" || G.doc.st === "done") ? `<div class="ch-say" role="group" aria-label="Send a message"><span class="note">Say</span>${SAYINGS.map((t, i) => `<button type="button" class="ch-chip" data-ch="say" data-k="${i}">${esc(t)}</button>`).join("")}</div>` : ""}
      <details class="ch-moves"${sans.length ? "" : " hidden"}><summary>Moves (${sans.length})</summary><ol>${pairs.join("")}</ol></details>
    </div>`;
}

function focusBoard() { requestAnimationFrame(() => { const b = X.root.querySelector(`.ch-sq[data-sq="${G && G.focus}"]`); if (b) b.focus({ preventScroll: true }); }); }

function tapSquare(sq) {
  if (!myTurn() || G.promo != null) return;
  const s = G.r.state, p = s.b[sq], mineHere = p && (p === p.toUpperCase() ? "w" : "b") === s.turn;
  if (G.sel >= 0) {
    const moves = C.legal(s).filter((m) => m.from === G.sel && m.to === sq);
    if (moves.length) {
      if (moves.length > 1) { G.promo = { from: G.sel, to: sq }; G.focus = sq; render(); focusFirst(".ch-promo button"); return; }
      return doMove(moves[0]);
    }
  }
  if (mineHere && C.legal(s).some((m) => m.from === sq)) { G.sel = sq === G.sel ? -1 : sq; play("tick"); }
  else G.sel = -1;
  G.focus = sq; render(); focusBoard();
}
const focusFirst = (sel) => requestAnimationFrame(() => { const b = X.root.querySelector(sel); if (b) b.focus(); });

async function doMove(m) {
  const before = G.r.state, captured = before.b[m.to] || m.ep;
  G.sel = -1; G.promo = null; G.focus = m.to;
  const next = G.moves.concat(C.uci(m)), r = C.replay(next);
  if (G.mode === "online") {
    const mm = X.Cloud.m, mv = {}; next.forEach((x, i) => { mv[String(i)] = x; });
    const end = r.over ? { st: "done", res: r.winner || "d", why: r.over } : { st: "play", res: "", why: "" };
    G.moves = next; refresh(); render(); focusBoard();
    try { await mm.updateDoc(G.ref, { mv, dr: "", ...end, lt: mm.serverTimestamp() }); }
    catch (e) { console.warn("Off the Clock: chess move", e.code || e.message); X.toast("That move didn't go through. Try again."); G.moves = movesOf(G.doc.mv); refresh(); render(); return; }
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

/* ---------------------------------------------------------------- events */
async function onClick(e) {
  const sq = e.target.closest(".ch-sq");
  if (sq) { tapSquare(Number(sq.dataset.sq)); return; }
  const b = e.target.closest("[data-ch]"); if (!b) return;
  const a = b.dataset.ch, id = b.dataset.id, m = X.Cloud.m;
  if (a === "signin") X.signIn(() => show(""));
  else if (a === "local") startLocal("local");
  else if (a === "bot") startLocal("bot", b.dataset.lv);
  else if (a === "resume") { const l = LS.get("otc-chess-local", null); if (l) startLocal(l.mode, l.level, l); }
  else if (a === "link") createOnline("");
  else if (a === "copytag") { try { await navigator.clipboard.writeText(mine.tag.id); X.toast("Tag copied: " + mine.tag.id); } catch (err) { X.toast("Your tag is " + mine.tag.id); } }
  else if (a === "share") share(id);
  else if (a === "open") follow(id);
  else if (a === "accept") { if (await updateRef(id, { st: "play" })) follow(id); }
  else if (a === "decline") updateRef(id, { st: "declined" });
  else if (a === "cancel") updateRef(id, { st: "cancelled" });
  else if (a === "home") { if (G && G.off) G.off(); G = null; screen = "home"; X.setHash("chess"); render(); if (online()) { await ensureTag(); render(); } focusFirst("#chTitle"); }
  else if (a === "flip") { G.flip = !G.flip; render(); }
  else if (a === "undo") { const n = G.mode === "bot" ? (G.r.state.turn === G.me ? 2 : 1) : 1; G.moves = G.moves.slice(0, Math.max(0, G.moves.length - n)); G.sel = -1; refresh(); render(); play("sweep"); }
  else if (a === "promo") { const p = G.promo; doMove(C.legal(G.r.state).find((x) => x.from === p.from && x.to === p.to && x.promo === b.dataset.k)); }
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
    if (await update({ [side]: { k, n: cur.n + 1 } })) X.toast("Sent: " + SAYINGS[k]);
  }
  else if (a === "rematch") rematch();
  else if (a === "again") startLocal(G.mode, G.level);
}
async function updateRef(id, d) {
  const m = X.Cloud.m;
  try { await m.updateDoc(m.doc(X.Cloud.db, "chessGames", id), { ...d, lt: m.serverTimestamp() }); return true; }
  catch (e) { console.warn("Off the Clock: chess", e.code || e.message); X.toast("That didn't go through. Try again."); return false; }
}

async function onChange(e) {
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
document.addEventListener("submit", (e) => { if (X && e.target.matches && e.target.matches("[data-ch-form=tag]")) { e.preventDefault(); createOnline($("#chTagIn").value); } });

const CSS = `
#chess .ch-home h1{margin:2px 0 4px}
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
#chess .ch-colors input,#chess .ch-ok input{width:18px;height:18px;accent-color:var(--accent)}
#chess .ch-byTag{width:100%}
#chess .ch-byTag input{font:600 16px var(--mono, monospace);text-transform:uppercase;padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);min-height:44px;width:14ch;max-width:100%}
#chess .ch-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
#chess .ch-list li{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--surface)}
#chess .ch-resume{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0}
#chess .ch-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#chess .ch-h1{font:600 20px var(--body);margin:0}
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
