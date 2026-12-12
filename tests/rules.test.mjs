// Security rules for the shared leaderboards, run against the Firestore emulator:
//   npm test   (starts the emulator, runs this file, stops it)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, collection, query, where, orderBy, limit, serverTimestamp } from "firebase/firestore";
import fs from "node:fs";

const env = await initializeTestEnvironment({
  projectId: "demo-otc",
  firestore: { rules: fs.readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8080 }
});
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log("PASS ", name); } catch (e) { fail++; console.log("FAIL ", name, "\n   ", e.message); } };

const pad = n => String(n).padStart(2, "0");
const dayKey = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = dayKey(new Date()), lastMonth = dayKey(new Date(Date.now() - 40 * 864e5));
const alice = env.authenticatedContext("alice").firestore(), bob = env.authenticatedContext("bob").firestore(), anon = env.unauthenticatedContext().firestore();
const row = (g, p, k, uid, s, n = "Alice") => ({ g, p, k, uid, n, s, t: serverTimestamp() });
const id = (g, p, k, uid) => `${g}_${p}_${k}_${uid}`;

await t("a player can post their own score for today", () => assertSucceeds(setDoc(doc(alice, "boards", id("merge", "d", today, "alice")), row("merge", "d", today, "alice", 500))));
await t("…and for this week and all time", async () => {
  await assertSucceeds(setDoc(doc(alice, "boards", id("merge", "w", "2026-W50", "alice")), row("merge", "w", "2026-W50", "alice", 500)));
  await assertSucceeds(setDoc(doc(alice, "boards", id("merge", "a", "all", "alice")), row("merge", "a", "all", "alice", 500)));
});
await t("anyone, signed in or not, can read the boards", () => assertSucceeds(getDocs(query(collection(anon, "boards"), where("g", "==", "merge"), where("p", "==", "d"), where("k", "==", today), orderBy("s", "desc"), limit(10)))));
await t("a score can go up", () => assertSucceeds(setDoc(doc(alice, "boards", id("merge", "d", today, "alice")), row("merge", "d", today, "alice", 900))));
await t("a score can't go down", () => assertFails(setDoc(doc(alice, "boards", id("merge", "d", today, "alice")), row("merge", "d", today, "alice", 100))));
await t("the name can change while the score stays", () => assertSucceeds(updateDoc(doc(alice, "boards", id("merge", "d", today, "alice")), { n: "Ali", t: serverTimestamp() })));
await t("nobody can post as someone else", () => assertFails(setDoc(doc(bob, "boards", id("merge", "d", today, "alice")), row("merge", "d", today, "alice", 99999))));
await t("nobody can overwrite someone else's row", () => assertFails(updateDoc(doc(bob, "boards", id("merge", "d", today, "alice")), { s: 1, t: serverTimestamp() })));
await t("nobody can delete someone else's row", () => assertFails(deleteDoc(doc(bob, "boards", id("merge", "d", today, "alice")))));
await t("a player can remove their own row", () => assertSucceeds(deleteDoc(doc(alice, "boards", id("merge", "w", "2026-W50", "alice")))));
await t("signed-out visitors can't post", () => assertFails(setDoc(doc(anon, "boards", id("merge", "d", today, "x")), row("merge", "d", today, "x", 5))));
await t("the row id must match its contents", () => assertFails(setDoc(doc(alice, "boards", id("merge", "d", today, "alice") + "x"), row("merge", "d", today, "alice", 5))));
await t("unknown games are refused", () => assertFails(setDoc(doc(alice, "boards", id("chess", "a", "all", "alice")), row("chess", "a", "all", "alice", 5))));
await t("impossible scores are refused", () => assertFails(setDoc(doc(alice, "boards", id("flip", "a", "all", "alice")), row("flip", "a", "all", "alice", 5000))));
await t("fractional or zero scores are refused", async () => {
  await assertFails(setDoc(doc(alice, "boards", id("strata", "a", "all", "alice")), row("strata", "a", "all", "alice", 2.5)));
  await assertFails(setDoc(doc(alice, "boards", id("strata", "a", "all", "alice")), row("strata", "a", "all", "alice", 0)));
});
await t("an old day's board can't be filled in later", () => assertFails(setDoc(doc(alice, "boards", id("stack", "d", lastMonth, "alice")), row("stack", "d", lastMonth, "alice", 10))));
await t("names must be 1–12 characters with no markup", async () => {
  await assertFails(setDoc(doc(alice, "boards", id("bloom", "a", "all", "alice")), row("bloom", "a", "all", "alice", 10, "ThirteenChars")));
  await assertFails(setDoc(doc(alice, "boards", id("bloom", "a", "all", "alice")), row("bloom", "a", "all", "alice", 10, "<b>x</b>")));
  await assertSucceeds(setDoc(doc(alice, "boards", id("bloom", "a", "all", "alice")), row("bloom", "a", "all", "alice", 10, "Anonymous")));
});
await t("extra fields are refused", () => assertFails(setDoc(doc(alice, "boards", id("roadmap", "a", "all", "alice")), { ...row("roadmap", "a", "all", "alice", 10), admin: true })));
await t("the time must be the server's", () => assertFails(setDoc(doc(alice, "boards", id("roadmap", "a", "all", "alice")), { ...row("roadmap", "a", "all", "alice", 10), t: new Date(0) })));

await t("a player can keep their own history", () => assertSucceeds(setDoc(doc(alice, "players/alice/runs/r1"), { g: "merge", s: 120, t: Date.now(), day: today, week: "2026-W50" })));
await t("…and read it back", () => assertSucceeds(getDoc(doc(alice, "players/alice/runs/r1"))));
await t("nobody else can read a player's history", () => assertFails(getDoc(doc(bob, "players/alice/runs/r1"))));
await t("a player can save a game in progress", () => assertSucceeds(setDoc(doc(alice, "players/alice/saves/stack"), { g: "stack", t: Date.now(), day: today, score: 300, state: "{}" })));
await t("nobody else can read or change a saved game", async () => {
  await assertFails(getDoc(doc(bob, "players/alice/saves/stack")));
  await assertFails(setDoc(doc(bob, "players/alice/saves/stack"), { g: "stack", t: 1, day: today, score: 1, state: "{}" }));
});
await t("a saved game's id must be its game", () => assertFails(setDoc(doc(alice, "players/alice/saves/merge"), { g: "stack", t: 1, day: today, score: 1, state: "{}" })));
await t("a player can set their nickname", () => assertSucceeds(setDoc(doc(alice, "players/alice"), { n: "Ali", t: Date.now() })));

await env.cleanup();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
