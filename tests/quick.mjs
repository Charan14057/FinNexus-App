import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import qr from "qrcode";
test("one explicit handoff tap after a fixed QR, remembered category, duplicate warning and manual entry", async (t) => {
  const server = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5166 },
  });
  t.after(() => server.kill());
  await once(server.stdout, "data");
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => b.close());
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.addInitScript(() => {
    const time = Date.now();
    const state = {
      rev: 1,
      termsVersion: 3,
      name: "Ava",
      phone: "9876501234",
      start: time,
      preference: "gpay",
      reserve: 200000,
      entries: [7700, 12600, 0, 25600, 9600, 13400, 21000]
        .map((amount, i) => ({
          amount,
          time: time - i * 86400000,
          status: "Paid",
          pa: "example@bank",
          cat: "Food",
        }))
        .concat([{ amount: 1600000, status: "Adjustment", time }]),
      events: [],
      cats: ["Food", "Travel", "Shopping", "Other"].map((name) => ({
        name,
        limit: name === "Food" ? 250000 : 0,
        created: time,
      })),
    };
    window.calls = [];
    window.taps = 0;
    window.FinLocal = {
      load: () => JSON.stringify(state),
      save: (v) => {
        Object.assign(state, JSON.parse(v));
        return true;
      },
      available: () => true,
      pay: (link) => {
        window.calls.push(link);
        window.fnLaunch(true);
      },
    };
    window.addEventListener("click", () => window.taps++);
  });
  const a = (x) => p.click('[data-a="' + x + '"]');
  const snap = async (n) => {
    if (process.env.PREVIEW) {
      await p.waitForTimeout(500);
      await p.screenshot({ path: process.env.PREVIEW + "/" + n + ".png" });
    }
  };
  await p.goto("http://127.0.0.1:5166");
  await p.waitForSelector(".hero");
  await snap("home");
  await a("hide");
  assert.equal(await p.locator(".week").count(), 0);
  await a("hide");
  await a("Pay");
  await snap("scan");
  await p.setInputFiles("#file", {
    name: "demo.png",
    mimeType: "image/png",
    buffer: await qr.toBuffer(
      "upi://pay?pa=example@bank&pn=Demo%20Cafe&am=85.00&cu=INR",
    ),
  });
  await p.waitForSelector("#details");
  assert.equal(await p.inputValue("#details :checked"), "Food");
  assert.equal(
    await p.evaluate(
      () => document.querySelector("#details [name=amount]").readOnly,
    ),
    true,
  );
  await snap("quick");
  const taps = await p.evaluate(() => window.taps);
  assert.equal(await p.evaluate(() => calls.length), 0);
  await a("handoff");
  await p.waitForSelector("[data-a=paid]");
  assert.equal(await p.evaluate(() => window.taps), taps + 1);
  assert.equal(await p.evaluate(() => calls.length), 1);
  await a("Cancelled");
  await a("manual");
  await p.fill("[name=raw]", "example@bank");
  await p.click("#recipient button");
  await p.fill("#details [name=amount]", "77");
  await p.press("#details [name=amount]", "Enter");
  await p.getByText(/Check for a duplicate/).waitFor();
  await snap("warning");
  await a("handoff");
  assert.equal(await p.evaluate(() => calls.length), 1);
  await p.check("[name=override]");
  await p.fill("#details [name=amount]", "80");
  assert.equal(await p.isVisible("#caution"), false);
  await p.fill("#details [name=amount]", "77");
  assert.equal(await p.isChecked("[name=override]"), false);
  await a("close");
  await p.fill("[name=raw]", "new@bank");
  await p.click("#recipient button");
  assert.equal(await p.inputValue("#details :checked"), "Other");
  await p.fill("#details [name=amount]", "42");
  await p.press("#details [name=amount]", "Enter");
  assert.equal(await p.evaluate(() => calls.length), 1);
  await a("close");
  await a("Home");
  await p.setViewportSize({ width: 1280, height: 900 });
  await snap("desktop");
  assert.deepEqual(errors, []);
});
