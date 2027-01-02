/** Guide.jsx — how to play: the basics, the fine print, and every role. */
import { useState } from "react";
import { ROLES, TEAMS } from "../engine/roles.js";
import { MODES } from "../engine/setup.js";
import { ATTACKS, NIGHT_ORDER, READINGS } from "../guide.js";
import { Choice, joinNames } from "./kit.jsx";
import { RoleFacts } from "./RoleCard.jsx";
import { Portrait } from "./art.jsx";

const WINS = {
  mafia: "Win when they equal or outnumber everyone else, once any lone killer is gone.",
  town: "Win when every Mafia member and lone killer is gone.",
  neutral: "Each has a goal of their own. Some can win alongside another side.",
};
const Box = ({ title, children }) => <section className="panel col">{title && <h2>{title}</h2>}{children}</section>;
const Points = ({ children }) => <ul className="points">{children}</ul>;

/** `inPlay` is the deal, when it's public: those roles are listed first. */
export function Guide({ inPlay, children }) {
  const [tab, setTab] = useState(inPlay ? "roles" : "basics");
  return (
    <div className="how">
      <Choice label="" value={tab} options={[["basics", "The basics"], ["rules", "The rules"], ["roles", "Every role"]]} onChange={setTab} />
      {tab === "basics" && <><Basics />{children}</>}
      {tab === "rules" && <Rules />}
      {tab === "roles" && <Roles inPlay={inPlay} />}
    </div>
  );
}

function Basics() {
  return (<>
    <Box><p>A few of you are secretly the Mafia. They know each other. Nobody else knows anything. The Mafia want to outnumber the Town, and the Town want to find them first.</p></Box>
    <Box title="A round"><ol className="steps">
      <li><p><b>Get your card.</b> Look at it alone. It says who you are, what you can do, and how you win. You only do this once.</p></li>
      <li><p><b>Night.</b> The Mafia choose someone to eliminate, and everyone with an ability uses it. If you have none, you still tap something, so nobody can tell.</p></li>
      <li><p><b>Dawn.</b> You find out who didn't make it. If your ability taught you something, it's in your notebook.</p></li>
      <li><p><b>Day.</b> Talk. Accuse, defend, bluff. You may say anything about your role, true or not.</p></li>
      <li><p><b>The vote.</b> Whoever gets the most votes is out. Then night falls again.</p></li></ol></Box>
    <Box title="Three sides">{Object.values(TEAMS).map((t) => <p key={t.id}><b className="gold">{t.name}.</b> {WINS[t.id]}</p>)}<p>If your side wins, you win, even if you died on the way.</p></Box>
    <Box title="Table manners"><Points>
      <li>Never show anyone your screen, not even to prove you're innocent.</li>
      <li>Once you're out, say nothing to the living. In an online game, the dead have a chat of their own.</li>
      <li>On one shared phone, tap Hide screen before you pass it on, and look away when it isn't your turn.</li>
      <li>With a human moderator, their ruling is final.</li></Points></Box>
  </>);
}

const Mark = ({ yes }) => <td className={yes ? "yes" : "no"}>{yes ? "Yes" : "No"}</td>;

