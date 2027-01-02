import test from "node:test";
import assert from "node:assert/strict";
import { createGame, reduce, nightPrompt, winnerOf, byId, living, weightOf } from "../src/engine/engine.js";
import { viewFor } from "../src/engine/view.js";
import { ROLES, ROLE } from "../src/engine/roles.js";
import { DEFAULT_CONFIG, PRESETS, MODES, applyMode, applyPreset, presetCounts, total, validate, buildDeck, sidesOf } from "../src/engine/setup.js";
import { ATTACKS, GUIDE, NIGHT_ORDER, READINGS } from "../src/guide.js";
import { botNight, botVote, botTalk } from "../src/engine/bots.js";

/** A game with exactly these roles in these seats: p0, p1, … */
function deal(roles, config = {}) {
  const players = roles.map((_, i) => ({ id: `p${i}`, name: `P${i}` }));
  const roleCounts = {};
  roles.forEach((r) => (roleCounts[r] = (roleCounts[r] || 0) + 1));
  let s = createGame({ id: "g", players, config: { ...DEFAULT_CONFIG, roleCounts, pace: "auto", ...config }, seed: 7, now: 0 });
  s = structuredClone(s);
  roles.forEach((r, i) => Object.assign(s.players[i], { role: r, team: ROLE[r].team, uses: ROLE[r].uses ?? 0, flags: {}, dealt: r }));
  return s;
}
const go = (s) => reduce(s, { t: "advance" }, 0);
/** Play one night. acts: { p0: {target:"p1"} } */
function night(s, acts) {
  while (s.phase !== "night") s = go(s);
  for (const [pid, action] of Object.entries(acts)) {
    const next = reduce(s, { t: "night", pid, action }, 0);
    assert.notEqual(next, s, `night action refused for ${pid} (${byId(s, pid).role}): ${JSON.stringify(action)}`);
    s = next;
  }
  return go(s);
}
function vote(s, votes) {
  while (s.phase !== "voting") s = go(s);
  for (const [pid, target] of Object.entries(votes)) s = reduce(s, { t: "vote", pid, target }, 0);
  return go(s);
}
const alive = (s, id) => byId(s, id).alive;
const notes = (s, id) => (s.notes[id] || []).map((n) => n.text).join(" | ");
const T = "townsperson";

test("every role is complete", () => {
  assert.equal(ROLES.length, 26);
  for (const r of ROLES) for (const k of ["id", "name", "team", "tagline", "ability", "limits", "win", "priority", "power", "night"]) assert.ok(r[k] !== undefined, `${r.id}.${k}`);
});

test("the Mafia kill, and a Doctor stops it", () => {
  let s = night(deal(["mafioso", "doctor", T, T, T]), { p0: { kill: "p2" }, p1: { target: "p3" } });
  assert.equal(alive(s, "p2"), false);
  s = night(deal(["mafioso", "doctor", T, T, T]), { p0: { kill: "p2" }, p1: { target: "p2" } });
  assert.equal(alive(s, "p2"), true);
  assert.match(notes(s, "p1"), /You saved them/);
});

test("the Godfather overrules the family", () => {
  const s = night(deal(["godfather", "mafioso", "framer", T, T, T, T]), { p0: { kill: "p3" }, p1: { kill: "p4" }, p2: { kill: "p4" } });
  assert.equal(alive(s, "p3"), false);
  assert.equal(alive(s, "p4"), true);
});

test("a Doctor who dies tonight still saves their patient", () => {
  const s = night(deal(["mafioso", "serial_killer", "doctor", T, T, T]), { p0: { kill: "p2" }, p1: { target: "p3" }, p2: { target: "p3" } });
  assert.equal(alive(s, "p2"), false);
  assert.equal(alive(s, "p3"), true);
});

test("a Doctor can treat themselves once", () => {
  let s = night(deal(["mafioso", "doctor", T, T, T]), { p0: { kill: "p1" }, p1: { target: "p1" } });
  assert.equal(alive(s, "p1"), true);
  while (s.phase !== "night") s = go(s);
  assert.ok(!nightPrompt(s, "p1").fields[0].options.includes("p1"));
});

