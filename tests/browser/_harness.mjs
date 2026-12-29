/** Shared setup for the browser suites. Needs `npm run preview` running. */
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

export const URL_ = process.env.APP_URL || "http://localhost:4173/";
export const SHOTS = new URL("../../shots/", import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

export async function launch() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium",
    // Headless Chromium hides local addresses behind names nothing here can resolve.
    args: ["--disable-features=WebRtcHideLocalIpsWithMdns"],
  });
  const errors = [];
  const phone = async (name, { init, arg, size = { width: 390, height: 844 } } = {}) => {
    const context = await browser.newContext({ viewport: size });
    await context.addInitScript(() => { try { localStorage.setItem("mafia:introSeen", "true"); localStorage.setItem("mafia:settings", JSON.stringify({ motion: false, sound: false })); } catch { /* not our page */ } });
    if (init) await context.addInitScript(init, arg);
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
    page.on("console", (m) => m.type() === "error" && !/ERR_|WebSocket|Failed to load/.test(m.text()) && errors.push(`${name}: ${m.text()}`));
    page.name = name;
    return page;
  };
  return { browser, phone, errors };
}

export async function hold(page) {
  const box = await page.locator(".holdcard").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 80);
  await page.mouse.down();
  await page.waitForSelector(".holdcard.up .cardface");
  const role = await page.locator(".holdcard.up .cardname strong").innerText();
  await page.mouse.up();
  await page.waitForSelector(".holdcard:not(.up)");
  return role;
}
export const pass = (t) => console.log("PASS:", t);
export function check(ok, t) { if (!ok) throw new Error(t); pass(t); }
export function main(fn) {
  const guard = setTimeout(() => { console.error("FAIL: timed out"); process.exit(1); }, 110000);
  fn().then(() => { clearTimeout(guard); process.exit(0); }).catch((e) => { console.error("FAIL:", e.stack || e.message); process.exit(1); });
}
