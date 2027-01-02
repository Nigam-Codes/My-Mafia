/**
 * night.js — what everyone may do tonight, and what happens when they all do
 * it at once.
 *
 * Resolution runs in fixed steps. Each step reads what earlier steps settled,
 * and all attacks land together at the end, so a Doctor who dies tonight still
 * saves their patient and a killer who dies tonight still gets their victim.
 *
 *   1  Jailor locks someone up     (no actions, no visitors)
 *   2  Witch redirects someone
 *   3  Everyone else sets out      (visits are recorded; cells turn people away)
 *   4  Silencer, Framer, Arsonist's petrol
 *   5  Protection                  (Doctor, Bodyguard, vests, alerts)
 *   6  Attacks                     (all at once)
 *   7  Janitor
 *   8  Investigations
 *   9  Medium, Amnesiac
 */
import { ROLE, aRole, REDIRECTABLE, DEED } from "./roles.js";
import { byId, note, killPlayer, living, nameOf, random, assignTarget, setRole } from "./core.js";

export const killsAllowed = (s) => !(s.config.peacefulFirstNight && s.round === 1);

/** The choices this player has tonight. Everyone gets something to tap. */
export function nightPrompt(s, pid) {
  const p = byId(s, pid);
  if (!p || !p.alive || s.phase !== "night") return null;
  const role = ROLE[p.role];
  const alive = living(s).map((q) => q.id);
  const others = alive.filter((id) => id !== pid);
  const ctx = {
    self: pid, others, round: s.round, config: s.config, uses: p.uses, flags: p.flags,
    nonAllies: alive.filter((id) => byId(s, id).team !== p.team),
    dead: s.players.filter((q) => !q.alive).map((q) => q.id),
    killsAllowed: killsAllowed(s),
  };
  const fields = s.config.abilities || p.role === "mafioso"
    ? role.night(ctx).filter((f) => f.options.length) : [];
  if (fields.length) return { fields, decoy: false };
  // Players with nothing to do still get a question, so that nobody can tell
  // roles apart by who taps the screen and for how long.
  return {
    decoy: true,
    fields: [{ key: "suspect", label: "Who do you trust least tonight?", type: "player", options: others, optional: true }],
  };
}

/** Keep only choices the prompt actually offered. Returns null if any is bogus. */
export function cleanAction(prompt, raw) {
  const out = {};
  if (!prompt || typeof raw !== "object" || !raw) return null;
  for (const f of prompt.fields) {
    const v = raw[f.key];
    if (v == null || v === "") continue;
    const ok = f.type === "player" ? f.options.includes(v) : f.options.some((o) => o.value === v);
    if (!ok) return null;
    out[f.key] = v;
  }
  for (const f of prompt.fields) {
    if (f.when && out[f.when[0]] !== f.when[1]) delete out[f.key];
    if (f.not && out[f.key] && out[f.key] === out[f.not]) return null;
  }
  return out;
}

/** Who actually carries out the Mafia's kill: the one a Lookout would see. */
function carrierOf(s, free) {
  const family = living(s).filter((p) => p.team === "mafia" && free(p.id));
  return family.find((p) => p.role === "mafioso") || family.find((p) => p.role === "godfather") || family[0] || null;
}

/** The family's target. The Godfather decides; otherwise the most votes win. */
export function familyTarget(s, acts, free = () => true) {
  const family = living(s).filter((p) => p.team === "mafia" && free(p.id) && acts[p.id]?.kill);
  const boss = family.find((p) => p.role === "godfather");
  if (boss) return acts[boss.id].kill;
  const votes = {};
  for (const p of family) votes[acts[p.id].kill] = (votes[acts[p.id].kill] || 0) + 1;
  const top = Math.max(0, ...Object.values(votes));
  const tied = Object.keys(votes).filter((id) => votes[id] === top);
  return tied.length ? tied[Math.floor(random(s) * tied.length)] : null;
}

