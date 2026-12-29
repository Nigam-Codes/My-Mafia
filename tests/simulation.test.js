/**
 * Whole games, played by bots from start to finish: nothing hangs, no legal-
 * looking action is refused, every role gets played. Shared across four
 * threads because it's the slow one.
 */
import test from "node:test";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import assert from "node:assert/strict";
import { createGame, reduce, living } from "../src/engine/engine.js";
import { viewFor } from "../src/engine/view.js";
import { ROLES } from "../src/engine/roles.js";
import { DEFAULT_CONFIG, applyPreset } from "../src/engine/setup.js";
import { botNight, botVote, botTalk } from "../src/engine/bots.js";

/* ------------------------------ whole games ----------------------------- */

const GAMES = 1000;
const THREADS = 4;

function playSome(from) {
  let k = 99 + from * 1013;
  const rng = () => ((k = (k * 48271) % 2147483647), k / 2147483647);
  const wins = {};
  const seen = new Set();
  for (let i = from; i < GAMES; i += THREADS) {
    const n = 5 + Math.floor(rng() * 21);
    const ids = ["classic", "beginner", "intermediate", "advanced", "chaos"];
    let config = applyPreset({ ...DEFAULT_CONFIG, tie: ["none", "runoff", "random"][i % 3], anonymousVotes: i % 4 === 0, couples: i % 5 === 0 ? 1 : 0, pace: "auto" }, ids[i % 5], n);
    if (i % 7 === 0) config = { ...config, dealing: "random", sides: { mafia: Math.max(1, Math.floor(n / 4)), neutral: Math.floor(n / 6) } };
    let s = createGame({ id: `g${i}`, players: Array.from({ length: n }, (_, j) => ({ id: `p${j}`, name: `P${j}`, bot: true })), config, seed: i * 7919, now: 0 });
    s.players.forEach((p) => seen.add(p.role));
    let steps = 0;
    while (s.phase !== "over") {
      assert.ok(++steps < 500, `game ${i} never ends`);
      for (const p of living(s)) {
        const v = viewFor(s, p.id, 0);
        let a = null;
        if (s.phase === "night") a = { t: "night", pid: p.id, action: botNight(v, rng) };
        if (s.phase === "voting") a = { t: "vote", pid: p.id, target: botVote(v, rng) };
        if (!a) { if (s.phase === "day") { const l = botTalk(v, rng); if (l?.accuse) s = reduce(s, { t: "accuse", pid: p.id, target: l.accuse, proof: l.proof }, 0); } continue; }
        const next = reduce(s, a, 0);
        assert.notEqual(next, s, `game ${i}: ${p.role} tried ${JSON.stringify(a)}`);
        s = next;
      }
      s = reduce(s, { t: "advance" }, 0);
    }
    wins[s.result.winner] = (wins[s.result.winner] || 0) + 1;
  }
  return { wins, seen: [...seen] };
}

if (!isMainThread) parentPort.postMessage(playSome(workerData));
else test("a thousand bot games all finish, legally", async () => {
  const parts = await Promise.all(Array.from({ length: THREADS }, (_, i) => new Promise((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: i }).on("message", resolve).on("error", reject);
  })));
  const wins = {};
  for (const p of parts) for (const [w, n] of Object.entries(p.wins)) wins[w] = (wins[w] || 0) + n;
  console.log("  winners:", JSON.stringify(wins));
  assert.equal(Object.values(wins).reduce((a, b) => a + b, 0), GAMES);
  assert.equal(new Set(parts.flatMap((p) => p.seen)).size, ROLES.length, "every role was played");
  assert.ok((wins.draw || 0) < 60, "draws are rare");
});
