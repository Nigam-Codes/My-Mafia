/**
 * bots.js — stand-in players, for a quick game alone or to fill a table.
 *
 * A bot is handed exactly the view a person in its seat would get, so it can't
 * cheat. It keeps no memory of its own: everything it believes is worked out
 * from its notes and from what has been said and done in public.
 */
const pick = (list, rng) => (list.length ? list[Math.floor(rng() * list.length)] : null);

/** How guilty each living player looks to this bot. */
export function suspicion(view, rng = Math.random) {
  const me = view.you;
  const alive = view.players.filter((p) => p.alive && p.id !== me.id);
  const score = Object.fromEntries(alive.map((p) => [p.id, rng() * 1.2]));
  const add = (id, n) => { if (id in score) score[id] += n; };
  for (const n of me.notes) {
    const d = n.data;
    if (!d?.about) continue;
    if (d.verdict === "mafia" || d.verdict === "suspicious") add(d.about, 9);
    if (d.verdict === "town" || d.verdict === "clear" || d.kind === "saved") add(d.about, -6);
    if (d.verdict === "neutral") add(d.about, 1.5);
  }
  for (const a of view.accusations) if (a.from !== me.id) add(a.target, a.proof ? 4 : 0.6);
  // People who helped vote out a Town member look worse for it.
  const v = view.verdict;
  if (v?.votes && v.pid) {
    const out = view.players.find((p) => p.id === v.pid);
    if (out?.role) for (const [from, to] of Object.entries(v.votes)) if (to === v.pid) add(from, MAFIA.has(out.role) ? -1.5 : 0.8);
  }
  for (const p of alive) if (p.mayor) score[p.id] -= 8;
  for (const id of me.allies) add(id, -50);
  if (me.lover) add(me.lover, -50);
  if (me.mark) add(me.mark, 12);
  return score;
}

const MAFIA = new Set(["godfather", "mafioso", "consigliere", "silencer", "framer", "janitor", "spy"]);

const top = (score, among, rng) => {
  const list = among.filter((id) => id in score).sort((a, b) => score[b] - score[a]);
  return list.length ? (rng() < 0.8 ? list[0] : pick(list.slice(0, 3), rng)) : null;
};

export function botNight(view, rng = Math.random) {
  const me = view.you;
  if (!me?.prompt) return {};
  const act = {};
  const fields = Object.fromEntries(me.prompt.fields.map((f) => [f.key, f]));
  const known = new Set(me.notes.filter((n) => n.data?.verdict).map((n) => n.data.about));
  const score = suspicion(view, rng);
  if (fields.kill) {
    const said = Object.values(me.familyVotes || {}).filter((id) => fields.kill.options.includes(id));
    const mayor = view.players.find((p) => p.mayor && fields.kill.options.includes(p.id));
    act.kill = said[0] || mayor?.id || pick(fields.kill.options.filter((id) => id !== me.lover), rng);
  }
  const t = fields.target;
  const pool = t ? t.options.filter((id) => id !== me.lover) : [];
  const evidence = me.notes.filter((n) => ["mafia", "suspicious"].includes(n.data?.verdict)).map((n) => n.data.about);
  switch (me.role) {
    case "vigilante": act.target = pool.find((id) => evidence.includes(id)) || (view.round > 2 && rng() < 0.35 ? top(score, pool, rng) : null); break;
    case "veteran": if (rng() < 0.35) act.mode = "alert"; break;
    case "survivor": if (rng() < 0.45) act.mode = "vest"; break;
    case "janitor": if (fields.mode && rng() < 0.6) act.mode = "clean"; break;
    case "arsonist": {
      const n = (me.doused || []).filter((id) => view.players.find((p) => p.id === id)?.alive).length;
      const alive = view.players.filter((p) => p.alive).length;
      if (fields.mode.options.length > 1 && (n >= 3 || n >= alive - 2)) act.mode = "ignite";
      else { act.mode = "douse"; act.target = pick(pool, rng); }
      break;
    }
    case "jailor": if (t) { act.target = top(score, pool, rng); if (fields.mode) act.mode = "detain"; } break;
    case "witch": act.target = pick(pool, rng); act.target2 = pick(fields.target2.options.filter((id) => id !== act.target), rng); break;
    case "doctor": case "bodyguard": act.target = pool.find((id) => view.players.find((p) => p.id === id)?.mayor) || pick(pool, rng); break;
    case "amnesiac": if (rng() < 0.5) act.target = pick(pool, rng); break;
    default:
      if (t) act.target = pick(pool.filter((id) => !known.has(id)), rng) || pick(pool, rng);
      if (fields.suspect) act.suspect = top(score, fields.suspect.options, rng);
  }
  for (const k of Object.keys(act)) if (act[k] == null) delete act[k];
  if (act.target2 && !act.target) delete act.target2;
  return act;
}

