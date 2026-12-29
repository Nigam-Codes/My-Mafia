/**
 * host.js — puts a Table on the network. Each connection is tied to one seat
 * by a secret token its phone made up; that seat's view is all it's ever sent.
 */
import { hostRoom } from "./peer.js";
import { readGuestMessage } from "./protocol.js";
import { MAX_PLAYERS } from "../engine/setup.js";

export function lobbyView(table, seatId = null) {
  return {
    code: table.code, you: seatId, modSeat: table.modSeat, playing: !!table.game,
    config: table.config,
    seats: table.seats.map(({ id, uid, name, avatar, bot, connected, watching }) => ({ id, uid, name, avatar, bot, connected, watching: !!watching })),
  };
}

export function putOnline(table, onStatus) {
  const seatOf = new Map(); // connection → seat id
  const lastChat = new Map();
  const sentLobby = new Map();
  let queued = false;

  const push = () => {
    queued = false;
    for (const [conn, id] of seatOf) {
      const lobby = JSON.stringify(lobbyView(table, id));
      if (sentLobby.get(conn) !== lobby) { sentLobby.set(conn, lobby); room.send(conn, { t: "lobby", lobby: JSON.parse(lobby) }); }
      room.send(conn, { t: "game", game: table.view(id) });
    }
  };
  const unsubscribe = table.subscribe(() => { if (!queued) { queued = true; setTimeout(push, 40); } });

  const room = hostRoom(table.code, {
    onStatus,
    onMessage(conn, raw) {
      const m = readGuestMessage(raw);
      if (!m) return;
      if (m.t === "mismatch") { room.send(conn, { t: "no", why: "This table is running a different version. Reload the page and join again." }); return room.drop(conn); }
      if (m.t === "hello") {
        let seat = table.seats.find((s) => s.token === m.token);
        if (seat) {
          for (const [c, id] of seatOf) if (id === seat.id && c !== conn) { seatOf.delete(c); room.drop(c); }
          table.patchSeat(seat.id, { connected: true, avatar: m.avatar });
        } else {
          if (table.seats.length >= MAX_PLAYERS + 1) { room.send(conn, { t: "no", why: "This table is full." }); return room.drop(conn); }
          seat = table.addSeat({ uid: m.uid, name: m.name, avatar: m.avatar, token: m.token, watching: !!table.game });
        }
        seatOf.set(conn, seat.id);
        sentLobby.delete(conn);
        return push();
      }
      const id = seatOf.get(conn);
      if (!id) return;
      if (m.t === "bye") { seatOf.delete(conn); table.removeSeat(id); return room.drop(conn); }
      if (m.a.t === "chat" || m.a.t === "emote") {
        const now = Date.now();
        if (now - (lastChat.get(id) || 0) < 350) return;
        lastChat.set(id, now);
      }
      table.fromSeat(id, m.a);
    },
    onLeave(conn) {
      const id = seatOf.get(conn);
      seatOf.delete(conn);
      sentLobby.delete(conn);
      if (id && ![...seatOf.values()].includes(id)) table.patchSeat(id, { connected: false });
    },
  });

  return {
    kick(id) {
      for (const [c, seat] of seatOf) if (seat === id) { room.send(c, { t: "no", why: "The host removed you from the table." }); seatOf.delete(c); room.drop(c); }
      table.removeSeat(id);
    },
    close() {
      for (const c of seatOf.keys()) room.send(c, { t: "no", why: "The host closed the table." });
      unsubscribe();
      setTimeout(() => room.close(), 300);
    },
  };
}
