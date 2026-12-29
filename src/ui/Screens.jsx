/** Screens.jsx — everything outside a game. */
import { useEffect, useRef, useState } from "react";
import { BookOpen, Images, Trophy, Settings as Cog, Users, Smartphone, Trash2, Camera, Star } from "lucide-react";
import { ROLES, ROLE, TEAMS } from "../engine/roles.js";
import { store, BOARDS, BADGES, mostPlayed } from "../store.js";
import { canSpeak, hush, play, refreshAudio, speak } from "../audio.js";
import { OUTCOME_TITLE } from "../narrator.js";
import { Avatar, Button, Choice, Confirm, CRESTS, Page, Sheet, SoundButton, Toggle, shrinkPhoto, useStore } from "./kit.jsx";
import { CardFace, RoleFacts } from "./RoleCard.jsx";
import { Portrait } from "./art.jsx";

export function Intro({ onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 4900); return () => clearTimeout(t); }, []);
  return <button type="button" className="intro" onClick={onDone} aria-label="Skip intro"><span className="beam" /><span className="letters" aria-hidden>{[..."MAFIA"].map((c, i) => <span key={i} style={{ animationDelay: `${0.9 + i * 0.24}s` }}>{c}</span>)}</span><span className="cut" /><em>Tap to skip</em></button>;
}

export function Home({ go, resume, onResume }) {
  const { me } = useStore();
  return (
    <main className="home">
      <nav><button type="button" className="me" onClick={() => go("profile")}><Avatar a={me.avatar} size={40} /><span>{me.name || "Set your name"}</span></button><SoundButton /></nav>
      <div className="logo"><h1>MAFIA</h1>
        <svg viewBox="0 0 340 22" aria-hidden><g fill="none" stroke="#C6A45B" strokeWidth="1.4"><path d="M0 11h136M204 11h136M22 6h108M210 6h108M22 16h108M210 16h108" /><path d="M170 1l12 10-12 10-12-10Z" fill="#A3162D" /><path d="M146 11l6-6 6 6-6 6ZM182 11l6-6 6 6-6 6Z" /></g></svg>
        <p>Someone at this table is lying.</p></div>
      <div className="menu">
        {resume && <Button kind="gold" className="big" onClick={onResume}>Return to your game</Button>}
        <Button kind="blood" className="big" onClick={() => go("create")}>Create game</Button>
        <div className="two"><Button onClick={() => go("join")}>Join game</Button><Button onClick={() => go("quick")}>Quick play</Button></div>
        <div className="links">{[["how", BookOpen, "How to play"], ["gallery", Images, "Characters"], ["stats", Trophy, "Stats"], ["settings", Cog, "Settings"]].map(([id, Icon, t]) => <button type="button" key={id} onClick={() => { play("tap"); go(id); }}><Icon size={22} strokeWidth={1.5} aria-hidden />{t}</button>)}</div>
      </div>
    </main>
  );
}

export function Create({ go, start }) {
  return (
    <Page title="Create game" onBack={() => go("home")}>
      <section className="col"><h3>How are you playing?</h3>
        <button type="button" className="pick" onClick={() => start("online")}><Users size={30} strokeWidth={1.4} /><b>Everyone on their own phone</b><small>Share a code. Roles and secrets go to each phone privately.</small></button>
        <button type="button" className="pick" onClick={() => start("pass")}><Smartphone size={30} strokeWidth={1.4} /><b>Pass one phone around</b><small>One device for the whole table. Works without internet.</small></button>
      </section>
      <p className="dim">You choose the mode, the roles and who runs the game on the next screen.</p>
    </Page>
  );
}