test("a Bodyguard trades themselves for the attacker", () => {
  const s = night(deal(["mafioso", "bodyguard", T, T, T, T]), { p0: { kill: "p2" }, p1: { target: "p2" } });
  assert.deepEqual([alive(s, "p0"), alive(s, "p1"), alive(s, "p2")], [false, false, true]);
});

test("a treated Bodyguard survives, and even the Godfather falls to them", () => {
  const s = night(deal(["godfather", "bodyguard", "doctor", T, T, T]), { p0: { kill: "p3" }, p1: { target: "p3" }, p2: { target: "p1" } });
  assert.deepEqual([alive(s, "p0"), alive(s, "p1"), alive(s, "p3")], [false, true, true]);
});

test("one Bodyguard stops one attack, not two", () => {
  const s = night(deal(["mafioso", "serial_killer", "bodyguard", T, T, T, T]), { p0: { kill: "p3" }, p1: { target: "p3" }, p2: { target: "p3" } });
  assert.equal(alive(s, "p3"), false);
  assert.equal(alive(s, "p2"), false);
});

test("the Godfather shrugs off a bullet but not a fire", () => {
  let s = deal(["godfather", "vigilante", T, T, T, T]);
  s = night(s, { p0: {} });
  s = night(s, { p1: { target: "p0" } });
  assert.equal(alive(s, "p0"), true);
  s = night(deal(["godfather", "arsonist", T, T, T, T]), { p1: { mode: "douse", target: "p0" } });
  s = night(s, { p1: { mode: "ignite" } });
  assert.equal(alive(s, "p0"), false);
});

test("investigations: Detective, Sheriff, Consigliere, framing", () => {
  let s = night(deal(["godfather", "consigliere", "detective", "sheriff", T, T, T, T]), { p1: { target: "p2" }, p2: { target: "p0" }, p3: { target: "p0" } });
  assert.match(notes(s, "p2"), /with the Town/);
  assert.match(notes(s, "p3"), /suspicious/);
  assert.match(notes(s, "p1"), /Detective/);
  s = night(deal(["framer", "detective", "sheriff", T, T, T]), { p0: { target: "p3" }, p1: { target: "p3" }, p2: { target: "p3" } });
  assert.match(notes(s, "p1"), /with the Mafia/);
  assert.match(notes(s, "p2"), /suspicious/);
  s = night(s, { p1: { target: "p3" } });
  assert.match(s.notes.p1.at(-1).text, /with the Town/, "a frame lasts one night");
});

test("the Vigilante waits a night, and dies of guilt for shooting Town", () => {
  let s = deal(["mafioso", "vigilante", T, T, T, T, T]);
  while (s.phase !== "night") s = go(s);
  assert.ok(nightPrompt(s, "p1").decoy);
  s = night(s, {});
  s = night(s, { p1: { target: "p2" } });
  assert.equal(alive(s, "p2"), false);
  assert.equal(alive(s, "p1"), true);
  s = night(s, {});
  assert.equal(alive(s, "p1"), false);
});

test("a Veteran on alert shoots every visitor and survives", () => {
  const s = night(deal(["mafioso", "veteran", "detective", T, T, T]), { p0: { kill: "p1" }, p1: { mode: "alert" }, p2: { target: "p1" } });
  assert.deepEqual([alive(s, "p0"), alive(s, "p1"), alive(s, "p2")], [false, true, false]);
  assert.equal(byId(s, "p1").uses, 2);
});

test("the Jailor blocks actions and visitors, and can execute once", () => {
  let s = night(deal(["mafioso", "jailor", T, T, T, T]), { p0: { kill: "p2" }, p1: { target: "p0" } });
  assert.equal(alive(s, "p2"), true, "the only Mafia member was locked up");
  s = night(deal(["mafioso", "jailor", T, T, T, T]), { p0: { kill: "p2" }, p1: { target: "p2" } });
  assert.equal(alive(s, "p2"), true, "a prisoner can't be reached");
  s = night(s, { p1: { target: "p0", mode: "execute" } });
  assert.equal(alive(s, "p0"), false);
  s = night(deal(["mafioso", "jailor", T, T, T, T, T, T]), {});
  s = night(s, { p1: { target: "p2", mode: "execute" } });
  assert.equal(alive(s, "p2"), false);
  while (s.phase !== "night") s = go(s);
  assert.ok(nightPrompt(s, "p1").decoy, "executing Town costs the key");
});

