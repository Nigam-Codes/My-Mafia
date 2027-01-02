/**
 * engine.js — the game as a pure function: reduce(state, action, now) → state.
 *
 * No timers, no network, no randomness from outside. The table (session/table.js)
 * decides when to call it; the screens only ever see viewFor() from view.js.
 *
 *   reveal → night → dawn → day → voting → verdict → night → …  → over
 */
import { ROLE, aRole } from "./roles.js";
import { buildDeck, shuffle } from "./setup.js";
import { byId, living, note, killPlayer, random, assignTarget, setRole, nameOf } from "./core.js";
import { nightPrompt, cleanAction, resolveNight } from "./night.js";

export { nightPrompt } from "./night.js";
export { byId, living, nameOf } from "./core.js";

/** Rounds in a row without a death before the game is called a draw. */
const STALEMATE = 6;
const CHAT_KEEP = 80;

export function createGame({ id, players, config, seed, now = Date.now() }) {
  const s = {
    id, config, round: 0, phase: "reveal", rng: seed | 0, startedAt: now,
    players: players.map((p) => ({ id: p.id, uid: p.uid || p.id, name: p.name, bot: !!p.bot, alive: true })),
    notes: {}, night: { actions: {}, ready: {} }, votes: {}, silenced: [], report: [], log: [],
    chat: { town: [], mafia: [], dead: [] }, accusations: [], emotes: [], seq: 0,
    quiet: 0, seen: {}, verdict: null, runoff: null, speaker: null, result: null, deadline: null, pausedLeft: null,
  };
  const deck = shuffle(buildDeck(config, s.players.length, () => random(s)), () => random(s));
  s.players.forEach((p, i) => setRole(s, p.id, deck[i] || "townsperson"));
  s.players.filter((p) => p.role === "executioner").forEach((p) => assignTarget(s, p.id));
  const hearts = shuffle(s.players, () => random(s));
  for (let i = 0; i < config.couples && hearts.length >= 2; i++) {
    const [a, b] = [hearts.pop(), hearts.pop()];
    a.lover = b.id;
    b.lover = a.id;
  }
  s.players.forEach((p) => (p.dealt = p.role));
  return s;
}

/** Actions a player may send for themselves. Everything else is the table's. */
export const PLAYER_ACTIONS = new Set(["seen", "night", "vote", "mayor", "chat", "accuse", "emote", "passTurn"]);

export const EMOTES = ["Liar", "Trust me", "Not me", "Suspicious", "Well played", "Silence", "Applause", "Goodbye"];

export function reduce(state, action, now = Date.now()) {
  const s = structuredClone(state);
  const h = handlers[action.t];
  if (!h) return state;
  return h(s, action, now) === false ? state : s;
}

const enter = (s, phase, seconds, now) => {
  s.phase = phase;
  s.deadline = seconds > 0 ? now + seconds * 1000 : null;
  s.pausedLeft = null;
};

const paced = (s) => s.config.pace === "auto"; // online with the app as moderator

function startNight(s, now) {
  s.round++;
  s.quiet++;
  s.night = { actions: {}, ready: {} };
  s.silenced = [];
  s.report = [];
  s.verdict = null;
  s.accusations = s.accusations.filter((a) => a.round >= s.round - 2);
  enter(s, "night", s.config.pace === "manual" ? 0 : s.config.nightSec, now);
}

function startDay(s, now) {
  if (s.config.speakingOrder) {
    const order = living(s).map((p) => p.id);
    const k = Math.floor(random(s) * order.length);
    s.speaker = { order: [...order.slice(k), ...order.slice(0, k)], at: 0 };
  }
  enter(s, "day", s.config.discussSec, now);
}

function startVoting(s, now) {
  s.votes = {};
  s.speaker = null;
  enter(s, "voting", s.config.voteSec, now);
}

/** Votes a player carries. A revealed Mayor counts three times. */
export const weightOf = (p) => (p.flags.revealed ? 3 : 1);

export function countVotes(s) {
  const counts = {};
  for (const [pid, t] of Object.entries(s.votes)) {
    const p = byId(s, pid);
    if (p?.alive) counts[t] = (counts[t] || 0) + weightOf(p);
  }
  return counts;
}

function closeVoting(s, now) {
  const counts = countVotes(s);
  const out = Object.entries(counts).filter(([id]) => id !== "skip");
  const top = Math.max(0, ...out.map(([, n]) => n));
  let tied = out.filter(([, n]) => n === top).map(([id]) => id);
  const skips = counts.skip || 0;
  const all = living(s).reduce((n, p) => n + weightOf(p), 0);
  const verdict = { counts, votes: { ...s.votes }, pid: null, kind: "none" };

  if (!top) verdict.kind = "none";
  else if (skips >= top) verdict.kind = "skip";
  else if (s.config.majority && top * 2 <= all) verdict.kind = "short";
  else if (tied.length > 1) {
    if (s.config.tie === "runoff" && !s.runoff) {
      s.runoff = tied;
      startVoting(s, now);
      s.log.push({ round: s.round, kind: "runoff", pids: tied });
      return;
    }
    if (s.config.tie === "random") {
      verdict.drawn = tied;
      tied = [tied[Math.floor(random(s) * tied.length)]];
    } else verdict.kind = "tie";
  }
  s.report = [];
  if (tied.length === 1 && verdict.kind === "none" && top) {
    verdict.kind = "out";
    verdict.pid = tied[0];
    killPlayer(s, tied[0], "vote", null, { voters: Object.keys(s.votes).filter((v) => s.votes[v] === tied[0]) });
  } else s.log.push({ round: s.round, kind: verdict.kind });
  s.runoff = null;
  s.verdict = verdict;
  enter(s, "verdict", paced(s) ? 11 : 0, now);
}

