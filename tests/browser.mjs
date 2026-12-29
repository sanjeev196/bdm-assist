import { chromium } from "playwright";

import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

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
    // Loopback is treated as secure. Simulate the missing API on phone LAN HTTP.
    await p.addInitScript(() => {
      Object.defineProperty(window.crypto, "randomUUID", { value: undefined });
    });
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
    await p
      .locator(".identity")
      .filter({ hasText: "Prakash M" })
      .press("Enter");
    const sample = [
      "OA0307",
      "OA0521",
      "OA0673",
      "OA0002",
      "OA0148",
      "OA0807",
      "OA0036",
      "OA0816",
      "OA0008",
    ];
    if (process.env.AUDIT_ALL) {
      const expected = JSON.parse(
        readFileSync(process.env.AUDIT_DIR + "/expected.json", "utf8"),
      );
      assert.equal(Object.keys(expected).length, 820);
      const rendered = await p.evaluate(async (expected) => {
        const result = {};
        for (const [id, [category, sentence]] of Object.entries(expected)) {
          location.hash = "outlets/" + id;
          const el = await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
              observer.disconnect();
              reject(Error(id));
            }, 10000);
            const observer = new MutationObserver(() => {
              const item = document.querySelector('[data-outlet="' + id + '"]');
              if (item) {
                clearTimeout(timeout);
                observer.disconnect();
                resolve(item);
              }
            });
            observer.observe(document.body, { subtree: true, childList: true });
          });
          if (
            !el.offsetHeight ||
            el.innerText !== sentence ||
            !el.previousElementSibling.innerText.startsWith(
              category + " priority",
            ) ||
            el.nextElementSibling.innerText !== "Why follow up" ||
            document.documentElement.scrollWidth > innerWidth ||
            !/^[^.!?]+[.]$/.test(sentence) ||
            /points|undefined|null|stopped buying/i.test(sentence)
          )
            throw Error(id + " " + el.innerText);
          result[id] = el.innerText;
        }
        return result;
      }, expected);
      writeFileSync(
        dir + "/sentences" + width + ".json",
        JSON.stringify(rendered, null, 2),
      );
      console.log(
        width,
        Object.keys(rendered).length,
        "profile sentences checked",
      );
    }
    for (const id of sample) {
      await p.goto("http://127.0.0.1:18085/#outlets/" + id);
      const reason = p.locator('[data-outlet="' + id + '"]');
      await reason.waitFor();
      console.log(width, id, await reason.innerText());
    }
    await p.goto("http://127.0.0.1:18085/#outlets/OA0294");
    const billing = p.locator("details").filter({
      has: p.locator("summary").filter({ hasText: "Billing history" }),
    });
    await billing.locator("summary").click();
    const labels = billing.locator("svg.recharts-surface tspan:visible");
    const missing = labels.filter({ hasText: /^Missing$/ });
    await missing.first().waitFor();
    assert.equal(await missing.count(), 2);
    assert.equal(await labels.filter({ hasText: /^₹0$/ }).count(), 1);
    for (const id of ["OA0673", "OA0148", "OA0002", "OA0036", "OA0816"]) {
      await p.goto("http://127.0.0.1:18085/#outlets/" + id);
      await p.getByText(id, { exact: false }).first().waitFor();
      await p.locator(".why").waitFor();
      const why = await p.locator(".why").innerText();
      if (id === "OA0673") {
        assert.match(why, /₹4.64 lakh/);
        assert.match(why, /Feb 2026 – Apr 2026/);
        assert.match(why, /May 2026, Jun 2026, Jul 2026/);
        assert.doesNotMatch(why, /100%|declining/i);
        assert.match(
          await p.locator(".prep").innerText(),
          /Better margins.*[\s\S]*25 Jun 2026.*Unverified/,
        );
        await shot("after");
        await text("View priority calculation").press("Enter");
        await text("54.87 points").waitFor();
        for (const n of ["25.00", "20.00", "9.87", "0.00"])
          await text(n + " points").waitFor();
        await text("Previous visit records").press("Enter");
        await text("asked for better margin").waitFor();
        await button("Start unscheduled visit").press("Enter");
        await p.locator("#workspace:focus").waitFor();
        await p.getByLabel("Can you have").selectOption("Shop closed");
        await p.getByLabel("Private notes").fill("Private draft");
        await button("Save draft").press("Enter");
        await text("Draft saved").waitFor();
        await p.reload();
        await button("Resume visit").waitFor();
        await p.evaluate(() => window.scrollTo(0, 0));
        await shot("draft-after");
        await button("Resume visit").press("Enter");
        await p.locator("#workspace:focus").waitFor();
        assert.equal(
          await p.getByLabel("Private notes").inputValue(),
          "Private draft",
        );
        await button("Save attempt").press("Enter");
        await text("Your visits").waitFor();
        assert.doesNotMatch(
          await p.locator(".prep").innerText(),
          /Private draft/,
        );
      } else {
        assert.match(
          why,
          {
            OA0148: /Recorded ₹0/,
            OA0002: /No purchases recorded/,
            OA0036: /33.8%/,
            OA0816: /51.6%/,
          }[id],
        );
        await button("Start unscheduled visit").waitFor();
      }
    }
    await button("Switch BDM").press("Enter");
    await p.locator(".identity").filter({ hasText: "Sundar R" }).press("Enter");
    await p.locator(".outlet .title").first().waitFor();
    const code = (await p.locator(".outlet small").first().innerText()).split(
      " ",
    )[0];
    await shot("home");
    await p.getByRole("link", { name: "Outlets", exact: true }).press("Enter");
    await p.getByLabel("priority", { exact: true }).selectOption("Low");
    await p.locator(".outlet em.Low").first().waitFor();
    await p.getByLabel("priority", { exact: true }).selectOption("");
    await p
      .getByPlaceholder("Search by name or outlet code")
      .fill("not-an-outlet");
    await text("No matches").waitFor();
    await p.getByPlaceholder("Search by name or outlet code").fill(code);
    await text("1 outlet ·").waitFor();
    await p.locator(".outlet .title").press("Enter");
    await text("Previous visit records").waitFor();
    await text("₹18.47 lakh").waitFor();
    await shot("brief");
    assert.doesNotMatch(await p.locator(".why").innerText(), /88.8%/);
    assert.equal(
      await p
        .getByText(/percentile|trailing gap|reactivation replaces/i)
        .count(),
      0,
    );
    await text("View priority calculation").press("Enter");
    await text("upper limit is 75").waitFor();
    await text("51.62 points").waitFor();
    await text("View priority calculation").press("Enter");
    await p
      .locator("summary")
      .filter({ hasText: "Billing history" })
      .press("Enter");
    await text("₹1,86,000").waitFor();
    await text("Previous visit records").press("Enter");
    await p.locator("article").first().waitFor();
    await shot("profile");
    await button("Plan visit").press("Enter");
    const input = p.locator("dialog input");
    const day = await input.inputValue();
    await p.locator("dialog .primary").press("Enter");
    await p.locator(".stop").first().waitFor();
    await button("Reschedule").press("Enter");
    const next = new Date(Date.parse(day) + 86400000)
      .toISOString()
      .slice(0, 10);
    await input.fill(next);
    await p.locator("dialog .primary").press("Enter");
    await p.locator('[aria-pressed=true][aria-label="' + next + '"]').waitFor();
    await p.reload();
    if (!(await p.locator('[aria-label="' + next + '"]').count()))
      await p.waitForSelector(".days");
    if (!(await p.locator('[aria-label="' + next + '"]').count()))
      await button("Next week").press("Enter");
    await p.locator('[aria-label="' + next + '"]').press("Enter");
    await p.locator(".stop").filter({ hasText: code }).waitFor();
    await p.locator(".outlet .title").first().waitFor();
    assert.equal(
      await p.locator(".outlet").filter({ hasText: code }).count(),
      0,
    );
    await shot("beat");
    await button("Remove").press("Enter");
    await p.locator("dialog .primary").press("Enter");
    await text("No visits planned").waitFor();
    const nav = (name) =>
      p.locator("nav").getByText(name, { exact: true }).press("Enter");
    const select = (label, value) =>
      p.getByLabel(label).first().selectOption(value);
    const fill = (label, value) => p.getByLabel(label).first().fill(value);
    async function schedule() {
      await p.locator(".outlet").first().getByText("Plan visit").press("Enter");
      await p.locator("dialog .primary").press("Enter");
      await text("Review & start").press("Enter");
      await button("Start planned visit").press("Enter");
      await p.locator("#workspace:focus").waitFor();
    }
    await schedule();
    await select("Can you have", "Discussion");
    await select("Demand and stock", "Issue identified");
    await select("Main issue", "Stock");
    await select("Outcome", "Issue identified");
    await fill("Discussion summary", "Demo stock check");
    await fill("Private notes", "Demo private");
    await button("Save draft").press("Enter");
    await text("Draft saved").waitFor();
    await p.reload();
    await text("Visit in progress").waitFor();
    assert.equal(
      await p.getByLabel("Discussion summary").inputValue(),
      "Demo stock check",
    );
    await button("Add next step").press("Enter");
    await fill("What needs", "Check delivery");
    await fill("Due date", next);
    await p.getByRole("checkbox").check();
    await shot("conversation");
    await button("Finish discussion").press("Enter");
    await text("Discussion completed").waitFor();
    await p.locator(".stop a").first().press("Enter");
    await text("Your visits").waitFor();
    assert.match(await p.locator(".prep").innerText(), /Check delivery/);
    await text("Demo stock check").waitFor();
    await nav("Actions");
    await text("Check delivery").waitFor();
    await shot("actions");
    await p.locator("article a").first().press("Enter");
    await button("Start unscheduled visit").press("Enter");
    await select("Can you have", "Discussion");
    await select("Purpose", "Follow-up");
    await p.getByLabel("Previous action").selectOption({ index: 1 });
    await text("Originally due").waitFor();
    await fill("Discussion summary", "Delivery confirmed");
    await button("Finish discussion").press("Enter");
    await text("Delivery confirmed").waitFor();
    await nav("Actions");
    await text("Update action").press("Enter");
    await fill("Notes or resolution", "Confirmed");
    await button("Mark complete").press("Enter");
    await text("No matching actions").waitFor();
    await nav("My Visits");
    await schedule();
    await select("Can you have", "Shop closed");
    await button("Save attempt").press("Enter");
    await text("Attempted").waitFor();
    await shot("outcomes");
    await button("Plan return visit").press("Enter");
    await p.locator("dialog .primary").press("Enter");
    await text("Review & start").waitFor();
    await text("Review & start").press("Enter");
    await text("Shop closed").waitFor();
    await nav("Home");
    await text("2 discussions · 1 unsuccessful attempts").waitFor();
    await button("Switch BDM").press("Enter");
    await p
      .locator(".identity")
      .filter({ hasText: "Prakash M" })
      .press("Enter");
    await p.locator(".over").filter({ hasText: "Madurai" }).waitFor();
    await p.locator(".outlet .title").first().waitFor();
    assert.match(
      await p.locator(".outlet small").first().innerText(),
      /Madurai/,
    );
    await p.getByRole("link", { name: "Outlets", exact: true }).press("Enter");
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