test("if the killer is jailed another member does the job", () => {
  const s = night(deal(["mafioso", "framer", "jailor", T, T, T, T]), { p1: { kill: "p3" }, p2: { target: "p0" } });
  assert.equal(alive(s, "p3"), false);
});

test("a Witch redirects abilities, including the Mafia's kill", () => {
  let s = night(deal(["mafioso", "witch", T, T, T, T]), { p0: { kill: "p2" }, p1: { target: "p0", target2: "p3" } });
  assert.deepEqual([alive(s, "p2"), alive(s, "p3")], [true, false]);
  s = night(deal(["mafioso", "witch", "detective", T, T, T]), { p1: { target: "p2", target2: "p0" }, p2: { target: "p3" } });
  assert.match(notes(s, "p2"), /P0 is with the Mafia/);
  s = reduce(s, { t: "advance" }, 0);
  while (s.phase !== "night") s = go(s);
  assert.ok(!nightPrompt(s, "p1").fields[0].options.includes("p2"), "not twice running");
});

test("a Witch who grabs a Veteran on alert is shot", () => {
  const s = night(deal(["mafioso", "witch", "veteran", T, T, T]), { p1: { target: "p2", target2: "p0" }, p2: { mode: "alert" } });
  assert.equal(alive(s, "p1"), false);
});

test("Tracker, Lookout and Spy each see their own slice", () => {
  const s = night(deal(["mafioso", "spy", "tracker", "lookout", "doctor", T, T, T, T]), {
    p0: { kill: "p5" }, p1: { target: "p4" }, p2: { target: "p0" }, p3: { target: "p5" }, p4: { target: "p6" },
  });
  assert.match(notes(s, "p2"), /P0 visited P5/);
  assert.match(notes(s, "p3"), /P5 was visited by P0/);
  assert.match(notes(s, "p1"), /P4 protected someone/);
  assert.ok(!/P6/.test(notes(s, "p1")));
});

test("the Janitor hides the role from everyone but themselves", () => {
  const s = night(deal(["godfather", "janitor", "doctor", T, T, T, T]), { p0: { kill: "p2" }, p1: { mode: "clean" } });
  const pub = viewFor(s, "p3").players.find((p) => p.id === "p2");
  assert.equal(pub.role, undefined);
  assert.equal(pub.death.cause, "unknown");
  assert.match(notes(s, "p1"), /P2 was the Doctor/);
  assert.equal(byId(s, "p1").uses, 1);
});

test("the Silencer stops talk but not votes, never twice running", () => {
  let s = night(deal(["silencer", T, T, T, T, T]), { p0: { target: "p1" } });
  s = go(s);
  assert.equal(s.phase, "day");
  assert.equal(reduce(s, { t: "chat", pid: "p1", channel: "town", text: "hi" }), s);
  s = go(s);
  assert.notEqual(reduce(s, { t: "vote", pid: "p1", target: "p0" }), s);
  while (s.phase !== "night") s = go(s);
  assert.ok(!nightPrompt(s, "p0").fields.find((f) => f.key === "target").options.includes("p1"));
});

test("a Survivor's vest holds, and they share any win", () => {
  let s = night(deal(["mafioso", "survivor", T, T, T]), { p0: { kill: "p1" }, p1: { mode: "vest" } });
  assert.equal(alive(s, "p1"), true);
  s = go(vote(s, { p1: "p0", p2: "p0", p3: "p0" }));
  assert.equal(s.result.winner, "town");
  assert.ok(s.result.winners.includes("p1"));
});

