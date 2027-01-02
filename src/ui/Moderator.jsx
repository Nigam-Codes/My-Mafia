/** Moderator.jsx — the human moderator's private dashboard. Sees and rules on everything. */
import { useState } from "react";
import { Eye, EyeOff, Menu, Pause, Play, Undo2 } from "lucide-react";
import { ROLES, ROLE, aRole, TEAMS } from "../engine/roles.js";
import { byId, countVotes, living, nightPrompt } from "../engine/engine.js";
import { familyTarget } from "../engine/night.js";
import { viewFor } from "../engine/view.js";
import { CAUSES, OUTCOME_TITLE, SCRIPT, headline, quietLine } from "../narrator.js";
import { Avatar, Button, IconButton, Sheet } from "./kit.jsx";
import { Aftermath, DayBoard, GameMenu, OverStage, PhaseBar, Tally, useStory } from "./Game.jsx";
import { Portrait } from "./art.jsx";

const NEXT = { reveal: "Begin the first night", night: "End the night", dawn: "Start the day", day: "Open the vote", voting: "Close the vote", verdict: "Begin the next night" };

export function Moderator({ table, avatars, onLeave, overActions }) {
  const g = table.game;
  const pub = viewFor(g, null);
  const live = table.kind === "pass"; // everyone's in the room, eyes closed, and the moderator taps
  const [who, setWho] = useState(null);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(false); // public screen, safe to show the table
  const [say, setSay] = useState("");
  useStory(pub, { voice: live });
  const rule = (a) => table.dispatch(a, { undoable: true });
  const name = (id) => byId(g, id)?.name;
  const label = (id) => `${name(id)} (${ROLE[byId(g, id).role].name})`;

  if (g.phase === "over") return <div className="game"><PhaseBar v={pub}><IconButton icon={Menu} label="Menu" onClick={() => setMenu(true)} /></PhaseBar><OverStage v={pub} avatars={avatars}>{overActions}<Button icon={Undo2} className="full" disabled={!table.history.length} onClick={() => table.undo()}>Undo the last ruling</Button></OverStage>{menu && <GameMenu v={pub} onClose={() => setMenu(false)} onLeave={onLeave} />}</div>;

  if (open) return (
    <div className="game"><PhaseBar v={pub} /><div className="stage">
      {["dawn", "verdict"].includes(g.phase) ? <><Aftermath v={pub} /><Tally v={pub} /></> : <p className="lead">{headline(pub)}</p>}
      <DayBoard v={pub} avatars={avatars} /><Button icon={EyeOff} className="full" onClick={() => setOpen(false)}>Back to the moderator's screen</Button><p className="dim center">Turn the phone away first. The next screen shows every role.</p></div></div>
  );

  return (
    <div className="game mod">
      <PhaseBar v={pub}><IconButton icon={Undo2} label="Undo the last ruling" disabled={!table.history.length} onClick={() => table.undo()} /><IconButton icon={Menu} label="Menu" onClick={() => setMenu(true)} /></PhaseBar>
      <div className="stage" style={{ paddingBottom: 40 }}><div className="modgrid">
        <div className="col">
          <section className="panel col">
            <small>{live ? "Read this out" : "What everyone sees"}</small><p className="say">{g.phase === "dawn" && !g.report.some((r) => r.kind === "death") ? quietLine(pub) : headline(pub)}</p>
            {g.report.filter((r) => r.kind === "death" && ["dawn", "verdict"].includes(g.phase)).map((r) => <p key={r.pid}><b>{name(r.pid)}.</b> {CAUSES[pub.report.find((x) => x.pid === r.pid)?.cause || r.cause]} {g.config.revealRoles && !byId(g, r.pid).death?.hidden ? `They were ${aRole(byId(g, r.pid).role)}.` : <span className="dim">Don't reveal: {ROLE[byId(g, r.pid).role].name}.</span>}</p>)}
            <Button kind="blood" className="big" onClick={() => rule({ t: "advance" })}>{NEXT[g.phase]}</Button>
            <div className="row"><Button icon={g.pausedLeft != null ? Play : Pause} onClick={() => table.dispatch({ t: g.pausedLeft != null ? "resume" : "pause" })}>{g.pausedLeft != null ? "Resume" : "Pause"}</Button><Button onClick={() => table.dispatch({ t: "addTime", seconds: -30 })}>−30 sec</Button><Button onClick={() => table.dispatch({ t: "addTime", seconds: 30 })}>+30 sec</Button></div>
            {live && ["dawn", "day", "voting", "verdict"].includes(g.phase) && <Button icon={Eye} onClick={() => setOpen(true)}>Show the table the public screen</Button>}
          </section>
          {g.phase === "reveal" && !live && <p className="notice">{Object.keys(g.seen).length} of {g.players.length} have looked at their card.</p>}
          {g.phase === "night" && <NightScript g={g} live={live} rule={rule} label={label} />}
          {g.phase === "dawn" && <section className="panel col"><h3>{live ? "Tell each of them privately" : "What each player was told"}</h3><Told g={g} name={name} /></section>}
          {g.phase === "voting" && <Votes g={g} live={live} rule={rule} name={name} />}
          {!live && <form className="row panel" onSubmit={(e) => { e.preventDefault(); if (say.trim()) { rule({ t: "modSay", text: say }); setSay(""); } }}><input id="say" className="input" style={{ flex: "3 1 200px" }} value={say} maxLength={240} onChange={(e) => setSay(e.target.value)} placeholder="Announce something to everyone" aria-label="Announcement" /><Button type="submit">Announce</Button></form>}
        </div>
        <section className="panel"><h3>Players</h3>{g.players.map((p) => <div className="modrow" key={p.id} style={{ opacity: p.alive ? 1 : 0.6 }}><Avatar a={avatars[p.id]} size={40} dead={!p.alive} off={!live && !p.bot && table.seats.find((s) => s.id === p.id)?.connected === false} /><span><b>{p.name}</b> <span className="gold">{ROLE[p.role].name}</span><small style={{ display: "block" }}>{[p.alive ? TEAMS[p.team].name : `Dead, round ${p.death?.round}`, g.silenced.includes(p.id) && g.phase !== "night" && "silenced", p.lover && `loves ${name(p.lover)}`, p.flags.mark && `target: ${name(p.flags.mark)}`, p.flags.guilt && "dies of guilt tonight", p.won && "has won"].filter(Boolean).join(", ")}</small></span><Button onClick={() => setWho(p.id)}>Manage</Button></div>)}</section>
      </div></div>
      {who && <Ruling g={g} p={byId(g, who)} rule={(a) => { rule(a); setWho(null); }} onClose={() => setWho(null)} />}
      {menu && <GameMenu v={pub} host={table} manual onClose={() => setMenu(false)} onLeave={onLeave} />}
    </div>
  );
}

function NightScript({ g, live, rule, label }) {
  const family = living(g).filter((p) => p.team === "mafia");
  const acts = g.night.actions;
  const hasKill = family.some((p) => nightPrompt(g, p.id)?.fields.some((f) => f.key === "kill"));
  const steps = living(g).map((p) => ({ p, fields: nightPrompt(g, p.id).fields.filter((f) => f.key !== "kill"), decoy: nightPrompt(g, p.id).decoy })).filter((s) => !s.decoy && s.fields.length);
  const all = [...steps.map((s) => ({ ...s, order: ROLE[s.p.role].priority })), ...(hasKill ? [{ kill: true, order: 6.5 }] : [])].sort((a, b) => a.order - b.order);
  const set = (pid, key, val) => rule({ t: "night", pid, action: { ...Object.fromEntries(Object.entries(acts[pid] || {}).filter(([k]) => k !== key)), ...(val && { [key]: val }) } });
  // Work on a copy: a tied family vote draws lots, which must not happen early.
  const target = hasKill ? familyTarget(structuredClone(g), acts) : null;
  const who = (id) => (live ? null : g.night.ready[id] ? "Done" : "Still choosing");
  return (
    <section className="panel"><h3>Tonight, in order</h3>
      <p className="dim">{live ? "Everyone closes their eyes. Wake each role in turn and tap what they point at." : "Choices appear as players make them. You can change any of them."}</p>
      {all.map((s) => s.kill ? (
        <div className="step" key="kill"><p><b>Mafia</b>{live && <span className="say" style={{ display: "block", fontSize: 18 }}>{SCRIPT.mafia}</span>}</p>
          {!live && <p className="dim">{family.map((p) => `${p.name}: ${acts[p.id]?.kill ? byId(g, acts[p.id].kill).name : "undecided"}`).join(", ")}</p>}
          <label className="field"><span>Tonight's target</span><select className="input" value={target || ""} onChange={(e) => family.forEach((p) => nightPrompt(g, p.id).fields.some((f) => f.key === "kill") && set(p.id, "kill", e.target.value))}><option value="">Nobody</option>{living(g).filter((p) => p.team !== "mafia").map((p) => <option key={p.id} value={p.id}>{label(p.id)}</option>)}</select></label></div>
      ) : (
        <div className="step" key={s.p.id}><p><b>{ROLE[s.p.role].name}</b> <span className="dim">{s.p.name}{who(s.p.id) && `. ${who(s.p.id)}`}</span>{live && <span className="say" style={{ display: "block", fontSize: 18 }}>{SCRIPT.default(ROLE[s.p.role].name)}</span>}</p>
          <div className="fields">{s.fields.filter((f) => !f.when || acts[s.p.id]?.[f.when[0]] === f.when[1]).map((f) => <label className="field" key={f.key}><span>{f.label}</span><select className="input" value={acts[s.p.id]?.[f.key] || ""} onChange={(e) => set(s.p.id, f.key, e.target.value)}><option value="">{f.type === "player" ? "Nobody" : "No"}</option>{f.options.filter((o) => !f.not || o !== acts[s.p.id]?.[f.not]).map((o) => f.type === "player" ? <option key={o} value={o}>{label(o)}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>)}</div></div>
      ))}
      {!all.length && <p>Nobody has anything to do tonight.</p>}
    </section>
  );
}

function Told({ g, name }) {
  const rows = g.players.flatMap((p) => (g.notes[p.id] || []).filter((n) => n.round === g.round).map((n) => [p.id, n.text]));
  return rows.length ? <ul className="notes">{rows.map(([id, t], i) => <li key={i}><small>{name(id)}, {ROLE[byId(g, id).role].name}</small>{t}</li>)}</ul> : <p className="dim">Nothing to pass on.</p>;
}

function Votes({ g, live, rule, name }) {
  const counts = countVotes(g);
  const pool = living(g).filter((p) => !g.runoff || g.runoff.includes(p.id));
  return <section className="panel"><h3>Votes</h3><p>{Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id === "skip" ? "Skip" : name(id)} ${n}`).join(", ") || "None yet."}</p>
    {living(g).map((p) => <label className="field" key={p.id} style={{ padding: "5px 0" }}><span>{p.name}{p.flags.revealed && " (3 votes)"}</span><select className="input" aria-label={`${p.name}'s vote`} value={g.votes[p.id] || ""} onChange={(e) => rule({ t: "modVote", pid: p.id, target: e.target.value })}><option value="">{live ? "No hand up" : "Hasn't voted"}</option>{g.config.allowSkip && <option value="skip">Skip</option>}{pool.filter((q) => q.id !== p.id || g.config.selfVote).map((q) => <option key={q.id} value={q.id}>{q.id === p.id ? "Themselves" : q.name}</option>)}</select></label>)}</section>;
}

function Ruling({ g, p, rule, onClose }) {
  const [role, setRole] = useState(p.role);
  const [end, setEnd] = useState("");
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div className="rolehead"><Portrait role={p.role} /><p><b>{ROLE[p.role].name}</b><br />{ROLE[p.role].ability}</p></div>
      {p.alive ? <Button kind="blood" onClick={() => rule({ t: "modKill", pid: p.id })}>Eliminate {p.name}</Button> : <Button kind="gold" onClick={() => rule({ t: "modRevive", pid: p.id })}>Bring {p.name} back</Button>}
      {p.role === "mayor" && p.alive && !p.flags.revealed && ["day", "voting"].includes(g.phase) && <Button onClick={() => rule({ t: "mayor", pid: p.id })}>Reveal them as Mayor</Button>}
      <div className="row"><select className="input" style={{ flex: "2 1 180px" }} aria-label="New role" value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><Button disabled={role === p.role} onClick={() => rule({ t: "modRole", pid: p.id, role })}>Change role</Button></div>
      <div className="row"><select className="input" style={{ flex: "2 1 180px" }} aria-label="Winner" value={end} onChange={(e) => setEnd(e.target.value)}><option value="">End the game now</option>{Object.entries(OUTCOME_TITLE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><Button disabled={!end} onClick={() => rule({ t: "modEnd", winner: end })}>End it</Button></div>
      <p className="dim">Every ruling can be undone from the top bar.</p>
    </Sheet>
  );
}
