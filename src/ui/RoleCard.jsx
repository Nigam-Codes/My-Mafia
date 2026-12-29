import { useState } from "react";
import { ROLE, TEAMS } from "../engine/roles.js";
import { GUIDE, NIGHT_ORDER } from "../guide.js";
import { Portrait } from "./art.jsx";
import { play } from "../audio.js";

const Pip = ({ role }) => <span className="pip"><b>{ROLE[role].name[0]}</b><svg viewBox="0 0 20 20" aria-hidden><path d={{ mafia: "M10 2C6 8 2 10 2 13.5a3.6 3.6 0 0 0 7 1.2L8 19h4l-1-4.3a3.6 3.6 0 0 0 7-1.2C18 10 14 8 10 2Z", town: "M10 1l2.6 5.9 6.4.6-4.8 4.3 1.4 6.3L10 14.8 4.4 18.1l1.4-6.3L1 7.5l6.4-.6Z", neutral: "M10 1l7 9-7 9-7-9Z" }[ROLE[role].team]} /></svg></span>;

export const CardFace = ({ role }) => {
  const r = ROLE[role];
  return (
    <div className={`cardface ${r.team}`}><Pip role={role} /><Portrait role={role} /><Pip role={role} />
      <div className="cardname"><strong>{r.name}</strong><span>{TEAMS[r.team].name}</span></div></div>
  );
};
export const CardBack = () => (
  <div className="cardback"><svg viewBox="0 0 200 300" aria-hidden preserveAspectRatio="none"><g fill="none" stroke="#C6A45B">{Array.from({ length: 9 }, (_, i) => <path key={i} opacity={0.9 - i * 0.07} d={`M100 ${18 + i * 14}L${182 - i * 9} 150 100 ${282 - i * 14} ${18 + i * 9} 150Z`} />)}<path d="M10 10h180v280H10Z" strokeWidth="2" /><path d="M100 10L190 150 100 290 10 150Z" opacity=".5" /></g></svg><b>M</b></div>
);

/** A face-down card that turns over only while you hold it (or until you let go). */
export function HoldCard({ role, onSeen, label = "Press and hold to look" }) {
  const [up, setUp] = useState(false);
  const show = () => { if (!up) { play("card"); setUp(true); onSeen?.(); } };
  const hide = () => setUp(false);
  return (
    <button type="button" className={`holdcard ${up ? "up" : ""}`} aria-label={up ? ROLE[role].name : label}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); show(); }} onPointerUp={hide} onPointerCancel={hide} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === " " || e.key === "Enter") && (e.preventDefault(), show())} onKeyUp={hide} onBlur={hide}>
      <span className="flip"><span className="side back"><CardBack /></span><span className="side front">{up && <CardFace role={role} />}</span></span>
      <span className="holdhint">{up ? "Let go to hide" : label}</span>
    </button>
  );
}

/** What a role does. `brief` leaves out the fine print, for a first look at a card. */
export function RoleFacts({ role, brief }) {
  const r = ROLE[role];
  const { more, tip } = GUIDE[role];
  return (
    <dl className="facts">
      <div><dt>What you do</dt><dd>{r.ability}</dd></div>
      <div><dt>Limits</dt><dd>{r.limits}</dd></div>
      <div><dt>How you win</dt><dd>{r.win}</dd></div>
      {!brief && <div><dt>Good to know</dt><dd><ul>{more.map((m) => <li key={m}>{m}</li>)}</ul></dd></div>}
      {!brief && <div><dt>Tip</dt><dd>{tip}</dd></div>}
      {r.priority < 99 && <div><dt>Night order</dt><dd>{r.priority} of {Object.keys(NIGHT_ORDER).length}. Lower acts first.</dd></div>}
    </dl>
  );
}
