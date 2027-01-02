/**
 * setup.js — turning a host's settings into a deal: presets, random fill,
 * validation and a rough balance reading.
 */
import { ROLE, ROLES } from "./roles.js";

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 25;

/** The usual share of Mafia for a table of n: a little under a third. */
export const mafiaFor = (n) => (n <= 6 ? 1 : n <= 9 ? 2 : n <= 12 ? 3 : n <= 16 ? 4 : n <= 20 ? 5 : 6);

export const DEFAULT_CONFIG = {
  mode: "classic",
  preset: "classic",
  dealing: "exact", // "exact": roleCounts is the deal. "random": sides are fixed, roles drawn from `enabled`.
  sides: { mafia: 2, neutral: 0 },
  roleCounts: {},
  enabled: Object.fromEntries(ROLES.map((r) => [r.id, true])),
  duplicates: false,

  moderator: "auto", // or "human"
  discussSec: 180,
  voteSec: 60,
  nightSec: 60, // 0 means no limit, for all three
  speakingOrder: false,

  anonymousVotes: false,
  changeVotes: true,
  allowSkip: true,
  selfVote: false, // may players vote themselves out?
  majority: false, // needs more than half, rather than simply the most
  tie: "none", // none | runoff | random
  revealRoles: true,

  abilities: true,
  peacefulFirstNight: false,
  jailorExecutes: true,
  mayorPower: true,
  godfatherHidden: true,
  announceAmnesiac: true,
  morningPass: true, // pass-and-play: hand the phone round for private results at dawn

  mafiaWin: "parity", // or "eliminate"
  jesterEndsGame: false,
  couples: 0,
  ranked: false,
};

export const PRESETS = [
  { id: "classic", name: "Classic Mafia", blurb: "Mafia, a Detective and a Doctor. The game everyone knows." },
  { id: "beginner", name: "Beginner", blurb: "Gentle roles and a first night where nobody dies." },
  { id: "intermediate", name: "Intermediate", blurb: "Specialists on both sides, and one wild card." },
  { id: "advanced", name: "Advanced", blurb: "Lies, alibis and a lone killer. For regulars." },
  { id: "chaos", name: "Chaos", blurb: "Many Neutrals with many agendas. Trust nothing." },
  { id: "custom", name: "Custom", blurb: "Pick every role yourself." },
];

const FILL = {
  classic: { mafia: ["mafioso"], town: ["detective", "doctor"], neutral: [], neutrals: () => 0 },
  beginner: { mafia: ["godfather", "mafioso"], town: ["detective", "doctor", "sheriff"], neutral: ["jester"], neutrals: (n) => (n >= 8 ? 1 : 0) },
  intermediate: {
    mafia: ["godfather", "mafioso", "consigliere", "silencer", "framer", "janitor"],
    town: ["detective", "doctor", "bodyguard", "lookout", "sheriff", "vigilante", "mayor", "tracker"],
    neutral: ["jester", "survivor", "executioner"], neutrals: (n) => (n < 7 ? 0 : n < 12 ? 1 : n < 18 ? 2 : 3),
  },
  advanced: {
    mafia: ["godfather", "consigliere", "framer", "janitor", "silencer", "spy"],
    town: ["sheriff", "doctor", "detective", "tracker", "jailor", "bodyguard", "veteran", "lookout", "medium", "vigilante", "mayor"],
    neutral: ["executioner", "serial_killer", "witch", "amnesiac"], neutrals: (n) => (n < 8 ? 0 : n < 11 ? 1 : n < 15 ? 2 : n < 20 ? 3 : 4),
  },
  chaos: {
    mafia: ["godfather", "silencer", "framer", "consigliere", "janitor", "spy"],
    town: ["detective", "doctor", "vigilante", "veteran", "jailor", "bodyguard", "medium", "sheriff", "lookout", "tracker", "mayor"],
    neutral: ["jester", "serial_killer", "witch", "executioner", "arsonist", "amnesiac", "survivor"],
    neutrals: (n) => Math.min(7, n < 7 ? 1 : Math.round(n / 3.4)),
  },
};

/** The roles a preset deals to a table of n. */
export function presetCounts(id, n) {
  const f = FILL[id] || FILL.classic;
  const counts = {};
  const add = (r) => (counts[r] = (counts[r] || 0) + 1);
  const neutrals = f.neutrals(n);
  let mafia = mafiaFor(n);
  // Neutrals who kill do some of the Mafia's work, so the family shrinks to match.
  const killers = f.neutral.slice(0, neutrals).filter((r) => ROLE[r].killer).length;
  if (mafia - killers >= 1 && n < 20) mafia -= killers;
  for (let i = 0; i < mafia; i++) add(f.mafia[i] || "mafioso");
  for (let i = 0; i < neutrals; i++) add(f.neutral[i]);
  const town = n - mafia - neutrals;
  // Always leave a townsperson or two for the liars to hide behind.
  const spare = id === "chaos" && n > 8 ? 0 : id === "chaos" || id === "advanced" ? 1 : 2;
  const specials = Math.min(f.town.length, Math.max(1, town - spare), n <= 6 && spare ? 2 : 99);
  for (let i = 0; i < town; i++) add(i < specials ? f.town[i] : "townsperson");
  return counts;
}

