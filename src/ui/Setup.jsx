/** Setup.jsx — the host's settings: mode, preset, roles, timers, rules. */
import { useState } from "react";
import { ROLES, ROLE, TEAMS } from "../engine/roles.js";
import { MODES, PRESETS, applyMode, applyPreset, sidesOf, total } from "../engine/setup.js";
import { Button, Choice, Sheet, Stepper, Toggle, secs } from "./kit.jsx";
import { Portrait } from "./art.jsx";
import { RoleFacts } from "./RoleCard.jsx";

export function Checks({ check, exact }) {
  return (
    <div className="col" aria-live="polite">
      {exact && !check.errors.length && (
        <div><div className="balance"><i style={{ left: `calc(${Math.max(3, Math.min(97, 50 + check.balance * 5))}% - 2px)` }} /></div><div><span>Favours killers</span><span>Fair</span><span>Favours Town</span></div></div>
      )}
      {check.errors.map((e) => <p key={e} className="notice bad">{e}</p>)}
      {check.warnings.map((w) => <p key={w} className="notice">{w}</p>)}
    </div>
  );
}

export const DealList = ({ counts }) => (
  <ul className="deal">{Object.entries(counts).filter(([, n]) => n > 0).sort((a, b) => order(a[0]) - order(b[0])).map(([id, n]) => <li key={id}><Portrait role={id} />{ROLE[id].name}{n > 1 && <b>×{n}</b>}</li>)}</ul>
);
const order = (id) => ROLES.findIndex((r) => r.id === id);