function Rules() {
  const steps = Object.entries(NIGHT_ORDER).map(([n, text]) => ({ n: +n, text, who: joinNames(ROLES.filter((r) => r.priority === +n).map((r) => r.name)) }));
  return (<>
    <Box title="Voting"><Points>
      <li>Everyone alive has one vote. A Mayor who has revealed counts three times.</li>
      <li>You can't vote for yourself. You can change your vote until time runs out.</li>
      <li>You can vote to skip. If skips match or beat the top name, nobody goes.</li>
      <li>In a tie, nobody goes.</li>
      <li>The role of whoever goes is shown to everyone.</li></Points>
      <p className="dim">That's the usual setup. The host can ask for a second vote or a random pick on ties, require more than half the votes, make votes secret or final, let players vote for themselves, remove skipping, and keep roles hidden.</p></Box>
    <Box title="Night, step by step"><p>Everyone chooses at once. The choices then take effect in this order.</p>
      <ol className="steps small">{steps.map((s) => <li key={s.n}><p>{s.text} <span className="dim">{s.who}</span></p></li>)}</ol>
      <p>All attacks land together, so a Doctor who dies still saves their patient, and a killer who dies still gets their victim.</p></Box>
    <Box title="What stops an attack"><div className="scroll" tabIndex={0} role="group" aria-label="What stops an attack"><table className="rules">
      <thead><tr><th scope="col">Attack</th><th scope="col">Tough role</th><th scope="col">Doctor, vest or alert</th><th scope="col">Jail cell</th></tr></thead>
      <tbody>{ATTACKS.map((a) => <tr key={a.name}><th scope="row">{a.name}<small>{a.who}</small></th><Mark yes={a.tough} /><Mark yes={a.care} /><Mark yes={a.cell} /></tr>)}</tbody></table></div>
      <p>The tough roles are the Godfather, Serial Killer and Arsonist. A Bodyguard also stops one ordinary attack, by taking it for you.</p></Box>
    <Box title="What investigators see"><div className="scroll" tabIndex={0} role="group" aria-label="What investigators see"><table className="rules">
      <thead><tr><th scope="col">Player</th><th scope="col">Detective</th><th scope="col">Sheriff</th></tr></thead>
      <tbody>{READINGS.map(([who, d, s]) => <tr key={who}><th scope="row">{who}</th><td>{d}</td><td>{s}</td></tr>)}</tbody></table></div>
      <p>The Consigliere is never fooled and always sees the exact role.</p></Box>
    <Box title="Visits"><p>Using an ability on someone usually means going to their door. A Tracker or Lookout can see that, and a Veteran on alert will shoot you for it. The Jailor, Spy, Medium and Amnesiac work from home.</p><p>If the player you visit is locked up, you find nobody home and nothing happens.</p></Box>
    <Box title="How the game ends"><Points>
      <li>The Town win when no Mafia, Serial Killer or Arsonist is left.</li>
      <li>The Mafia win when they equal or outnumber everyone else and no lone killer is alive. The host can make them eliminate the whole Town instead.</li>
      <li>A Serial Killer or Arsonist wins when every other killer is gone and at most one other player is left.</li>
      <li>If only two rival killers are left, the Arsonist beats anyone, and the Serial Killer beats the Mafia.</li>
      <li>It's a draw if everyone dies, or if rival killers are left and nobody dies for six rounds.</li>
      <li>The Jester, Executioner, Survivor and Witch can win as well as whoever wins the game.</li></Points></Box>
    <Box title="Couples"><p>In Couples mode, two players are secretly sweethearts. Each knows who the other is, but not their role. If one dies, so does the other. If both are alive at the end, they both win, whoever else does. If they're the last two alive, the game is theirs.</p></Box>
    <Box title="Game modes"><dl className="facts">{MODES.map((m) => <div key={m.id}><dt>{m.name}</dt><dd>{m.blurb}</dd></div>)}</dl></Box>
  </>);
}

const Row = ({ r }) => (
  <details className="panel rolerow"><summary><Portrait role={r.id} /><span>{r.name}<small>{r.ability}</small></span></summary><div><RoleFacts role={r.id} /></div></details>
);

function Roles({ inPlay }) {
  const dealt = (r) => !inPlay || inPlay[r.id];
  const rest = ROLES.filter((r) => !dealt(r));
  return (<>
    <p>{inPlay ? "The roles in this game come first. " : ""}Tap a role for its full rules.</p>
    {Object.values(TEAMS).map((t) => {
      const list = ROLES.filter((r) => r.team === t.id && dealt(r));
      return list.length > 0 && <section className="col rolelist" key={t.id}><h2>{t.name}</h2>{list.map((r) => <Row key={r.id} r={r} />)}</section>;
    })}
    {rest.length > 0 && <section className="col rolelist"><h2>Not in this game</h2>{rest.map((r) => <Row key={r.id} r={r} />)}</section>}
  </>);
}