export function botVote(view, rng = Math.random) {
  const me = view.you;
  const options = view.players.filter((p) => p.alive && p.id !== me.id && (!view.runoff || view.runoff.includes(p.id))).map((p) => p.id);
  const score = suspicion(view, rng);
  // Pile on a little: people follow votes they can see.
  if (view.votes) for (const [from, to] of Object.entries(view.votes)) if (to in score && from !== me.id) score[to] += 0.8;
  const best = top(score, options, rng);
  if (view.config.allowSkip && (!best || (score[best] < 1.1 && rng() < 0.5))) return "skip";
  return best || (view.config.allowSkip ? "skip" : pick(options, rng));
}

const HUNCHES = [
  "I don't like how quiet {x} has been.", "{x}, where were you last night?", "Something's off about {x}.",
  "My money's on {x}.", "{x} was very quick to point fingers.", "Watch {x}. That's all I'll say.",
];
const DENIALS = ["It wasn't me. Look somewhere else.", "You're making a mistake.", "Funny, that's what the Mafia would say.", "I've got nothing to hide."];

/** Something to say today, or null. */
export function botTalk(view, rng = Math.random) {
  const me = view.you;
  if (!me.alive || !me.channels.includes("town")) return null;
  const said = view.chat.town.filter((m) => m.from === me.id && m.round === view.round).length;
  if (said >= 2) return null;
  const name = (id) => view.players.find((p) => p.id === id)?.name;
  const alive = new Set(view.players.filter((p) => p.alive).map((p) => p.id));
  if (me.role === "mayor" && !me.revealed && view.round >= 2 && rng() < 0.3) return { t: "mayor" };
  const hit = me.notes.find((n) => n.round === view.round && ["mafia", "suspicious"].includes(n.data?.verdict) && alive.has(n.data.about));
  if (hit && me.team === "town" && !said) {
    return { t: "chat", channel: "town", text: `I looked into ${name(hit.data.about)} last night. ${me.role === "sheriff" ? "Very suspicious" : "They're with the Mafia"}.`, accuse: hit.data.about, proof: true };
  }
  if (view.accusations.some((a) => a.target === me.id) && rng() < 0.5) return { t: "chat", channel: "town", text: pick(DENIALS, rng) };
  if (rng() < 0.55) return null;
  const x = top(suspicion(view, rng), [...alive].filter((id) => id !== me.id && !me.allies.includes(id)), rng);
  return x && { t: "chat", channel: "town", text: pick(HUNCHES, rng).replace("{x}", name(x)), accuse: x, proof: me.team === "mafia" && rng() < 0.12 };
}

export const BOT_NAMES = ["Vito", "Rosa", "Sal", "Pearl", "Enzo", "Dot", "Frankie", "Ines", "Moe", "Lena", "Gus", "Viola", "Artie", "Nell", "Bruno", "Odette", "Mickey", "Hattie", "Leo", "Carmen", "Otis", "Mabel", "Dante", "Ruth", "Sonny"];