/** Who has won, if anyone. Returns a side id, "draw", or null. */
export function winnerOf(s) {
  if (s.config.jesterEndsGame && s.players.some((p) => p.dealt && p.role === "jester" && p.won)) return "jester";
  const alive = living(s);
  if (!alive.length) return "draw";
  const count = (f) => alive.filter(f).length;
  const mafia = count((p) => p.team === "mafia");
  const sk = count((p) => p.role === "serial_killer");
  const fire = count((p) => p.role === "arsonist");
  const town = count((p) => p.team === "town");
  const sides = [mafia, sk, fire].filter(Boolean).length;
  if (alive.length === 2 && alive[0].lover === alive[1].id) return "lovers";
  if (!sides) return town ? "town" : "draw";
  if (sides === 1) {
    const rest = alive.length - mafia - sk - fire;
    if (mafia) return (s.config.mafiaWin === "eliminate" ? town === 0 : mafia >= rest) ? "mafia" : null;
    return rest <= 1 ? (sk ? "serial_killer" : "arsonist") : null;
  }
  // Two killers, nobody else: neither can be voted out, so call it now. Fire
  // gets through anything; after that a knife beats a hired gun.
  if (alive.length === 2) return fire ? "arsonist" : "serial_killer";
  if (s.quiet >= STALEMATE) return "draw";
  return null;
}

function finish(s, winner) {
  const lovers = s.players.filter((p) => p.lover && p.alive);
  const ids = s.players.filter((p) => {
    if (p.won) return true;
    if (winner === "lovers") return lovers.includes(p);
    if (lovers.includes(p)) return true;
    if (p.team === winner) return true;
    if (p.role === winner) return p.alive;
    if (p.role === "survivor") return p.alive;
    if (p.role === "witch") return p.alive && winner !== "town";
    return false;
  }).map((p) => p.id);
  s.result = { winner, winners: ids };
  enter(s, "over", 0, 0);
  s.speaker = null;
}

function proceed(s, now) {
  switch (s.phase) {
    case "reveal":
      return startNight(s, now);
    case "night":
      s.report = [];
      resolveNight(s);
      if (!s.report.some((r) => r.kind === "death")) s.log.push({ round: s.round, kind: "quiet" });
      return enter(s, "dawn", paced(s) ? 9 + 5 * s.report.length : 0, now);
    case "dawn": {
      const w = winnerOf(s);
      return w ? finish(s, w) : startDay(s, now);
    }
    case "day":
      return startVoting(s, now);
    case "voting":
      return closeVoting(s, now);
    case "verdict": {
      const w = winnerOf(s);
      return w ? finish(s, w) : startNight(s, now);
    }
    default:
      return false;
  }
}

const say = (s, channel, msg) => {
  s.chat[channel].push({ id: ++s.seq, round: s.round, phase: s.phase, ...msg });
  if (s.chat[channel].length > CHAT_KEEP) s.chat[channel].shift();
};

/** Which channel this player may write to right now, given what they asked for. */
export function canChat(s, p, channel) {
  if (s.phase === "over") return channel === "town";
  if (channel === "dead") return !p.alive;
  if (!p.alive) return false;
  if (channel === "mafia") return p.team === "mafia" && s.phase === "night";
  return ["day", "voting", "dawn", "verdict", "reveal"].includes(s.phase) && !s.silenced.includes(p.id);
}

