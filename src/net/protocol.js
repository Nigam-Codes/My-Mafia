/**
 * protocol.js — room codes, and checking what arrives from other phones.
 * Pure, so it's tested without a network.
 */
export const PROTOCOL = 1;
export const PUBLIC_URL = "https://nigam-codes.github.io/My-Mafia/";

// No 0/o, 1/l/i: codes get read out across a noisy room.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const CODE_LENGTH = 6;

export function makeCode(rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) {
  return Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(rng() * ALPHABET.length)]).join("");
}
export const showCode = (c) => c.toUpperCase();
export const peerIdFor = (code) => `mafia-table-${code}`;

/** Accepts a bare code, one with spaces or dashes, or a whole invite link. */
export function readCode(text) {
  const raw = String(text || "").toLowerCase();
  const tail = raw.includes("join-") ? raw.split("join-").pop() : raw;
  const code = tail.replace(/[^a-z0-9]/g, "");
  return code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}
export function inviteLink(code) {
  const { protocol, origin, pathname } = window.location;
  const base = protocol.startsWith("http") ? origin + pathname : PUBLIC_URL;
  return `${base}#join-${code}`;
}

const str = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max;

/** Avatars are a crest number or a small JPEG, and nothing else. */
export function cleanAvatar(a) {
  if (a && Number.isInteger(a.crest) && a.crest >= 0 && a.crest < 12) return { crest: a.crest };
  if (a && typeof a.photo === "string" && a.photo.length < 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo)) return { photo: a.photo };
  return { crest: 0 };
}

/** A message from a guest, rebuilt from only the parts we understand. */
export function readGuestMessage(m) {
  if (!m || typeof m !== "object") return null;
  if (m.t === "hello") {
    if (m.v !== PROTOCOL) return { t: "mismatch" };
    if (!str(m.token, 64) || !str(m.uid, 64) || !str(m.name, 40)) return null;
    return { t: "hello", token: m.token, uid: m.uid, name: m.name, avatar: cleanAvatar(m.avatar) };
  }
  if (m.t === "bye") return { t: "bye" };
  if (m.t !== "act" || !m.a || typeof m.a !== "object") return null;
  const a = m.a;
  switch (a.t) {
    case "seen": case "mayor": case "passTurn": return { t: "act", a: { t: a.t } };
    case "night": {
      const action = {};
      for (const k of ["kill", "target", "target2", "mode", "suspect"]) if (str(a.action?.[k], 32)) action[k] = a.action[k];
      return { t: "act", a: { t: "night", action, ready: a.ready !== false } };
    }
    case "vote": return a.target === null || str(a.target, 32) ? { t: "act", a: { t: "vote", target: a.target } } : null;
    case "accuse": return str(a.target, 32) ? { t: "act", a: { t: "accuse", target: a.target, proof: a.proof === true } } : null;
    case "emote": return str(a.id, 24) ? { t: "act", a: { t: "emote", id: a.id } } : null;
    case "chat": return str(a.text, 400) && ["town", "mafia", "dead"].includes(a.channel) ? { t: "act", a: { t: "chat", channel: a.channel, text: a.text } } : null;
    default: return null;
  }
}
