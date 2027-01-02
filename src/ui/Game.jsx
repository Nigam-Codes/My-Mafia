/** Game.jsx — the table as one player sees it, drawn entirely from their view. */
import { useEffect, useRef, useState } from "react";
import { BookOpen, Hand, MessageCircle, Smile, SquareUserRound, Megaphone, Menu, Send, SkipForward, Pause, Play } from "lucide-react";
import { ROLE, aRole, TEAMS } from "../engine/roles.js";
import { EMOTES } from "../engine/engine.js";
import { CAUSES, OUTCOME, OUTCOME_TITLE, headline, quietLine, spoken } from "../narrator.js";
import { ambience, hush, play, speak } from "../audio.js";
import { Avatar, Button, Confirm, IconButton, Sheet, SoundButton, clock, joinNames, useCountdown } from "./kit.jsx";
import { HoldCard, RoleFacts } from "./RoleCard.jsx";
import { Guide } from "./Guide.jsx";
import { Portrait } from "./art.jsx";
import { DealList } from "./Setup.jsx";

export const PHASE = { reveal: "The deal", night: "Night", dawn: "Dawn", day: "Day", voting: "The vote", verdict: "Verdict", over: "Game over" };
export const skyFor = (v) => (!v ? "night" : { day: "day", dawn: "day", voting: "dusk", verdict: "dusk" }[v.phase] || "night");
export const nameIn = (v) => (id) => v.players.find((p) => p.id === id)?.name ?? "Someone";

/** Sound, ambience and the narrator, once per phase. */
export function useStory(v, { voice = true } = {}) {
  const key = v && `${v.id}/${v.phase}/${v.round}/${v.runoff ? "r" : ""}`;
  useEffect(() => {
    if (!v) return;
    ambience(v.phase === "night" || v.phase === "reveal" ? "night" : v.phase === "over" ? null : "day");
    const deaths = v.report.some((r) => r.kind === "death");
    const cue = { night: "night", dawn: "dawn", voting: "gavel", verdict: "gavel", over: v.you ? (v.players.find((p) => p.id === v.you.id)?.won ? "win" : "lose") : "win" }[v.phase];
    if (cue) play(cue);
    if ((v.phase === "dawn" || v.phase === "verdict") && deaths) setTimeout(() => play("death"), v.phase === "dawn" ? 4300 : 1500);
    if (voice) setTimeout(() => speak(spoken(v)), 700);
  }, [key]);
  useEffect(() => () => { ambience(null); hush(); }, []);
}

export function Timer({ v }) {
  const ms = useCountdown(v.msLeft, v.paused, `${v.phase}${v.round}${v.runoff || ""}`);
  const low = ms != null && ms < 10500 && !v.paused && ["day", "voting", "night"].includes(v.phase);
  const s = ms == null ? null : Math.ceil(ms / 1000);
  useEffect(() => { if (low && s > 0) play("tick"); }, [low && s]);
  if (v.paused) return <span className="timer">Paused</span>;
  if (ms == null || ["dawn", "verdict", "reveal", "over"].includes(v.phase)) return null;
  return <span className={`timer ${low ? "low" : ""}`} role="timer">{clock(ms)}</span>;
}

export function PhaseBar({ v, children }) {
  const alive = v.players.filter((p) => p.alive).length;
  return <header className="bar"><div className="phase"><b>{PHASE[v.phase]}{v.round > 0 && v.phase !== "over" ? ` ${v.round}` : ""}</b><small>{alive} of {v.players.length} alive</small></div><Timer v={v} />{children}<SoundButton /></header>;
}

/** One player. Shows a passing emote as a stamp over their portrait. */
export function Tile({ p, avatar, v, sub, count, on, talking, marks, ...rest }) {
  const [stamp, setStamp] = useState(null);
  const last = v.emotes.filter((e) => e.from === p.id).at(-1);
  const seen = useRef(last?.n);
  useEffect(() => {
    if (!last || last.n === seen.current) return;
    seen.current = last.n;
    setStamp(last);
    const t = setTimeout(() => setStamp(null), 3400);
    return () => clearTimeout(t);
  }, [last?.n]);
  const Tag = rest.onClick ? "button" : "div";
  return (
    <Tag {...(Tag === "button" && { type: "button", "aria-pressed": !!on })} className={`tile ${on ? "on" : ""} ${p.alive ? "" : "gone"} ${talking ? "talking" : ""}`} {...rest}>
      {stamp && <span className="bubble" key={stamp.n}>{stamp.id}</span>}
      {count > 0 && <span className="count" key={count}>{count}</span>}
      <Avatar a={avatar} size={46} dead={!p.alive} bot={p.bot} />
      <span className="nm">{p.name}</span>
      {p.role && (!p.alive || p.mayor || v.phase === "over") && <small className="gold">{ROLE[p.role].name}</small>}
      {p.silenced && p.alive && <small className="dim">Silenced</small>}
      {marks > 0 && <span className="marks">{marks === 1 ? "1 accusation" : `${marks} accusations`}</span>}
      {sub && <small className="dim">{sub}</small>}
    </Tag>
  );
}

