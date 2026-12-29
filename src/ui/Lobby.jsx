/** Lobby.jsx — before the cards are dealt: who's here, and what are we playing. */
import { useState } from "react";
import { ArrowDown, ArrowUp, Bot, Copy, Share2, UserPlus, X } from "lucide-react";
import { inviteLink, showCode } from "../net/protocol.js";
import { MODES, PRESETS } from "../engine/setup.js";
import { load, localUid, save, store } from "../store.js";
import { Avatar, Button, Choice, IconButton, Page, useStore } from "./kit.jsx";
import { Checks, DealList, Setup } from "./Setup.jsx";

export const PREVIEW = !!import.meta.env.VITE_PREVIEW;

/** "Classic Mafia", or "Speed, with Beginner roles". */
const titleOf = (c) => { const m = MODES.find((x) => x.id === c.mode)?.name, p = PRESETS.find((x) => x.id === c.preset)?.name; return c.mode === c.preset || c.mode === "ranked" ? m : `${m}, with ${p} roles`; };

function Seat({ s, mod, you, right }) {
  const say = [you && "You", mod && "Moderator", s.bot && "Bot", s.watching && "Joining next game", !s.bot && !s.connected && "Reconnecting"].filter(Boolean).join(", ");
  return <li className="seat"><Avatar a={s.avatar} size={44} bot={s.bot} off={!s.bot && !s.connected} /><span className="who">{s.name}{say && <small>{say}</small>}</span>{right}</li>;
}

export function HostLobby({ table, net, status, onLeave, onStart, toast }) {
  const [tab, setTab] = useState("people");
  const check = table.check();
  const link = inviteLink(table.code);
  const share = async () => {
    const data = { title: "Mafia", text: `Join my game of Mafia. Room code ${showCode(table.code)}`, url: link };
    try { if (navigator.share) return await navigator.share(data); } catch (e) { if (e.name === "AbortError") return; }
    copy();
  };
  const copy = async () => { try { await navigator.clipboard.writeText(link); toast("Invite link copied"); } catch { toast("Copying is blocked here. Read out the code instead."); } };
  return (
    <Page title="Your table" onBack={onLeave}>
      <section className="deco code"><p>Room code</p><b>{showCode(table.code)}</b>
        <div className="row" style={{ marginTop: 12 }}><Button icon={Share2} kind="gold" onClick={share}>Invite</Button><Button icon={Copy} onClick={copy}>Copy link</Button></div>
        {PREVIEW ? <p className="notice" style={{ marginTop: 12, textAlign: "left" }}>This is the review copy, so other phones can't connect. Add bots to try an online game from the host's seat.</p>
          : status === "unsupported" ? <p className="notice bad" style={{ marginTop: 12 }}>This browser can't host online games. Try Safari or Chrome.</p>
          : <p className="dim" style={{ marginTop: 10 }}>{status === "open" ? "Open. Players can join now." : "Opening the room…"}</p>}
      </section>
      <Choice label="" value={tab} options={[["people", `Players (${table.players.length})`], ["rules", "Game settings"]]} onChange={setTab} />
      {tab === "people" ? <>
        <section className="panel"><ul className="seats">{table.seats.map((s) => <Seat key={s.id} s={s} you={s.id === table.mySeat} mod={s.id === table.modSeat} right={s.id !== table.mySeat && <IconButton icon={X} label={`Remove ${s.name}`} onClick={() => net.kick(s.id)} />} />)}</ul>
          <Button icon={Bot} className="full" style={{ marginTop: 12 }} disabled={table.seats.length >= 25} onClick={() => table.addBot()}>Add a bot</Button></section>
        <section className="panel"><Choice label="Who runs the game?" value={table.modSeat ? "human" : "auto"} options={[["auto", "The app"], ["human", "I will"]]} onChange={(m) => table.setModerator(m === "human" ? table.mySeat : null)} />
          <p className="dim">{table.modSeat ? "You won't be dealt a card. You'll see every role and run each phase yourself." : "The app narrates, keeps time and settles the night. You play like everyone else."}</p></section>
      </> : <Setup config={table.config} n={table.players.length} check={check} onChange={(c) => table.configure(c)} />}
      <StartBar check={check} onStart={onStart} table={table} showRoles={tab === "people"} />
    </Page>
  );
}

function StartBar({ check, onStart, table, showRoles }) {
  const c = table.config;
  return <section className="col">
    {showRoles && <div className="panel col"><h3>{titleOf(c)}</h3>{c.dealing === "exact" ? <DealList counts={c.roleCounts} /> : <p>{c.sides.mafia} Mafia, {c.sides.neutral} Neutral and the rest Town, drawn at random.</p>}<Checks check={check} exact={c.dealing === "exact"} /></div>}
    <Button kind="blood" className="big full" disabled={check.errors.length > 0} onClick={onStart}>Deal the cards</Button></section>;
}

