import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const dir = "data/reports/screens";
mkdirSync(dir, { recursive: true });
const server = await createServer({
  server: {
    host: "127.0.0.1",
    port: 5175,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:18085" },
  },
});
await server.listen();
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 960],
  ]) {
    const p = await browser.newPage({ viewport: { width, height } });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const shot = async (name) => {
      await p.waitForTimeout(450);
      await p.screenshot({
        path: dir + "/" + name + width + ".png",
        fullPage: width > 500,
      });
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      assert.deepEqual(errors, []);
    };
    const text = (t) => p.getByText(t, { exact: false }).first();
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    await p.goto("http://127.0.0.1:5175");
    await text("Sundar R").click();
    await p.locator(".outlet .title").first().waitFor();
    const code = (await p.locator(".outlet small").first().innerText()).split(
      " ",
    )[0];
    await shot("home");
    await p.getByRole("link", { name: "Outlets", exact: true }).click();
    await p.getByPlaceholder("Search by name or outlet code").fill(code);
    await text("1 outlet ·").waitFor();
    await p.locator(".outlet .title").click();
    await text("Legacy visits").waitFor();
    await p.locator("article").first().waitFor();
    await shot("profile");
    await button("Add to Beat").click();
    const input = p.locator("dialog input");
    const day = await input.inputValue();
    await p.locator("dialog .primary").click();
    await p.locator(".stop").first().waitFor();
    await button("Reschedule").click();
    const next = new Date(Date.parse(day) + 86400000)
      .toISOString()
      .slice(0, 10);
    await input.fill(next);
    await p.locator("dialog .primary").click();
    await p.locator('[aria-pressed=true][aria-label="' + next + '"]').waitFor();
    await p.reload();
    if (!(await p.locator('[aria-label="' + next + '"]').count()))
      await p.waitForSelector(".days");
    if (!(await p.locator('[aria-label="' + next + '"]').count()))
      await button("Next week").click();
    await p.locator('[aria-label="' + next + '"]').click();
    await p.locator(".stop").filter({ hasText: code }).waitFor();
    await p.locator(".outlet .title").first().waitFor();
    assert.equal(await p.locator(".outlet").filter({hasText:code}).count(),0);
    await shot("beat");
    await button("Remove").click();
    await p.locator("dialog .primary").click();
    await text("No stops planned").waitFor();
    await button("Switch BDM").click();
    await text("Prakash M").click();
    await p.locator(".over").filter({ hasText: "Madurai" }).waitFor();
    await p.locator(".outlet .title").first().waitFor();
    assert.match(
      await p.locator(".outlet small").first().innerText(),
      /Madurai/,
    );
    await p.getByRole("link",{name:"Outlets",exact:true}).click();
    await p.getByLabel("territory",{exact:true}).selectOption("");
    await p.locator(".search input").fill("OA0148");
    await p.locator(".outlet").filter({hasText:"₹0"}).waitFor();
    await p.locator(".search input").fill("OA0540");
    await p.locator(".outlet").filter({hasText:"No record"}).waitFor();
    assert.deepEqual(errors,[]);
    console.log(width, code, day, next, "passed");
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}
