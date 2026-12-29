/**
 * Five separate browsers, one game, over real WebRTC. Runs its own
 * matchmaking broker, so it never touches the public one. Every message each
 * phone receives is recorded and searched for roles it shouldn't know.
 */
import { PeerServer } from "peer";
import { launch, hold, pass, check, main, URL_, SHOTS } from "./_harness.mjs";

const PORT = 9127;
const broker = { host: "127.0.0.1", port: PORT, path: "/b", secure: false, config: { iceServers: [] } };
const spy = (b) => {
  window.__MAFIA_BROKER__ = b;
  window.__heard = [];
  const add = RTCDataChannel.prototype.addEventListener;
  const log = (e) => { try { const t = typeof e.data === "string" ? e.data : new TextDecoder().decode(e.data); window.__heard.push(t); } catch { /* ignore */ } };
  RTCDataChannel.prototype.addEventListener = function (type, fn, ...r) { return add.call(this, type, fn, ...r); };
  const d = Object.getOwnPropertyDescriptor(RTCDataChannel.prototype, "onmessage");
  Object.defineProperty(RTCDataChannel.prototype, "onmessage", { ...d, set(fn) { add.call(this, "message", log); d.set.call(this, fn); } });
};
const phase = (p) => p.evaluate(() => document.querySelector(".bar b")?.textContent || "");
const until = (p, re) => p.waitForFunction((s) => new RegExp(s).test(document.querySelector(".bar b")?.textContent || ""), re.source, { timeout: 25000 });

