/**
 * core.js — the small shared pieces the rest of the engine is built from.
 * Everything mutates a draft; engine.js hands these functions a private copy.
 */
import { ROLE } from "./roles.js";

export const byId = (s, id) => s.players.find((p) => p.id === id);
export const nameOf = (s, id) => byId(s, id)?.name ?? "Someone";
export const living = (s) => s.players.filter((p) => p.alive);

/** Seeded randomness kept in the state, so a saved game resumes identically. */
export function random(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Add to a player's private notebook. */
export function note(s, pid, text, data = null) {
  (s.notes[pid] ||= []).push({ round: s.round, text, ...(data && { data }) });
}

export function setRole(s, pid, roleId) {
  const p = byId(s, pid);
  p.role = roleId;
  p.team = ROLE[roleId].team;
  p.uses = ROLE[roleId].uses ?? 0;
  p.flags = {};
}

/** Give an Executioner someone to ruin. */
export function assignTarget(s, pid) {
  const pool = living(s).filter((p) => p.team === "town" && p.id !== pid && !["mayor", "jailor"].includes(p.role));
  const p = byId(s, pid);
  if (!pool.length) return setRole(s, pid, "jester");
  p.flags.mark = pool[Math.floor(random(s) * pool.length)].id;
}

export function killPlayer(s, pid, cause, by = null, { hidden = false, voters } = {}) {
  const p = byId(s, pid);
  if (!p || !p.alive) return;
  p.alive = false;
  p.death = { round: s.round, cause, by, hidden, ...(voters && { voters }) };
  s.quiet = 0;
  for (const [v, t] of Object.entries(s.votes)) if (v === pid || t === pid) delete s.votes[v];
  if (s.runoff) s.runoff = s.runoff.filter((id) => id !== pid);
  s.report.push({ kind: "death", pid, cause });
  s.log.push({ round: s.round, kind: "death", pid, cause });
  if (cause === "vote") {
    if (p.role === "jester") p.won = true;
    for (const e of living(s)) if (e.role === "executioner" && e.flags.mark === pid) {
      e.won = true;
      note(s, e.id, `${p.name} is gone, and everyone thinks it was their own idea. You've won.`);
    }
  } else {
    for (const e of living(s)) if (e.role === "executioner" && e.flags.mark === pid && !e.won) {
      setRole(s, e.id, "jester");
      note(s, e.id, `${p.name} died before you could ruin them. You are now the Jester.`);
    }
  }
  if (p.lover) killPlayer(s, p.lover, "heartbreak", null);
}