test("the Jester wins by being voted out, not by dying", () => {
  let s = vote(night(deal(["mafioso", "jester", T, T, T, T]), {}), { p0: "p1", p2: "p1", p3: "p1" });
  assert.equal(byId(s, "p1").won, true);
  s = go(s);
  assert.equal(s.phase, "night", "the game goes on");
  s = vote(night(deal(["mafioso", "jester", T, T, T, T], { jesterEndsGame: true }), {}), { p0: "p1", p2: "p1" });
  assert.equal(go(s).result.winner, "jester");
  s = night(deal(["mafioso", "jester", T, T, T, T]), { p0: { kill: "p1" } });
  assert.ok(!byId(s, "p1").won);
});

test("the Executioner wins through the vote, or becomes a Jester", () => {
  const base = deal(["mafioso", "executioner", T, T, T, T]);
  byId(base, "p1").flags.mark = "p2";
  let s = vote(night(base, {}), { p1: "p2", p3: "p2" });
  assert.equal(byId(s, "p1").won, true);
  s = night(base, { p0: { kill: "p2" } });
  assert.equal(byId(s, "p1").role, "jester");
});

test("the Amnesiac takes over a dead player's role and side", () => {
  let s = night(deal(["mafioso", "amnesiac", "godfather", T, T, T, T, T]), {});
  s = vote(s, { p3: "p2", p4: "p2", p5: "p2" });
  s = night(s, { p1: { target: "p2" } });
  assert.equal(byId(s, "p1").role, "godfather");
  assert.equal(byId(s, "p1").team, "mafia");
  assert.ok(viewFor(s, "p0").you.allies.includes("p1"));
});

test("the Medium learns a side and a two-name clue, once per spirit", () => {
  let s = night(deal(["mafioso", "medium", T, T, T, T, T]), { p0: { kill: "p2" } });
  s = night(s, { p1: { target: "p2" } });
  assert.match(notes(s, "p1"), /P2 was with the Town.*either .*P0/);
  while (s.phase !== "night") s = go(s);
  assert.ok(nightPrompt(s, "p1").decoy);
});

test("the Serial Killer and Arsonist win alone", () => {
  let s = deal(["serial_killer", T, T, T, T]);
  s = night(s, { p0: { target: "p1" } });
  s = night(s, { p0: { target: "p2" } });
  s = night(s, { p0: { target: "p3" } });
  assert.equal(go(s).result.winner, "serial_killer");
  assert.deepEqual(go(s).result.winners, ["p0"]);
});

test("a killing Neutral holds off a Mafia win", () => {
  const s = deal(["mafioso", "serial_killer", T, T, T]);
  byId(s, "p2").alive = byId(s, "p3").alive = false;
  assert.equal(winnerOf(s), null);
  byId(s, "p1").alive = false;
  assert.equal(winnerOf(s), "mafia");
});

test("the Mayor's vote counts three times once revealed", () => {
  let s = go(night(deal(["mafioso", "mayor", T, T, T, T]), {}));
  s = reduce(s, { t: "mayor", pid: "p1" });
  assert.equal(weightOf(byId(s, "p1")), 3);
  assert.equal(viewFor(s, "p2").players[1].role, "mayor");
  s = vote(s, { p1: "p0", p2: "p3", p4: "p3" });
  assert.equal(s.verdict.pid, "p0");
});

test("voting: one vote each, no dead voters, changes only if allowed", () => {
  let s = night(deal(["mafioso", T, T, T, T, T], { changeVotes: false }), { p0: { kill: "p1" } });
  s = go(go(s));
  assert.equal(reduce(s, { t: "vote", pid: "p1", target: "p0" }), s, "the dead don't vote");
  assert.equal(reduce(s, { t: "vote", pid: "p2", target: "p2" }), s, "not yourself");
  s = reduce(s, { t: "vote", pid: "p2", target: "p0" });
  assert.equal(reduce(s, { t: "vote", pid: "p2", target: "p3" }), s, "no changing");
  s = go(s);
  assert.equal(s.verdict.pid, "p0");
});

