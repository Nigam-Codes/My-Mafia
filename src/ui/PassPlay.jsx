/**
 * PassPlay.jsx — one phone for the whole table. Every private moment sits
 * between two cover screens, and everyone gets a turn at night whether or not
 * they have anything to do, so the passing itself gives nothing away.
 */
import { useEffect, useState } from "react";
import { EyeOff, NotebookPen, Menu } from "lucide-react";
import { ROLE } from "../engine/roles.js";
import { viewFor } from "../engine/view.js";
import { winnerOf } from "../engine/engine.js";
import { headline } from "../narrator.js";
import { play } from "../audio.js";
import { Avatar, Button, IconButton, Sheet } from "./kit.jsx";
import { HoldCard, RoleFacts } from "./RoleCard.jsx";
import { Portrait } from "./art.jsx";
import { Aftermath, Allies, DayBoard, GameMenu, MayorButton, NightForm, Notes, OverStage, PhaseBar, Scenes, Speaker, Tally, VoteBoard, nameIn, tidy, useStory } from "./Game.jsx";

export function Cover({ name, avatar, text, button, onReady }) {
  return (
    <div className="cover"><div className="deco"><p>Pass the phone to</p><Avatar a={avatar} size={92} /><h2>{name}</h2><p className="dim">{text || "Everyone else, look away."}</p><Button kind="blood" className="big" sound="card" onClick={onReady}>{button || `I'm ${name}`}</Button></div></div>
  );
}
/** The other half of the promise: a full-width way out of every private screen. */
const Hide = ({ label = "Hide screen and pass on", ...p }) => <div className="foot"><Button kind="gold" className="big" icon={EyeOff} {...p}>{label}</Button></div>;

