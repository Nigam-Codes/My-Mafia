import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Volume2, VolumeX, X, Minus, Plus, Spade, Club, Diamond, Heart, Crown, Skull, Eye, KeyRound, Rose, Moon, Flame, Dice5, Bot, WifiOff } from "lucide-react";
import { store } from "../store.js";
import { play, refreshAudio } from "../audio.js";

export const useStore = () => (useSyncExternalStore(store.subscribe, store.snapshot), store);
export const useTable = (t) => (useSyncExternalStore(t.subscribe, t.snapshot), t);

export function Button({ kind = "", icon: Icon, children, onClick, sound = "tap", className = "", ...rest }) {
  return (
    <button type="button" className={`btn ${kind} ${className}`} onClick={(e) => { sound && play(sound); onClick?.(e); }} {...rest}>
      {Icon && <Icon size={19} strokeWidth={1.7} aria-hidden />}{children && <span>{children}</span>}
    </button>
  );
}
export const IconButton = ({ icon: Icon, label, ...rest }) => <button type="button" className="iconbtn" aria-label={label} title={label} {...rest}><Icon size={21} strokeWidth={1.7} aria-hidden /></button>;

export function SoundButton() {
  const { settings } = useStore();
  return <IconButton icon={settings.sound ? Volume2 : VolumeX} label={settings.sound ? "Mute" : "Unmute"} onClick={() => { store.setSettings({ sound: !settings.sound }); refreshAudio(); }} />;
}

export function Page({ title, onBack, children, right, wide }) {
  const h = useRef(null);
  useEffect(() => { window.scrollTo(0, 0); h.current?.focus({ preventScroll: true }); }, [title]);
  return (
    <main className={`page ${wide ? "wide" : ""}`}>
      <header className="pagehead">
        {onBack ? <IconButton icon={ArrowLeft} label="Back" onClick={onBack} /> : <span />}
        <h1 ref={h} tabIndex={-1}>{title}</h1>
        <div className="right">{right}<SoundButton /></div>
      </header>
      {children}
    </main>
  );
}

export function Sheet({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current, before = document.activeElement;
    el?.focus();
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); before?.focus?.(); };
  }, []);
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <header><h2>{title}</h2><IconButton icon={X} label="Close" onClick={onClose} /></header>
        <div className="sheetbody">{children}</div>
      </section>
    </div>
  );
}

export function Confirm({ title, text, yes, danger, onYes, onNo }) {
  return <Sheet title={title} onClose={onNo}><p>{text}</p><div className="row"><Button onClick={onNo}>Cancel</Button><Button kind={danger ? "blood" : "gold"} onClick={onYes}>{yes}</Button></div></Sheet>;
}

export const Toggle = ({ label, hint, value, onChange, disabled }) => (
  <label className={`setting ${disabled ? "off" : ""}`}><span><b>{label}</b>{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={value} disabled={disabled} onChange={(e) => { play("tap"); onChange(e.target.checked); }} /></label>
);
export const Stepper = ({ label, hint, value, min = 0, max = 99, step = 1, show, onChange, disabled, children }) => (
  <div className="setting"><span>{children || <><b>{label}</b>{hint && <small>{hint}</small>}</>}</span>
    <span className="stepper"><button type="button" aria-label={`Fewer: ${label}`} disabled={disabled || value <= min} onClick={() => { play("tap"); onChange(Math.max(min, value - step)); }}><Minus size={17} /></button>
      <output>{show ? show(value) : value}</output>
      <button type="button" aria-label={`More: ${label}`} disabled={disabled || value >= max} onClick={() => { play("tap"); onChange(Math.min(max, value + step)); }}><Plus size={17} /></button></span></div>
);
export const Choice = ({ label, value, options, onChange, disabled }) => (
  <div className="setting stack">{label && <b>{label}</b>}<div className="segs" role="radiogroup" aria-label={label}>
    {options.map(([v, text]) => <button type="button" key={v} role="radio" aria-checked={v === value} disabled={disabled} onClick={() => { play("tap"); onChange(v); }}>{text}</button>)}</div></div>
);

export const CRESTS = [Spade, Club, Diamond, Heart, Crown, Skull, Eye, KeyRound, Rose, Moon, Flame, Dice5];
const TINT = ["#650E1C", "#3a3223", "#7b1526", "#26262b", "#4d3d1c", "#1d1d20"];
export function Avatar({ a, name, size = 48, dead, bot, off }) {
  const Icon = CRESTS[a?.crest ?? 0] || Spade;
  return (
    <span className={`avatar ${dead ? "dead" : ""}`} style={{ width: size, height: size, background: a?.photo ? undefined : TINT[(a?.crest ?? 0) % TINT.length] }} aria-hidden>
      {a?.photo ? <img src={a.photo} alt="" /> : <Icon size={size * 0.48} strokeWidth={1.5} />}
      {bot && <i className="tag"><Bot size={12} /></i>}{off && <i className="tag bad"><WifiOff size={12} /></i>}
    </span>
  );
}

/** Shrink a chosen photo to something small enough to send to every phone. */
export async function shrinkPhoto(file) {
  const img = await createImageBitmap(file);
  const s = Math.min(img.width, img.height);
  const c = document.createElement("canvas");
  c.width = c.height = 112;
  c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 112, 112);
  return c.toDataURL("image/jpeg", 0.72);
}

/** Milliseconds left, ticking locally between updates. */
export function useCountdown(msLeft, paused, key) {
  const end = useRef({});
  const [, tick] = useState(0);
  // Set during render, not in an effect: a frame of the old time reads as 0:00.
  if (end.current.ms !== msLeft || end.current.key !== key) end.current = { ms: msLeft, key, at: Date.now() + (msLeft || 0) };
  useEffect(() => {
    if (msLeft == null || paused) return;
    const t = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [msLeft == null, paused, key]);
  if (msLeft == null) return null;
  return paused ? msLeft : Math.max(0, end.current.at - Date.now());
}
export const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const secs = (s) => (s === 0 ? "No limit" : s < 60 ? `${s} sec` : s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60} min`);
export const joinNames = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
