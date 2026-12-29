/** One phone, a human moderator running the night by hand. */
import { launch, hold, check, main, URL_, SHOTS } from "./_harness.mjs";

main(async () => {
  const { browser, phone, errors } = await launch();
  const page = await phone("moderator", { size: { width: 1000, height: 900 } });
  await page.goto(URL_);
  await page.click("text=Create game");
  await page.click("text=Pass one phone around");
  for (const n of ["Mod", "Asha", "Ben", "Cleo", "Dev", "Ezra", "Fern"]) { await page.fill("#addname", n); await page.keyboard.press("Enter"); }
  await page.click("role=radio[name='One of us']");
  await page.click("button:has-text('Deal the cards')");
  const roles = {};
  for (let i = 0; i < 6; i++) {
    const name = await page.locator(".cover h2").innerText();
    await page.click(".cover .btn.blood");
    roles[name] = await hold(page);
    await page.click(".foot .btn");
  }
  check(!("Mod" in roles) && Object.keys(roles).length === 6, "the moderator isn't dealt a card");
  await page.click("text=Open my dashboard");
  for (const [n, r] of Object.entries(roles)) check((await page.locator(".modrow", { hasText: n }).innerText()).includes(r), `the dashboard shows ${n} as ${r}`);

  const victim = Object.keys(roles).find((n) => roles[n] === "Townsperson");
  const mafia = Object.keys(roles).find((n) => roles[n] === "Mafioso");
  await page.selectOption(".step:has(b:text-is('Mafia')) select", { label: `${victim} (Townsperson)` });
  await page.selectOption(".step:has(b:text-is('Detective')) select", { label: `${mafia} (Mafioso)` });
  await page.screenshot({ path: `${SHOTS}mod-night.png`, fullPage: true });
  await page.click("text=End the night");
  check((await page.locator(".notes").innerText()).includes(`${mafia} is with the Mafia`), "the moderator gets the Detective's result to pass on");
  check((await page.locator(".modrow", { hasText: victim }).innerText()).includes("Dead"), "the night's victim is dead");
  await page.click("[aria-label='Undo the last ruling']");
  check(await page.locator("text=Tonight, in order").count() === 1, "undo returns to the night");
  await page.click("text=End the night");
  await page.locator(".modrow", { hasText: victim }).locator("button").click();
  await page.click(`text=Bring ${victim} back`);
  check(!(await page.locator(".modrow", { hasText: victim }).innerText()).includes("Dead"), "a player can be brought back");
  await page.click("text=Start the day");
  await page.click("text=Show the table the public screen");
  const pub = await page.locator(".game").innerText();
  check(!/Mafioso|Detective|Doctor/.test(pub), "the public screen shows no living roles");
  await page.click("text=Back to the moderator");
  await page.click("text=Open the vote");
  for (const n of Object.keys(roles).filter((n) => n !== mafia)) await page.selectOption(`[aria-label="${n}'s vote"]`, { label: mafia });
  await page.click("text=Close the vote");
  await page.click("text=Begin the next night");
  check((await page.locator("h1").innerText()) === "Town wins", "voting out the last Mafia member ends the game");
  if (errors.length) throw new Error(errors.join("\n"));
  await browser.close();
});