/** A screen only one person should see. Blanks itself if the app loses focus. */
function Private({ children, onHide }) {
  useEffect(() => {
    const f = () => document.visibilityState === "hidden" && onHide();
    document.addEventListener("visibilitychange", f);
    window.scrollTo(0, 0);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  return <div className="private"><div className="in">{children}</div></div>;
}

function NightTurn({ v, avatars, onDone, onHide }) {
  const [action, setAction] = useState({});
  const r = ROLE[v.you.role];
  return (
    <Private onHide={onHide}>
      <div className="rolehead"><Portrait role={v.you.role} /><p><b>{r.name}</b><br />{r.ability}</p></div>
      <Allies v={v} />
      {v.you.notes.length > 0 && <details className="panel"><summary>My notebook</summary><div><Notes v={v} /></div></details>}
      <NightForm v={v} avatars={avatars} action={action} setAction={setAction} />
      <Hide label={Object.keys(tidy(action)).length ? "Confirm, hide and pass on" : "Do nothing, hide and pass on"} onClick={() => onDone(tidy(action))} />
    </Private>
  );
}

export function PassPlay({ table, avatars, onLeave, overActions, badges }) {
  const g = table.game;
  const pub = viewFor(g, null);
  const { stage, at = 0 } = table.pass;
  const [open, setOpen] = useState(false); // is the current private screen showing?
  const [sheet, setSheet] = useState(null);
  const [scenes, setScenes] = useState(null);
  const [book, setBook] = useState(null); // someone reading their notebook by day
  const name = nameIn(pub);
  // Stay quiet until the phone is back on the table, or the voice spoils it.
  useStory((stage === "night" && at > 0) || stage === "dawnbreak" ? null : pub);
  useEffect(() => setOpen(false), [stage, at, g.phase]);

  const alive = g.players.filter((p) => p.alive).map((p) => p.id);
  const queue = stage === "reveal" ? g.players.map((p) => p.id) : alive;
  const who = queue[at];
  const go = (stage, at = 0) => table.setPass({ stage, at });
  const advance = () => table.dispatch({ t: "advance" });
  const next = (done) => { play("card"); setOpen(false); if (at + 1 < queue.length) go(stage, at + 1); else done(); };

  // A finished phase always knows which hand-round comes next.
  const toNight = () => { advance(); go("nightfall"); };
  const afterDawn = () => {
    const news = alive.some((id) => (g.notes[id] || []).some((n) => n.round === g.round));
    if (g.config.morningPass && news && !viewOverNext(g)) go("morning"); else { advance(); go("public"); }
  };

  if (g.phase === "over") return <div className="game"><PhaseBar v={pub}><IconButton icon={Menu} label="Menu" onClick={() => setSheet("menu")} /></PhaseBar><OverStage v={pub} avatars={avatars} badges={badges}>{overActions}</OverStage>{sheet && <GameMenu v={pub} onClose={() => setSheet(null)} onLeave={onLeave} />}</div>;

  if (stage === "reveal") {
    if (!open) return <Cover key={who} name={name(who)} avatar={avatars[who]} text="Your secret role is next. Everyone else, look away." onReady={() => setOpen(true)} />;
    return <RevealTurn key={who} v={viewFor(g, who)} onHide={() => setOpen(false)} onDone={() => { table.dispatch({ t: "seen", pid: who }); next(toNight); }} />;
  }
  if (g.phase === "night" && stage === "nightfall") return (
    <div className="cover" style={{ background: "none" }}><p className="lead">{headline(pub)}</p><p>The phone goes round once. Everyone gets a turn, even if there's nothing for them to do.</p><Button kind="blood" className="big" style={{ maxWidth: 400 }} onClick={() => go("night")}>Begin the night</Button></div>
  );
  if (g.phase === "night") {
    if (!who) return null;
    if (!open) return <Cover key={who} name={name(who)} avatar={avatars[who]} onReady={() => setOpen(true)} />;
    return <NightTurn key={who} v={viewFor(g, who)} avatars={avatars} onHide={() => setOpen(false)} onDone={(action) => { table.dispatch({ t: "night", pid: who, action }); next(() => { advance(); go("dawnbreak"); }); }} />;
  }
  if (stage === "dawnbreak") return <div className="cover" style={{ background: "none" }}><p className="lead">The night is over.</p><p>Put the phone where everyone can see it.</p><Button kind="blood" className="big" style={{ maxWidth: 400 }} onClick={() => { setScenes(g.report.some((r) => r.kind === "death")); go("public"); }}>See what happened</Button></div>;
  if (stage === "morning") {
    if (!open) return <Cover key={who} name={name(who)} avatar={avatars[who]} text="See what you learned last night. Everyone else, look away." onReady={() => setOpen(true)} />;
    const v = viewFor(g, who);
    return <Private key={who} onHide={() => setOpen(false)}><h2>Your night, {name(who)}</h2><Notes v={v} round={g.round} /><Hide onClick={() => next(() => { advance(); go("public"); })} /></Private>;
  }
  if (book) {
    if (!open) return <Cover name={name(book)} avatar={avatars[book]} text="Your role and notebook are next. Everyone else, look away." onReady={() => setOpen(true)} />;
    const v = viewFor(g, book);
    const shut = () => { setOpen(false); setBook(null); };
    return <Private onHide={shut}><HoldCard role={v.you.role} /><Allies v={v} /><MayorButton v={v} act={(a) => { table.fromSeat(book, a); shut(); }} /><section className="col"><h3>Your notebook</h3><Notes v={v} /></section><details className="panel"><summary>What I can do</summary><div><RoleFacts role={v.you.role} /></div></details><Hide label="Hide screen" onClick={shut} /></Private>;
  }
  if (g.phase === "voting" && g.config.anonymousVotes) {
    const v = viewFor(g, who);
    if (!open) return <Cover key={who} name={name(who)} avatar={avatars[who]} text="Votes are secret. Everyone else, look away." onReady={() => setOpen(true)} />;
    const vote = (target) => { table.dispatch({ t: "vote", pid: who, target }); next(() => { advance(); setScenes(true); go(table.game.phase === "voting" ? "vote" : "public"); }); };
    return <Private key={who} onHide={() => setOpen(false)}><h2>Who goes, {name(who)}?</h2><VoteBoard v={v} avatars={avatars} onVote={vote} /><p className="dim">Your vote is final once you tap.</p>{!v.config.allowSkip && <Hide label="Don't vote, pass on" onClick={() => next(() => { advance(); setScenes(true); go(table.game.phase === "voting" ? "vote" : "public"); })} />}</Private>;
  }

  return (
    <div className="game">
      <PhaseBar v={pub}><IconButton icon={Menu} label="Menu" onClick={() => setSheet("menu")} /></PhaseBar>
      {scenes && ["dawn", "verdict"].includes(g.phase) && pub.report.some((r) => r.kind === "death") && <Scenes v={pub} avatars={avatars} auto={false} onDone={() => setScenes(false)} />}
      <div className="stage">
        {(g.phase === "dawn" || g.phase === "verdict") && <><Aftermath v={pub} />{g.phase === "verdict" && <Tally v={pub} />}<Button kind="blood" className="big full" onClick={g.phase === "dawn" ? afterDawn : () => { advance(); go("nightfall"); }}>Continue</Button></>}
        {g.phase === "day" && <><p className="lead">{headline(pub)}</p><Speaker v={pub} onNext={() => table.dispatch({ t: "nextSpeaker" })} />
          {pub.players.some((p) => p.silenced && p.alive) && <p className="notice">{pub.players.filter((p) => p.silenced && p.alive).map((p) => p.name).join(", ")} can't speak today.</p>}
          <DayBoard v={pub} avatars={avatars} />
          <Button kind="blood" className="big full" onClick={() => { advance(); go("vote"); }}>Start the vote</Button>
          <div className="row"><Button icon={NotebookPen} onClick={() => setSheet("book")}>Check a notebook</Button><Button onClick={() => table.dispatch({ t: g.pausedLeft != null ? "resume" : "pause" })}>{g.pausedLeft != null ? "Resume timer" : "Pause timer"}</Button></div></>}
        {g.phase === "voting" && <OpenVote table={table} v={pub} avatars={avatars} onClosed={() => { setScenes(true); go(table.game.phase === "voting" ? "vote" : "public"); }} />}
      </div>
      {sheet === "book" && <Sheet title="Whose notebook?" onClose={() => setSheet(null)}><div className="bigchoice">{alive.map((id) => <button type="button" key={id} onClick={() => { setSheet(null); setOpen(false); setBook(id); }}>{name(id)}</button>)}</div></Sheet>}
      {sheet === "menu" && <GameMenu v={pub} host={table} manual onClose={() => setSheet(null)} onLeave={onLeave} />}
    </div>
  );
}

/** True when the game will end as soon as this dawn is over. */
const viewOverNext = (g) => !!winnerOf(g);

export function RevealTurn({ v, onDone, onHide }) {
  const [seen, setSeen] = useState(false);
  return (
    <Private onHide={onHide}><h2 className="center">{nameIn(v)(v.you.id)}</h2><HoldCard role={v.you.role} onSeen={() => setSeen(true)} />
      {seen && <><p className="center">{ROLE[v.you.role].tagline}</p><Allies v={v} /><div className="panel"><RoleFacts role={v.you.role} brief /></div></>}
      <Hide disabled={!seen} onClick={onDone} /></Private>
  );
}

/** Hands-up voting: go round the table, tapping who each person votes for. */
export function OpenVote({ table, v, avatars, onClosed }) {
  const name = nameIn(v);
  const alive = v.players.filter((p) => p.alive).map((p) => p.id);
  const [pickd, setPicked] = useState(null);
  const who = pickd || alive.find((id) => !v.votes[id]) || null;
  return (<>
    <p className="lead">{headline(v)}</p>
    {who ? <><p className="center" style={{ fontSize: 21 }}><b className="gold">{name(who)}</b>, who do you vote for?</p>
      <VoteBoard v={{ ...v, you: { id: who } }} avatars={avatars} mine={v.votes[who]} onVote={(target) => { table.dispatch({ t: "vote", pid: who, target }); setPicked(null); }} /></>
      : <p className="center">Everyone has voted.</p>}
    <Button kind={who ? "" : "blood"} className="big full" onClick={() => { table.dispatch({ t: "advance" }); onClosed(); }}>{who ? "Close the vote now" : "Count the votes"}</Button>
    {Object.keys(v.votes).length > 0 && <section className="panel"><h3>Votes so far</h3>{Object.entries(v.votes).map(([a, b]) => <div className="setting" key={a}><span>{name(a)} <span className="dim">{b === "skip" ? "skips" : "votes for"}</span> {b !== "skip" && (a === b ? "themselves" : name(b))}</span>{v.config.changeVotes && <Button className="quiet" onClick={() => setPicked(a)}>Change</Button>}</div>)}</section>}
  </>);
}