export function Join({ go, code: preset, onJoin, blocked }) {
  const { me } = useStore();
  const [code, setCode] = useState(preset ? preset.toUpperCase() : "");
  const [name, setName] = useState(me.name);
  const [bad, setBad] = useState("");
  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setBad("Add your name so the table knows who you are.");
    store.setMe({ name: name.trim().slice(0, 16) });
    setBad(onJoin(code) || "");
  };
  return (
    <Page title="Join game" onBack={() => go("home")}>
      <form className="col panel" onSubmit={submit}>
        <label className="col" style={{ gap: 6 }}><b>Room code</b><input id="code" className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC234" autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" autoFocus={!preset} style={{ fontSize: 28, letterSpacing: ".12em", textAlign: "center" }} /></label>
        <label className="col" style={{ gap: 6 }}><b>Your name</b><input id="name" className="input" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder="What people call you" autoComplete="nickname" /></label>
        {bad && <p className="notice bad" role="alert">{bad}</p>}
        {blocked && <p className="notice">{blocked}</p>}
        <Button kind="blood" className="big" type="submit" disabled={!!blocked}>Join</Button>
      </form>
      <p className="dim">The host sees the code on their screen. No account needed.</p>
    </Page>
  );
}

export function Profile({ go }) {
  const { me } = useStore();
  const file = useRef(null);
  const [err, setErr] = useState("");
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try { store.setMe({ avatar: { photo: await shrinkPhoto(f) } }); setErr(""); } catch { setErr("That file couldn't be read as a picture. Try a JPEG or PNG."); }
  };
  return (
    <Page title="Your profile" onBack={() => go("home")}>
      <section className="panel col" style={{ justifyItems: "center" }}><Avatar a={me.avatar} size={108} />
        <label className="col" style={{ gap: 6, width: "100%" }}><b>Name</b><input id="pname" className="input" value={me.name} maxLength={16} onChange={(e) => store.setMe({ name: e.target.value })} placeholder="What people call you" /></label>
        <div className="crests" role="group" aria-label="Choose a crest">{CRESTS.map((_, i) => <button type="button" key={i} aria-label={`Crest ${i + 1}`} aria-pressed={me.avatar.crest === i} onClick={() => store.setMe({ avatar: { crest: i } })}><Avatar a={{ crest: i }} size={42} /></button>)}</div>
        <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
        <Button icon={Camera} className="full" onClick={() => file.current.click()}>Use a photo</Button>
        {err && <p className="notice bad">{err}</p>}
      </section>
      <PersonStats uid={me.uid} />
    </Page>
  );
}

function PersonStats({ uid }) {
  const { people } = useStore();
  const p = people[uid];
  if (!p) return <section className="panel"><h3>Your record</h3><p className="dim">Finish a game and it shows up here.</p></section>;
  const best = mostPlayed(p);
  return (<>
    <section className="panel col"><h3>Record</h3><div className="stat">
      {[[p.games, "Games"], [p.wins, "Wins"], [`${Math.round((100 * p.wins) / p.games)}%`, "Win rate"], [p.sides.town[1], "Town wins"], [p.sides.mafia[1], "Mafia wins"], [p.sides.neutral[1], "Neutral wins"]].map(([n, t]) => <div key={t}><b>{n}</b><small>{t}</small></div>)}</div>
      {best && <div className="rolehead"><Portrait role={best} /><p><b>Most played: {ROLE[best].name}</b><br />{p.roles[best][0]} {p.roles[best][0] === 1 ? "game" : "games"}, {p.roles[best][1]} won{p.ranked > 0 && <><br />Ranked rating {p.rating}</>}</p></div>}</section>
    <section className="panel col"><h3>Achievements</h3><ul className="badges">{BADGES.map((b) => <li key={b.id} className={p.badges[b.id] ? "got" : ""}><b>{b.name}</b>{b.how}</li>)}</ul></section>
    <section className="panel col"><h3>Recent games</h3><ul className="cast">{p.history.map((h) => <li key={h.id} className={h.won ? "" : "lost"}><Portrait role={h.role} /><span>{ROLE[h.role].name}<small style={{ display: "block" }}>{OUTCOME_TITLE[h.winner]}. {h.players} players, {h.rounds} {h.rounds === 1 ? "night" : "nights"}. {new Date(h.at).toLocaleDateString()}</small></span><span className={h.won ? "wonmark" : "dim"}>{h.won ? "Won" : "Lost"}{h.delta ? ` ${h.delta > 0 ? "+" : ""}${h.delta}` : ""}</span></li>)}</ul></section>
  </>);
}