export function applyPreset(config, id, n) {
  if (id === "custom") return { ...config, preset: "custom" };
  const roleCounts = presetCounts(id, n);
  return { ...config, preset: id, dealing: "exact", roleCounts, sides: sidesOf(roleCounts), peacefulFirstNight: id === "beginner" };
}

export const MODES = [
  { id: "classic", name: "Classic Mafia", blurb: "Traditional social deduction, at a comfortable pace." },
  { id: "chaos", name: "Chaos", blurb: "Several Neutrals and unusual abilities.", preset: "chaos" },
  { id: "noreveal", name: "No Reveal", blurb: "The dead keep their secrets.", set: { revealRoles: false } },
  { id: "speed", name: "Speed", blurb: "A minute to talk, twenty seconds to vote.", set: { discussSec: 60, voteSec: 20, nightSec: 25 } },
  { id: "ranked", name: "Ranked", blurb: "Fixed rules, no bots, rating on the line.", preset: "intermediate", ranked: true, set: { ranked: true, tie: "runoff", anonymousVotes: false, changeVotes: true, discussSec: 180, voteSec: 45, nightSec: 45 } },
  { id: "couples", name: "Couples", blurb: "Secret sweethearts. If one dies, so does the other.", set: { couples: 1 } },
  { id: "custom", name: "Custom rules", blurb: "Change anything you like.", preset: null },
];

const MODE_FIELDS = ["revealRoles", "discussSec", "voteSec", "nightSec", "couples", "ranked", "tie", "anonymousVotes", "changeVotes", "selfVote"];

export function applyMode(config, id, n) {
  const mode = MODES.find((m) => m.id === id) || MODES[0];
  if (id === "custom") return { ...config, mode: "custom", ranked: false };
  const base = { ...config, mode: id };
  for (const k of MODE_FIELDS) base[k] = DEFAULT_CONFIG[k];
  Object.assign(base, mode.set);
  if (id === "couples" && n >= 12) base.couples = 2;
  const preset = mode.preset || (["chaos", "custom"].includes(config.preset) && id !== config.mode ? "classic" : config.preset);
  return applyPreset(base, preset, n);
}

/** Re-fit settings when the number of players changes. */
export function resize(config, n) {
  if (config.preset !== "custom") return applyPreset(config, config.preset, n);
  if (config.dealing === "random") return config;
  // A hand-picked deal is topped up or trimmed with plain townsfolk only.
  const counts = { ...config.roleCounts };
  const diff = n - total(counts);
  counts.townsperson = Math.max(0, (counts.townsperson || 0) + diff);
  return { ...config, roleCounts: counts, sides: sidesOf(counts) };
}

export const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);

export function sidesOf(counts) {
  const s = { mafia: 0, town: 0, neutral: 0 };
  for (const [id, n] of Object.entries(counts)) if (ROLE[id]) s[ROLE[id].team] += n;
  return s;
}

export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The exact list of role ids to deal, one per player. */
export function buildDeck(config, n, rng) {
  if (!config.abilities) {
    const mafia = config.dealing === "random" ? config.sides.mafia : sidesOf(config.roleCounts).mafia;
    return Array.from({ length: n }, (_, i) => (i < mafia ? "mafioso" : "townsperson"));
  }
  if (config.dealing === "exact") {
    return Object.entries(config.roleCounts).flatMap(([id, c]) => Array(c).fill(id));
  }
  const draw = (team, count, filler) => {
    const pool = ROLES.filter((r) => r.team === team && config.enabled[r.id] && r.id !== filler);
    const out = [];
    let bag = shuffle(pool, rng);
    while (out.length < count) {
      if (!bag.length) {
        const again = config.duplicates ? pool.filter((r) => !r.unique) : [];
        if (!again.length) break;
        bag = shuffle(again, rng);
      }
      out.push(bag.pop().id);
    }
    // Plain members pad out a side once its specialists run dry.
    while (filler && out.length < count) out.push(filler);
    return out;
  };
  const { mafia, neutral } = config.sides;
  const town = n - mafia - neutral;
  // Leave room for ordinary citizens so a random game isn't all specialists.
  const plain = config.enabled.townsperson ? Math.floor(town / 4) : 0;
  return [
    ...draw("mafia", mafia, "mafioso"),
    ...draw("neutral", neutral, null),
    ...draw("town", town - plain, "townsperson"),
    ...Array(plain).fill("townsperson"),
  ];
}

