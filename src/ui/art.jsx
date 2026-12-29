/**
 * art.jsx — a portrait for every role, drawn as two-tone noir posters: one
 * hard light, ivory where it lands, black where it doesn't, and a single
 * accent for the side they're on. All share a viewBox of 200 × 260.
 */
import { useId } from "react";
import { ROLE } from "../engine/roles.js";

const K = "#080808", I = "#E8E0D0", G = "#C6A45B", R = "#A3162D", B = "#650E1C", C = "#1d1b1b", D = "#8f8674";

const GROUND = { mafia: ["#7c1424", "#2a060c"], town: ["#8a6f37", "#1f180b"], neutral: ["#6b665d", "#17161a"] };

/* ---------- shared body parts ---------- */
const Coat = ({ w = 78, collar = true, fill = K }) => (
  <g>
    <path d={`M${100 - w} 262 C${100 - w} 205 ${100 - w * 0.55} 188 84 178 L116 178 C${100 + w * 0.55} 188 ${100 + w} 205 ${100 + w} 262Z`} fill={fill} />
    <path d={`M${100 - w + 5} 262 C${100 - w + 5} 210 ${100 - w * 0.5} 194 82 184`} fill="none" stroke={I} strokeWidth="1.6" opacity=".7" />
    {collar && <path d="M84 176 L100 214 L116 176 L128 186 L104 262 L96 262 L72 186Z" fill={C} />}
  </g>
);
const Shirt = ({ tie = R }) => (<g><path d="M86 178 L100 216 L114 178Z" fill={I} /><path d="M96 186 L104 186 L107 226 L100 240 L93 226Z" fill={tie} /></g>);
/** A head lit from the left. */
const Head = ({ jaw = 0, y = 0 }) => (
  <g transform={`translate(0 ${y})`}>
    <path d="M88 158 L88 184 L100 192 L112 184 L112 158Z" fill={D} /><path d="M100 158 L112 158 L112 184 L100 192Z" fill={K} />
    <path d={`M70 112 C70 84 84 76 100 76 C116 76 130 84 130 112 C130 ${138 + jaw} 116 ${166 + jaw} 100 ${168 + jaw} C84 ${166 + jaw} 70 ${138 + jaw} 70 112Z`} fill={I} />
    <path d={`M100 76 C116 76 130 84 130 112 C130 ${138 + jaw} 116 ${166 + jaw} 100 ${168 + jaw} C106 150 98 146 106 136 C98 128 106 118 100 104Z`} fill={K} />
  </g>
);
const Eyes = ({ y = 116, glow }) => (<g><path d={`M79 ${y} q7 -5 14 0 q-7 4 -14 0Z`} fill={K} /><circle cx="114" cy={y} r="1.9" fill={glow || I} /></g>);
const Mouth = ({ d = "M88 149 q8 -3 14 0" }) => <path d={d} stroke={K} strokeWidth="2.4" fill="none" strokeLinecap="round" />;
const Moustache = () => <path d="M80 143 q10 -9 20 -2 q10 -7 20 2 q-10 5 -20 1 q-10 4 -20 -1Z" fill={K} stroke={I} strokeWidth=".7" />;
const Fedora = ({ band = R, tilt = 0, fill = K }) => (
  <g transform={`rotate(${tilt} 100 96)`}>
    <path d="M64 92 C64 50 78 44 90 50 Q100 57 110 50 C122 44 136 50 136 92Z" fill={fill} /><path d="M66 84 C64 56 76 47 88 52" stroke={I} strokeWidth="1.5" fill="none" opacity=".75" />
    <path d="M64 80 Q100 90 136 80 L137 93 Q100 103 63 93Z" fill={band} />
    <path d="M40 98 Q66 84 100 90 Q134 84 160 98 Q134 112 100 110 Q66 112 40 98Z" fill={fill} /><path d="M42 98 Q68 86 100 91" stroke={I} strokeWidth="1.6" fill="none" />
    <path d="M70 106 Q100 114 130 106 L130 114 Q100 124 70 116Z" fill={K} opacity=".92" />
  </g>
);
const FlatCap = () => (<g><path d="M62 98 C58 68 84 58 106 62 C132 64 142 82 136 98 Q100 86 62 98Z" fill={C} stroke={I} strokeWidth="1.2" /><path d="M56 104 Q78 88 112 92 L110 100 Q80 98 56 104Z" fill={K} stroke={I} strokeWidth="1" /></g>);
const Hood = ({ open = true }) => (
  <g><path d="M46 200 C36 120 58 48 100 48 C142 48 164 120 154 200 C136 184 128 180 100 180 C72 180 64 184 46 200Z" fill={K} /><path d="M50 184 C44 116 62 54 98 50" fill="none" stroke={I} strokeWidth="1.8" opacity=".8" />
    {open && <path d="M68 124 C68 92 82 78 100 78 C118 78 132 92 132 124 C132 150 116 172 100 172 C84 172 68 150 68 124Z" fill="#030303" />}</g>
);
const Glasses = ({ dark }) => (<g fill={dark ? K : "none"} stroke={dark ? I : G} strokeWidth="2"><circle cx="85" cy="117" r="11" /><circle cx="114" cy="117" r="11" /><path d="M96 116h7M74 114l-6-3M125 114l6-3" /></g>);
const Hand = ({ x, y, r = 0, s = 1 }) => (<g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><path d="M-13 0 C-15 -13 -5 -17 4 -15 C14 -13 16 -2 13 7 C8 17 -8 17 -13 0Z" fill={I} /><path d="M-6 -12v13M0 -14v14M6 -13v13" stroke={K} strokeWidth="1.4" /><path d="M-14 6 L-22 40 L16 42 L13 6Z" fill={K} stroke={I} strokeWidth="1" /></g>);
const Star = ({ x, y, r = 14, fill = G }) => <path transform={`translate(${x} ${y})`} fill={fill} stroke={K} strokeWidth="1" d={Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2; const q = i % 2 ? r * 0.45 : r; return `${i ? "L" : "M"}${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`; }).join("") + "Z"} />;

