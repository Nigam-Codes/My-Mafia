/**
 * table.js — the one device that runs the game.
 *
 * A Table owns the seats, the settings and the full game state. It keeps the
 * clock, plays the bots, saves itself after every change, and tells whoever is
 * listening. Quick Play, pass-and-play and online hosting are all this class;
 * online just adds a network that forwards each seat its own view.
 */
import { createGame, reduce, everyoneReady, everyoneVoted, PLAYER_ACTIONS } from "../engine/engine.js";
import { viewFor } from "../engine/view.js";
import { DEFAULT_CONFIG, applyPreset, resize, validate } from "../engine/setup.js";
import { botNight, botVote, botTalk, BOT_NAMES } from "../engine/bots.js";

const TICK = 400;
const UNDO_DEPTH = 12;
export const newId = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join("");

export class Table {
  /** kind: "solo" | "pass" | "online" */
  constructor(kind, saved = null) {
    this.kind = kind;
    this.code = null;
    this.seats = [];
    this.game = null;
    this.version = 0;
    this.listeners = new Set();
    this.history = [];
    this.config = applyPreset({ ...DEFAULT_CONFIG }, "classic", 8);
    this.modSeat = null; // seat id of a human moderator
    this.mySeat = null; // the host's own seat, when they're playing
    this.pass = null; // pass-and-play's place in the round, kept here so it survives a reload
    if (saved) Object.assign(this, saved);
    this.botDue = {};
    this.timer = null;
  }