/* ------------------------------- night form ------------------------------ */

/** The choices for tonight. Works for any role, because the prompt says what they are. */
export function NightForm({ v, avatars, action, setAction }) {
  const name = nameIn(v);
  const { prompt } = v.you;
  if (!prompt) return null;
  return prompt.fields.map((f) => {
    if (f.when && action[f.when[0]] !== f.when[1]) return null;
    const options = f.not ? f.options.filter((o) => o !== action[f.not]) : f.options;
    const pick = (val) => { play("tap"); setAction({ ...action, [f.key]: action[f.key] === val ? undefined : val }); };
    const said = f.key === "kill" && v.you.familyVotes ? Object.entries(v.you.familyVotes).filter(([id]) => id !== v.you.id) : [];
    return (
      <section className="col" key={f.key}><h2>{f.label}</h2>
        {said.length > 0 && <p className="notice">{said.map(([who, t]) => `${name(who)} chose ${name(t)}`).join(". ")}.</p>}
        {f.type === "choice"
          ? <div className="bigchoice">{options.map((o) => <button type="button" key={o.value} aria-pressed={action[f.key] === o.value} onClick={() => pick(o.value)}>{o.label}</button>)}</div>
          : <div className="tiles">{options.map((id) => { const p = v.players.find((x) => x.id === id); return <Tile key={id} p={p} v={v} avatar={avatars[id]} on={action[f.key] === id} onClick={() => pick(id)} sub={id === v.you.id ? "You" : v.you.doused?.includes(id) ? "Doused" : null} />; })}</div>}
      </section>
    );
  });
}
/** Drop answers to questions that are no longer being asked. */
export const tidy = (a) => Object.fromEntries(Object.entries(a).filter(([, x]) => x != null));