export function GuestLobby({ guest, onLeave }) {
  const { lobby, status } = guest;
  const c = lobby?.config;
  return (
    <Page title="Waiting room" onBack={onLeave}>
      <section className="deco code"><p>Room code</p><b>{showCode(guest.code)}</b><p className={status === "missing" ? "" : "dim"} role="status">{!lobby ? (status === "missing" ? "No table is open with that code. Check it with the host; this will keep trying." : status === "unsupported" ? "This browser can't join online games. Try Safari or Chrome." : "Finding the table…") : status === "open" ? "You're in. The host will deal when everyone's here." : "Connection lost. Reconnecting…"}</p></section>
      {lobby && <section className="panel"><h3>At the table</h3><ul className="seats">{lobby.seats.map((s) => <Seat key={s.id} s={s} you={s.id === lobby.you} mod={s.id === lobby.modSeat} />)}</ul></section>}
      {c && <section className="panel col"><h3>{titleOf(c)}</h3>{c.dealing === "exact" && <DealList counts={c.roleCounts} />}</section>}
      <Button onClick={onLeave}>Leave</Button>
    </Page>
  );
}

export function PassLobby({ table, onLeave, onStart }) {
  const { people, friends, me } = useStore();
  const [name, setName] = useState("");
  const mod = table.seats.find((s) => s.id === table.modSeat);
  const add = (n) => { if (n.trim() && table.seats.length < 26) table.addSeat({ name: n, uid: localUid(n), avatar: localUid(n) === me.uid ? me.avatar : { crest: table.seats.length % 12 } }); };
  const taken = new Set(table.seats.map((s) => s.name.toLowerCase()));
  const again = [...new Set([me.name, ...load("lastNames", []), ...friends.map((f) => people[f]?.name)])].filter((n) => n && !taken.has(n.toLowerCase())).slice(0, 12);
  const check = table.check();
  return (
    <Page title="Pass and play" onBack={onLeave}>
      <section className="panel col"><h3>Who's playing?</h3>
        <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); add(name); setName(""); }}><input id="addname" className="input" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder="Add a name" aria-label="Player name" autoComplete="off" /><Button icon={UserPlus} type="submit" style={{ flex: "none" }}>Add</Button></form>
        {again.length > 0 && <div className="segs">{again.map((n) => <button type="button" key={n} style={{ flex: "0 0 auto" }} onClick={() => add(n)}>+ {n}</button>)}</div>}
        <ul className="seats">{table.seats.map((s, i) => <Seat key={s.id} s={s} mod={s.id === table.modSeat} right={<span style={{ display: "flex" }}><IconButton icon={ArrowUp} label={`Move ${s.name} up`} disabled={i === 0} onClick={() => table.moveSeat(s.id, -1)} /><IconButton icon={ArrowDown} label={`Move ${s.name} down`} disabled={i === table.seats.length - 1} onClick={() => table.moveSeat(s.id, 1)} /><IconButton icon={X} label={`Remove ${s.name}`} onClick={() => table.removeSeat(s.id)} /></span>} />)}</ul>
        {table.seats.length > 1 && <p className="dim">Put names in the order you're sitting. The phone goes round that way.</p>}
      </section>
      <section className="panel"><Choice label="Who runs the game?" value={mod ? "human" : "auto"} options={[["auto", "The app"], ["human", "One of us"]]} onChange={(m) => table.setModerator(m === "human" ? table.seats[0]?.id ?? null : null)} />
        {mod && <label className="setting"><span>Moderator</span><select className="input" style={{ width: "60%" }} value={mod.id} onChange={(e) => table.setModerator(e.target.value)}>{table.seats.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <p className="dim">{mod ? `${mod.name} keeps the phone after the deal, sees every role and runs each phase. They don't play.` : "The app narrates and settles the night. The phone goes round for secret actions."}</p></section>
      <details className="panel"><summary>Game settings</summary><div><Setup config={table.config} n={table.players.length} check={check} passPlay onChange={(c) => table.configure(c)} /></div></details>
      <StartBar check={check} table={table} showRoles onStart={() => { save("lastNames", table.seats.map((s) => s.name)); onStart(); }} />
    </Page>
  );
}

export function QuickPlay({ onStart, onBack }) {
  const [n, setN] = useState(8);
  const [preset, setPreset] = useState("classic");
  return (
    <Page title="Quick play" onBack={onBack}>
      <p>You against a table of bots. A good way to learn the roles before you play with friends.</p>
      <section className="panel"><Choice label="Players at the table" value={n} options={[6, 8, 10, 13, 16].map((x) => [x, x])} onChange={setN} />
        <Choice label="Roles" value={preset} options={PRESETS.filter((p) => p.id !== "custom").map((p) => [p.id, p.name])} onChange={setPreset} /><p className="dim">{PRESETS.find((p) => p.id === preset).blurb}</p></section>
      <Button kind="blood" className="big" onClick={() => onStart(n, preset)}>Deal me in</Button>
      <p className="dim">Bots follow the same rules you do. They never see anyone's cards.</p>
    </Page>
  );
}
