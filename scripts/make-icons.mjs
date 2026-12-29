/** Draws the app icons. Run with: npm run icons */
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const font = readFileSync("node_modules/@fontsource/limelight/files/limelight-latin-400-normal.woff2").toString("base64");
const html = (pad) => `<style>@font-face{font-family:L;src:url(data:font/woff2;base64,${font})}*{margin:0}body{width:100vw;height:100vh;background:radial-gradient(circle at 50% 38%,#8a1529,#3a0911 78%);display:grid;place-items:center;overflow:hidden}
svg{position:absolute;inset:${pad}%;width:${100 - 2 * pad}%;height:${100 - 2 * pad}%}b{font:400 ${66 - pad * 1.5}vw/1 L;color:#E8E0D0;text-shadow:0 1.6vw 0 #080808;position:relative}</style>
<svg viewBox="0 0 100 100" fill="none" stroke="#C6A45B"><path stroke-width="1.6" d="M12 4h76v8h8v76h-8v8H12v-8H4V12h8z"/><path stroke-width=".8" d="M50 9L91 50 50 91 9 50Z" opacity=".6"/></svg><b>M</b>`;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium" });
for (const [name, size, pad] of [["icon-192", 192, 5], ["icon-512", 512, 5], ["icon-maskable-512", 512, 14], ["apple-touch-icon", 180, 7]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(html(pad));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `public/icons/${name}.png` });
}
await b.close();
