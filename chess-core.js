// Chess rules for Off the Clock: legal moves (castling, en passant, promotion), check, checkmate, stalemate, the
// draws (50 moves, threefold repetition, too little material), move names (Nf3, exd5, O-O, e8=Q+) and an easy
// computer opponent. Plain JavaScript with nothing to load, so the browser and the tests (tests/chess.test.mjs)
// share it. Squares are 0 to 63: a1 = 0, h1 = 7, a8 = 56. White pieces are capitals: P N B R Q K.

const FILES = "abcdefgh";
export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const sqName = (s) => FILES[s & 7] + ((s >> 3) + 1);
export const sqOf = (n) => FILES.indexOf(n[0]) + (Number(n[1]) - 1) * 8;
const colorOf = (p) => (p ? (p === p.toUpperCase() ? "w" : "b") : null);
const other = (c) => (c === "w" ? "b" : "w");
const fileOf = (s) => s & 7, rankOf = (s) => s >> 3;

export function fromFEN(fen) {
  const [rows, turn, castle, ep, half, full] = fen.trim().split(/\s+/);
  const b = Array(64).fill(null);
  rows.split("/").forEach((row, i) => {
    let f = 0;
    for (const ch of row) { if (/\d/.test(ch)) f += Number(ch); else { b[(7 - i) * 8 + f] = ch; f++; } }
  });
  return { b, turn: turn || "w", castle: castle && castle !== "-" ? castle : "", ep: ep && ep !== "-" ? sqOf(ep) : -1, half: Number(half) || 0, full: Number(full) || 1 };
}

export function toFEN(s, short = false) {
  const rows = [];
  for (let r = 7; r >= 0; r--) {
    let row = "", gap = 0;
    for (let f = 0; f < 8; f++) { const p = s.b[r * 8 + f]; if (!p) gap++; else { if (gap) row += gap; gap = 0; row += p; } }
    rows.push(row + (gap || ""));
  }
  const key = rows.join("/") + " " + s.turn + " " + (s.castle || "-") + " " + (s.ep >= 0 ? sqName(s.ep) : "-");
  return short ? key : key + " " + s.half + " " + s.full;
}

const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const step = (s, df, dr) => { const f = fileOf(s) + df, r = rankOf(s) + dr; return f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : -1; };

// is square sq attacked by a piece of colour `by`?
export function attacked(s, sq, by) {
  const b = s.b, up = by === "w" ? 1 : -1;
  for (const df of [-1, 1]) { const t = step(sq, df, -up); if (t >= 0 && b[t] === (by === "w" ? "P" : "p")) return true; }
  const is = (t, kinds) => t >= 0 && b[t] && colorOf(b[t]) === by && kinds.includes(b[t].toUpperCase());
  for (const [df, dr] of KN) if (is(step(sq, df, dr), "N")) return true;
  for (const [df, dr] of KG) if (is(step(sq, df, dr), "K")) return true;
  for (const [dirs, kinds] of [[DIAG, "BQ"], [LINE, "RQ"]]) for (const [df, dr] of dirs) {
    let t = step(sq, df, dr);
    while (t >= 0) { if (b[t]) { if (is(t, kinds)) return true; break; } t = step(t, df, dr); }
  }
  return false;
}

const kingSq = (s, c) => s.b.indexOf(c === "w" ? "K" : "k");
export const inCheck = (s, c = s.turn) => { const k = kingSq(s, c); return k >= 0 && attacked(s, k, other(c)); };