test("voting for yourself works only when the host allows it", () => {
  const roles = ["mafioso", "mafioso", "jester", "medium", T, T, T, T, T];
  const ballot = (s) => { while (s.phase !== "voting") s = go(s); return s; };
  let s = ballot(deal(roles));
  assert.equal(reduce(s, { t: "vote", pid: "p0", target: "p0" }), s, "off by default");

  // A Mafia member gives themselves up; the vote counts like any other.
  s = ballot(deal(roles, { selfVote: true }));
  assert.equal(viewFor(s, "p0").config.selfVote, true);
  s = vote(s, { p0: "p0", p4: "p0", p5: "p1" });
  assert.equal(s.verdict.pid, "p0");
  // A Medium isn't told about the vote the dead cast for themselves.
  s = night(s, { p3: { target: "p0" } });
  assert.match(notes(s, "p3"), /P0 was with the Mafia.*every one was with the Town/);

  s = vote(deal(roles, { selfVote: true }), { p0: "p0" });
  assert.equal(s.verdict.pid, "p0");
  assert.match(notes(night(s, { p3: { target: "p0" } }), "p3"), /Nobody voted them out but themselves/);

  // A Jester may help themselves along.
  s = vote(deal(roles, { selfVote: true }), { p2: "p2", p4: "p2", p5: "p1" });
  assert.ok(byId(s, "p2").won);
  // In a runoff, only those tied may do it.
  s = vote(deal(roles, { selfVote: true, tie: "runoff" }), { p0: "p0", p4: "p1" });
  assert.equal(reduce(s, { t: "vote", pid: "p5", target: "p5" }), s);
  assert.notEqual(reduce(s, { t: "vote", pid: "p1", target: "p1" }), s);
  // Ranked keeps to fixed rules.
  assert.equal(applyMode({ ...DEFAULT_CONFIG, selfVote: true }, "ranked", 9).selfVote, false);
});

test("ties: nobody, runoff, random", () => {
  const votes = { p1: "p2", p2: "p1" };
  let s = vote(night(deal(["mafioso", T, T, T, T]), {}), votes);
  assert.equal(s.verdict.kind, "tie");
  s = vote(night(deal(["mafioso", T, T, T, T], { tie: "runoff" }), {}), votes);
  assert.equal(s.phase, "voting");
  assert.equal(reduce(s, { t: "vote", pid: "p3", target: "p0" }), s, "only the tied can be chosen");
  s = reduce(s, { t: "vote", pid: "p3", target: "p1" });
  assert.equal(go(s).verdict.pid, "p1");
  s = vote(night(deal(["mafioso", T, T, T, T], { tie: "random" }), {}), votes);
  assert.ok(["p1", "p2"].includes(s.verdict.pid));
});

test("majority and skipping", () => {
  let s = vote(night(deal(["mafioso", T, T, T, T], { majority: true }), {}), { p1: "p0", p2: "p0" });
  assert.equal(s.verdict.kind, "short");
  s = vote(night(deal(["mafioso", T, T, T, T]), {}), { p1: "p0", p2: "skip" });
  assert.equal(s.verdict.kind, "skip");
});

test("couples die together", () => {
  const s0 = deal(["mafioso", T, T, T, T, T]);
  byId(s0, "p1").lover = "p2";
  byId(s0, "p2").lover = "p1";
  const s = night(s0, { p0: { kill: "p1" } });
  assert.equal(alive(s, "p2"), false);
});

test("a peaceful first night kills nobody", () => {
  const s = deal(["mafioso", "serial_killer", T, T, T, T], { peacefulFirstNight: true });
  let n = s;
  while (n.phase !== "night") n = go(n);
  assert.ok(nightPrompt(n, "p0").decoy && nightPrompt(n, "p1").decoy);
});

test("choices nobody was offered are refused", () => {
  let s = deal(["mafioso", "framer", "detective", T, T, T]);
  while (s.phase !== "night") s = go(s);
  for (const [pid, action] of [["p0", { kill: "p1" }], ["p2", { target: "p2" }], ["p2", { target: "ghost" }], ["p0", { kill: "p0" }]]) {
    assert.equal(reduce(s, { t: "night", pid, action }), s, JSON.stringify(action));
  }
});

