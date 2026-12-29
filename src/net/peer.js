/**
 * peer.js — the wire. A star of WebRTC connections: every phone dials the
 * host's, and only the host's. PeerJS's free public server introduces them;
 * after that, messages travel directly between devices, encrypted.
 *
 * Phones drop connections all the time (iOS suspends an app the moment you
 * switch to Messages to send the link), so both ends send a heartbeat, the
 * host re-registers its id, and guests keep redialling, at once when the app
 * comes back to the front. Everything above this file only sees messages.
 */
import { peerIdFor } from "./protocol.js";

const RETRY = 2500;
const BEAT = 3000;
const SILENCE = 10000;
const HB = { hb: 1 };

/** Tests point this at a local broker. A link can't: there's no URL option. */
const broker = () => ({ debug: 0, ...(window.__MAFIA_BROKER__ || {}) });
const online = () => typeof RTCPeerConnection !== "undefined";
const quietly = (fn) => { try { fn(); } catch { /* already gone */ } };

/** Keeps a peer registered with the broker for as long as we want it. */
function keepPeer({ id, onOpen, onConnection, onUnavailable, onStatus }) {
  let peer = null;
  let closed = false;
  let timer = null;
  const later = (fn, ms = RETRY) => { clearTimeout(timer); timer = setTimeout(() => !closed && fn(), ms); };
  const revive = () => { if (closed || !peer) return; if (peer.destroyed) open(); else if (peer.disconnected) quietly(() => peer.reconnect()); };
  async function open() {
    if (!online()) return onStatus("unsupported");
    const { Peer } = await import("peerjs");
    if (closed) return;
    peer = id ? new Peer(id, broker()) : new Peer(broker());
    const mine = peer;
    peer.on("open", () => mine === peer && onOpen(peer));
    peer.on("connection", (c) => onConnection?.(c));
    peer.on("disconnected", () => later(revive, 600));
    peer.on("error", (e) => {
      if (closed || mine !== peer) return;
      if (e.type === "peer-unavailable") return onUnavailable?.();
      if (e.type === "browser-incompatible") return onStatus("unsupported");
      onStatus("reconnecting");
      // "unavailable-id": the broker still holds our id from before a reload.
      if (e.type === "unavailable-id") { quietly(() => mine.destroy()); peer = null; later(open); } else later(revive);
    });
  }
  const visible = () => document.visibilityState === "visible" && revive();
  document.addEventListener("visibilitychange", visible);
  open();
  return {
    get peer() { return peer; },
    revive,
    close() { closed = true; clearTimeout(timer); document.removeEventListener("visibilitychange", visible); quietly(() => peer?.destroy()); },
  };
}

/** Heartbeats in both directions; silence means the line is dead. */
function monitor(conn, onMessage, onDead) {
  let heard = Date.now();
  let dead = false;
  const die = () => { if (dead) return; dead = true; clearInterval(timer); quietly(() => conn.close()); onDead(); };
  const timer = setInterval(() => {
    if (Date.now() - heard > SILENCE) return die();
    if (conn.open) quietly(() => conn.send(HB));
  }, BEAT);
  conn.on("data", (d) => { heard = Date.now(); if (!d?.hb && !dead) onMessage(d); });
  conn.on("close", die);
  conn.on("error", die);
  return die;
}

export function hostRoom(code, { onMessage, onLeave, onStatus }) {
  const conns = new Set();
  const keeper = keepPeer({
    id: peerIdFor(code),
    onOpen: () => onStatus("open"),
    onStatus,
    onConnection(conn) {
      conn.on("open", () => conns.add(conn));
      monitor(conn, (m) => onMessage(conn, m), () => { conns.delete(conn); onLeave(conn); });
    },
  });
  return {
    send: (conn, msg) => conn?.open && quietly(() => conn.send(msg)),
    drop: (conn) => setTimeout(() => quietly(() => conn.close()), 300),
    close() { conns.forEach((c) => quietly(() => c.close())); keeper.close(); },
  };
}

export function joinRoom(code, { onOpen, onMessage, onStatus }) {
  let conn = null;
  let closed = false;
  let timer = null;
  let misses = 0;
  const redial = (ms = RETRY) => { clearTimeout(timer); timer = setTimeout(dial, ms); };
  function dial() {
    const peer = keeper.peer;
    if (closed || conn?.open) return;
    if (!peer || peer.destroyed || peer.disconnected) { keeper.revive(); return redial(); }
    const c = peer.connect(peerIdFor(code), { reliable: true, serialization: "json" });
    if (!c) return redial();
    conn = c;
    c.on("open", () => { if (conn !== c) return; misses = 0; onStatus("open"); onOpen(); });
    monitor(c, (m) => conn === c && onMessage(m), () => { if (conn !== c) return; conn = null; if (!closed) { onStatus("reconnecting"); redial(); } });
    // A dial that neither opens nor fails would otherwise hang forever.
    setTimeout(() => { if (conn === c && !c.open && !closed) { conn = null; quietly(() => c.close()); redial(200); } }, 9000);
  }
  const keeper = keepPeer({
    onOpen: dial,
    onStatus,
    onUnavailable() { conn = null; misses++; onStatus(misses >= 3 ? "missing" : "reconnecting"); redial(); },
  });
  const visible = () => document.visibilityState === "visible" && !conn?.open && redial(100);
  document.addEventListener("visibilitychange", visible);
  return {
    send: (msg) => !!conn?.open && (quietly(() => conn.send(msg)), true),
    close() { closed = true; clearTimeout(timer); document.removeEventListener("visibilitychange", visible); setTimeout(() => { quietly(() => conn?.close()); keeper.close(); }, 200); },
  };
}