export function Stats({ go }) {
  const { people, friends, me } = useStore();
  const [tab, setTab] = useState("boards");
  const [who, setWho] = useState(null);
  const [board, setBoard] = useState("rate");
  const all = Object.values(people);
  const b = BOARDS.find((x) => x.id === board);
  const rows = all.map((p) => [p, b.score(p)]).filter(([, s]) => s != null).sort((x, y) => y[1] - x[1]);
  const sorted = [...all].sort((a, c) => friends.includes(c.uid) - friends.includes(a.uid) || c.games - a.games);
  if (who) return <Page title={people[who].name} onBack={() => setWho(null)}><div className="center"><Avatar a={people[who].avatar} size={96} /></div><PersonStats uid={who} /></Page>;
  return (
    <Page title="Stats" onBack={() => go("home")}>
      <Choice label="" value={tab} options={[["boards", "Leaderboards"], ["people", "Players and friends"]]} onChange={setTab} />
      {tab === "boards" ? <section className="panel col">
        <select className="input" aria-label="Leaderboard" value={board} onChange={(e) => setBoard(e.target.value)}>{BOARDS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        {rows.length ? <ol className="board">{rows.slice(0, 20).map(([p], i) => <li key={p.uid}><span className="n">{i + 1}</span><Avatar a={p.avatar} size={38} /><span>{p.name}{p.uid === me.uid && " (you)"}</span><span className="v">{b.show(p)}</span></li>)}</ol>
          : <p className="dim">Nobody's on this board yet. {b.need ? `${b.need}.` : "Finish a game to get it started."}</p>}
      </section> : <section className="panel col">
        {sorted.length ? <ul className="seats">{sorted.map((p) => <li className="seat" key={p.uid}><Avatar a={p.avatar} size={42} /><button type="button" className="who btn quiet" style={{ textAlign: "left", justifyContent: "start", padding: 0, color: "inherit" }} onClick={() => setWho(p.uid)}><span>{p.name}{p.uid === me.uid && " (you)"}<small>{p.games} {p.games === 1 ? "game" : "games"}, {p.wins} won</small></span></button>
          {p.uid !== me.uid && <button type="button" className="iconbtn" aria-pressed={friends.includes(p.uid)} aria-label={friends.includes(p.uid) ? `Remove ${p.name} from friends` : `Add ${p.name} to friends`} onClick={() => store.toggleFriend(p.uid)}><Star size={21} strokeWidth={1.6} fill={friends.includes(p.uid) ? "#C6A45B" : "none"} color="#C6A45B" /></button>}</li>)}</ul>
          : <p className="dim">People you finish a game with appear here. Star the ones you want to keep at the top.</p>}
      </section>}
      <p className="dim">Records live on this device and cover every game it took part in.</p>
    </Page>
  );
}

export function Gallery({ go }) {
  const [open, setOpen] = useState(null);
  return (
    <Page title="Characters" onBack={() => go("home")} wide>
      {Object.values(TEAMS).map((t) => <section className="col" key={t.id}><div><h2>{t.name}</h2><p className="dim">{t.goal}</p></div>
        <div className="gallery">{ROLES.filter((r) => r.team === t.id).map((r) => <button type="button" className="gcard" key={r.id} aria-label={r.name} onClick={() => { play("card"); setOpen(r.id); }}><CardFace role={r.id} /></button>)}</div></section>)}
      {open && <Sheet title={ROLE[open].name} onClose={() => setOpen(null)}><p className="dim">{ROLE[open].tagline}</p><div className="gdetail"><div className="big"><CardFace role={open} /></div><RoleFacts role={open} /></div></Sheet>}
    </Page>
  );
}

export function HowTo({ go }) {
  return (
    <Page title="How to play" onBack={() => go("home")}>
      <div className="how">
        <section className="panel col"><p>A few of you are secretly the Mafia. They know each other. Nobody else knows anything. The Mafia want to outnumber the Town; the Town want to find them first.</p></section>
        <section className="panel col"><h2>A round</h2><ol>
          <li><p><b>Get your card.</b> Look at it alone. It says who you are, what you can do, and how you win.</p></li>
          <li><p><b>Night.</b> The Mafia choose someone to eliminate. Everyone with an ability uses it. If you have none, you still tap something, so nobody can tell.</p></li>
          <li><p><b>Dawn.</b> You find out who didn't make it.</p></li>
          <li><p><b>Day.</b> Talk. Accuse, defend, bluff. You may say anything about your role, true or not. Just never show your screen.</p></li>
          <li><p><b>The vote.</b> Whoever gets the most votes is out. Then night falls again.</p></li></ol></section>
        <section className="panel col"><h2>Three sides</h2>{Object.values(TEAMS).map((t) => <p key={t.id}><b className="gold">{t.name}.</b> {{ mafia: "Win when they equal or outnumber everyone else.", town: "Win when every Mafia member and lone killer is gone.", neutral: "Each has a goal of their own. It's on their card." }[t.id]}</p>)}</section>
        <section className="panel col"><h2>When powers collide</h2><p>Attacks come in strengths. An ordinary attack is stopped by a Doctor, a vest, or tough roles like the Godfather. Fire gets through all of those, but not a jail cell.</p><p>Everything at night happens together: a Doctor who dies still saves their patient, and a killer who dies still gets their victim.</p></section>
        <section className="panel col"><h2>First game?</h2><p>Seven or eight people, the Beginner preset, and the app as moderator. Or try Quick play first to learn against bots.</p><Button kind="blood" onClick={() => go("quick")}>Quick play</Button></section>
      </div>
    </Page>
  );
}

export function SettingsPage({ go }) {
  const { settings } = useStore();
  const [sure, setSure] = useState(false);
  const set = (p) => { store.setSettings(p); refreshAudio(); };
  return (
    <Page title="Settings" onBack={() => go("home")}>
      <section className="panel"><h3>Sound</h3>
        <Toggle label="Sound" value={settings.sound} onChange={(sound) => set({ sound })} />
        <label className="setting"><b>Volume</b><input type="range" min="0" max="1" step="0.05" value={settings.volume} style={{ accentColor: "#C6A45B", width: "55%", height: 44 }} onChange={(e) => set({ volume: +e.target.value })} onPointerUp={() => play("vote")} /></label>
        {canSpeak() ? <Toggle label="Narrator's voice" hint="Reads events aloud. Off: the story appears as text only." value={settings.voice} onChange={(voice) => { set({ voice }); voice ? speak("Night falls. The city closes its eyes.") : hush(); }} /> : <p className="dim">This browser has no speech, so the narrator is text only.</p>}
      </section>
      <section className="panel"><h3>Display</h3><Toggle label="Animations" hint="Off: cuts instead of transitions." value={settings.motion} onChange={(motion) => set({ motion })} /></section>
      <section className="panel col"><h3>Your data</h3><p className="dim">Your profile, friends and statistics are stored only on this device.</p><Button icon={Trash2} onClick={() => setSure(true)}>Erase statistics and friends</Button></section>
      {sure && <Confirm title="Erase everything?" text="Statistics, achievements and friends on this device will be gone for good. Your name and picture stay." yes="Erase" danger onNo={() => setSure(false)} onYes={() => { store.clearRecord(); setSure(false); }} />}
    </Page>
  );
}
