/** guest.js — a seat at someone else's table: what they send us, and our replies. */
import { joinRoom } from "../net/peer.js";
import { PROTOCOL } from "../net/protocol.js";
import { load, save, store } from "../store.js";
import { newId } from "./table.js";

export class Guest {
  constructor(code) {
    const before = load("seat", null);
    this.code = code;
    // The same secret as last time gets us our old seat back after a reload.
    this.token = before?.code === code ? before.token : newId(24);
    save("seat", { code, token: this.token, at: Date.now() });
    this.status = "connecting";
    this.lobby = null;
    this.game = null;
    this.refused = null;
    this.version = 0;
    this.listeners = new Set();
    this.room = joinRoom(code, {
      onStatus: (s) => { this.status = s; this.changed(); },
      onOpen: () => this.room.send({ t: "hello", v: PROTOCOL, token: this.token, uid: store.me.uid, name: store.me.name, avatar: store.me.avatar }),
      onMessage: (m) => {
        if (m?.t === "lobby") this.lobby = m.lobby;
        else if (m?.t === "game") this.game = m.game;
        else if (m?.t === "no") { this.refused = String(m.why); save("seat", null); this.room.close(); }
        else return;
        this.changed();
      },
    });
  }
  subscribe = (fn) => { this.listeners.add(fn); return () => this.listeners.delete(fn); };
  snapshot = () => this.version;
  changed() { this.version++; this.listeners.forEach((f) => f()); }
  act = (a) => this.room.send({ t: "act", a });
  leave() { this.room.send({ t: "bye" }); save("seat", null); this.room.close(); }
}
