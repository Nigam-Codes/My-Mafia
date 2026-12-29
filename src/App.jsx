import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Backdrop } from "./ui/Backdrop.jsx";
import { Button, Confirm, useStore, useTable } from "./ui/kit.jsx";
import { Create, Gallery, Home, HowTo, Intro, Join, Profile, SettingsPage, Stats } from "./ui/Screens.jsx";
import { GuestLobby, HostLobby, PassLobby, PREVIEW, QuickPlay } from "./ui/Lobby.jsx";
import { PlayerGame, skyFor, useStory } from "./ui/Game.jsx";
import { Cover, PassPlay, RevealTurn } from "./ui/PassPlay.jsx";
import { Moderator } from "./ui/Moderator.jsx";
import { Table, newId } from "./session/table.js";
import { Guest } from "./session/guest.js";
import { putOnline } from "./net/host.js";
import { makeCode, readCode } from "./net/protocol.js";
import { applyPreset, applyMode } from "./engine/setup.js";
import { viewFor } from "./engine/view.js";
import { load, save, store } from "./store.js";

const DAY = 24 * 60 * 60 * 1000;
const savedTable = () => { const s = load("table", null); return s && Date.now() - s.at < DAY ? s.table : null; };
const savedSeat = () => { const s = load("seat", null); return s && Date.now() - s.at < DAY ? s : null; };

export default function App() {
  const { settings } = useStore();
  const linked = useRef(readCode(location.hash.includes("join-") ? location.hash : ""));
  const [intro, setIntro] = useState(() => { if (linked.current || load("introSeen", false) || !settings.motion || matchMedia("(prefers-reduced-motion:reduce)").matches) return false; return true; });
  const [screen, setScreen] = useState(linked.current ? "join" : "home");
  const [session, setSession] = useState(null); // { table, net } or { guest }
  const [toast, setToast] = useState(null);
  const say = useCallback((t) => setToast({ t, n: Date.now() }), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);
  const [sky, setSky] = useState({ sky: "night", players: null });

  const go = (s) => { if (location.hash) try { history.replaceState(null, "", location.pathname + location.search); } catch { /* framed */ } setScreen(s); };

  const open = (table) => {
    table.start();
    const s = { table, net: null, setNet: null };
    setSession(s);
  };
  const host = (kind) => {
    const table = new Table(kind);
    if (kind === "online") {
      table.code = makeCode();
      const me = store.me;
      table.mySeat = table.addSeat({ uid: me.uid, name: me.name || "Host", avatar: me.avatar }).id;
    }
    open(table);
  };
  const quick = (n, preset) => {
    const table = new Table("solo");
    const me = store.me;
    table.mySeat = table.addSeat({ uid: me.uid, name: me.name || "Stranger", avatar: me.avatar }).id;
    while (table.seats.length < n) table.addBot();
    table.config = applyPreset(applyMode(table.config, "classic", n), preset, n);
    table.config.discussSec = 75;
    table.config.voteSec = 30;
    table.begin();
    open(table);
  };
  const join = (text) => {
    const code = readCode(text);
    if (!code) return "That code doesn't look right. It's six letters and numbers.";
    go("home");
    setSession({ guest: new Guest(code) });
  };
  const resume = () => {
    const t = savedTable();
    if (t) return open(new Table(t.kind, t));
    const s = savedSeat();
    if (s) setSession({ guest: new Guest(s.code) });
  };
  const leave = () => { setSession(null); setSky({ sky: "night", players: null }); go("home"); };

  return (
    <div className={settings.motion ? "" : "still"}>
      <Backdrop {...sky} busy={!!session || screen !== "home"} />
      {session?.table ? <HostSession key={session.table.code || "local"} table={session.table} onLeave={leave} setSky={setSky} say={say} />
        : session?.guest ? <GuestSession guest={session.guest} onLeave={leave} setSky={setSky} />
        : <>
          {screen === "home" && <Home go={go} resume={!!(savedTable() || savedSeat())} onResume={resume} />}
          {screen === "create" && <Create go={go} start={host} />}
          {screen === "join" && <Join go={go} code={linked.current} onJoin={join} blocked={PREVIEW ? "This is the review copy. Joining works once the game is on its own website." : null} />}
          {screen === "quick" && <QuickPlay onBack={() => go("home")} onStart={quick} />}
          {screen === "how" && <HowTo go={go} />}
          {screen === "gallery" && <Gallery go={go} />}
          {screen === "stats" && <Stats go={go} />}
          {screen === "settings" && <SettingsPage go={go} />}
          {screen === "profile" && <Profile go={go} />}
        </>}
      {intro && <Intro onDone={() => { save("introSeen", true); setIntro(false); }} />}
      {toast && <div className="toast" role="status" key={toast.n}>{toast.t}</div>}
      <UpdateBar />
    </div>
  );
}

/** Keep the city in step with the game. */
function useSky(v, setSky) {
  const key = v ? `${v.phase}|${v.players.map((p) => +p.alive).join("")}` : "none";
  useEffect(() => { setSky(v ? { sky: skyFor(v), players: v.players.map(({ id, alive }) => ({ id, alive })) } : { sky: "night", players: null }); }, [key]);
}
/** Write a finished game into this device's record, once. */
function useRecord(v, avatars) {
  const [badges, setBadges] = useState([]);
  const over = v?.phase === "over";
  useEffect(() => { setBadges(over ? store.record(v, avatars) : []); }, [over, v?.id]);
  return badges;
}
const facesOf = (seats) => Object.fromEntries((seats || []).map((s) => [s.id, s.avatar]));
/** Keep the screen on while a game is running, where the browser allows it. */
function useAwake() {
  useEffect(() => {
    let lock = null;
    const get = async () => { try { if (document.visibilityState === "visible") lock = await navigator.wakeLock?.request("screen"); } catch { /* not allowed here */ } };
    get();
    document.addEventListener("visibilitychange", get);
    return () => { document.removeEventListener("visibilitychange", get); lock?.release?.().catch(() => {}); };
  }, []);
}