/** Sum of role strengths. Around zero is fair; positive favours the Town. */
export function balance(counts) {
  const n = total(counts);
  const raw = Object.entries(counts).reduce((s, [id, c]) => s + (ROLE[id]?.power || 0) * c, 0);
  // What a side gains from sheer numbers: informed minorities get stronger as
  // they near parity, which role strengths alone don't capture.
  const { mafia } = sidesOf(counts);
  const share = n ? mafia / n : 0;
  return Math.round(raw / Math.sqrt(n || 1) + (0.24 - share) * 25);
}

/** { errors, warnings, balance } — errors block the start, warnings don't. */
export function validate(config, n) {
  const errors = [];
  const warnings = [];
  if (n < MIN_PLAYERS) errors.push(`You need at least ${MIN_PLAYERS} players. You have ${n}.`);
  if (n > MAX_PLAYERS) errors.push(`${MAX_PLAYERS} players is the most a game can hold.`);

  const exact = config.dealing === "exact" || !config.abilities;
  const counts = config.roleCounts;
  const sides = config.dealing === "random"
    ? { mafia: config.sides.mafia, neutral: config.sides.neutral, town: n - config.sides.mafia - config.sides.neutral }
    : sidesOf(counts);
  const has = (id) => (config.dealing === "random" ? sides[ROLE[id].team] > 0 && config.enabled[id] : (counts[id] || 0) > 0);
  const name = (id) => ROLE[id].name;

  if (config.dealing === "exact" && total(counts) !== n) {
    const d = total(counts) - n;
    errors.push(d > 0 ? `There ${d === 1 ? "is 1 role" : `are ${d} roles`} too many for ${n} players.` : `${-d} more role${d === -1 ? "" : "s"} needed for ${n} players.`);
  }
  if (config.dealing === "exact") {
    for (const [id, c] of Object.entries(counts)) {
      if (c > 1 && ROLE[id].unique) errors.push(`Only one ${name(id)} can be in a game.`);
      else if (c > 1 && !config.duplicates && !ROLE[id].basic && id !== "mafioso") errors.push(`There are ${c} ${name(id)}s. Turn on duplicate roles to allow that.`);
    }
  }
  if (sides.town < 1) errors.push("There's nobody left on the Town's side.");
  const killer = has("serial_killer") || has("arsonist");
  if (sides.mafia < 1 && !(config.dealing === "exact" && killer && config.abilities)) errors.push("Add at least one Mafia member, or a Serial Killer or Arsonist.");
  if (sides.mafia > 0 && sides.mafia >= n - sides.mafia && config.mafiaWin === "parity") errors.push("The Mafia would win before the first vote. Lower their number.");
  if (config.dealing === "random") {
    const pool = ROLES.filter((r) => r.team === "neutral" && config.enabled[r.id]);
    const room = config.duplicates && pool.some((r) => !r.unique) ? Infinity : pool.length;
    if (sides.neutral > room) errors.push(`Only ${room} Neutral role${room === 1 ? " is" : "s are"} switched on, but ${sides.neutral} are needed.`);
  }
  if (config.couples * 2 > n - 2) errors.push("Too many couples for this many players.");

  let score = 0;
  if (exact && config.abilities && total(counts)) {
    score = balance(counts);
    if (score >= 7) warnings.push("This favours the Town heavily. Add a Mafia member or drop a Town specialist.");
    if (score <= -7) warnings.push("This favours the killers heavily. Add a Town specialist or drop a Mafia member.");
  } else if (sides.mafia / n > 0.36) warnings.push("That's a lot of Mafia for this table. The Town will struggle.");
  else if (sides.mafia && sides.mafia / n < 0.15) warnings.push("That's very few Mafia for this table. The Town should win easily.");

  if (!config.abilities && sides.neutral) warnings.push("Special abilities are off, so Neutral players will be dealt as Townsfolk.");
  if (config.abilities && exact) {
    if (has("serial_killer") && has("arsonist") && n < 10) warnings.push("A Serial Killer and an Arsonist both need to be the last one standing. With so few players that ends fast.");
    if ((counts.jester || 0) + (counts.executioner || 0) >= 2 && n < 10) warnings.push("The Jester and Executioner both want strange votes. In a small game that drowns out the real clues.");
    if (has("jester") && config.jesterEndsGame) warnings.push("A Jester who gets voted out will end the game for everyone.");
    if (has("framer") && !has("detective") && !has("sheriff")) warnings.push("A Framer has nobody to fool without a Detective or Sheriff.");
    if (has("janitor") && !config.revealRoles) warnings.push("A Janitor has nothing to hide when roles aren't revealed.");
    if (has("executioner") && !Object.keys(counts).some((id) => ROLE[id].team === "town" && !["mayor", "jailor"].includes(id) && counts[id])) errors.push("The Executioner needs a Town member to target, other than the Mayor or Jailor.");
    if (has("witch") && has("survivor") && sides.mafia + (killer ? 1 : 0) < 2) warnings.push("With so few killers, a Witch and a Survivor may have little to do.");
  }
  return { errors, warnings, balance: score, sides };
}