/* ------------------------------- secrecy ------------------------------- */

test("no view ever contains another player's secret", () => {
  let s = deal(["godfather", "mafioso", "detective", "doctor", "executioner", T, T, T]);
  s = night(s, { p0: { kill: "p7" }, p1: { kill: "p6" }, p2: { target: "p0" }, p3: { target: "p6" } });
  s = reduce(s, { t: "chat", pid: "p0", channel: "town", text: "morning" });
  while (s.phase !== "night") s = go(s);
  s = reduce(s, { t: "chat", pid: "p0", channel: "mafia", text: "SECRETPLAN" });
  s = reduce(s, { t: "night", pid: "p2", action: { target: "p1" } });
  for (const id of ["p2", "p5", "p7", null]) {
    const v = viewFor(s, id);
    for (const p of v.players) if (p.id !== id && p.alive) assert.equal(p.role, undefined, `${id} sees ${p.id}`);
    const raw = JSON.stringify(v);
    assert.ok(!raw.includes("SECRETPLAN"));
    assert.ok(!raw.includes('"flags"') && !raw.includes('"rng"') && !raw.includes('"by":"'));
  }
  assert.ok(JSON.stringify(viewFor(s, "p1")).includes("SECRETPLAN"));
  assert.equal(viewFor(s, "p5").you.familyVotes, null);
});

test("anonymous votes stay anonymous, even afterwards", () => {
  let s = go(go(night(deal(["mafioso", T, T, T, T], { anonymousVotes: true }), {})));
  s = reduce(s, { t: "vote", pid: "p1", target: "p2" });
  assert.equal(viewFor(s, "p2").votes, null);
  assert.equal(viewFor(s, "p2").votesIn, 1);
  s = go(s);
  assert.equal(viewFor(s, "p2").verdict.votes, null);
  assert.equal(viewFor(s, "p2").verdict.counts.p2, 1);
});

/* -------------------------------- setup -------------------------------- */

test("every preset and mode is valid at every size", () => {
  for (let n = 5; n <= 25; n++) {
    for (const { id } of PRESETS) if (id !== "custom") {
      assert.equal(total(presetCounts(id, n)), n, `${id} ${n}`);
      const { errors, warnings, balance } = validate(applyPreset(DEFAULT_CONFIG, id, n), n);
      assert.deepEqual(errors, [], `${id} ${n}`);
      assert.ok(!warnings.some((w) => /heavily/.test(w)), `${id} ${n} reads unbalanced: ${balance}`);
    }
    for (const { id } of MODES) assert.deepEqual(validate(applyMode(applyPreset(DEFAULT_CONFIG, "classic", n), id, n), n).errors, [], `${id} ${n}`);
  }
});

test("random dealing respects sides, switches and uniqueness", () => {
  let k = 0;
  const rng = () => ((k = (k * 16807 + 11) % 2147483647), k / 2147483647);
  for (let i = 0; i < 300; i++) {
    const enabled = { ...DEFAULT_CONFIG.enabled, detective: false, jester: false };
    const config = { ...DEFAULT_CONFIG, dealing: "random", sides: { mafia: 4, neutral: 3 }, enabled, duplicates: i % 2 === 0 };
    const deck = buildDeck(config, 16, rng);
    assert.equal(deck.length, 16);
    assert.ok(!deck.includes("detective") && !deck.includes("jester"));
    const counts = {};
    deck.forEach((r) => (counts[r] = (counts[r] || 0) + 1));
    const s = sidesOf(counts);
    assert.deepEqual([s.mafia, s.neutral, s.town], [4, 3, 9]);
    for (const [r, c] of Object.entries(counts)) if (ROLE[r].unique) assert.equal(c, 1, r);
  }
});

