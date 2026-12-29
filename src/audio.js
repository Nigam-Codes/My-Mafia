/**
 * audio.js — every sound is synthesised, so there's nothing to download and
 * nothing to license. Browsers only allow sound after a tap; the first tap
 * anywhere wakes it up.
 */
import { store } from "./store.js";

let ctx = null;
let master = null;
let bed = null;
let bedName = null;

function ready() {
  if (!store.settings.sound) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    master.gain.value = store.settings.volume;
    return ctx;
  } catch { return null; }
}

function tone(freq, at, len, { type = "sine", gain = 0.2, to = null, attack = 0.005 } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + len + 0.05);
}

let noiseBuf = null;
function noise(at, len, { freq = 800, q = 1, gain = 0.2, type = "lowpass" } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + len + 0.05);
}

const bell = (f, at, gain) => [1, 2.01, 2.76, 5.4].forEach((m, i) => tone(f * m, at, 3.2 / (i + 1), { gain: gain / (i + 1.4) }));

const SOUNDS = {
  tap: () => tone(520, 0, 0.05, { type: "triangle", gain: 0.05 }),
  card: () => { noise(0, 0.14, { freq: 2600, type: "bandpass", gain: 0.25 }); noise(0.1, 0.08, { freq: 1500, type: "bandpass", gain: 0.16 }); },
  night: () => { bell(98, 0, 0.32); tone(49, 0, 4, { gain: 0.25, attack: 0.6 }); },
  dawn: () => [294, 370, 440, 587].forEach((f, i) => tone(f, i * 0.16, 1.8, { gain: 0.09, attack: 0.06, type: "triangle" })),
  death: () => { noise(0, 0.5, { freq: 700, gain: 0.7 }); tone(110, 0, 0.5, { to: 34, gain: 0.6 }); tone(196, 0.55, 2.4, { type: "sawtooth", gain: 0.05, attack: 0.3 }); tone(185, 0.55, 2.4, { type: "sawtooth", gain: 0.05, attack: 0.3 }); },
  gavel: () => [0, 0.24].forEach((t) => { noise(t, 0.09, { freq: 1100, gain: 0.7 }); tone(170, t, 0.12, { to: 80, gain: 0.5 }); }),
  vote: () => { tone(330, 0, 0.09, { type: "triangle", gain: 0.12 }); tone(220, 0.06, 0.12, { type: "triangle", gain: 0.12 }); },
  tick: () => tone(1000, 0, 0.035, { type: "square", gain: 0.03 }),
  win: () => [262, 330, 392, 523, 659].forEach((f, i) => tone(f, i * 0.13, 1.5, { type: "triangle", gain: 0.12, attack: 0.02 })),
  lose: () => [330, 311, 262, 196].forEach((f, i) => tone(f, i * 0.26, 1.1, { type: "triangle", gain: 0.12, attack: 0.03 })),
};

export function play(name) { if (ready()) try { SOUNDS[name]?.(); } catch { /* never worth breaking the game */ } }

/** A quiet bed of sound under a phase: "night", "day" or null. */
export function ambience(name) {
  if (name === bedName && bed) return;
  bedName = name;
  if (bed) { const b = bed; bed = null; b.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 1.5); setTimeout(() => b.nodes.forEach((n) => { try { n.stop(); } catch { /* stopped */ } }), 1700); }
  if (!name || !ready()) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.0001;
  gain.gain.linearRampToValueAtTime(name === "night" ? 0.16 : 0.06, ctx.currentTime + 3);
  gain.connect(master);
  noise(0, 0.01, { gain: 0.0001 }); // makes sure the noise buffer exists
  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuf; wind.loop = true; wind.playbackRate.value = 0.5;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass"; f.frequency.value = name === "night" ? 260 : 900; f.Q.value = 0.7;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
  const depth = ctx.createGain(); depth.gain.value = 130;
  lfo.connect(depth).connect(f.frequency);
  wind.connect(f).connect(gain);
  const nodes = [wind, lfo];
  if (name === "night") for (const hz of [55, 55.4, 82.4]) { const o = ctx.createOscillator(); o.frequency.value = hz; const g = ctx.createGain(); g.gain.value = 0.35; o.connect(g).connect(gain); nodes.push(o); }
  nodes.forEach((n) => n.start());
  bed = { gain, nodes };
}

export function refreshAudio() {
  if (master) master.gain.value = store.settings.sound ? store.settings.volume : 0;
  if (!store.settings.sound) { ambience(null); hush(); } 
}
window.addEventListener("pointerdown", () => { ready(); if (bedName && !bed) { const n = bedName; bedName = null; ambience(n); } });

/* ------------------------------ the narrator ----------------------------- */

let voice = null;
export const canSpeak = () => typeof speechSynthesis !== "undefined";
function pickVoice() {
  const all = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  return all.find((v) => /daniel|arthur|george|oliver|uk english male|guy|ryan/i.test(v.name)) || all.find((v) => /en-GB/i.test(v.lang)) || all[0] || null;
}
export function speak(text, { force = false } = {}) {
  if (!canSpeak() || (!force && (!store.settings.voice || !store.settings.sound))) return;
  try {
    voice ||= pickVoice();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.rate = 0.9; u.pitch = 0.75; u.volume = Math.min(1, store.settings.volume + 0.3);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* text is on screen anyway */ }
}
export function hush() { if (canSpeak()) try { speechSynthesis.cancel(); } catch { /* fine */ } }
