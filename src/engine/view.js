/**
 * view.js — what one person is allowed to know.
 *
 * This is the only thing that ever leaves the host's device. A phone can't
 * leak, or be made to reveal, a secret it was never sent.
 */
import { ROLE } from "./roles.js";
import { byId, living, nightPrompt, countVotes, canChat } from "./engine.js";

const PUBLIC_CONFIG = [
  "mode", "moderator", "anonymousVotes", "changeVotes", "allowSkip", "selfVote", "majority", "tie", "revealRoles",
  "speakingOrder", "discussSec", "voteSec", "nightSec", "ranked", "couples", "pace", "mafiaWin", "mayorPower", "abilities",
];

/** pid null gives the public view: what anyone standing in the room knows. */
export function viewFor(s, pid, now = Date.now()) {
  const me = pid ? byId(s, pid) : null;
  const over = s.phase === "over";
  const openRole = (p) => over || p.flags.revealed || (!p.alive && s.config.revealRoles && !p.death?.hidden);
  const ally = (p) => me && me.team === "mafia" && p.team === "mafia";
  const voting = s.phase === "voting";

  const v = {
    id: s.id, phase: s.phase, round: s.round, startedAt: s.startedAt,
    config: Object.fromEntries(PUBLIC_CONFIG.map((k) => [k, s.config[k]])),
    rolesInPlay: over || s.config.dealing !== "random" ? tallyRoles(s) : null,
    msLeft: s.pausedLeft != null ? (s.hadDeadline ? s.pausedLeft : null) : s.deadline ? Math.max(0, s.deadline - now) : null,
    paused: s.pausedLeft != null,
    players: s.players.map((p) => ({
      id: p.id, uid: p.uid, name: p.name, bot: p.bot, alive: p.alive,
      ...(p.death && { death: { round: p.death.round, cause: publicCause(p.death), hidden: !!p.death.hidden } }),
      ...((openRole(p) || ally(p) || p.id === pid) && { role: p.role }),
      ...(p.flags.revealed && { mayor: true }),
      ...(over && { dealt: p.dealt, won: s.result.winners.includes(p.id), lover: p.lover || null }),
      ...(s.silenced.includes(p.id) && s.phase !== "night" && { silenced: true }),
    })),
    report: s.report.map((r) => (r.kind === "death" ? { ...r, cause: publicCause({ cause: r.cause, hidden: byId(s, r.pid)?.death?.hidden }) } : r)),
    log: s.log.map((l) => (l.cause ? { ...l, cause: publicCause({ cause: l.cause, hidden: byId(s, l.pid)?.death?.hidden }) } : l)),
    accusations: s.accusations.filter((a) => a.round === s.round),
    emotes: s.emotes,
    speaker: s.speaker && s.speaker.at < s.speaker.order.length ? { id: s.speaker.order[s.speaker.at], next: s.speaker.order[s.speaker.at + 1] || null } : null,
    runoff: s.runoff,
    asleep: s.phase === "night" ? living(s).filter((p) => s.night.ready[p.id]).length : null,
    seenCount: s.phase === "reveal" ? Object.keys(s.seen).length : null,
    votesIn: voting ? Object.keys(s.votes).length : null,
    votes: voting && !s.config.anonymousVotes ? { ...s.votes } : null,
    counts: voting && !s.config.anonymousVotes ? countVotes(s) : null,
    verdict: s.verdict && ["verdict", "over"].includes(s.phase)
      ? { ...s.verdict, votes: s.config.anonymousVotes ? null : s.verdict.votes } : null,
    result: s.result,
    chat: { town: s.chat.town },
    you: null,
  };
  if (!me) return v;

  if (me.team === "mafia") v.chat.mafia = s.chat.mafia;
  if (!me.alive || over) v.chat.dead = s.chat.dead;
  v.you = {
    id: me.id, role: me.role, team: me.team, alive: me.alive, uses: me.uses,
    notes: s.notes[pid] || [],
    seen: !!s.seen[pid],
    vote: s.votes[pid] || null,
    won: !!me.won,
    silenced: s.silenced.includes(pid) && s.phase !== "night",
    lover: me.lover || null,
    mark: me.flags.mark || null,
    doused: me.role === "arsonist" ? me.flags.doused || [] : null,
    revealed: !!me.flags.revealed,
    allies: me.team === "mafia" ? s.players.filter((p) => p.team === "mafia" && p.id !== pid).map((p) => p.id) : [],
    prompt: nightPrompt(s, pid),
    action: s.night.actions[pid] || null,
    ready: !!s.night.ready[pid],
    familyVotes: me.team === "mafia" && s.phase === "night"
      ? Object.fromEntries(s.players.filter((p) => p.team === "mafia" && s.night.actions[p.id]?.kill).map((p) => [p.id, s.night.actions[p.id].kill])) : null,
    channels: Object.keys(v.chat).filter((c) => canChat(s, me, c)),
  };
  return v;
}

/** The Town hears how someone died, except when a Janitor has been round. */
const publicCause = (d) => (d.hidden ? "unknown" : d.cause);

function tallyRoles(s) {
  const out = {};
  for (const p of s.players) out[p.dealt] = (out[p.dealt] || 0) + 1;
  return out;
}

export const roleName = (id) => ROLE[id]?.name ?? "Unknown";