test("bad setups are refused with a reason", () => {
  const bad = (cfg, n, re) => assert.ok(validate({ ...DEFAULT_CONFIG, ...cfg }, n).errors.some((e) => re.test(e)), re.source);
  bad({ roleCounts: { mafioso: 3, townsperson: 3 } }, 6, /win before the first vote/);
  bad({ roleCounts: { townsperson: 6 } }, 6, /at least one Mafia/);
  bad({ roleCounts: { mafioso: 1, townsperson: 3 } }, 4, /at least 5/);
  bad({ roleCounts: { mafioso: 1, townsperson: 9 } }, 8, /too many/);
  bad({ roleCounts: { mafioso: 1, detective: 2, townsperson: 4 } }, 7, /duplicate/);
  bad({ roleCounts: { godfather: 2, townsperson: 6 } }, 8, /Only one Godfather/);
});


/* ---- the guide says what the engine does ---- */

test("guide: every role has rulings and a tip, and every night step has a name", () => {
  assert.deepEqual(Object.keys(GUIDE).sort(), ROLES.map((r) => r.id).sort());
  for (const [id, g] of Object.entries(GUIDE)) assert.ok(g.more.length && g.tip, id);
  assert.deepEqual([...new Set(ROLES.map((r) => r.priority).filter((n) => n < 99))].sort((a, b) => a - b), Object.keys(NIGHT_ORDER).map(Number));
});

test("guide: the table of attacks and defences", () => {
  // Seats: 0 attacker, 1 victim, 2 helper. Doctor and cell are tried against each attack.
  const hit = {
    Ordinary: { role: "mafioso", acts: { p0: { kill: "p1" } } },
    Fire: { role: "arsonist", acts: { p0: { mode: "ignite" } }, prep: (s) => { s.players[0].flags.doused = ["p1"]; } },
  };
  const run = (name, victim, helper, help) => {
    const { role, acts, prep } = hit[name];
    const s = deal([role, victim, helper, T, T, T, T]);
    prep?.(s);
    return alive(night(s, { ...acts, ...help }), "p1");
  };
  for (const name of Object.keys(hit)) {
    const row = ATTACKS.find((a) => a.name === name);
    assert.equal(run(name, "serial_killer", T, {}), row.tough, `${name} against a tough role`);
    assert.equal(run(name, T, "doctor", { p2: { target: "p1" } }), row.care, `${name} against a Doctor`);
    assert.equal(run(name, "survivor", T, { p1: { mode: "vest" } }), row.care, `${name} against a vest`);
    assert.equal(run(name, "veteran", T, { p1: { mode: "alert" } }), row.care, `${name} against an alert`);
    assert.equal(run(name, T, "jailor", { p2: { target: "p1" } }), row.cell, `${name} against a cell`);
  }
  // Strong: a visitor to a Veteran on alert.
  const strong = ATTACKS.find((a) => a.name === "Strong");
  let s = night(deal(["veteran", "serial_killer", "doctor", "mafioso", T, T]), { p0: { mode: "alert" }, p1: { target: "p0" } });
  assert.equal(alive(s, "p1"), strong.tough);
  s = night(deal(["veteran", "serial_killer", "doctor", "mafioso", T, T]), { p0: { mode: "alert" }, p1: { target: "p0" }, p2: { target: "p1" } });
  assert.equal(alive(s, "p1"), strong.care);
  // Execution: nothing helps.
  s = night(deal(["jailor", "serial_killer", "doctor", "mafioso", T, T, T]), {});
  s = night(s, { p0: { target: "p1", mode: "execute" }, p2: { target: "p1" } });
  assert.ok(!alive(s, "p1"));
});

test("guide: the table of readings", () => {
  const who = { Town: "doctor", Godfather: "godfather", "Other Mafia": "spy", "Serial Killer, Arsonist": "arsonist", "Other Neutrals": "witch", "Anyone framed that night": T };
  const word = { Town: "with the Town", Mafia: "with the Mafia", Neutral: "Neutral", Clean: "seems clean", Suspicious: "suspicious" };
  for (const [name, det, sher] of READINGS) {
    const s = night(deal(["detective", "sheriff", who[name], "framer", T, T, T]), { p0: { target: "p2" }, p1: { target: "p2" }, ...(/framed/.test(name) && { p3: { target: "p2" } }) });
    assert.match(notes(s, "p0"), new RegExp(word[det]), name);
    assert.match(notes(s, "p1"), new RegExp(word[sher]), name);
  }
});