  start() {
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK);
    return this;
  }
  stop() { clearInterval(this.timer); this.timer = null; }

  subscribe = (fn) => { this.listeners.add(fn); return () => this.listeners.delete(fn); };
  snapshot = () => this.version;
  changed() { this.version++; this.listeners.forEach((fn) => fn()); }

  serialize() {
    const { kind, code, seats, game, config, modSeat, mySeat, pass } = this;
    return { kind, code, seats, game, config, modSeat, mySeat, pass };
  }

  /* ---------------------------- the lobby ---------------------------- */

  get players() { return this.seats.filter((s) => s.id !== this.modSeat && !s.watching); }

  addSeat({ id = newId(6), uid, name, avatar = null, bot = false, token = null, watching = false }) {
    let n = String(name || "Player").replace(/\s+/g, " ").trim().slice(0, 16) || "Player";
    const taken = (x) => this.seats.some((s) => s.name.toLowerCase() === x.toLowerCase());
    if (taken(n)) { let i = 2; while (taken(`${n} ${i}`)) i++; n = `${n} ${i}`; }
    const seat = { id, uid: uid || id, name: n, avatar, bot, token, connected: true, watching };
    this.seats.push(seat);
    this.fit();
    return seat;
  }
  removeSeat(id) {
    if (this.game && this.game.phase !== "over") this.dispatch({ t: "remove", pid: id });
    this.seats = this.seats.filter((s) => s.id !== id);
    if (this.modSeat === id) this.modSeat = null;
    if (!this.game) this.fit(); else this.changed();
  }
  addBot() {
    const free = BOT_NAMES.filter((n) => !this.seats.some((s) => s.name === n));
    const name = free[Math.floor(Math.random() * free.length)] || "Bot";
    return this.addSeat({ name, bot: true, avatar: { crest: Math.floor(Math.random() * 12) } });
  }
  patchSeat(id, patch) {
    const s = this.seats.find((x) => x.id === id);
    if (!s) return;
    Object.assign(s, patch);
    this.changed();
  }
  moveSeat(id, by) {
    const i = this.seats.findIndex((s) => s.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= this.seats.length) return;
    [this.seats[i], this.seats[j]] = [this.seats[j], this.seats[i]];
    this.changed();
  }
  setModerator(id) {
    this.modSeat = id;
    this.config = { ...this.config, moderator: id ? "human" : "auto" };
    this.fit();
  }
  configure(next) { this.config = next; this.changed(); }
  fit() { this.config = resize(this.config, this.players.length); this.changed(); }
  check() {
    const c = validate(this.config, this.players.length);
    if (this.config.ranked && this.seats.some((s) => s.bot)) c.errors.push("Ranked games are for people only. Remove the bots or pick another mode.");
    return c;
  }

  /* ----------------------------- the game ---------------------------- */

  begin(seed = crypto.getRandomValues(new Int32Array(1))[0]) {
    this.seats.forEach((s) => (s.watching = false));
    if (this.check().errors.length) return false;
    const pace = this.kind === "pass" || this.config.moderator === "human" ? "manual" : "auto";
    this.game = createGame({ id: newId(12), players: this.players, config: { ...this.config, pace }, seed });
    this.history = [];
    this.pass = { stage: "reveal", at: 0 };
    this.botDue = {};
    this.changed();
    return true;
  }
  /** Same people, same settings, new cards. */
  rematch() {
    this.seats = this.seats.filter((s) => s.bot || s.connected || s.id === this.mySeat || this.kind === "pass");
    this.game = null;
    this.seats.forEach((s) => (s.watching = false));
    this.fit();
    return this.begin();
  }
  backToLobby() {
    this.game = null;
    this.pass = null;
    this.seats.forEach((s) => (s.watching = false));
    this.fit();
  }
  setPass(pass) { this.pass = pass; this.changed(); }

  dispatch(action, { undoable = false } = {}) {
    if (!this.game) return false;
    const before = this.game;
    const next = reduce(before, action);
    if (next === before) return false;
    if (undoable) { this.history.push(before); if (this.history.length > UNDO_DEPTH) this.history.shift(); }
    if (next.phase !== before.phase) this.botDue = {};
    this.game = next;
    this.changed();
    return true;
  }
  /** Step back to just before the moderator's last ruling. */
  undo() {
    if (!this.history.length) return;
    this.game = this.history.pop();
    this.changed();
  }

  /** An action arriving from a seat. The seat is ours to say, never theirs. */
  fromSeat(id, action) {
    if (!action || !PLAYER_ACTIONS.has(action.t)) return false;
    return this.dispatch({ ...action, pid: id });
  }

  view(id) { return this.game ? viewFor(this.game, this.game.players.some((p) => p.id === id) ? id : null) : null; }

  tick(now = Date.now()) {
    const g = this.game;
    if (!g || g.pausedLeft != null || g.phase === "over") return;
    if (g.config.pace === "auto") {
      if (g.deadline && now >= g.deadline) return void this.dispatch({ t: "advance" });
      if (g.phase === "reveal" && g.players.every((p) => g.seen[p.id])) return void this.dispatch({ t: "advance" });
      if (g.phase === "night" && everyoneReady(g)) return void this.dispatch({ t: "advance" });
      // Everyone's in. Leave a moment to change your mind, then close.
      if (g.phase === "voting" && everyoneVoted(g)) this.dispatch({ t: "hurry", seconds: g.config.changeVotes ? 4 : 1 });
    }
    this.runBots(now);
  }

  runBots(now) {
    for (const p of this.game.players) {
      if (!p.bot || (!p.alive && this.game.phase !== "reveal")) continue;
      const g = this.game;
      if (!(p.id in this.botDue)) {
        const wait = { reveal: 300, night: 1200 + Math.random() * 3500, day: 2500 + Math.random() * 14000, voting: 1500 + Math.random() * 7000 }[g.phase];
        this.botDue[p.id] = wait == null ? Infinity : now + wait;
      }
      if (now < this.botDue[p.id]) continue;
      this.botDue[p.id] = Infinity;
      const v = viewFor(g, p.id, now);
      if (g.phase === "reveal") this.fromSeat(p.id, { t: "seen" });
      else if (g.phase === "night") {
        if (!this.fromSeat(p.id, { t: "night", action: botNight(v) })) this.fromSeat(p.id, { t: "night", action: {} });
      } else if (g.phase === "voting") this.fromSeat(p.id, { t: "vote", target: botVote(v) });
      else if (g.phase === "day") {
        const line = botTalk(v);
        if (line) {
          this.fromSeat(p.id, line);
          if (line.accuse) this.fromSeat(p.id, { t: "accuse", target: line.accuse, proof: line.proof });
        }
        this.botDue[p.id] = now + 9000 + Math.random() * 20000;
      }
    }
  }
}
