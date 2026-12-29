/**
 * Backdrop — the city behind everything. Each living player is a lit window;
 * when someone dies, their light goes out. The sky turns with the phase.
 */
import { memo, useMemo } from "react";

const W = 1200, H = 420;
/** A repeatable skyline: the same city every time you open the app. */
function city() {
  let k = 41;
  const r = () => ((k = (k * 48271) % 2147483647), k / 2147483647);
  const far = [], near = [], spots = [];
  for (let x = -20; x < W; ) { const w = 40 + r() * 60; far.push([x, 90 + r() * 120, w]); x += w + 2; }
  for (let x = -30; x < W; ) {
    const w = 66 + r() * 74, y = 170 + r() * 130;
    near.push([x, y, w, r()]);
    for (let wy = y + 22; wy < H - 50; wy += 27) for (let wx = x + 13; wx < x + w - 18; wx += 20) spots.push([wx, wy, r()]);
    x += w + 6;
  }
  return { far, near, spots };
}

export const Backdrop = memo(function Backdrop({ sky = "night", players = null, busy = false }) {
  const { far, near, spots } = useMemo(city, []);
  // Players' windows sit near the middle so they stay on screen on a phone.
  const mine = useMemo(() => {
    const seen = [];
    for (const s of [...spots].sort((a, b) => a[2] - b[2])) {
      if (s[0] < 455 || s[0] > 745 || s[1] > 330) continue;
      if (seen.every((o) => Math.hypot(o[0] - s[0], o[1] - s[1]) > 24)) seen.push(s);
    }
    return seen;
  }, [spots]);
  return (
    <div className={`backdrop sky-${sky} ${busy ? "busy" : ""}`} aria-hidden="true">
      <div className="sky sky-n" /><div className="sky sky-d" />
      <div className="orb moon" /><div className="orb sun" /><div className="cloud c1" /><div className="cloud c2" />
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <g className="far">{far.map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height={H} />)}</g>
        <g className="near">{near.map(([x, y, w, t], i) => <path key={i} d={t < 0.3 ? `M${x} ${H}V${y}h${w * 0.2}v-14h${w * 0.2}v-16h${w * 0.2}v16h${w * 0.2}v14h${w * 0.2}V${H}Z` : t < 0.45 ? `M${x} ${H}V${y}h${w * 0.45}v-34h4v34h${w * 0.55 - 4}V${H}Z` : `M${x} ${H}V${y}h${w}V${H}Z`} />)}</g>
        <g className="dimwins">{spots.filter((s) => s[2] > (players ? 0.86 : 0.7)).map(([x, y, t], i) => <rect key={i} x={x} y={y} width="8" height="12" opacity={t * (players ? 0.16 : 0.75)} />)}</g>
        {players && <g>{players.slice(0, mine.length).map((p, i) => <g key={p.id} className={`win ${p.alive ? "" : "out"}`}><rect className="halo" x={mine[i][0] - 9} y={mine[i][1] - 9} width="28" height="33" rx="9" /><rect x={mine[i][0]} y={mine[i][1]} width="10" height="15" /></g>)}</g>}
      </svg>
      <div className="grain" />
    </div>
  );
});
