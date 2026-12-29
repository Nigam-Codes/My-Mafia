/** narrator.js — the storyteller. Lines are chosen by round, so every phone in the room reads the same one. */
import { ROLE, aRole } from "./engine/roles.js";

const NIGHT = ["Night falls. The city closes its eyes.", "The street lamps go out, one by one.", "Another night. Somewhere, a car door shuts softly.", "The rain is back. So are they.", "Lock your doors. It won't help."];
const DAWN = ["Dawn breaks over the city.", "The sun comes up. Not for everyone.", "Morning. The papers are already printed.", "Grey light. Cold coffee. Bad news."];
const QUIET = ["Everyone made it through the night.", "A quiet night. Too quiet.", "No bodies this morning. Somebody got lucky."];
const DAY = ["Talk it over. One of you is lying.", "The floor is open. Watch who looks away.", "Speak now. By tonight it may be too late."];
const at = (list, n) => list[(Math.max(1, n) - 1) % list.length];

export const CAUSES = {
  mafia: "The Mafia paid them a visit.",
  serial_killer: "A single wound. The work of a Serial Killer.",
  vigilante: "Shot by a Vigilante.",
  veteran: "They knocked on the wrong Veteran's door.",
  bodyguard: "Stopped by a Bodyguard.",
  arsonist: "Their house burned to the ground.",
  jailor: "Executed in the Jailor's cell.",
  guilt: "They couldn't live with what they'd done.",
  heartbreak: "They died of a broken heart.",
  unknown: "The scene had been wiped clean.",
  vote: "The town has spoken.",
  left: "They left town.",
  moderator: "By order of the moderator.",
};

export function headline(v) {
  const name = (id) => v.players.find((p) => p.id === id)?.name;
  switch (v.phase) {
    case "reveal": return "The cards are dealt. Look at yours, and tell nobody.";
    case "night": return at(NIGHT, v.round);
    case "dawn": return at(DAWN, v.round);
    case "day": return at(DAY, v.round);
    case "voting": return v.runoff ? `It's a tie. Choose between ${v.runoff.map(name).join(" and ")}.` : "Time to vote.";
    case "verdict": return { out: `The vote falls on ${name(v.verdict?.pid)}.`, tie: "The vote is tied. Nobody is eliminated.", skip: "The town decides to wait. Nobody is eliminated.", short: "No majority. Nobody is eliminated.", none: "Nobody voted. Nobody is eliminated." }[v.verdict?.kind] || "";
    case "over": return OUTCOME[v.result.winner];
    default: return "";
  }
}
export const quietLine = (v) => at(QUIET, v.round);
export const OUTCOME = {
  town: "The Town wins. The city can sleep again.",
  mafia: "The Mafia win. The city belongs to them.",
  serial_killer: "The Serial Killer wins. Nobody is left to tell.",
  arsonist: "The Arsonist wins. Only ashes remain.",
  jester: "The Jester wins. The joke was on everyone.",
  lovers: "Love wins. The last two walk away together.",
  draw: "Nobody wins. The city is empty.",
};
export const OUTCOME_TITLE = { town: "Town wins", mafia: "Mafia wins", serial_killer: "Serial Killer wins", arsonist: "Arsonist wins", jester: "Jester wins", lovers: "Lovers win", draw: "Nobody wins" };

/** What gets read aloud when a phase begins. */
export function spoken(v) {
  if (v.phase !== "dawn" && v.phase !== "verdict") return headline(v);
  const lines = [headline(v)];
  const deaths = v.report.filter((r) => r.kind === "death");
  if (v.phase === "dawn" && !deaths.length) lines.push(quietLine(v));
  for (const d of deaths) {
    const p = v.players.find((x) => x.id === d.pid);
    if (d.cause !== "vote") lines.push(`${p.name} is dead. ${CAUSES[d.cause] || ""}`);
    if (p.role) lines.push(`${p.name} was ${aRole(p.role)}.`);
  }
  return lines.join(" ");
}

/** What a human moderator reads out for each role. */
export const SCRIPT = {
  mafia: "Mafia, open your eyes and find each other. Choose who dies tonight.",
  default: (name) => `${name}, open your eyes.`,
};
