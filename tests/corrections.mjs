import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const width = Number(process.env.WIDTH);
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-gpu", "--renderer-process-limit=2"],
});
try {
  const p = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 960 },
  });
  p.setDefaultTimeout(10000);
  await p.addInitScript(() =>
    Object.defineProperty(window.crypto, "randomUUID", { value: undefined }),
  );
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const press = (name) =>
    p.getByRole("button", { name, exact: true }).press("Enter");
  const label = (name) => p.getByLabel(name, { exact: true });
  const open = async () => {
    await p
      .getByText("Outlet details & corrections", { exact: true })
      .press("Enter");
  };
  const focused = async (name) => {
    await p.waitForFunction((x) => document.activeElement.name === x, name);
  };
  await p.goto("http://127.0.0.1:18085");
  await p.locator(".identity").filter({ hasText: "Prakash M" }).press("Enter");
  await p.goto("http://127.0.0.1:18085/#outlets/OA0673");
  await open();
  await press("Edit details");
  await focused("owner");
  const owner = await label("Owner name").inputValue();
  await label("Owner name").fill("Demo Contact");
  await label("Mobile number").fill("123");
  await press("Save details");
  await p.getByRole("alert").filter({ hasText: "10-digit" }).waitFor();
  await focused("phone");
  await label("Mobile number").fill("");
  await label("Preferred visiting hours").fill("Weekdays 3–5 pm");
  await label("Latitude").fill("10.5");
  await label("Longitude").fill("78.2");
  mkdirSync("data/reports/m5", { recursive: true });
  const shot = async (name) => {
    await p.screenshot({ path: "data/reports/m5/" + name + width + ".png" });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  };
  await shot("edit");
  await press("Save details");
  await p.getByText("Outlet details saved.").waitFor();
  await p.waitForFunction(
    () => document.activeElement.textContent === "Edit details",
  );
  await p.reload();
  await open();
  await press("Edit details");
  assert.equal(await label("Owner name").inputValue(), "Demo Contact");
  assert.equal(await label("Mobile number").inputValue(), "");
  assert.equal(
    await label("Preferred visiting hours").inputValue(),
    "Weekdays 3–5 pm",
  );
  assert.equal(await label("Longitude").inputValue(), "78.2");
  await press("Cancel");
  await p.waitForFunction(
    () => document.activeElement.textContent === "Edit details",
  );
  await press("Request official change");
  await p
    .getByRole("combobox", { name: "Proposed value" })
    .selectOption("Active");
  await press("Send request");
  await focused("reason");
  await label("Reason").fill("Demo review");
  await press("Send request");
  await p.getByText("Request pending.", { exact: false }).waitFor();
  await p.reload();
  await p.getByText(/Registered status Unknown/).waitFor();
  await open();
  await p.getByText("Correction history · Internal").press("Enter");
  const history = p.locator(".corrections details");
  await history.getByText("Pending approval", { exact: false }).waitFor();
  assert.ok(
    (await history.innerText()).includes(
      (owner || "Unknown") + " → Demo Contact",
    ),
  );
  assert.match(await history.innerText(), /BDM002/);
  await shot("history");
  assert.deepEqual(errors, []);
  console.log(
    width,
    "corrections, validation, focus, reload, history and pending request passed",
  );
} finally {
  await browser.close();
}