export function resolveNight(s) {
  const acts = {};
  for (const p of living(s)) acts[p.id] = { ...(s.night.actions[p.id] || {}) };
  const role = (id) => byId(s, id).role;
  const name = (id) => nameOf(s, id);
  const withRole = (r) => living(s).filter((p) => p.role === r);
  const lethal = killsAllowed(s);
  const tell = (pid, text, data) => note(s, pid, text, data);

  /* 1. The cell */
  const jailed = new Map();
  for (const j of withRole("jailor")) {
    const t = acts[j.id].target;
    if (!t || jailed.has(j.id)) continue;
    jailed.set(t, { by: j.id, execute: acts[j.id].mode === "execute" && j.uses > 0 && !j.flags.lostKey && s.round > 1 && s.config.jailorExecutes });
    acts[t] = {};
    tell(t, "You spent the night in the Jailor's cell. You couldn't act, and nobody could reach you.");
    tell(j.id, `${name(t)} spent the night in your cell.`, { about: t, kind: "jailed" });
  }
  const free = (id) => !jailed.has(id);

  let carrier = carrierOf(s, free);
  const killTarget = familyTarget(s, acts, free);
  let family = lethal && carrier && killTarget ? { by: carrier.id, to: killTarget } : null;

  const alert = new Set();
  for (const v of withRole("veteran")) {
    if (free(v.id) && acts[v.id].mode === "alert" && v.uses > 0) { alert.add(v.id); v.uses--; }
  }

  /* 2. The Witch */
  const visits = [];
  for (const w of withRole("witch")) {
    const { target: a, target2: b } = acts[w.id];
    if (!a || !b) continue;
    w.flags.lastTarget = a;
    if (!free(a)) { tell(w.id, `${name(a)} was behind bars. You couldn't reach them.`); continue; }
    visits.push({ by: w.id, to: a });
    if (alert.has(a) || role(a) === "witch") { tell(w.id, `${name(a)} resisted you.`); continue; }
    if (family && family.by === a) family.to = b;
    else if (REDIRECTABLE.has(role(a)) && canStillAct(s, byId(s, a), b)) {
      acts[a].target = b;
      if (role(a) === "arsonist") acts[a].mode = "douse";
    } else { tell(w.id, `You controlled ${name(a)}, but they had nothing to do.`); continue; }
    tell(a, "A voice that wasn't yours told you where to go tonight. You were controlled.");
    tell(w.id, `You controlled ${name(a)} and sent them to ${name(b)}.`);
  }

  /* 3. Everyone sets out */
  const go = (by, to) => {
    if (!free(to) && jailed.get(to).by !== by) {
      tell(by, `${name(to)} wasn't home. Someone had locked them up.`);
      return false;
    }
    visits.push({ by, to });
    return true;
  };
  if (family && !go(family.by, family.to)) family = null;
  for (const p of living(s)) {
    const a = acts[p.id];
    const visiting = !["witch", "jailor", "medium", "amnesiac", "spy"].includes(p.role) && a.target
      && !(p.role === "arsonist" && a.mode !== "douse") && !(p.role === "doctor" && a.target === p.id);
    if (visiting && !go(p.id, a.target)) delete a.target;
  }
  const janitors = withRole("janitor").filter((p) => acts[p.id].mode === "clean" && p.uses > 0);
  if (family) for (const j of janitors) if (j.id !== family.by) visits.push({ by: j.id, to: family.to });

  /* 4. Meddling */
  const framed = new Set();
  for (const p of withRole("framer")) if (acts[p.id].target) {
    framed.add(acts[p.id].target);
    tell(p.id, `You planted evidence on ${name(acts[p.id].target)}.`);
  }
  s.silenced = [];
  for (const p of withRole("silencer")) {
    const t = acts[p.id].target;
    p.flags.lastTarget = t || null;
    if (!t) continue;
    s.silenced.push(t);
    tell(t, "Someone got to you in the night. You can't speak or chat today, but you can vote.");
    tell(p.id, `${name(t)} won't say a word today.`);
  }

  /* 5. Protection */
  const healed = new Map();
  for (const d of withRole("doctor")) {
    const t = acts[d.id].target;
    if (!t) continue;
    if (t === d.id) { if (d.uses <= 0) continue; d.uses--; }
    healed.set(t, [...(healed.get(t) || []), d.id]);
  }
  const guards = new Map();
  for (const b of withRole("bodyguard")) if (acts[b.id].target) guards.set(acts[b.id].target, [...(guards.get(acts[b.id].target) || []), b.id]);
  const vests = new Set();
  for (const p of withRole("survivor")) if (acts[p.id].mode === "vest" && p.uses > 0) { vests.add(p.id); p.uses--; }

  const defense = (id) => Math.max(
    s.config.abilities ? ROLE[role(id)].defense || 0 : 0,
    healed.has(id) || vests.has(id) || alert.has(id) ? 2 : 0,
    free(id) ? 0 : 3,
  );

  /* 6. Attacks */
  const direct = [];
  const attacks = [];
  if (family) direct.push({ by: family.by, to: family.to, power: 1, cause: "mafia" });
  if (lethal) {
    for (const p of withRole("vigilante")) {
      if (acts[p.id].target && p.uses > 0) { p.uses--; direct.push({ by: p.id, to: acts[p.id].target, power: 1, cause: "vigilante" }); }
    }
    for (const p of withRole("serial_killer")) if (acts[p.id].target) direct.push({ by: p.id, to: acts[p.id].target, power: 1, cause: "serial_killer" });
    for (const p of withRole("arsonist")) {
      if (acts[p.id].mode === "ignite") {
        for (const id of p.flags.doused || []) if (byId(s, id).alive) attacks.push({ by: p.id, to: id, power: 3, cause: "arsonist" });
        p.flags.doused = [];
      } else if (acts[p.id].target) {
        p.flags.doused = [...new Set([...(p.flags.doused || []), acts[p.id].target])];
        tell(p.id, `${name(acts[p.id].target)} is soaked in petrol.`);
      }
    }
    for (const v of alert) for (const by of new Set(visits.filter((x) => x.to === v).map((x) => x.by))) {
      attacks.push({ by: v, to: by, power: 2, cause: "veteran" });
    }
    for (const [id, cell] of jailed) if (cell.execute) {
      byId(s, cell.by).uses--;
      attacks.push({ by: cell.by, to: id, power: 4, cause: "jailor" });
    }
  } else {
    for (const p of withRole("arsonist")) if (acts[p.id].mode === "douse" && acts[p.id].target) {
      p.flags.doused = [...new Set([...(p.flags.doused || []), acts[p.id].target])];
      tell(p.id, `${name(acts[p.id].target)} is soaked in petrol.`);
    }
  }
  for (const p of living(s)) if (p.flags.guilt) attacks.push({ by: null, to: p.id, power: 5, cause: "guilt" });

  for (const a of direct) {
    const guard = (guards.get(a.to) || []).find((g) => g !== a.by && free(g));
    if (guard && a.power > defense(a.to)) {
      guards.set(a.to, guards.get(a.to).filter((g) => g !== guard)); // one attack per bodyguard
      attacks.push({ by: a.by, to: guard, power: a.power, cause: a.cause });
      attacks.push({ by: guard, to: a.by, power: 2, cause: "bodyguard" });
      tell(a.to, "Someone came for you in the night. A Bodyguard stepped in.");
      tell(guard, `You stepped in front of an attack on ${name(a.to)}.`);
    } else attacks.push(a);
  }

  const doomed = new Map();
  for (const a of attacks) {
    if (a.power > defense(a.to)) {
      if (!doomed.has(a.to)) doomed.set(a.to, a);
      continue;
    }
    if (a.by && a.cause !== "veteran" && a.cause !== "bodyguard") tell(a.by, `You attacked ${name(a.to)}, but they survived.`, { about: a.to, kind: "survived" });
    tell(a.to, healed.has(a.to) ? "You were attacked, and a Doctor pulled you through." : "You were attacked, and you survived.");
    for (const d of healed.get(a.to) || []) if (d !== a.to) tell(d, `${name(a.to)} was attacked tonight. You saved them.`, { about: a.to, kind: "saved" });
  }
  const visitorsOf = (id, except) => [...new Set(visits.filter((v) => v.to === id && v.by !== except).map((v) => v.by))];

  /* 7. Clean-up */
  const cleaned = new Set();
  if (family && doomed.get(family.to)?.cause === "mafia") for (const j of janitors) {
    if (!free(j.id) || cleaned.has(family.to)) continue;
    j.uses--;
    cleaned.add(family.to);
    tell(j.id, `You cleaned up. ${name(family.to)} was ${aRole(role(family.to))}.`);
  }

  /* 8. Investigations — read before anyone's role changes */
  const list = (ids) => ids.length ? ids.map(name).join(", ").replace(/, ([^,]*)$/, " and $1") : "nobody";
  for (const p of living(s)) {
    const t = acts[p.id].target;
    if (!t) continue;
    const q = byId(s, t);
    if (p.role === "detective") {
      const side = framed.has(t) ? "mafia" : q.role === "godfather" && s.config.godfatherHidden ? "town" : q.team;
      tell(p.id, `${name(t)} is ${side === "neutral" ? "Neutral" : side === "mafia" ? "with the Mafia" : "with the Town"}.`, { about: t, verdict: side });
    } else if (p.role === "sheriff") {
      const bad = framed.has(t) || q.team === "mafia" || ROLE[q.role].killer;
      tell(p.id, `${name(t)} ${bad ? "is suspicious." : "seems clean."}`, { about: t, verdict: bad ? "suspicious" : "clear" });
    } else if (p.role === "consigliere") {
      tell(p.id, `${name(t)} is ${aRole(q.role)}.`, { about: t, verdict: q.team, role: q.role });
    } else if (p.role === "tracker") {
      const went = [...new Set(visits.filter((v) => v.by === t).map((v) => v.to))];
      tell(p.id, `${name(t)} visited ${list(went)}.`, { about: t, visited: went });
    } else if (p.role === "lookout") {
      const came = visitorsOf(t, p.id);
      tell(p.id, `${name(t)} was visited by ${list(came)}.`, { about: t, visitors: came });
    } else if (p.role === "spy") {
      const did = !free(t) ? "spent the night in a cell"
        : family?.by === t ? "attacked someone"
        : q.role === "janitor" || (q.role === "veteran" && !alert.has(t)) || (q.role === "survivor" && !vests.has(t)) ? null
        : (visits.some((v) => v.by === t) || alert.has(t) || vests.has(t) || acts[t].target) ? DEED[q.role] : null;
      tell(p.id, `${name(t)} ${did || "stayed in"}.`, { about: t });
    }
  }

  /* 9. The dead speak, and are replaced */
  for (const p of withRole("medium")) {
    const t = acts[p.id].target;
    if (!t) continue;
    p.flags.contacted = [...(p.flags.contacted || []), t];
    tell(p.id, spiritSays(s, t, p.id), { about: t, verdict: byId(s, t).team });
  }

  for (const [id, a] of doomed) {
    const victim = byId(s, id);
    if (a.cause === "vigilante" && victim.team === "town") {
      const v = byId(s, a.by);
      v.flags.guilt = true;
      tell(v.id, `${name(id)} was with the Town. You can't live with that. You will die tomorrow night.`);
    }
    if (a.cause === "jailor" && victim.team === "town") {
      byId(s, a.by).flags.lostKey = true;
      tell(a.by, `${name(id)} was with the Town. You throw the key in the river. You can't lock anyone up again.`);
    }
    if (a.cause === "guilt") victim.flags.guilt = false;
  }
  for (const [id, a] of doomed) killPlayer(s, id, a.cause, a.by, { hidden: cleaned.has(id) });

  for (const p of living(s)) {
    const t = p.role === "amnesiac" && acts[p.id]?.target;
    if (!t) continue;
    const became = byId(s, t).role;
    setRole(s, p.id, became);
    if (became === "executioner") assignTarget(s, p.id);
    tell(p.id, `It all comes back. You were ${aRole(became)}.`);
    if (p.team === "mafia") for (const m of living(s)) if (m.team === "mafia" && m.id !== p.id) tell(m.id, `${name(p.id)} has joined the family as ${aRole(became)}.`);
    if (s.config.announceAmnesiac) s.report.push({ kind: "remembered", role: became });
  }
}