test("guide: a Medium's clue never names the Medium", () => {
  for (let seed = 0; seed < 40; seed++) {
    let s = deal(["mafioso", "medium", T, T, T]);
    s.rng = seed;
    s = night(s, { p0: { kill: "p2" } });
    s = night(s, { p1: { target: "p2" } });
    assert.match(notes(s, "p1"), /either P[034] or P[034]/);
  }
});

test("guide: smaller rulings", () => {
  // The Vigilante keeps the bullet if nobody was home, and spends it on a survivor.
  let s = night(deal(["vigilante", "jailor", "doctor", "mafioso", T, T, T]), {});
  assert.equal(byId(night(s, { p0: { target: "p3" }, p1: { target: "p3" } }), "p0").uses, 2);
  s = night(s, { p0: { target: "p4" }, p2: { target: "p4" } });
  assert.equal(byId(s, "p0").uses, 1);
  assert.ok(alive(s, "p4"));
  s = night(s, {});
  assert.ok(alive(s, "p0"), "no guilt when the target lived");

  // Alerts and vests aren't used up in a cell.
  s = night(deal(["jailor", "veteran", "mafioso", T, T, T]), { p0: { target: "p1" }, p1: { mode: "alert" } });
  assert.equal(byId(s, "p1").uses, 3);
  s = night(deal(["jailor", "survivor", "mafioso", T, T, T]), { p0: { target: "p1" }, p1: { mode: "vest" } });
  assert.equal(byId(s, "p1").uses, 3);

  // A Bodyguard stays out of it when the Doctor has it covered.
  s = night(deal(["mafioso", "bodyguard", "doctor", T, T, T]), { p0: { kill: "p3" }, p1: { target: "p3" }, p2: { target: "p3" } });
  assert.equal(living(s).length, 6);

  // Fire spares the prisoner, who has to be doused again.
  s = deal(["arsonist", "jailor", T, T, T, "mafioso", T]);
  s.players[0].flags.doused = ["p2", "p3"];
  s = night(s, { p0: { mode: "ignite" }, p1: { target: "p2" } });
  assert.ok(alive(s, "p2") && !alive(s, "p3"));
  assert.deepEqual(byId(s, "p0").flags.doused, []);

  // The Silencer can come back to someone after a night off.
  s = night(deal(["silencer", T, T, T, T]), { p0: { target: "p1" } });
  s = night(s, {});
  s = night(s, { p0: { target: "p1" } });
  assert.deepEqual(s.silenced, ["p1"]);

  // A Janitor's visit shows, and a Medium still gets the side.
  s = night(deal(["mafioso", "janitor", "lookout", "medium", T, T, T, T]), { p0: { kill: "p4" }, p1: { kill: "p4", mode: "clean" }, p2: { target: "p4" } });
  assert.match(notes(s, "p2"), /P0 and P1|P1 and P0/);
  s = night(s, { p3: { target: "p4" } });
  assert.match(notes(s, "p3"), /P4 was with the Town/);

  // A living couple share whatever win there is.
  s = deal(["mafioso", T, T, T, T]);
  s.players[0].lover = "p1"; s.players[1].lover = "p0";
  s = reduce(s, { t: "modEnd", winner: "mafia" }, 0);
  assert.deepEqual(s.result.winners.sort(), ["p0", "p1"]);
});

test("guide: who wins between two rival killers", () => {
  const last = (a, b) => { const s = deal([a, b, T, T, T]); s.players.slice(2).forEach((p) => (p.alive = false)); return winnerOf(s); };
  assert.equal(last("arsonist", "serial_killer"), "arsonist");
  assert.equal(last("arsonist", "godfather"), "arsonist");
  assert.equal(last("serial_killer", "mafioso"), "serial_killer");
  const s = deal(["serial_killer", T, T, T, T]);
  s.players.slice(2).forEach((p) => (p.alive = false));
  assert.equal(winnerOf(s), "serial_killer");
});