export function Setup({ config, n, check, onChange, passPlay }) {
  const [info, setInfo] = useState(null);
  const set = (patch) => onChange({ ...config, ...patch });
  /** Any hand-made change to the rules moves you out of a named mode. */
  const rule = (patch) => set({ ...patch, ...(config.mode !== "custom" && { mode: "custom", ranked: false }) });
  const locked = config.ranked;
  const custom = config.preset === "custom";
  const random = config.dealing === "random";
  const count = (id, v) => {
    const roleCounts = { ...config.roleCounts, [id]: v };
    set({ roleCounts, sides: sidesOf(roleCounts) });
  };
  const sides = random ? { ...config.sides, town: n - config.sides.mafia - config.sides.neutral } : sidesOf(config.roleCounts);

  return (
    <div className="col">
      <section className="col"><h3>Game mode</h3>
        <div className="picks">{MODES.map((m) => <button type="button" key={m.id} className="pick solo" aria-pressed={config.mode === m.id} onClick={() => onChange(applyMode(config, m.id, n))}><b>{m.name}</b><small>{m.blurb}</small></button>)}</div>
      </section>

      <section className="col"><h3>Roles</h3>
        <div className="segs" role="radiogroup" aria-label="Role preset">{PRESETS.map((p) => <button type="button" key={p.id} role="radio" aria-checked={config.preset === p.id} disabled={locked} onClick={() => onChange(applyPreset(config, p.id, n))}>{p.name}</button>)}</div>
        <p className="dim">{PRESETS.find((p) => p.id === config.preset)?.blurb}</p>
        {!custom && <DealList counts={config.roleCounts} />}
        {custom && <div className="panel">
          <Choice label="How roles are dealt" value={config.dealing} options={[["exact", "I pick each role"], ["random", "Random from a list"]]} onChange={(dealing) => set({ dealing, sides: { ...sidesOf(config.roleCounts), ...(dealing === "random" && { town: undefined }) } })} />
          {random ? <>
            <Stepper label="Mafia" value={config.sides.mafia} min={0} max={8} onChange={(mafia) => set({ sides: { ...config.sides, mafia } })} />
            <Stepper label="Neutral" value={config.sides.neutral} min={0} max={8} onChange={(neutral) => set({ sides: { ...config.sides, neutral } })} />
            <div className="setting"><span><b>Town</b><small>Everyone else</small></span><b>{Math.max(0, sides.town)}</b></div>
          </> : <p className="setting"><span>{total(config.roleCounts)} of {n} roles chosen</span><span className="dim">{sides.mafia} Mafia, {sides.town} Town, {sides.neutral} Neutral</span></p>}
          <Toggle label="Allow duplicate roles" value={config.duplicates} onChange={(duplicates) => set({ duplicates })} />
        </div>}
        {custom && Object.values(TEAMS).map((t) => (
          <details className="panel" key={t.id} open={t.id === "mafia"}><summary>{t.name} roles</summary><div>
            {ROLES.filter((r) => r.team === t.id).map((r) => {
              const label = <button type="button" className="rolechip btn quiet" style={{ padding: 0, justifyContent: "start", color: "inherit" }} onClick={() => setInfo(r.id)}><Portrait role={r.id} /><span style={{ textAlign: "left" }}>{r.name}</span></button>;
              return random
                ? <label className="setting" key={r.id}>{label}<input type="checkbox" role="switch" aria-label={r.name} checked={!!config.enabled[r.id]} onChange={(e) => set({ enabled: { ...config.enabled, [r.id]: e.target.checked } })} /></label>
                : <Stepper key={r.id} label={r.name} value={config.roleCounts[r.id] || 0} max={r.unique ? 1 : r.basic || r.id === "mafioso" || config.duplicates ? 20 : 1} onChange={(v) => count(r.id, v)}>{label}</Stepper>;
            })}</div></details>
        ))}
        <Checks check={check} exact={!random && config.abilities} />
      </section>

      <section className="col"><h3>Pace and rules</h3>
        <details className="panel"><summary>Timers</summary><div>
          <Stepper label="Discussion" value={config.discussSec} step={30} max={900} show={secs} disabled={locked} onChange={(discussSec) => rule({ discussSec })} />
          <Stepper label="Voting" value={config.voteSec} step={10} max={300} show={secs} disabled={locked} onChange={(voteSec) => rule({ voteSec })} />
          {!passPlay && <Stepper label="Night" value={config.nightSec} step={5} max={300} show={secs} disabled={locked} onChange={(nightSec) => rule({ nightSec })} />}
          <Toggle label="Speaking order" hint="Everyone gets a turn to talk, starting from a random player." value={config.speakingOrder} onChange={(speakingOrder) => set({ speakingOrder })} />
        </div></details>
        <details className="panel"><summary>Voting</summary><div>
          <Toggle label="Anonymous votes" hint="Show totals only, never who voted for whom." value={config.anonymousVotes} disabled={locked} onChange={(anonymousVotes) => rule({ anonymousVotes })} />
          <Toggle label="Players can change their vote" value={config.changeVotes} disabled={locked} onChange={(changeVotes) => rule({ changeVotes })} />
          <Toggle label="Players can vote to skip" value={config.allowSkip} disabled={locked} onChange={(allowSkip) => rule({ allowSkip })} />
          <Toggle label="Players can vote for themselves" hint="Sacrifice yourself to protect a partner, or to bluff." value={!!config.selfVote} disabled={locked} onChange={(selfVote) => rule({ selfVote })} />
          <Toggle label="Needs a majority" hint="More than half of all votes, not just the most." value={config.majority} disabled={locked} onChange={(majority) => rule({ majority })} />
          <Choice label="If the vote is tied" value={config.tie} disabled={locked} options={[["none", "Nobody goes"], ["runoff", "Vote again"], ["random", "Draw lots"]]} onChange={(tie) => rule({ tie })} />
        </div></details>
        <details className="panel"><summary>Roles and abilities</summary><div>
          <Toggle label="Reveal roles when someone dies" value={config.revealRoles} disabled={locked} onChange={(revealRoles) => rule({ revealRoles })} />
          <Toggle label="Special abilities" hint="Off means only Mafia and plain Townsfolk are dealt." value={config.abilities} disabled={locked} onChange={(abilities) => rule({ abilities })} />
          <Toggle label="Peaceful first night" hint="Nobody can be killed on night one." value={config.peacefulFirstNight} disabled={locked} onChange={(peacefulFirstNight) => rule({ peacefulFirstNight })} />
          <Toggle label="Detective is fooled by the Godfather" value={config.godfatherHidden} disabled={locked} onChange={(godfatherHidden) => rule({ godfatherHidden })} />
          <Toggle label="Mayor can reveal for three votes" value={config.mayorPower} disabled={locked} onChange={(mayorPower) => rule({ mayorPower })} />
          <Toggle label="Jailor can execute" value={config.jailorExecutes} disabled={locked} onChange={(jailorExecutes) => rule({ jailorExecutes })} />
          <Toggle label="Announce what the Amnesiac becomes" value={config.announceAmnesiac} disabled={locked} onChange={(announceAmnesiac) => rule({ announceAmnesiac })} />
          {passPlay && <Toggle label="Morning pass" hint="Hand the phone round after each night so people can read private results. Off: they check in the notebook." value={config.morningPass} onChange={(morningPass) => set({ morningPass })} />}
        </div></details>
        <details className="panel"><summary>Winning</summary><div>
          <Choice label="The Mafia win when they" value={config.mafiaWin} disabled={locked} options={[["parity", "Equal everyone else"], ["eliminate", "Outlast all of the Town"]]} onChange={(mafiaWin) => rule({ mafiaWin })} />
          <Toggle label="A Jester's win ends the game" hint="Off: the Jester wins and everyone else plays on." value={config.jesterEndsGame} disabled={locked} onChange={(jesterEndsGame) => rule({ jesterEndsGame })} />
          <Stepper label="Secret couples" hint="If one dies, so does the other. They win if both survive." value={config.couples} max={4} disabled={locked} onChange={(couples) => rule({ couples })} />
        </div></details>
        {locked && <p className="dim">Ranked games use fixed rules so results compare fairly.</p>}
      </section>
      {info && <Sheet title={ROLE[info].name} onClose={() => setInfo(null)}><RoleFacts role={info} /><Button onClick={() => setInfo(null)}>Close</Button></Sheet>}
    </div>
  );
}