main(async () => {
  await new Promise((r) => PeerServer({ port: PORT, host: "127.0.0.1", path: "/b" }, r));
  const { browser, phone, errors } = await launch();
  const host = await phone("host", { init: spy, arg: broker });
  await host.goto(URL_);
  await host.click("text=Set your name");
  await host.fill("#pname", "Hana");
  await host.click("[aria-label=Back]");
  await host.click("text=Create game");
  await host.click("text=Everyone on their own phone");
  await host.waitForSelector("text=Players can join now", { timeout: 20000 });
  const code = (await host.locator(".code b").innerText()).trim();
  check(/^[A-Z2-9]{6}$/.test(code), `the host gets a room code (${code})`);

  const guests = await Promise.all(["Asha", "Ben", "Cleo", "Hana"].map(async (n, i) => {
    const p = await phone(`${n}${i}`, { init: spy, arg: broker });
    if (i === 0) { await p.goto(URL_); await p.click("text=Join game"); await p.fill("#code", ` ${code.slice(0, 3)} ${code.slice(3).toLowerCase()}`); }
    else await p.goto(`${URL_}#join-${code.toLowerCase()}`);
    await p.fill("#name", n);
    await p.click("button[type=submit]");
    await p.waitForSelector("text=You're in", { timeout: 30000 });
    return p;
  }));
  pass("four guests joined, by typed code and by link");
  await host.waitForFunction(() => document.querySelectorAll(".seat").length === 5);
  check((await host.locator(".seats").innerText()).includes("Hana 2"), "two people called Hana can be told apart");
  await host.screenshot({ path: `${SHOTS}online-lobby.png`, fullPage: true });

  const all = [host, ...guests];
  await host.click("button:has-text('Deal the cards')");
  await Promise.all(all.map((p) => until(p, /deal/)));
  const roles = await Promise.all(all.map(async (p) => { const r = await hold(p); await p.click("text=I know who I am"); return r; }));
  check(roles.filter((r) => r === "Mafioso").length === 1, `everyone was dealt a card on their own phone: ${roles.join(", ")}`);
  await Promise.all(all.map((p) => until(p, /Night 1/)));

  // Drop one phone completely, then bring it back.
  await guests[1].reload();
  await guests[1].click("text=Return to your game");
  await until(guests[1], /Night 1/);
  await guests[1].click("text=My role");
  check((await hold(guests[1])) === roles[2], "a phone that reloads gets its own seat and role back");
  await guests[1].click("[aria-label=Close]");

  const mafia = roles.indexOf("Mafioso");
  const names = ["Hana", "Asha", "Ben", "Cleo", "Hana 2"];
  await Promise.all(all.map(async (p, i) => {
    if (i === mafia) { await p.click("text=Chat"); await p.click("role=radio[name='Mafia only']"); await p.fill("#chat", "SECRETPLAN"); await p.keyboard.press("Enter"); await p.waitForSelector("text=SECRETPLAN"); await p.click("[aria-label=Close]"); }
    const tiles = p.locator(".stage .tiles .tile");
    // The Doctor covers whoever is first on their own list, so aim elsewhere.
    if (roles[i] !== "Doctor") await tiles.last().click();
    if (i === 0) await p.screenshot({ path: `${SHOTS}online-night.png` });
    await p.click(".stage .btn.blood");
  }));
  await Promise.all(all.map((p) => until(p, /Dawn 1/)));
  pass("the night ends as soon as everyone is done");
  const skip = async () => { await host.click("[aria-label=Menu]"); await host.click("text=End this phase now"); await host.click("text=Move on >> nth=-1"); };

  // Nobody but the Mafia may have heard the plan, or anyone's role but the dead's.
  for (let i = 1; i < all.length; i++) {
    const heard = await all[i].evaluate(() => window.__heard);
    check(heard.length > 5, `${names[i]}'s traffic was recorded (${heard.length} messages)`);
    if (i !== mafia) check(!heard.some((h) => h.includes("SECRETPLAN")), `${names[i]} never received the Mafia's chat`);
    for (const h of heard) {
      let m; try { m = JSON.parse(h); } catch { continue; }
      const g = m.game;
      if (!g || g.phase === "over") continue;
      for (const q of g.players) if (q.alive && q.role && q.id !== g.you?.id) throw new Error(`${names[i]} was sent ${q.name}'s role`);
      if (/"token"|"rng"|"flags"/.test(h)) throw new Error("internal state leaked");
    }
  }
  pass("no phone was ever sent a living player's role");

  if (!/over/.test(await phase(host))) {
    await skip();
    await until(host, /Day 1|over/);
  }
  if (/Day/.test(await phase(host))) {
    await Promise.all(all.map((p) => until(p, /Day 1/)));
    const alive = [];
    for (const p of all) if (await p.evaluate(() => !!document.querySelector("button.tile"))) alive.push(p);
    const talker = alive.find((p) => p !== host) || alive[0];
    await talker.click("text=Chat");
    await talker.fill("#chat", "It was not me <b>honest</b>");
    await talker.keyboard.press("Enter");
    await talker.click("[aria-label=Close]");
    await host.click("text=Chat");
    await host.waitForSelector("text=It was not me <b>honest</b>");
    await host.click("[aria-label=Close]");
    pass("day chat reaches everyone, as plain text");
    await talker.locator("button.tile").first().click();
    await talker.click("role=button[name='Accuse them']");
    await host.waitForSelector("text=1 accusation");
    pass("accusations show up on every phone");
    await host.screenshot({ path: `${SHOTS}online-day.png` });
    await skip();
    await Promise.all(all.map((p) => until(p, /vote/)));
    const target = names[mafia];
    await Promise.all(alive.map(async (p) => {
      const t = p.locator(".tile:not(:disabled)", { has: p.locator(".nm", { hasText: new RegExp(`^${target}$`) }) });
      if (await t.count()) await t.click(); else await p.click("text=/^Skip/");
    }));
    await host.waitForFunction(() => document.querySelector(".tile .count"));
    await host.screenshot({ path: `${SHOTS}online-vote.png` });
    await Promise.all(all.map((p) => until(p, /Verdict/)));
    pass("votes from every phone were counted");
    await host.waitForTimeout(300);
    if (/Verdict/.test(await phase(host))) { while (await host.locator(".scene").count()) await host.click(".scene"); await skip(); }
  }
  await Promise.all(all.map((p) => until(p, /over/)));
  check((await guests[0].locator("h1").innerText()) === (await host.locator("h1").innerText()), "every phone agrees on the result");
  await host.click("text=Rematch");
  await Promise.all(all.map((p) => until(p, /deal/)));
  pass("a rematch deals everyone back in");

  await host.click("[aria-label=Menu]");
  await host.click("text=Leave game");
  await host.click("role=button[name=Leave]");
  await guests[0].waitForSelector("text=The host closed the table");
  pass("when the host leaves, guests are told");
  if (errors.length) throw new Error(errors.join("\n"));
  await browser.close();
});
