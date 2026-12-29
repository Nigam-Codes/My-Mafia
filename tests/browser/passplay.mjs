/** One phone, six people, app as moderator: two whole games, open and secret votes. */
import { launch, hold, pass, check, main, URL_, SHOTS } from "./_harness.mjs";

const NAMES = ["Asha", "Ben", "Cleo", "Dev", "Ezra", "Fern"];

async function playOut(page, tag) {
  let shots = new Set();
  const shot = async (n) => { if (!shots.has(n)) { shots.add(n); await page.screenshot({ path: `${SHOTS}pass-${tag}-${n}.png` }); } };
  let turns = 0, exposed = 0;
  for (let i = 0; i < 900; i++) {
    const at = await page.evaluate(() => ({
      over: document.querySelector(".bar b")?.textContent === "Game over",
      cover: !!document.querySelector(".cover"), priv: !!document.querySelector(".private"), scene: !!document.querySelector(".scene"),
      phase: document.querySelector(".bar b")?.textContent || "", disabled: !!document.querySelector(".foot .btn:disabled"),
      roles: document.querySelectorAll(".cardface").length,
    }));
    if (at.over) return { turns, exposed };
    if (at.roles > 0) exposed++;
    if (at.scene) { await shot("scene"); await page.click(".scene"); }
    else if (at.priv) {
      turns++;
      if (at.disabled) { await hold(page); await shot("role"); }
      else {
        const tile = page.locator(".private .tiles").first().locator(".tile:not(:disabled)");
        const n = await tile.count();
        if (n) await tile.nth(i % n).click();
        await shot("night");
      }
      if (await page.locator(".private .foot .btn").count()) await page.click(".private .foot .btn");
    } else if (at.cover) { await shot("cover"); await page.click(".cover .btn.blood"); }
    else if (/vote/.test(at.phase)) {
      const t = page.locator(".tiles .tile:not(:disabled)");
      const who = await page.locator("p b.gold").count();
      if (who) { await t.nth(0).click(); await shot("vote"); } else await page.click(".btn.blood");
    } else { if (/Day/.test(at.phase)) await shot("day"); await page.click(".stage .btn.blood"); }
  }
  throw new Error("the game never finished");
}

main(async () => {
  const { browser, phone, errors } = await launch();
  const page = await phone("table");
  await page.goto(URL_);
  await page.click("text=Create game");
  await page.click("text=Pass one phone around");
  check(await page.locator("button:has-text('Deal the cards')").isDisabled(), "can't start with nobody at the table");
  for (const n of NAMES) { await page.fill("#addname", n); await page.keyboard.press("Enter"); }
  await page.waitForSelector(`text=${NAMES[5]}`);
  await page.screenshot({ path: `${SHOTS}pass-lobby.png`, fullPage: true });
  await page.click("button:has-text('Deal the cards')");

  // A reload in the middle of the deal comes back to a cover, not to a card.
  await page.click(".cover .btn.blood");
  await page.reload();
  await page.click("text=Return to your game");
  check(await page.locator(".cover").count() === 1, "a reload never reopens on someone's secret");

  const one = await playOut(page, "open");
  check(one.exposed === 0, "a card is only ever visible while held");
  pass(`open-vote game finished in ${one.turns} private turns`);
  await page.waitForSelector("text=Who everyone was");
  await page.screenshot({ path: `${SHOTS}pass-over.png`, fullPage: true });

  await page.click("text=Players and settings");
  await page.click("summary:has-text('Game settings')");
  await page.click("summary:has-text('Voting')");
  await page.click("label:has-text('Anonymous votes') input");
  await page.click("button:has-text('Deal the cards')");
  await playOut(page, "secret");
  pass("secret-vote game finished");

  await page.click("[aria-label=Menu]");
  await page.click("text=Leave game");
  await page.click("text=Stats");
  await page.selectOption("select", "games");
  check((await page.locator(".board li").count()) === 6, "all six players are on the leaderboard");
  check(/2$/.test(await page.locator(".board li").first().innerText()), "both games were counted once");
  if (errors.length) throw new Error(errors.join("\n"));
  await browser.close();
});
