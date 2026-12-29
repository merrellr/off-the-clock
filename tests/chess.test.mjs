// Chess rules (chess-core.js). Run: node tests/chess.test.mjs
// Move counts ("perft") from standard test positions: every legal move sequence a few moves deep, compared with
// the published totals. Any mistake in castling, en passant, promotion, pins or checks changes them.
import * as C from "../chess-core.js";

let pass = 0, fail = 0;
const t = (name, ok, detail = "") => { if (ok) pass++; else { fail++; console.log("FAIL " + name + (detail ? " (" + detail + ")" : "")); } };

function perft(s, d) { if (!d) return 1; let n = 0; for (const m of C.legal(s)) n += perft(C.make(s, m), d - 1); return n; }
const cases = [
  ["start", C.START, [20, 400, 8902, 197281]],
  ["kiwipete (castling, pins, en passant)", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", [48, 2039, 97862]],
  ["position 3 (en passant and checks)", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238]],
  ["position 4 (promotion)", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", [6, 264, 9467]],
  ["position 5", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", [44, 1486, 62379]],
];
for (const [name, fen, want] of cases) want.forEach((n, i) => { const got = perft(C.fromFEN(fen), i + 1); t(`${name}, depth ${i + 1}`, got === n, `${got}, expected ${n}`); });

t("FEN round trip", C.toFEN(C.fromFEN(C.START)) === C.START);

// move names
const names = (moves, fen) => C.replay(moves, fen).sans.join(" ");
t("opening names", names(["e2e4", "e7e5", "g1f3", "b8c6", "f1b5"]) === "e4 e5 Nf3 Nc6 Bb5");
t("castling names", names(["e1g1"], "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1") === "O-O" && names(["e1c1"], "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1") === "O-O-O");
t("a capture by a pawn", names(["e2e4", "d7d5", "e4d5"]) === "e4 d5 exd5");
t("two knights that can reach the same square", C.replay(["b1d2"], "4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1").sans[0] === "Nbd2");
t("two rooks on one file", C.replay(["a1a3"], "4k3/8/8/R7/8/8/8/R3K3 w - - 0 1").sans[0] === "R1a3");
t("promotion with check", C.replay(["a7a8q"], "7k/P7/8/8/8/8/8/K7 w - - 0 1").sans[0] === "a8=Q+");

// endings
const mate = C.replay(["f2f3", "e7e5", "g2g4", "d8h4"]);
t("fool's mate is checkmate, black wins", mate.over === "mate" && mate.winner === "b" && mate.sans[3] === "Qh4#", JSON.stringify([mate.over, mate.winner, mate.sans]));
t("stalemate", C.status(C.fromFEN("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).over === "stalemate");
t("king and bishop against king is a draw", C.status(C.fromFEN("8/8/4k3/8/8/2B5/8/4K3 w - - 0 1")).over === "material");
t("king and rook against king is not", C.status(C.fromFEN("8/8/4k3/8/8/2R5/8/4K3 w - - 0 1")).over === "");
t("fifty moves", C.status(C.fromFEN("8/8/4k3/8/8/2R5/8/4K3 w - - 100 80")).over === "fifty");
const knights = ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"];
t("threefold repetition", C.replay(knights).over === "repetition" && C.replay(knights.slice(0, 7)).over === "");

// en passant only straight after the double step
t("en passant is offered at once", !!C.fromUci(C.replay(["e2e4", "a7a6", "e4e5", "d7d5"]).state, "e5d6"));
t("and not a move later", !C.fromUci(C.replay(["e2e4", "a7a6", "e4e5", "d7d5", "a2a3", "a6a5"]).state, "e5d6"));

// a tampered move list stops at the bad move
const bad = C.replay(["e2e4", "e7e5", "e1e3", "g8f6"]);
t("an illegal move is caught, not played", bad.bad === 2 && bad.sans.length === 2);
t("move text is checked", C.fromUci(C.fromFEN(C.START), "e2e4; drop") === null && C.fromUci(C.fromFEN(C.START), "zz99") === null);

// the computer
let r = 0.42; const rand = () => (r = (r * 9301 + 49297) % 233280 / 233280);
const take = C.botMove(C.fromFEN("4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1"), 3, rand);
t("the computer takes a free queen", take && C.uci(take) === "d1d5", take && C.uci(take));
const m1 = C.botMove(C.fromFEN("6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1"), 3, rand);
t("and finds mate in one", m1 && C.uci(m1) === "e1e8", m1 && C.uci(m1));
let s = C.fromFEN(C.START), ok = true;
for (let i = 0; i < 40 && !C.status(s).over; i++) { const m = C.botMove(s, 1 + (i % 3), rand); if (!m || !C.legal(s).some((x) => C.uci(x) === C.uci(m))) { ok = false; break; } s = C.make(s, m); }
t("the computer plays 40 legal moves against itself", ok);

console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