function HostSession({ table, onLeave, setSky, say }) {
  useTable(table);
  useAwake();
  const [status, setStatus] = useState("connecting");
  const [ask, setAsk] = useState(false);
  const net = useRef({ kick: (id) => table.removeSeat(id), close() {} });
  useEffect(() => {
    if (table.kind === "online" && !PREVIEW) {
      table.seats.forEach((s) => { if (!s.bot && s.id !== table.mySeat) s.connected = false; });
      net.current = putOnline(table, setStatus);
    }
    const write = () => save("table", { at: Date.now(), table: table.serialize() });
    write();
    const off = table.subscribe(write);
    return () => { off(); table.stop(); net.current.close(); };
  }, []);
  const g = table.game;
  const faces = useMemo(() => facesOf(table.seats), [table.version]);
  const watcher = table.modSeat || table.kind === "pass" ? null : table.mySeat;
  const v = g ? viewFor(g, watcher) : null;
  useSky(v, setSky);
  const badges = useRecord(v, faces);
  const end = () => { save("table", null); onLeave(); setTimeout(() => save("table", null)); };

  const again = <div className="row"><Button kind="blood" onClick={() => table.rematch() || (table.backToLobby(), say("Someone left, so the roles need another look."))}>Rematch</Button>{table.kind === "solo" ? <Button onClick={end}>Done</Button> : <Button onClick={() => table.backToLobby()}>Players and settings</Button>}</div>;

  let body;
  if (!g) {
    const back = () => (table.seats.length > 1 ? setAsk(true) : end());
    const Lobby = table.kind === "pass" ? PassLobby : HostLobby;
    body = <Lobby table={table} net={net.current} status={status} onLeave={back} onStart={() => table.begin()} toast={say} />;
  } else if (table.modSeat) {
    body = table.kind === "pass" && g.phase === "reveal" ? <ModeratedDeal table={table} faces={faces} /> : <Moderator table={table} avatars={faces} onLeave={end} overActions={again} />;
  } else if (table.kind === "pass") {
    body = <PassPlay table={table} avatars={faces} onLeave={end} overActions={again} badges={badges} />;
  } else {
    body = <HostPlayer table={table} v={v} faces={faces} onLeave={end} again={again} badges={badges} />;
  }
  return <>{body}{ask && <Confirm title="Close the table?" text="Everyone here will be sent home." yes="Close it" danger onNo={() => setAsk(false)} onYes={end} />}</>;
}

function HostPlayer({ table, v, faces, onLeave, again, badges }) {
  useStory(v);
  return <PlayerGame v={v} act={(a) => table.fromSeat(table.mySeat, a)} avatars={faces} host={table} onLeave={onLeave} overActions={again} badges={badges} />;
}

/** Shared phone, human moderator: deal round the table, then hand it over for good. */
function ModeratedDeal({ table, faces }) {
  const { at } = table.pass;
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [at]);
  const p = table.game.players[at];
  const mod = table.seats.find((s) => s.id === table.modSeat);
  if (!p) return <Cover name={mod.name} avatar={faces[mod.id]} text="You're the moderator. The next screen shows every role, so keep the phone from here on." button="Open my dashboard" onReady={() => table.dispatch({ t: "advance" })} />;
  if (!open) return <Cover key={p.id} name={p.name} avatar={faces[p.id]} text="Your secret role is next. Everyone else, look away." onReady={() => setOpen(true)} />;
  return <RevealTurn key={p.id} v={viewFor(table.game, p.id)} onHide={() => setOpen(false)} onDone={() => { table.dispatch({ t: "seen", pid: p.id }); table.setPass({ stage: "reveal", at: at + 1 }); }} />;
}

function GuestSession({ guest, onLeave, setSky }) {
  useTable(guest);
  useAwake();
  const faces = useMemo(() => facesOf(guest.lobby?.seats), [guest.lobby]);
  const v = guest.lobby ? guest.game : null;
  useSky(v, setSky);
  // Phones in the same room would all talk at once, so only the host's speaks.
  useStory(v, { voice: false });
  const badges = useRecord(v, faces);
  const out = () => { guest.leave(); onLeave(); };
  if (guest.refused) return <main className="page" style={{ alignContent: "center" }}><section className="deco center col"><h2>You're not at the table</h2><p>{guest.refused}</p><Button onClick={onLeave}>Home</Button></section></main>;
  if (!v) return <GuestLobby guest={guest} onLeave={out} />;
  return <PlayerGame v={v} act={guest.act} avatars={faces} onLeave={out} badges={badges} status={guest.status === "open" ? null : "Connection lost. Reconnecting…"} overActions={<p className="notice">Stay here for a rematch. The host deals when everyone's ready.</p>} />;
}

function UpdateBar() {
  const [ready, setReady] = useState(false);
  useEffect(() => { const f = () => setReady(true); window.addEventListener("app-update", f); return () => window.removeEventListener("app-update", f); }, []);
  if (!ready) return null;
  return <div className="toast"><button type="button" style={{ background: "none", border: 0, cursor: "pointer", fontWeight: 600 }} onClick={() => window.dispatchEvent(new Event("app-update-go"))}>A new version is ready. Tap to reload.</button></div>;
}