export function Allies({ v }) {
  const name = nameIn(v);
  const y = v.you;
  return (<>
    {y.team === "mafia" && <p className="notice">{y.allies.length ? <>Your family: {joinNames(y.allies.map((id) => { const p = v.players.find((x) => x.id === id); return `${p.name} (${ROLE[p.role].name}${p.alive ? "" : ", dead"})`; }))}.</> : "You're the only one in the family."}</p>}
    {y.mark && <p className="notice">Your target is {name(y.mark)}. Get them voted out.</p>}
    {y.lover && <p className="notice">You're in love with {name(y.lover)}. If either of you dies, so does the other. If you both survive, you both win.</p>}
    {y.won && <p className="notice">You've already won. Enjoy the show.</p>}
  </>);
}
export function Notes({ v, round = null }) {
  const list = v.you.notes.filter((n) => round == null || n.round === round);
  if (!list.length) return <p className="dim">{round == null ? "Nothing in your notebook yet." : "Nothing happened to you last night."}</p>;
  return <ul className="notes">{[...list].reverse().map((n, i) => <li key={i}>{round == null && <small>Night {n.round}</small>}{n.text}</li>)}</ul>;
}

/* --------------------------------- stages -------------------------------- */

function RevealStage({ v, act }) {
  const [seen, setSeen] = useState(v.you?.seen);
  if (!v.you) return <div className="stage mid"><p className="lead">{headline(v)}</p></div>;
  return (
    <div className="stage mid"><p className="lead">The cards are dealt</p>
      <HoldCard role={v.you.role} onSeen={() => setSeen(true)} />
      {seen && <div className="col" style={{ maxWidth: 440 }}><p>{ROLE[v.you.role].tagline}</p><Allies v={v} />
        {v.you.seen ? <p className="dim">Waiting for the others. {v.seenCount} of {v.players.length} ready.</p> : <Button kind="blood" className="big full" onClick={() => act({ t: "seen" })}>I know who I am</Button>}</div>}
    </div>
  );
}

function NightStage({ v, act, avatars }) {
  const [action, setAction] = useState(v.you?.action || {});
  const alive = v.players.filter((p) => p.alive).length;
  const latest = useRef(action);
  latest.current = action;
  const change = (a) => { setAction(a); act({ t: "night", action: tidy(a), ready: false }); };
  if (!v.you?.alive || v.you.ready) return (
    <div className="stage mid"><p className="lead">{headline(v)}</p>
      <div className="wait"><div className="track"><i style={{ width: `${(100 * v.asleep) / alive}%` }} /></div><p>{v.asleep} of {alive} are done for the night.</p>
        {v.you?.ready && <Button kind="quiet" onClick={() => act({ t: "night", action: tidy(action), ready: false })}>Change my mind</Button>}</div></div>
  );
  return (
    <div className="stage"><p className="lead">{headline(v)}</p>
      <div className="panel col"><NightForm v={v} avatars={avatars} action={action} setAction={change} />
        <Button kind="blood" className="big full" onClick={() => act({ t: "night", action: tidy(action), ready: true })}>{Object.keys(tidy(action)).length ? "Confirm and sleep" : "Do nothing and sleep"}</Button></div>
    </div>
  );
}

/** Plays each death in turn, full screen, then gets out of the way. */
export function Scenes({ v, avatars, auto = true, onDone }) {
  const deaths = v.report.filter((r) => r.kind === "death");
  const [i, setI] = useState(-1);
  const total = deaths.length;
  const step = () => (i + 1 >= total ? onDone() : setI(i + 1));
  useEffect(() => {
    if (!auto && i >= 0) return;
    const t = setTimeout(step, i < 0 ? (v.phase === "dawn" ? 2800 : 100) : 4800);
    return () => clearTimeout(t);
  }, [i]);
  if (!total) return null;
  if (i < 0) return <button type="button" className="scene" onClick={step}><span className="title">{headline(v)}</span></button>;
  const d = deaths[i];
  const p = v.players.find((x) => x.id === d.pid);
  return (
    <button type="button" className="scene" key={i} onClick={step} aria-label={`${p.name} is out. Tap to continue`}>
      <span className="victim"><Avatar a={avatars[p.id]} size={104} /><svg className="slash" viewBox="0 0 200 250" preserveAspectRatio="none" aria-hidden><path d="M18 34L186 214" /><path d="M184 26L14 226" /></svg></span>
      <span className="title late">{p.name}</span>
      <span className="late">{CAUSES[d.cause]}</span>
      {p.role ? <span className="mini later"><Portrait role={p.role} /><span><b className="title" style={{ fontSize: 25 }}>{ROLE[p.role].name}</b><br /><span className="gold">{TEAMS[ROLE[p.role].team].name}</span></span></span> : <span className="later dim">Nobody knows who they really were.</span>}
      {!auto && <span className="later dim">Tap to continue</span>}
    </button>
  );
}

export function Aftermath({ v }) {
  const name = nameIn(v);
  const deaths = v.report.filter((r) => r.kind === "death");
  const news = v.report.filter((r) => r.kind === "remembered");
  return (<>
    <p className="lead">{v.phase === "verdict" ? headline(v) : deaths.length ? `${joinNames(deaths.map((d) => name(d.pid)))} didn't make it.` : quietLine(v)}</p>
    {news.map((n, i) => <p className="notice" key={i}>An Amnesiac has remembered they were {aRole(n.role)}.</p>)}
    {deaths.length > 0 && <ul className="log panel">{deaths.map((d) => { const p = v.players.find((x) => x.id === d.pid); return <li key={d.pid}><b>{p.name}.</b> {CAUSES[d.cause]} {p.role ? <span className="gold">They were {aRole(p.role)}.</span> : <span className="dim">Role unknown.</span>}</li>; })}</ul>}
  </>);
}

function BodyStage({ v, avatars }) {
  const [shown, setShown] = useState(!v.report.some((r) => r.kind === "death"));
  return (<>
    {!shown && <Scenes v={v} avatars={avatars} onDone={() => setShown(true)} />}
    <div className="stage"><Aftermath v={v} />{v.phase === "verdict" && <Tally v={v} />}
      {v.phase === "dawn" && v.you?.alive && <div className="panel col"><h3>Your night</h3><Notes v={v} round={v.round} /></div>}</div>
  </>);
}

export function Tally({ v }) {
  const name = nameIn(v);
  const counts = v.verdict?.counts || {};
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return null;
  return <ul className="log panel">{rows.map(([id, n]) => <li key={id}><b>{id === "skip" ? "Skip" : name(id)}: {n}</b>{v.verdict.votes && <span className="dim"> {joinNames(Object.entries(v.verdict.votes).filter(([, t]) => t === id).map(([who]) => name(who)))}</span>}</li>)}{v.verdict.drawn && <li className="ev">A tie between {joinNames(v.verdict.drawn.map(name))}, settled by drawing lots.</li>}</ul>;
}

export function DayBoard({ v, avatars, onPick }) {
  const marks = {};
  for (const a of v.accusations) marks[a.target] = (marks[a.target] || 0) + 1;
  return <div className="tiles">{[...v.players].sort((a, b) => b.alive - a.alive).map((p) => <Tile key={p.id} p={p} v={v} avatar={avatars[p.id]} marks={p.alive ? marks[p.id] : 0} talking={v.speaker?.id === p.id} sub={p.id === v.you?.id ? "You" : null} {...(onPick && p.alive && p.id !== v.you?.id && { onClick: () => onPick(p.id) })} />)}</div>;
}
export function Speaker({ v, onNext }) {
  if (!v.speaker) return v.config.speakingOrder && v.phase === "day" ? <p className="notice">Everyone has spoken. The floor is open.</p> : null;
  const name = nameIn(v);
  return <div className="notice row" style={{ alignItems: "center", justifyContent: "space-between" }}><span><b>{name(v.speaker.id)} has the floor.</b>{v.speaker.next && ` ${name(v.speaker.next)} is next.`}</span>{onNext && <Button style={{ flex: "none" }} onClick={onNext}>Next speaker</Button>}</div>;
}

function DayStage({ v, act, avatars, hostNext }) {
  const [who, setWho] = useState(null);
  const y = v.you;
  const free = y?.alive && !y.silenced;
  return (
    <div className="stage"><p className="lead">{headline(v)}</p>
      {y?.silenced && <p className="notice bad">You've been silenced. Not a word until tomorrow. You can still vote.</p>}
      <Speaker v={v} onNext={v.speaker?.id === y?.id ? () => act({ t: "passTurn" }) : hostNext} />
      {free && <p className="center">Tap someone to accuse them.</p>}
      <DayBoard v={v} avatars={avatars} onPick={free ? setWho : null} />
      <MayorButton v={v} act={act} />
      {who && <Sheet title={nameIn(v)(who)} onClose={() => setWho(null)}><p className="dim">Everyone will see this. It doesn't have to be true.</p>
        <Button kind="blood" icon={Hand} onClick={() => { act({ t: "accuse", target: who }); setWho(null); }}>Accuse them</Button>
        <Button icon={Megaphone} onClick={() => { act({ t: "accuse", target: who, proof: true }); setWho(null); }}>Claim you have proof</Button></Sheet>}
    </div>
  );
}
export function MayorButton({ v, act }) {
  const [ask, setAsk] = useState(false);
  const y = v.you;
  if (!y || y.role !== "mayor" || !y.alive || y.revealed || !v.config.mayorPower || !["day", "voting"].includes(v.phase)) return null;
  return <><Button icon={Megaphone} onClick={() => setAsk(true)}>Reveal yourself as Mayor</Button>{ask && <Confirm title="Reveal yourself?" text="Everyone will know you're the Mayor for the rest of the game. Your vote will count three times." yes="Reveal" onNo={() => setAsk(false)} onYes={() => { act({ t: "mayor" }); setAsk(false); }} />}</>;
}

export function VoteBoard({ v, avatars, mine, onVote, disabled }) {
  const pool = v.players.filter((p) => p.alive && (!v.runoff || v.runoff.includes(p.id)));
  return (<>
    <div className="tiles">{pool.map((p) => <Tile key={p.id} p={p} v={v} avatar={avatars[p.id]} count={v.counts?.[p.id]} on={mine === p.id} disabled={disabled || (p.id === v.you?.id && !v.config.selfVote)} onClick={() => { play("vote"); onVote(p.id); }} sub={p.id === v.you?.id ? "You" : null} />)}</div>
    {v.config.allowSkip && <Button className="full" aria-pressed={mine === "skip"} kind={mine === "skip" ? "gold" : ""} icon={SkipForward} disabled={disabled} onClick={() => onVote("skip")}>Skip{v.counts?.skip ? ` (${v.counts.skip})` : ""}</Button>}
  </>);
}
function VoteStage({ v, act, avatars }) {
  const y = v.you;
  const alive = v.players.filter((p) => p.alive).length;
  const locked = !y?.alive || (y.vote && !v.config.changeVotes);
  const name = nameIn(v);
  return (
    <div className="stage"><p className="lead">{headline(v)}</p>
      <p className="center">{y?.alive ? (y.vote ? <>You voted {y.vote === "skip" ? "to skip" : <>for <b>{y.vote === y.id ? "yourself" : name(y.vote)}</b></>}. {v.config.changeVotes ? "You can still change it." : "Your vote is locked in."}</> : "Who goes? Tap to vote.") : "The dead don't vote."}<br /><span className="dim">{v.votesIn} of {alive} votes in.{v.config.anonymousVotes && " Votes are anonymous."}</span></p>
      <VoteBoard v={v} avatars={avatars} mine={y?.vote} disabled={locked} onVote={(target) => act({ t: "vote", target: target === y.vote && v.config.changeVotes ? null : target })} />
      <MayorButton v={v} act={act} />
      {v.votes && Object.keys(v.votes).length > 0 && <ul className="log panel">{Object.entries(v.votes).map(([a, b]) => <li key={a}>{name(a)} <span className="dim">{b === "skip" ? "votes to skip" : "votes for"}</span> {b !== "skip" && (a === b ? "themselves" : name(b))}</li>)}</ul>}
    </div>
  );
}

export function OverStage({ v, avatars, children, badges = [] }) {
  const mine = v.you && v.players.find((p) => p.id === v.you.id);
  const cast = [...v.players].sort((a, b) => b.won - a.won);
  return (
    <div className="stage"><div className="center col" style={{ paddingTop: 14 }}><h1 style={{ fontSize: "clamp(40px,12vw,64px)", textShadow: "0 3px 16px #000" }}>{OUTCOME_TITLE[v.result.winner]}</h1><p>{OUTCOME[v.result.winner]}</p>{mine && <p className={mine.won ? "gold" : "dim"} style={{ fontSize: 21 }}>{mine.won ? "You won." : "You lost."}</p>}</div>
      {badges.map((b) => <p className="notice" key={b.id}><b>Achievement: {b.name}.</b> {b.how}.</p>)}
      {children}
      <section className="panel"><h3>Who everyone was</h3><ul className="cast">{cast.map((p) => <li key={p.id} className={p.won ? "" : "lost"}><Portrait role={p.role} /><span><b>{p.name}</b> <span className="gold">{ROLE[p.role].name}</span>{p.dealt !== p.role && <span className="dim"> (began as {ROLE[p.dealt].name})</span>}<small style={{ display: "block" }}>{p.alive ? "Survived" : `${{ vote: "Voted out", left: "Left", heartbreak: "Died of heartbreak" }[p.death.cause] || "Killed"}, round ${p.death.round}`}{p.lover && `. In love with ${nameIn(v)(p.lover)}`}</small></span><span className={p.won ? "wonmark" : "dim"}>{p.won ? "Won" : ""}</span></li>)}</ul></section>
      <History v={v} />
    </div>
  );
}
export function History({ v }) {
  const name = nameIn(v);
  if (!v.log.length) return null;
  const text = (l) => ({ death: () => `${name(l.pid)}: ${CAUSES[l.cause]}`, quiet: () => "Nobody died in the night.", tie: () => "The vote was tied.", skip: () => "The town voted to wait.", short: () => "No majority.", none: () => "Nobody voted.", runoff: () => `Runoff between ${joinNames(l.pids.map(name))}.`, mayor: () => `${name(l.pid)} revealed as Mayor.`, revived: () => `${name(l.pid)} was brought back by the moderator.` }[l.kind]?.() || "");
  return <section className="panel col"><h3>The story so far</h3><ul className="log">{v.log.map((l, i) => <li key={i}><span className="dim">Round {l.round}.</span> {text(l)}</li>)}</ul></section>;
}

/* ---------------------------------- chat --------------------------------- */

const CHANNEL = { town: "Everyone", mafia: "Mafia only", dead: "The dead" };
export function Chat({ v, act, channel, setChannel }) {
  const [text, setText] = useState("");
  const end = useRef(null);
  const name = nameIn(v);
  const tabs = Object.keys(v.chat);
  const cur = tabs.includes(channel) ? channel : "town";
  const list = v.chat[cur];
  const can = v.you?.channels.includes(cur);
  useEffect(() => { const b = end.current?.parentElement; if (b) b.scrollTop = b.scrollHeight; }, [list.length, cur]);
  const send = (e) => { e.preventDefault(); if (text.trim() && can) { act({ t: "chat", channel: cur, text }); setText(""); } };
  return (
    <div className="chatbox">
      {tabs.length > 1 ? <div className="segs" role="radiogroup" aria-label="Chat channel">{tabs.map((t) => <button type="button" role="radio" aria-checked={t === cur} key={t} onClick={() => setChannel(t)}>{CHANNEL[t]}</button>)}</div> : <span />}
      <ul className="log" aria-live="polite">{list.length ? list.map((m) => m.kind === "event" ? <li key={m.id} className="ev">{m.text}</li> : <li key={m.id} className={m.from === v.you?.id ? "me" : ""}><b>{name(m.from)}</b> {m.kind === "accuse" ? <span className="ev">{m.text}</span> : m.text}</li>) : <li className="dim">{cur === "mafia" ? "Plan here. Only the Mafia can read this." : cur === "dead" ? "The living can't hear you." : "Nobody has said anything yet."}</li>}<li ref={end} /></ul>
      <form onSubmit={send}><input id="chat" className="input" value={text} maxLength={240} onChange={(e) => setText(e.target.value)} disabled={!can} placeholder={can ? "Say something" : v.you?.silenced ? "You've been silenced" : cur === "mafia" ? "Opens at night" : cur === "town" && v.phase === "night" ? "Everyone's asleep" : "You can't write here"} aria-label="Message" autoComplete="off" /><IconButton icon={Send} label="Send" type="submit" disabled={!can} style={{ height: 50 }} /></form>
    </div>
  );
}

/* ---------------------------------- shell -------------------------------- */

export function PlayerGame({ v, act, avatars, host = null, onLeave, overActions, badges, status }) {
  const [sheet, setSheet] = useState(null);
  const [channel, setChannel] = useState("town");
  const latest = Object.values(v.chat).flat().reduce((m, x) => Math.max(m, x.from === v.you?.id ? 0 : x.id), 0);
  const [read, setRead] = useState(latest);
  const wide = useWide();
  useEffect(() => { if (sheet === "chat" || wide) setRead(latest); }, [sheet, latest, wide]);
  useEffect(() => { if (v.phase === "night" && v.you?.team === "mafia" && v.you.alive) setChannel("mafia"); else if (v.phase !== "night") setChannel(v.you && !v.you.alive && v.phase !== "over" ? "dead" : "town"); }, [v.phase]);
  const unread = Object.values(v.chat).flat().filter((m) => m.id > read && m.from !== v.you?.id).length;
  const key = `${v.phase}${v.round}`;
  const Stage = { reveal: RevealStage, night: NightStage, dawn: BodyStage, verdict: BodyStage, day: DayStage, voting: VoteStage }[v.phase];
  const chat = <Chat v={v} act={act} channel={channel} setChannel={setChannel} />;
  return (
    <div className={`game ${v.phase === "reveal" ? "" : "chatty"}`}>
      <PhaseBar v={v}><IconButton icon={Menu} label="Menu" onClick={() => setSheet("menu")} /></PhaseBar>
      <div>
        {status && <p className="notice bad" style={{ margin: "4px 16px" }} role="status">{status}</p>}
        {!v.you && v.phase !== "over" && <p className="notice" style={{ margin: "4px 16px" }}>You're watching this one. You'll be dealt in next game.</p>}
        {v.phase === "over" ? <OverStage v={v} avatars={avatars} badges={badges}>{overActions}</OverStage> : <Stage key={key} v={v} act={act} avatars={avatars} hostNext={host ? () => host.dispatch({ t: "nextSpeaker" }) : null} />}
      </div>
      {v.phase !== "reveal" && <aside className="aside panel">{wide && chat}</aside>}
      {v.phase !== "reveal" && <nav className="dock">
        {v.you && v.phase !== "over" && <Button icon={SquareUserRound} onClick={() => setSheet("me")}>My role</Button>}
        <Button className="onlysmall" icon={MessageCircle} onClick={() => setSheet("chat")}>Chat{unread > 0 && <i className="badge" style={{ fontStyle: "normal" }}>{unread}</i>}</Button>
        {v.you && (v.you.alive || v.phase === "over") && v.phase !== "night" && !v.you.silenced && <Button icon={Smile} onClick={() => setSheet("emote")}>React</Button>}
        {host?.kind === "solo" && (["dawn", "day", "verdict"].includes(v.phase) || (v.phase === "voting" && !v.you?.alive)) && <Button icon={SkipForward} onClick={() => host.dispatch({ t: "advance" })}>{v.phase === "day" ? "Vote" : "Skip"}</Button>}
      </nav>}
      {sheet === "me" && v.you && <Sheet title="Your role" onClose={() => setSheet(null)}><HoldCard role={v.you.role} /><details className="panel"><summary>What I can do</summary><div className="col"><Allies v={v} /><RoleFacts role={v.you.role} /></div></details><details className="panel"><summary>My notebook</summary><div><Notes v={v} /></div></details></Sheet>}
      {sheet === "chat" && !wide && <Sheet title="Chat" onClose={() => setSheet(null)}>{chat}</Sheet>}
      {sheet === "emote" && <Sheet title="React" onClose={() => setSheet(null)}><div className="emotes">{EMOTES.map((e) => <button type="button" key={e} onClick={() => { act({ t: "emote", id: e }); setSheet(null); }}>{e}</button>)}</div></Sheet>}
      {sheet === "menu" && <GameMenu v={v} host={host} onClose={() => setSheet(null)} onLeave={onLeave} />}
    </div>
  );
}
function useWide() {
  const q = "(min-width:1000px)";
  const [w, setW] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q); const f = () => setW(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return w;
}

export function GameMenu({ v, host, onClose, onLeave, manual }) {
  const [ask, setAsk] = useState(null);
  const [guide, setGuide] = useState(false);
  const over = v.phase === "over";
  if (ask) return <Confirm {...ask} onNo={() => setAsk(null)} />;
  if (guide) return <Sheet key="guide" title="How to play" onClose={() => setGuide(false)}><Guide inPlay={v.rolesInPlay} /></Sheet>;
  return (
    <Sheet key="menu" title="Menu" onClose={onClose}>
      {v.rolesInPlay && <div className="col"><h3>Roles in this game</h3><DealList counts={v.rolesInPlay} /></div>}
      {!v.rolesInPlay && <p className="dim">Roles were dealt at random. Nobody knows what's in play.</p>}
      {host && !over && !manual && <div className="col"><h3>Host controls</h3>
        <div className="row"><Button icon={v.paused ? Play : Pause} onClick={() => host.dispatch({ t: v.paused ? "resume" : "pause" })}>{v.paused ? "Resume" : "Pause"}</Button><Button onClick={() => host.dispatch({ t: "addTime", seconds: 30 })}>Add 30 seconds</Button></div>
        <Button icon={SkipForward} onClick={() => setAsk({ title: "Move on now?", text: "This ends the current phase for everyone. Anyone who hasn't acted loses their turn.", yes: "Move on", onYes: () => { host.dispatch({ t: "advance" }); onClose(); } })}>End this phase now</Button>
        <label className="col" style={{ gap: 6 }}>Remove someone who has left<select className="input" value="" onChange={(e) => { const id = e.target.value; setAsk({ title: `Remove ${nameIn(v)(id)}?`, text: "They'll be out of the game. This can't be undone.", yes: "Remove", danger: true, onYes: () => { host.dispatch({ t: "remove", pid: id }); onClose(); } }); }}><option value="">Choose a player</option>{v.players.filter((p) => p.alive && p.id !== v.you?.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>}
      <History v={v} />
      <Button icon={BookOpen} onClick={() => setGuide(true)}>How to play</Button>
      <Button onClick={() => (over ? onLeave() : setAsk({ title: "Leave the game?", text: host ? "You're running this game, so it ends for everyone." : "You'll be out for good, and the others will see that you left.", yes: "Leave", danger: true, onYes: onLeave }))}>Leave game</Button>
    </Sheet>
  );
}