function pseudo(s) {
  const out = [], b = s.b, c = s.turn, up = c === "w" ? 1 : -1;
  const add = (from, to, extra = {}) => {
    const p = b[from], last = rankOf(to) === (c === "w" ? 7 : 0);
    if (p.toUpperCase() === "P" && last) for (const pr of "qrbn") out.push({ from, to, promo: pr, ...extra });
    else out.push({ from, to, ...extra });
  };
  for (let from = 0; from < 64; from++) {
    const p = b[from]; if (!p || colorOf(p) !== c) continue;
    const k = p.toUpperCase();
    if (k === "P") {
      const one = step(from, 0, up);
      if (one >= 0 && !b[one]) {
        add(from, one);
        const two = step(one, 0, up);
        if (rankOf(from) === (c === "w" ? 1 : 6) && !b[two]) out.push({ from, to: two, double: true });
      }
      for (const df of [-1, 1]) {
        const t = step(from, df, up); if (t < 0) continue;
        if (b[t] && colorOf(b[t]) !== c) add(from, t);
        else if (t === s.ep) out.push({ from, to: t, ep: true });
      }
    } else if (k === "N" || k === "K") {
      for (const [df, dr] of k === "N" ? KN : KG) { const t = step(from, df, dr); if (t >= 0 && colorOf(b[t]) !== c) out.push({ from, to: t }); }
      if (k === "K") {
        const home = c === "w" ? 4 : 60, opp = other(c);
        if (from === home && !attacked(s, home, opp)) {
          const rook = c === "w" ? "R" : "r";
          if (s.castle.includes(c === "w" ? "K" : "k") && !b[home + 1] && !b[home + 2] && b[home + 3] === rook
            && !attacked(s, home + 1, opp) && !attacked(s, home + 2, opp)) out.push({ from, to: home + 2, castle: "k" });
          if (s.castle.includes(c === "w" ? "Q" : "q") && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === rook
            && !attacked(s, home - 1, opp) && !attacked(s, home - 2, opp)) out.push({ from, to: home - 2, castle: "q" });
        }
      }
    } else {
      const dirs = k === "B" ? DIAG : k === "R" ? LINE : DIAG.concat(LINE);
      for (const [df, dr] of dirs) {
        let t = step(from, df, dr);
        while (t >= 0) { if (b[t]) { if (colorOf(b[t]) !== c) out.push({ from, to: t }); break; } out.push({ from, to: t }); t = step(t, df, dr); }
      }
    }
  }
  return out;
}

export function make(s, m) {
  const b = s.b.slice(), p = b[m.from], c = s.turn, k = p.toUpperCase();
  const captured = m.ep ? b[m.to + (c === "w" ? -8 : 8)] : b[m.to];
  b[m.to] = m.promo ? (c === "w" ? m.promo.toUpperCase() : m.promo) : p; b[m.from] = null;
  if (m.ep) b[m.to + (c === "w" ? -8 : 8)] = null;
  if (m.castle) { const home = c === "w" ? 4 : 60; if (m.castle === "k") { b[home + 1] = b[home + 3]; b[home + 3] = null; } else { b[home - 1] = b[home - 4]; b[home - 4] = null; } }
  let castle = s.castle;
  const drop = (chars) => { for (const ch of chars) castle = castle.replace(ch, ""); };
  if (k === "K") drop(c === "w" ? "KQ" : "kq");
  for (const sq of [m.from, m.to]) { if (sq === 0) drop("Q"); if (sq === 7) drop("K"); if (sq === 56) drop("q"); if (sq === 63) drop("k"); }
  return { b, turn: other(c), castle, ep: m.double ? (m.from + m.to) / 2 : -1, half: k === "P" || captured ? 0 : s.half + 1, full: s.full + (c === "b" ? 1 : 0) };
}

export function legal(s) { return pseudo(s).filter((m) => !inCheck(make(s, m), s.turn)); }

export const uci = (m) => sqName(m.from) + sqName(m.to) + (m.promo || "");
export function fromUci(s, text) {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(text || "")) return null;
  return legal(s).find((m) => uci(m) === text) || null;
}

// short move name: e4, Nf3, Nbd7, exd5, O-O, e8=Q, with + for check and # for mate
export function san(s, m) {
  let t;
  if (m.castle) t = m.castle === "k" ? "O-O" : "O-O-O";
  else {
    const p = s.b[m.from].toUpperCase(), takes = !!(s.b[m.to] || m.ep);
    if (p === "P") t = (takes ? FILES[fileOf(m.from)] + "x" : "") + sqName(m.to) + (m.promo ? "=" + m.promo.toUpperCase() : "");
    else {
      const rivals = legal(s).filter((x) => x.to === m.to && x.from !== m.from && s.b[x.from] === s.b[m.from]);
      let pre = "";
      if (rivals.length) {
        if (!rivals.some((x) => fileOf(x.from) === fileOf(m.from))) pre = FILES[fileOf(m.from)];
        else if (!rivals.some((x) => rankOf(x.from) === rankOf(m.from))) pre = String(rankOf(m.from) + 1);
        else pre = sqName(m.from);
      }
      t = p + pre + (takes ? "x" : "") + sqName(m.to);
    }
  }
  const n = make(s, m);
  if (inCheck(n)) t += legal(n).length ? "+" : "#";
  return t;
}

