/**
 * store.js — what this device remembers: your profile, settings, friends, and
 * the record of every finished game it was part of. There's no server and no
 * account, so leaderboards rank the people you've actually played with.
 */
import { ROLE } from "./engine/roles.js";

const memory = {};
export function load(key, fallback) {
  try { const v = localStorage.getItem("mafia:" + key); return v == null ? memory[key] ?? fallback : JSON.parse(v); } catch { return memory[key] ?? fallback; }
}
export function save(key, value) {
  memory[key] = value;
  try { value == null ? localStorage.removeItem("mafia:" + key) : localStorage.setItem("mafia:" + key, JSON.stringify(value)); } catch { /* storage blocked: lasts until reload */ }
}

const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join("");

const listeners = new Set();
let version = 0;
export const store = {
  subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  snapshot: () => version,
  me: load("me", null) || { uid: rid(), name: "", avatar: { crest: Math.floor(Math.random() * 12) } },
  settings: { sound: true, volume: 0.6, voice: true, motion: true, ...load("settings", {}) },
  people: load("people", {}),
  friends: load("friends", []),
  recorded: load("recorded", []),
  setMe(patch) { store.me = { ...store.me, ...patch }; if (store.people[store.me.uid]) Object.assign(store.people[store.me.uid], { name: store.me.name, avatar: store.me.avatar }), save("people", store.people); save("me", store.me); bump(); },
  setSettings(patch) { store.settings = { ...store.settings, ...patch }; save("settings", store.settings); bump(); },
  toggleFriend(uid) { store.friends = store.friends.includes(uid) ? store.friends.filter((f) => f !== uid) : [...store.friends, uid]; save("friends", store.friends); bump(); },
  clearRecord() { store.people = {}; store.recorded = []; store.friends = []; save("people", {}); save("recorded", []); save("friends", []); bump(); },
  record: recordGame,
};
save("me", store.me);
function bump() { version++; listeners.forEach((f) => f()); }

/** Stable id for a name typed into a shared phone. */
export const localUid = (name) => {
  const n = name.trim().toLowerCase();
  return n && n === store.me.name.trim().toLowerCase() ? store.me.uid : "local:" + n;
};

const blank = (p) => ({ uid: p.uid, name: p.name, avatar: null, games: 0, wins: 0, sides: { town: [0, 0], mafia: [0, 0], neutral: [0, 0] }, roles: {}, rating: 1000, ranked: 0, streak: 0, history: [], badges: {} });

export const BADGES = [
  { id: "first", name: "Made member", how: "Finish your first game", test: (p) => p.games >= 1 },
  { id: "win1", name: "First blood", how: "Win a game", test: (p) => p.wins >= 1 },
  { id: "ten", name: "Regular", how: "Play 10 games", test: (p) => p.games >= 10 },
  { id: "fifty", name: "Part of the furniture", how: "Play 50 games", test: (p) => p.games >= 50 },
  { id: "boss", name: "The boss", how: "Win as the Godfather", test: (p) => p.roles.godfather?.[1] >= 1 },
  { id: "case", name: "Case closed", how: "Win as the Detective", test: (p) => p.roles.detective?.[1] >= 1 },
  { id: "laugh", name: "Last laugh", how: "Win as the Jester", test: (p) => p.roles.jester?.[1] >= 1 },
  { id: "alone", name: "Party of one", how: "Win as the Serial Killer or Arsonist", test: (p) => (p.roles.serial_killer?.[1] || 0) + (p.roles.arsonist?.[1] || 0) >= 1 },
  { id: "family", name: "Family business", how: "Win 5 games with the Mafia", test: (p) => p.sides.mafia[1] >= 5 },
  { id: "pillar", name: "Pillar of the community", how: "Win 10 games with the Town", test: (p) => p.sides.town[1] >= 10 },
  { id: "streak", name: "On a roll", how: "Win 3 games in a row", test: (p, x) => x.streak >= 3 },
  { id: "actor", name: "Character actor", how: "Play 10 different roles", test: (p) => Object.keys(p.roles).length >= 10 },
];

