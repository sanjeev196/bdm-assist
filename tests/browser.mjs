import { chromium } from "playwright";

import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const dir = "data/reports/m4";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-gpu", "--renderer-process-limit=2", "--disable-extensions"],
});
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 960],
  ]) {
    if (width !== Number(process.env.WIDTH)) continue;
    const p = await browser.newPage({ viewport: { width, height } });
    p.setDefaultTimeout(15000);
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.url(), r.status());
    });
    p.on("pageerror", (e) => console.log(e.message));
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
    await p.goto("http://127.0.0.1:18085");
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
    await text("Previous visit records").waitFor();
    await text("₹18.47 lakh").waitFor();
    await shot("brief");
    await text("88.8%").waitFor();
    assert.equal(
      await p
        .getByText(/percentile|trailing gap|reactivation replaces/i)
        .count(),
      0,
    );
    await text("View priority calculation").click();
    await text("maximum possible 75").waitFor();
    await text("51.62 points").waitFor();
    await text("View priority calculation").click();
    await p.locator("summary").filter({ hasText: "Billing history" }).click();
    await text("₹1,86,000").waitFor();
    await text("Previous visit records").click();
    await p.locator("article").first().waitFor();
    await shot("profile");
    await button("Plan visit").click();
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
    assert.equal(
      await p.locator(".outlet").filter({ hasText: code }).count(),
      0,
    );
    await shot("beat");
    await button("Remove").click();
    await p.locator("dialog .primary").click();
    await text("No visits planned").waitFor();
    const nav = (name) =>
      p.locator("nav").getByText(name, { exact: true }).click();
    const select = (label, value) =>
      p.getByLabel(label).first().selectOption(value);
    const fill = (label, value) => p.getByLabel(label).first().fill(value);
    async function schedule() {
      await p.locator(".outlet").first().getByText("Plan visit").click();
      await p.locator("dialog .primary").click();
      await text("Review & start").click();
      await button("Start planned visit").click();
      await text("Visit in progress").waitFor();
    }
    await schedule();
    await select("Can you have", "Discussion");
    await select("Demand and stock", "Issue identified");
    await select("Main issue", "Stock");
    await select("Outcome", "Issue identified");
    await fill("Discussion summary", "Demo stock check");
    await fill("Private notes", "Demo private");
    await button("Save draft").click();
    await text("Draft saved").waitFor();
    await p.reload();
    await text("Visit in progress").waitFor();
    assert.equal(
      await p.getByLabel("Discussion summary").inputValue(),
      "Demo stock check",
    );
    await button("Add next step").click();
    await fill("What needs", "Check delivery");
    await fill("Due date", next);
    await p.getByRole("checkbox").check();
    await shot("conversation");
    await button("Finish discussion").click();
    await text("Discussion completed").waitFor();
    await p.locator(".stop a").first().click();
    await text("Your visits").waitFor();
    await text("Demo stock check").waitFor();
    await nav("Actions");
    await text("Check delivery").waitFor();
    await shot("actions");
    await p.locator("article a").first().click();
    await button("Start unscheduled visit").click();
    await select("Can you have", "Discussion");
    await select("Purpose", "Follow-up");
    await p.getByLabel("Previous action").selectOption({ index: 1 });
    await text("Originally due").waitFor();
    await fill("Discussion summary", "Delivery confirmed");
    await button("Finish discussion").click();
    await text("Delivery confirmed").waitFor();
    await nav("Actions");
    await text("Update action").click();
    await fill("Notes or resolution", "Confirmed");
    await button("Mark complete").click();
    await text("No matching actions").waitFor();
    await nav("My Visits");
    await schedule();
    await select("Can you have", "Shop closed");
    await button("Save attempt").click();
    await text("Attempted").waitFor();
    await shot("outcomes");
    await button("Plan return visit").click();
    await p.locator("dialog .primary").click();
    await text("Review & start").waitFor();
    await text("Review & start").click();
    await text("Shop closed").waitFor();
    await nav("Home");
    await text("2 discussions · 1 unsuccessful attempts").waitFor();
    await button("Switch BDM").click();
    await text("Prakash M").click();
    await p.locator(".over").filter({ hasText: "Madurai" }).waitFor();
    await p.locator(".outlet .title").first().waitFor();
    assert.match(
      await p.locator(".outlet small").first().innerText(),
      /Madurai/,
    );
    await p.getByRole("link", { name: "Outlets", exact: true }).click();
    await p.getByLabel("territory", { exact: true }).selectOption("");
    await p.locator(".search input").fill("OA0148");
    await p.locator(".outlet").filter({ hasText: "₹0" }).waitFor();
    await p.locator(".search input").fill("OA0540");
    await p.locator(".outlet").filter({ hasText: "No record" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(width, code, day, next, "passed");
    await p.close();
  }
} finally {
  await browser.close();
}