function tooLittle(b) {
  const left = b.map((p, i) => (p && p.toUpperCase() !== "K" ? [p.toUpperCase(), (fileOf(i) + rankOf(i)) % 2] : null)).filter(Boolean);
  if (!left.length) return true;
  if (left.length === 1 && "NB".includes(left[0][0])) return true;
  return left.every(([p]) => p === "B") && new Set(left.map((x) => x[1])).size === 1;   // bishops all on one colour
}

// A game from its list of moves (as e2e4, e7e8q): the position, the move names, and how it stands.
// A move that isn't legal stops the replay there (bad: its index), so a tampered list can't break the board.
export function replay(moves, fen = START) {
  let s = fromFEN(fen); const sans = [], seen = new Map(), last = [];
  const mark = () => { const k = toFEN(s, true); seen.set(k, (seen.get(k) || 0) + 1); return seen.get(k); };
  let reps = mark(), bad = -1;
  for (let i = 0; i < moves.length; i++) {
    const m = fromUci(s, moves[i]);
    if (!m) { bad = i; break; }
    sans.push(san(s, m)); last[0] = m; s = make(s, m); reps = mark();
  }
  return { state: s, sans, last: last[0] || null, bad, ...status(s, reps) };
}

// over: "mate" | "stalemate" | "fifty" | "repetition" | "material" | ""; winner: "w" | "b" | "" (a draw or not over)
export function status(s, reps = 1) {
  const moves = legal(s), check = inCheck(s);
  if (!moves.length) return { check, over: check ? "mate" : "stalemate", winner: check ? other(s.turn) : "" };
  if (s.half >= 100) return { check, over: "fifty", winner: "" };
  if (reps >= 3) return { check, over: "repetition", winner: "" };
  if (tooLittle(s.b)) return { check, over: "material", winner: "" };
  return { check, over: "", winner: "" };
}

// An easy opponent: looks two moves ahead at material and a little centre and development, and plays one of its
// best few at random, so it is beatable and never plays the same game twice. level 1 (gentle) to 3 (steadier).
const VAL = { P: 100, N: 300, B: 320, R: 500, Q: 900, K: 0 };
function score(s) {
  let t = 0;
  s.b.forEach((p, i) => {
    if (!p) return;
    const k = p.toUpperCase(), sign = colorOf(p) === "w" ? 1 : -1, f = fileOf(i), r = rankOf(i);
    let v = VAL[k];
    if (k === "N" || k === "B") v += 12 - 4 * (Math.abs(3.5 - f) + Math.abs(3.5 - r));
    if (k === "P") v += (sign === 1 ? r - 1 : 6 - r) * 6 + (f >= 2 && f <= 5 ? 6 : 0);
    t += sign * v;
  });
  return s.turn === "w" ? t : -t;
}
function search(s, depth, alpha, beta) {
  const moves = legal(s);
  if (!moves.length) return inCheck(s) ? -100000 - depth : 0;
  if (!depth) return score(s);
  for (const m of moves) {
    const v = -search(make(s, m), depth - 1, -beta, -alpha);
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return alpha;
}
export function botMove(s, level = 1, rand = Math.random) {
  const moves = legal(s); if (!moves.length) return null;
  const depth = level >= 3 ? 2 : 1, slack = [0, 120, 50, 15][level] ?? 50;
  const rated = moves.map((m) => ({ m, v: -search(make(s, m), depth, -Infinity, Infinity) + rand() * slack }));
  rated.sort((a, b) => b.v - a.v);
  return rated[0].m;
}