/** Can a Witch make this player use their ability on `b`? */
function canStillAct(s, p, b) {
  if (p.role === "vigilante") return p.uses > 0 && s.round > 1 && !p.flags.guilt && killsAllowed(s);
  if (p.role === "serial_killer") return killsAllowed(s) && p.id !== b;
  if (p.role === "doctor") return p.id !== b || p.uses > 0;
  return p.id !== b;
}

/** A clue that narrows things down without solving them. */
function spiritSays(s, id, medium) {
  const p = byId(s, id);
  const side = { mafia: "the Mafia", town: "the Town", neutral: "nobody but themselves" }[p.team];
  const intro = `${p.name} was with ${side}.`;
  if (p.death?.cause === "vote") {
    // Their own vote, if they cast one, says nothing about anyone else.
    const voters = (p.death.voters || []).filter((v) => v !== id);
    if (!voters.length) return `${intro} Nobody voted them out but themselves.`;
    const liars = voters.filter((v) => byId(s, v)?.team !== "town").length;
    return `${intro} Of those who voted them out, ${liars === 0 ? "every one was" : `${liars} ${liars === 1 ? "was not" : "were not"}`} with the Town.`;
  }
  const by = p.death?.by;
  // Naming the Medium as the other suspect would give the killer away.
  const pool = s.players.filter((q) => ![by, id, medium].includes(q.id) && q.alive);
  const other = pool.length ? pool[Math.floor(random(s) * pool.length)] : null;
  if (!by || !other) return `${intro} They'd rather not talk about the end.`;
  const pair = random(s) < 0.5 ? [by, other.id] : [other.id, by];
  return `${intro} They remember a face at the end. It was either ${nameOf(s, pair[0])} or ${nameOf(s, pair[1])}.`;
}