/* ---------- the cast ---------- */
const CAST = {
  godfather: () => (<><Coat w={88} /><Shirt tie={K} /><path d="M90 186l10 6 10-6v12l-10-5-10 5Z" fill={R} /><Head jaw={3} /><Eyes /><Moustache /><Fedora band={G} />
    <g transform="translate(62 208)"><path d="M0 0q8 10 4 22" stroke="#4c6b3f" strokeWidth="2.4" fill="none" /><circle r="9" fill={R} /><path d="M-5 -1q5 -6 9 0q-3 6 -8 3M-2 1q3 -3 5 1" stroke={K} strokeWidth="1.3" fill="none" /></g>
    <path d="M94 152l-30 8 1 5 30-7Z" fill="#6b4425" stroke={K} /><circle cx="64" cy="163" r="3" fill="#ff8a3d" /><path d="M62 156c-10-12 6-20-4-34s4-20-2-32" stroke={I} strokeWidth="2.4" fill="none" opacity=".55" strokeLinecap="round" /></>),
  mafioso: () => (<><Coat /><Shirt /><Head /><Mouth d="M86 150q8 3 16-1" /><path d="M78 128l10 14" stroke={R} strokeWidth="1.8" /><Fedora tilt={-7} />
    <g transform="translate(100 222) rotate(-9)"><path d="M-78 -8h92v12h-92z" fill={K} stroke={I} strokeWidth="1.5" /><path d="M-92 -5h16v5h-16zM14 -10h30l26 8v12l-34-4h-22z" fill={C} stroke={I} strokeWidth="1.5" /><circle cx="-14" cy="18" r="17" fill={K} stroke={I} strokeWidth="1.5" /><circle cx="-14" cy="18" r="9" fill="none" stroke={D} /><path d="M20 4l8 24h10l-6-26z" fill={C} stroke={I} strokeWidth="1.3" /></g><Hand x={118} y={236} r={-30} s={0.8} /></>),
  consigliere: () => (<><Coat /><Shirt tie={B} /><Head /><path d="M70 104c-2-30 22-38 38-34 18 3 24 18 22 36-6-14-16-20-32-20-14 0-24 6-28 18Z" fill={K} /><path d="M74 90c6-14 20-18 32-16" stroke={I} strokeWidth="1.4" fill="none" /><Eyes y={117} /><Glasses /><Mouth />
    <g transform="translate(100 226) rotate(-5)"><path d="M-52 -24L0 -16 52 -24V26L0 34 -52 26Z" fill={B} stroke={G} strokeWidth="1.6" /><path d="M-46 -19L-3 -12V28L-46 21ZM46 -19L3 -12V28L46 21Z" fill={I} /><path d="M-39 -10l28 5M-39 -2l28 5M-39 6l20 4M39 -10l-28 5M39 -2l-28 5M39 6l-20 4" stroke={D} strokeWidth="2" /><path d="M12 12l24-5" stroke={R} strokeWidth="3" /></g></>),
  silencer: () => (<><Coat /><Head /><Fedora band={K} /><Mouth d="M90 151h16" />
    <g><path d="M70 262C74 226 80 206 88 192L112 196C116 214 112 238 112 262Z" fill={K} stroke={I} strokeWidth="1.2" /><path d="M86 196C82 182 88 172 95 172L97 136C97 129 106 129 106 136L107 170C117 170 120 180 117 198Z" fill={I} /><path d="M97 172q-1 8 -6 12M107 172l-3 12M113 174l-3 11" stroke={K} strokeWidth="1.5" fill="none" /></g>
    <path d="M138 146h26M142 160h26M136 174h20" stroke={R} strokeWidth="3" strokeLinecap="round" /></>),
  framer: () => (<><Coat /><Shirt tie={G} /><Head /><Fedora tilt={4} />
    <circle cx="146" cy="104" r="44" fill={I} opacity=".16" /><path d="M146 58l5 30 26-16-16 26 30 6-30 5 16 26-26-16-5 30-5-30-26 16 16-26-30-5 30-6-16-26 26 16Z" fill={I} />
    <g><rect x="58" y="112" width="76" height="50" rx="4" fill={K} stroke={I} strokeWidth="1.8" /><path d="M58 126h76" stroke={G} strokeWidth="2" /><circle cx="94" cy="142" r="17" fill={C} stroke={G} strokeWidth="2.4" /><circle cx="94" cy="142" r="8" fill={R} /><circle cx="90" cy="138" r="2.4" fill={I} /><path d="M146 116v46" stroke={I} strokeWidth="3" /></g><Hand x={60} y={166} r={16} s={0.85} /><Hand x={134} y={168} r={-16} s={0.85} /></>),
  janitor: () => (<><Coat fill="#2b2a2c" collar={false} /><path d="M78 182l22 20 22-20 6 8-28 26-28-26Z" fill={C} /><Head /><Eyes /><Mouth d="M86 150q8 4 16 1" /><FlatCap />
    <path d="M160 44v160" stroke={G} strokeWidth="6" /><path d="M144 200h32l8 40q-5 6-8 0-4 8-8 0-4 8-8 0-4 8-8 0-4 8-8 0-3 5-8 0Z" fill={I} stroke={K} /><path d="M150 214l-3 22M160 214v24M170 214l4 22" stroke={D} strokeWidth="1.5" /><Hand x={156} y={164} r={-70} s={0.75} />
    <path d="M22 212h50l-7 46h-36Z" fill={K} stroke={I} strokeWidth="1.6" /><path d="M24 213q23 -34 46 0" fill="none" stroke={I} strokeWidth="1.6" /><path d="M27 222q22 8 41 0" stroke={R} strokeWidth="5" fill="none" /></>),
  spy: () => (<><Coat /><Head /><Eyes y={114} /><Fedora band={B} />
    <g><path d="M30 138L98 130V252L30 262ZM170 138L102 130V252L170 262Z" fill={I} stroke={K} strokeWidth="1.5" /><path d="M100 130v124" stroke={D} strokeWidth="2" /><path d="M38 150l52-6v9l-52 6Z" fill={K} /><path d="M38 170l52-5M38 179l52-5M38 188l52-5M38 224l52-4M38 233l52-4M38 242l52-4M110 145l52 6M110 154l52 6M110 163l30 4M110 214l52 6M110 223l52 6M110 232l52 6" stroke={D} strokeWidth="2.2" /><path d="M38 196l52-5v24l-52 5ZM112 174l50 6v26l-50-6Z" fill={B} /><circle cx="128" cy="190" r="7" fill={K} /><circle cx="148" cy="192" r="7" fill={K} /><circle cx="128" cy="189" r="2.4" fill={G} /><circle cx="148" cy="191" r="2.4" fill={G} /></g></>),
  townsperson: () => (<><Coat /><path d="M74 184q26 20 52 0l4 14q-30 22-60 0Z" fill={G} /><path d="M112 204l10 34 12-6-10-32Z" fill={G} stroke={K} /><Head /><Eyes /><Mouth d="M87 150q8 4 15 0" /><FlatCap />
    <circle cx="46" cy="208" r="42" fill={G} opacity=".22" /><g><path d="M34 176q12 -16 24 0" stroke={I} strokeWidth="2" fill="none" /><path d="M34 178h24l5 8v40l-5 6H34l-5-6v-40Z" fill={K} stroke={I} strokeWidth="1.6" /><path d="M34 188h24v36H34Z" fill={G} /><path d="M46 194c8 10 6 24 0 26-6-2-8-14 0-26Z" fill={I} /></g></>),
  detective: () => (<><Coat w={82} fill="#26221a" /><path d="M70 188L86 160 98 200ZM130 188L114 160 102 200Z" fill="#3a3324" stroke={I} strokeWidth="1.2" /><Head /><Eyes /><Mouth /><Fedora band={G} fill="#26221a" tilt={-4} />
    <g><path d="M148 196l26 40" stroke={K} strokeWidth="11" strokeLinecap="round" /><path d="M148 196l26 40" stroke={G} strokeWidth="5" strokeLinecap="round" /><circle cx="132" cy="168" r="33" fill={I} opacity=".2" /><circle cx="132" cy="168" r="33" fill="none" stroke={G} strokeWidth="6" /><path d="M112 156a24 24 0 0 1 14-12" stroke={I} strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M118 172q14 -14 28 0q-14 12 -28 0Z" fill={I} /><circle cx="132" cy="171" r="5.5" fill={K} /></g></>),
  doctor: () => (<><Coat fill={I} collar={false} /><path d="M100 262V214L82 184 66 196 88 262ZM100 262V214L118 184 134 196 112 262Z" fill="#cfc6b4" /><path d="M86 180l14 34 14-34Z" fill={K} /><Head /><path d="M70 104c0-24 14-32 32-32s30 12 28 34c-8-14-18-16-30-16s-24 4-30 14Z" fill={K} /><Eyes y={119} /><Mouth d="M87 150q8 4 15 0" />
    <path d="M68 96Q100 84 132 96" stroke={K} strokeWidth="5" fill="none" /><circle cx="88" cy="88" r="14" fill={G} stroke={K} strokeWidth="2" /><circle cx="88" cy="88" r="5" fill={K} /><path d="M80 82a10 10 0 0 1 8-5" stroke={I} strokeWidth="2" fill="none" />
    <path d="M76 190c-8 30 4 44 18 46M124 190c6 24 0 34-8 42" stroke={K} strokeWidth="4" fill="none" /><circle cx="98" cy="238" r="9" fill={G} stroke={K} strokeWidth="2.4" /><g transform="translate(142 226)"><path d="M-6 -16h12v10h10v12h-10v10h-12v-10h-10v-12h10z" fill={R} /></g></>),
  bodyguard: () => (<><Coat w={98} /><Shirt tie={K} /><Head jaw={8} /><Glasses dark /><Mouth d="M86 154h20" /><path d="M68 100c0-28 14-38 32-38s32 10 32 38c-10-8-20-10-32-10s-22 2-32 10Z" fill={K} /><path d="M74 88c4-14 12-20 24-21" stroke={I} strokeWidth="1.4" fill="none" /><path d="M128 128q10 6 6 18t4 18" stroke={I} strokeWidth="1.8" fill="none" />
    <g transform="translate(100 222)"><path d="M0 -26L34 -16V4C34 22 18 34 0 42 -18 34 -34 22 -34 4V-16Z" fill={B} stroke={G} strokeWidth="3" /><path d="M0 -26V42C-18 34 -34 22 -34 4V-16Z" fill={R} /><path d="M-14 4l10 11 19-23" stroke={I} strokeWidth="5" fill="none" /></g></>),
  sheriff: () => (<><Coat fill="#2b2416" /><path d="M76 184q24 18 48 0l-10 26-14 12-14-12Z" fill={R} /><Head jaw={2} /><Eyes y={118} /><Moustache />
    <path d="M66 90C62 54 80 44 92 52q8 5 16 0c12-8 30 2 26 38Z" fill="#4a3a1e" stroke={I} strokeWidth="1.3" /><path d="M65 80q35 12 70 0v11q-35 12-70 0Z" fill={K} /><path d="M22 82C38 104 66 90 100 92s62 12 78-10c-6 32-44 32-78 30S28 114 22 82Z" fill="#4a3a1e" stroke={I} strokeWidth="1.3" /><Star x={62} y={222} r={21} /><circle cx="62" cy="222" r="5" fill={K} /></>),
  mayor: () => (<><Coat w={84} /><Shirt tie={K} /><path d="M52 196L150 262H112L40 214Z" fill={R} stroke={G} strokeWidth="2" /><Head jaw={4} /><Eyes y={120} /><Moustache /><circle cx="114" cy="120" r="10" fill="none" stroke={G} strokeWidth="2" /><path d="M123 124q8 26 4 50" stroke={G} strokeWidth="1.2" fill="none" />
    <path d="M70 96L66 26Q100 16 134 26L130 96Z" fill={K} /><path d="M72 90L69 30" stroke={I} strokeWidth="1.8" /><path d="M69 78q31 8 62 0v14q-31 8-62 0Z" fill={G} /><path d="M46 100q54 -18 108 0q-54 18 -108 0Z" fill={K} stroke={I} strokeWidth="1.2" /><Star x={128} y={218} r={13} /></>),
  vigilante: () => (<><Coat /><Head /><Eyes y={118} /><path d="M69 130q31 -10 62 0l-6 26-25 26-25-26Z" fill={R} /><path d="M100 128l31 2-6 26-25 26Z" fill={B} /><path d="M78 138q10 6 22 6M76 148q12 10 24 10" stroke={K} strokeWidth="1.3" fill="none" /><Fedora band={G} tilt={3} />
    <g transform="translate(66 218) rotate(8)"><path d="M-34 -16H28V-4H-34Z" fill={K} stroke={I} strokeWidth="1.6" /><path d="M20 -20h24l6 10-4 10H20Z" fill={C} stroke={I} strokeWidth="1.6" /><path d="M30 -2l10 34 18-4-12-30Z" fill="#5a3a1e" stroke={I} strokeWidth="1.4" /><path d="M14 -2q2 14 16 10" stroke={I} strokeWidth="2" fill="none" /><path d="M24 -14h16M24 -8h16" stroke={D} strokeWidth="1.6" /></g><Hand x={112} y={240} r={-20} s={0.8} /></>),
  medium: () => (<><Coat w={74} collar={false} fill="#1a1420" /><Head /><Eyes y={117} glow={G} /><Mouth d="M89 149q7 3 13 0" /><path d="M66 112C62 66 80 56 100 56s38 10 34 56c-6-18-16-30-34-30s-28 12-34 30Z" fill={K} /><path d="M100 58q-22 6 -30 40" stroke={I} strokeWidth="1.2" fill="none" opacity=".6" /><path d="M56 214C44 130 56 44 100 40s56 90 44 174c-10-30-6-92-20-124-8-14-14-18-24-18s-16 4-24 18c-14 32-10 94-20 124Z" fill={B} opacity=".94" /><path d="M56 214C44 130 56 44 100 40s56 90 44 174" fill="none" stroke={G} strokeWidth="1.8" /><path d="M76 90q24 -30 48 0" fill="none" stroke={G} strokeWidth="1.6" strokeDasharray="1 5" strokeLinecap="round" /><circle cx="100" cy="82" r="4.5" fill={G} />
    <circle cx="100" cy="220" r="46" fill={I} opacity=".14" /><circle cx="100" cy="220" r="31" fill="#cfd6d2" opacity=".9" /><circle cx="100" cy="220" r="31" fill="none" stroke={G} strokeWidth="2" /><path d="M84 232c-6-18 14-16 10-30 14 8 2 18 14 22 6 4 4 14-6 16s-16 0-18-8Z" fill={K} opacity=".75" /><path d="M80 208a24 24 0 0 1 14-11" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" /><path d="M72 246h56l8 16H64Z" fill={G} /><Hand x={54} y={226} r={52} s={0.8} /><Hand x={146} y={226} r={-52} s={0.8} /></>),
  tracker: () => (<><Coat fill="#2a2519" /><path d="M66 192q34 -18 68 0l-8 14q-26 -12 -52 0Z" fill="#6d5a34" stroke={K} /><Head /><Eyes /><Mouth /><path d="M80 152q20 22 40 0q-2 16 -20 18q-18 -2 -20 -18Z" fill={K} /><path d="M62 104C58 66 80 54 100 54s42 12 38 50Z" fill="#6d5a34" stroke={I} strokeWidth="1.2" /><path d="M58 94q42 -16 84 0v16q-42 -14 -84 0Z" fill="#a98c50" stroke={K} /><path d="M60 106l-6 44 14 4 4-44ZM140 106l6 44-14 4-4-44Z" fill="#6d5a34" stroke={K} />
    <g fill={I}>{[[36, 246, -24], [62, 228, -8], [44, 206, -24], [72, 190, -8]].map(([x, y, r], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${20 + r}) scale(${1 - i * 0.13})`}><path d="M-6 -12c0-8 12-8 12 0 0 8-3 9-3 13h-6c0-4-3-5-3-13ZM-4 5h8c1 8-9 8-8 0Z" stroke={K} strokeWidth="1" /></g>)}</g></>),
  lookout: () => (<><Coat /><Head /><path d="M66 102C60 62 82 50 100 50s40 12 34 52Z" fill={C} /><path d="M64 92q36 -12 72 0v14q-36 -12 -72 0Z" fill={G} /><path d="M80 90V60M92 87V54M108 87V54M120 90V60" stroke={D} strokeWidth="1.3" /><Mouth d="M90 154h14" />
    <g><path d="M60 108h34v32H60ZM106 108h34v32h-34Z" fill={K} stroke={I} strokeWidth="1.8" /><path d="M94 114h12v14H94Z" fill={G} /><circle cx="77" cy="124" r="19" fill={K} stroke={I} strokeWidth="2.2" /><circle cx="123" cy="124" r="19" fill={K} stroke={I} strokeWidth="2.2" /><circle cx="77" cy="124" r="12" fill={G} /><circle cx="123" cy="124" r="12" fill={G} /><path d="M69 130l12-13M115 130l12-13" stroke={I} strokeWidth="3" /></g><Hand x={56} y={150} r={22} s={0.9} /><Hand x={144} y={150} r={-22} s={0.9} /></>),
  veteran: () => (<><Coat w={84} fill="#2c2b1e" /><Shirt tie="#3f3c26" /><Head jaw={3} /><Eyes y={121} /><Mouth d="M86 154q8-4 16 0" /><path d="M74 140q4 14 12 20" stroke={D} strokeWidth="3" fill="none" strokeDasharray="1 3" /><path d="M112 128l8 20" stroke={R} strokeWidth="2" /><path d="M54 108C52 62 76 50 100 50s48 12 46 58q-22 -10 -46 -10t-46 10Z" fill="#4d4a30" stroke={I} strokeWidth="1.4" /><path d="M46 110q54 -22 108 0l-4 8q-50 -18 -100 0Z" fill="#35331f" stroke={I} strokeWidth="1.1" /><Star x={86} y={78} r={9} />
    {[52, 66].map((x, i) => <g key={x}><path d={`M${x} 214h10v14h-10Z`} fill={i ? G : R} /><circle cx={x + 5} cy="234" r="6.5" fill={G} stroke={K} /></g>)}
    <path d="M168 262L140 70l5-1 38 190Z" fill={K} stroke={I} strokeWidth="1.5" /><path d="M160 196l22 66h-24Z" fill="#5a3a1e" stroke={I} strokeWidth="1.2" /></>),
  jailor: () => (<><Coat /><Shirt tie={K} /><Head jaw={3} /><Eyes y={118} /><Mouth d="M86 152h18" /><path d="M64 98q36 -14 72 0l-4 12q-32 -8 -64 0Z" fill={K} stroke={I} strokeWidth="1.2" /><path d="M62 90C54 58 82 54 100 54s46 4 38 36q-38 -10 -76 0Z" fill={C} stroke={I} strokeWidth="1.2" /><Star x={100} y={74} r={10} />
    {[28, 64, 136, 172].map((x) => <g key={x}><path d={`M${x} 0v262`} stroke={K} strokeWidth="11" /><path d={`M${x - 3} 0v262`} stroke={D} strokeWidth="2" /></g>)}<path d="M0 34h200M0 244h200" stroke={K} strokeWidth="13" /><path d="M0 31h200M0 241h200" stroke={D} strokeWidth="2" />
    <circle cx="100" cy="190" r="17" fill="none" stroke={G} strokeWidth="4" />{[-22, 4, 28].map((r) => <g key={r} transform={`translate(100 206) rotate(${r})`}><path d="M0 0v36M0 28h8M0 35h7" stroke={G} strokeWidth="4.4" /></g>)}</>),
  serial_killer: () => (<><Coat w={80} collar={false} /><Hood /><path d="M80 126q8 -7 16 0q-8 5 -16 0Z" fill={I} /><path d="M104 126q8 -7 16 0q-8 5 -16 0Z" fill={I} /><circle cx="89" cy="126" r="2.4" fill={R} /><circle cx="111" cy="126" r="2.4" fill={R} /><path d="M84 152q16 9 32 0" stroke={I} strokeWidth="1.8" fill="none" />
    <g transform="translate(146 172) rotate(14)"><path d="M-7 14L-9 -78Q-2 -100 9 -106L8 14Z" fill={I} stroke={K} strokeWidth="1.5" /><path d="M1 14V-94Q6 -102 9 -106L8 14Z" fill={D} /><path d="M-9 -60q6 16 2 30t4 24l4 12h7l1-90Z" fill={R} opacity=".92" /><path d="M-15 12h30v8h-30Z" fill={G} /><path d="M-7 20h14v36H-7Z" fill="#3b2417" stroke={I} strokeWidth="1" /></g><Hand x={140} y={214} r={14} s={1} /><path d="M118 210c5 8 6 14 0 14s-5-6 0-14Z" fill={R} /></>),
  jester: () => (<><Coat w={74} collar={false} fill={B} /><path d="M100 180V262H26C26 206 60 188 84 178Z" fill={R} />{[-44, -22, 0, 22, 44].map((x) => <g key={x}><path d={`M${100 + x - 13} 184h26l-13 26Z`} fill={x % 44 ? I : G} stroke={K} /><circle cx={100 + x} cy="213" r="4" fill={G} stroke={K} /></g>)}<Head /><path d="M79 112l7 8 7-8-7-8Z" fill={R} /><circle cx="86" cy="114" r="2.6" fill={K} /><circle cx="114" cy="114" r="2.4" fill={I} /><path d="M78 140q22 28 44 0q-22 12 -44 0Z" fill={R} stroke={K} strokeWidth="1" /><circle cx="100" cy="130" r="5" fill={R} />
    <path d="M66 100C40 96 24 76 18 48 44 44 66 58 82 82L100 34 118 82C134 58 156 44 182 48 176 76 160 96 134 100Q100 82 66 100Z" fill={K} stroke={I} strokeWidth="1.2" /><path d="M66 100C40 96 24 76 18 48 44 44 66 58 82 82L78 95ZM100 34L118 82 116 91Q108 88 100 88Z" fill={R} /><circle cx="18" cy="46" r="7" fill={G} stroke={K} /><circle cx="100" cy="30" r="7" fill={G} stroke={K} /><circle cx="182" cy="46" r="7" fill={G} stroke={K} /></>),
  survivor: () => (<><Coat w={80} fill="#23231f" collar={false} /><path d="M66 190h68l8 72H58Z" fill="#4b4a3f" stroke={I} strokeWidth="1.4" /><path d="M62 214h76M60 236h80" stroke={K} strokeWidth="3" /><path d="M100 190v72" stroke={K} strokeWidth="2" />{[[80, 204], [122, 226], [84, 248]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="5.5" fill={K} stroke={G} strokeWidth="2" /><path d={`M${x - 9} ${y - 6}l4 3M${x + 9} ${y + 6}l-4-3M${x + 8} ${y - 7}l-4 4`} stroke={I} strokeWidth="1.3" /></g>)}
    <Head /><path d="M70 110c-2-30 18-38 34-36 18 2 28 16 26 34-6-10-8-14-12-22-12 6-34 6-48 24Z" fill={K} /><Eyes y={119} /><Mouth d="M87 151q8 3 15-1" /><path d="M67 92L133 104 131 114 68 103Z" fill={I} stroke={K} strokeWidth="1" /><path d="M86 95l10 13M96 97l-12 9" stroke={D} strokeWidth="1.4" /><circle cx="112" cy="105" r="4" fill={R} opacity=".85" /><path d="M76 134l12 5M78 140l12-6" stroke={R} strokeWidth="2" /></>),
  executioner: () => (<><Coat w={92} collar={false} /><path d="M40 222C50 196 74 188 100 188s50 8 60 34q-30 -14 -60 -14t-60 14Z" fill={C} stroke={D} strokeWidth="1" /><path d="M58 198C54 140 56 70 100 66c44 4 46 74 42 132q-42 -18 -84 0Z" fill={K} stroke={I} strokeWidth="1.5" /><path d="M78 118l18 4-4 9-13-3ZM122 118l-18 4 4 9 13-3Z" fill={I} /><circle cx="88" cy="124" r="2.6" fill={R} /><circle cx="112" cy="124" r="2.6" fill={R} /><path d="M66 100q34 -14 68 0" stroke={D} strokeWidth="1" fill="none" /><path d="M58 186q42 -16 84 0" stroke={R} strokeWidth="4" fill="none" />
    <path d="M44 262L52 60" stroke="#5a3a1e" strokeWidth="8" /><path d="M44 262L52 60" stroke={G} strokeWidth="1.5" /><path d="M54 62C30 56 14 62 6 48 2 82 8 112 22 126 30 112 42 108 52 108Z" fill={I} stroke={K} strokeWidth="1.5" /><path d="M6 48C2 82 8 112 22 126 26 119 30 115 34 113 20 98 14 74 14 56Z" fill={D} /><Hand x={52} y={190} r={64} s={0.85} /></>),
  arsonist: () => (<><circle cx="66" cy="172" r="92" fill="#ff8a3d" opacity=".2" /><Coat /><path d="M76 186l24 24 24-24v18l-24 20-24-20Z" fill={C} /><Head /><path d="M68 108C60 78 72 72 66 58c14 4 14 6 20-6 4 8 10 10 18 0 2 10 12 8 22 4-2 12 6 14 10 24-6 2-2 14-6 24-8-16-18-18-30-18s-24 6-32 22Z" fill={R} stroke={K} /><Eyes y={117} glow="#ff8a3d" /><Mouth d="M84 146q12 10 22 0" />
    <path d="M70 216l-8-50" stroke={G} strokeWidth="4.5" strokeLinecap="round" /><path d="M60 170c-18-12-10-32 0-52 3 14 18 26 10 44-2 5-6 8-10 8Z" fill="#ff8a3d" /><path d="M61 168c-9-7-5-18 1-28 1 8 9 14 5 23Z" fill={I} /><Hand x={76} y={222} r={4} s={0.85} />
    <g transform="translate(148 226)"><path d="M-22 -22h30l12 12v46h-42Z" fill={R} stroke={I} strokeWidth="1.6" /><path d="M8 -22l14-14 6 6-10 14Z" fill={K} stroke={I} strokeWidth="1.3" /><path d="M-14 -22v-10h14v10" fill="none" stroke={I} strokeWidth="2.4" /><path d="M-1 -8c10 12 8 24-1 26-9-2-9-14 1-26Z" fill={G} /></g></>),
  amnesiac: () => (<><Coat /><Shirt tie={D} /><path d="M88 158v26l12 8 12-8v-26Z" fill={D} /><path d="M70 112C70 84 84 76 100 76s30 8 30 36c0 26-14 54-30 56-16-2-30-30-30-56Z" fill={I} /><path d="M100 118c6-1 8 6 3 9-8 4-16-3-15-12 1-12 16-17 26-9 11 9 9 27-5 33-17 7-33-7-32-26" fill="none" stroke={K} strokeWidth="4" strokeLinecap="round" /><Fedora band={D} />
    {[[142, 62, 12], [160, 92, -18], [36, 70, -14], [158, 132, 24]].map(([x, y, r], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><path d="M-11 -14h22v28h-22Z" fill={I} stroke={K} opacity={0.95 - i * 0.16} /><path d="M-8 -11h16v16h-16Z" fill={i % 2 ? B : C} /><circle cy="-4" r="3.4" fill={D} /><path d="M-6 5q6 -8 12 0Z" fill={D} /></g>)}</>),
  witch: () => (<><circle cx="148" cy="62" r="34" fill={G} opacity=".85" /><circle cx="160" cy="54" r="29" fill="#24222a" /><Coat w={76} collar={false} fill="#15111a" /><path d="M58 210C46 150 58 104 72 96h56c14 8 26 54 14 114-10-22-14-60-20-86H78c-6 26-10 64-20 86Z" fill={R} /><Head /><Eyes y={118} glow="#9fc27a" /><Mouth d="M86 148q8 6 17 0" /><circle cx="82" cy="138" r="1.9" fill={K} />
    <path d="M66 98L88 26Q98 8 122 14 108 22 112 34L134 98Q100 84 66 98Z" fill={K} stroke={I} strokeWidth="1.3" /><path d="M70 86q30 -12 60 0l3 11q-33 -12 -66 0Z" fill={B} /><path d="M92 84h16v12H92Z" fill="none" stroke={G} strokeWidth="2.6" /><path d="M26 102q74 -34 148 0q-74 18 -148 0Z" fill={K} stroke={I} strokeWidth="1.3" />
    <Hand x={48} y={196} r={18} s={0.9} /><path d="M38 186l-8 56M46 182l-2 62M54 184l6 60" stroke={I} strokeWidth="1" /><g transform="translate(46 250)" fill={G} stroke={K}><circle cy="-6" r="6" /><path d="M-7 1h14l3 14h-20Z" /></g></>),
};

export function Portrait({ role, className }) {
  const id = useId().replace(/:/g, "");
  const team = ROLE[role]?.team || "neutral";
  const [hi, lo] = GROUND[team];
  const Figure = CAST[role] || CAST.townsperson;
  return (
    <svg viewBox="0 0 200 260" className={className} role="img" aria-label={ROLE[role]?.name} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id={`${id}g`} cx=".3" cy=".34" r=".85"><stop offset="0" stopColor={hi} /><stop offset="1" stopColor={lo} /></radialGradient>
        <pattern id={`${id}b`} width="200" height="17" patternUnits="userSpaceOnUse" patternTransform="rotate(-11)"><rect width="200" height="8" fill="#000" opacity=".3" /></pattern>
      </defs>
      <rect width="200" height="260" fill={`url(#${id}g)`} /><rect width="200" height="260" fill={`url(#${id}b)`} />
      <Figure />
    </svg>
  );
}