/** Take down a finished game, once. `view` is anyone's view of it. */
function recordGame(view, avatars = {}) {
  if (view.phase !== "over" || store.recorded.includes(view.id)) return [];
  store.recorded = [...store.recorded.slice(-300), view.id];
  save("recorded", store.recorded);
  const people = { ...store.people };
  const humans = view.players.filter((p) => !p.bot);
  const ratingOf = (uid) => people[uid]?.rating ?? 1000;
  const mean = (l) => (l.length ? l.reduce((a, p) => a + ratingOf(p.uid), 0) / l.length : 1000);
  const [won, lost] = [mean(humans.filter((p) => p.won)), mean(humans.filter((p) => !p.won))];
  const fresh = [];
  for (const p of humans) {
    const r = structuredClone(people[p.uid] || blank(p));
    const side = ROLE[p.role].team;
    r.name = p.name;
    r.avatar = avatars[p.id] || r.avatar;
    r.games++;
    r.sides[side][0]++;
    r.roles[p.role] ||= [0, 0];
    r.roles[p.role][0]++;
    if (p.won) { r.wins++; r.sides[side][1]++; r.roles[p.role][1]++; r.streak++; } else r.streak = 0;
    let delta = 0;
    if (view.config.ranked) {
      // Elo against the average of the other result.
      const expected = 1 / (1 + 10 ** (((p.won ? lost : won) - r.rating) / 400));
      delta = Math.round(28 * ((p.won ? 1 : 0) - expected));
      r.rating += delta;
      r.ranked++;
    }
    r.history = [{ id: view.id, at: Date.now(), role: p.role, won: p.won, winner: view.result.winner, players: view.players.length, rounds: view.round, ...(delta && { delta }) }, ...r.history].slice(0, 20);
    for (const b of BADGES) if (!r.badges[b.id] && b.test(r, r)) { r.badges[b.id] = Date.now(); if (p.uid === store.me.uid) fresh.push(b); }
    people[p.uid] = r;
  }
  store.people = people;
  save("people", people);
  bump();
  return fresh;
}

const rate = ([g, w]) => (g ? w / g : 0);
/** Boards. `min` keeps one lucky game from topping a percentage board. */
export const BOARDS = [
  { id: "rate", name: "Highest win rate", min: 3, score: (p) => (p.games >= 3 ? p.wins / p.games : null), show: (p) => `${Math.round((100 * p.wins) / p.games)}%`, need: "3 games to qualify" },
  { id: "mafia", name: "Most Mafia victories", score: (p) => p.sides.mafia[1] || null, show: (p) => p.sides.mafia[1] },
  { id: "town", name: "Most Town victories", score: (p) => p.sides.town[1] || null, show: (p) => p.sides.town[1] },
  { id: "games", name: "Most games played", score: (p) => p.games || null, show: (p) => p.games },
  { id: "detective", name: "Best Detective", score: (p) => (p.roles.detective ? p.roles.detective[1] + rate(p.roles.detective) : null), show: (p) => `${p.roles.detective[1]} of ${p.roles.detective[0]} won`, need: "Play as the Detective to qualify" },
  { id: "bestmafia", name: "Best Mafia player", score: (p) => (p.sides.mafia[0] >= 2 ? rate(p.sides.mafia) : null), show: (p) => `${Math.round(100 * rate(p.sides.mafia))}% of ${p.sides.mafia[0]}`, need: "2 games as Mafia to qualify" },
  { id: "rating", name: "Ranked rating", score: (p) => (p.ranked ? p.rating : null), show: (p) => p.rating, need: "Finish a ranked game to qualify" },
];
export const mostPlayed = (p) => Object.entries(p.roles).sort((a, b) => b[1][0] - a[1][0])[0]?.[0] || null;