const handlers = {
  /* ---------------- what players do ---------------- */
  seen(s, { pid }) {
    if (s.phase !== "reveal" || !byId(s, pid)) return false;
    s.seen[pid] = true;
  },

  night(s, { pid, action, ready = true }) {
    const p = byId(s, pid);
    if (s.phase !== "night" || !p?.alive) return false;
    const clean = cleanAction(nightPrompt(s, pid), action || {});
    if (!clean) return false;
    s.night.actions[pid] = clean;
    s.night.ready[pid] = !!ready;
  },

  vote(s, { pid, target }) {
    const p = byId(s, pid);
    if (s.phase !== "voting" || !p?.alive) return false;
    if (s.votes[pid] && !s.config.changeVotes) return false;
    if (target === null) { delete s.votes[pid]; return; }
    if (target === "skip") { if (!s.config.allowSkip) return false; }
    else if ((target === pid && !s.config.selfVote) || !byId(s, target)?.alive || (s.runoff && !s.runoff.includes(target))) return false;
    s.votes[pid] = target;
  },

  mayor(s, { pid }) {
    const p = byId(s, pid);
    if (!p?.alive || p.role !== "mayor" || p.flags.revealed || !["day", "voting"].includes(s.phase) || !s.config.mayorPower || !s.config.abilities) return false;
    p.flags.revealed = true;
    s.log.push({ round: s.round, kind: "mayor", pid });
    say(s, "town", { kind: "event", text: `${p.name} stands up and reveals they are the Mayor. Their vote now counts three times.` });
  },

  chat(s, { pid, channel, text }) {
    const p = byId(s, pid);
    const clean = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 240);
    if (!p || !clean || !s.chat[channel] || !canChat(s, p, channel)) return false;
    say(s, channel, { from: pid, text: clean });
  },

  /** `proof` is only a claim. Anyone can say they have some. */
  accuse(s, { pid, target, proof }) {
    const p = byId(s, pid);
    if (!p?.alive || !byId(s, target)?.alive || pid === target || !["day", "voting"].includes(s.phase) || s.silenced.includes(pid)) return false;
    if (s.accusations.some((a) => a.from === pid && a.target === target && a.round === s.round)) return false;
    s.accusations.push({ from: pid, target, round: s.round, ...(proof && { proof: true }) });
    say(s, "town", { kind: "accuse", from: pid, target, text: proof ? `claims to have proof against ${nameOf(s, target)}` : `accuses ${nameOf(s, target)}` });
  },

  emote(s, { pid, id }) {
    if (!EMOTES.includes(id) || !byId(s, pid) || s.phase === "night" || (!byId(s, pid).alive && s.phase !== "over")) return false;
    if (s.silenced.includes(pid)) return false;
    s.emotes = [...s.emotes.slice(-11), { n: ++s.seq, from: pid, id }];
  },

  passTurn(s, { pid }) {
    if (!s.speaker || s.speaker.order[s.speaker.at] !== pid) return false;
    s.speaker.at++;
  },

  /* ---------------- what the table does ---------------- */
  advance: (s, _, now) => proceed(s, now),

  pause(s, _, now) {
    if (s.pausedLeft != null || s.phase === "over") return false;
    s.pausedLeft = s.deadline ? Math.max(0, s.deadline - now) : 0;
    s.hadDeadline = !!s.deadline;
    s.deadline = null;
  },
  resume(s, _, now) {
    if (s.pausedLeft == null) return false;
    s.deadline = s.hadDeadline ? now + s.pausedLeft : null;
    s.pausedLeft = null;
  },
  addTime(s, { seconds }, now) {
    if (s.pausedLeft != null) { s.pausedLeft = Math.max(1000, s.pausedLeft + seconds * 1000); s.hadDeadline = true; }
    else s.deadline = Math.max(now + 1000, (s.deadline || now) + seconds * 1000);
  },
  hurry(s, { seconds }, now) {
    if (!s.deadline || s.deadline <= now + seconds * 1000) return false;
    s.deadline = now + seconds * 1000;
  },
  nextSpeaker(s) { if (!s.speaker) return false; s.speaker.at++; },

  /** Someone left for good. Their seat dies with them. */
  remove(s, { pid }) {
    const p = byId(s, pid);
    if (!p?.alive || s.phase === "over") return false;
    killPlayer(s, pid, "left");
    delete s.votes[pid];
    const w = winnerOf(s);
    if (w && s.phase !== "night") finish(s, w);
  },

  /* ---------------- moderator's rulings ---------------- */
  modKill(s, { pid }) { if (!byId(s, pid)?.alive) return false; killPlayer(s, pid, "moderator"); },
  modRevive(s, { pid }) {
    const p = byId(s, pid);
    if (!p || p.alive) return false;
    p.alive = true;
    p.death = null;
    s.report = s.report.filter((r) => r.pid !== pid);
    s.log.push({ round: s.round, kind: "revived", pid });
  },
  modRole(s, { pid, role }) {
    if (!byId(s, pid) || !ROLE[role]) return false;
    setRole(s, pid, role);
    if (role === "executioner") assignTarget(s, pid);
    note(s, pid, `The moderator changed your role. You are now ${aRole(role)}.`);
  },
  modVote(s, { pid, target }) {
    if (s.phase !== "voting" || !byId(s, pid)?.alive) return false;
    if (target && (target === "skip" || byId(s, target)?.alive)) s.votes[pid] = target;
    else delete s.votes[pid];
  },
  modSay(s, { text }) {
    const clean = String(text ?? "").trim().slice(0, 240);
    if (!clean) return false;
    say(s, "town", { kind: "event", text: clean });
  },
  modEnd(s, { winner }) { finish(s, winner || "draw"); },
};

export const everyoneReady = (s) => living(s).every((p) => s.night.ready[p.id]);
export const everyoneVoted = (s) => living(s).every((p) => s.votes[p.id]);
