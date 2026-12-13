import { setup } from "./onboard.js";
import { chromium } from "@playwright/test";
import test from "node:test";
import { once } from "node:events";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
test("personal bridge simulation: block, restart, denial fallback, cancellation", async (t) => {
  const child = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5132 },
  });
  t.after(() => child.kill());
  await once(child.stdout, "data");
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => b.close());
  const p = await b.newPage({ viewport: { width: 360, height: 720 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.FinLocal = {
      load: () => localStorage.getItem("fakeVault") || "null",
      save: (v) => {
        localStorage.setItem("fakeVault", v);
        return true;
      },
      settings: () => (window.settingsTapped = true),
      pay: (link) => {
        window.handoff = link;
        window.fnLaunch(true);
      },
    };
    navigator.mediaDevices.getUserMedia = async () => {
      throw Error("denied");
    };
  });
  const act = (x) => p.click('[data-a="' + x + '"]');
  const check = async (pa) => {
    await p.fill("[name=raw]", pa);
    await p.click("#recipient button");
  };
  await p.goto("http://127.0.0.1:5132/");
  await setup(p);
  await act("Profile");
  await p.fill("[name=id]", "MyBlock@bank");
  await p.click("#blockId button");
  await p.getByText("Personal block", { exact: true }).waitFor();
  await p.reload();
  await act("Home");
  await act("Pay");
  await check("myblock@bank");
  await p.getByText(/on your personal blocklist/).waitFor();
  assert.equal(await p.evaluate(() => window.handoff), undefined);
  await act("close");
  await act("camera");
  await p.click("dialog [data-a=permissions]");
  assert.ok(await p.evaluate(() => window.settingsTapped));
  await p.click("dialog .round");
  await check("sample@bank");
  await p.fill("[name=amount]", "35");
  await p.click('#details [value="Food"]');
  await p.click("#details button");
  await p.check("[name=accept]");
  await p.check("[name=override]");
  await p.click("#consent button");
  await p.waitForSelector("[data-a=Cancelled]");
  assert.match(
    await p.evaluate(() => window.handoff),
    /^upi:\/\/pay\?pa=sample%40bank&pn=sample%40bank&am=35.00&cu=INR$/,
  );
  await p.reload();
  await act("Cancelled");
  await p.waitForSelector("dialog", { state: "hidden" });
  assert.equal(await p.textContent("h1"), "₹0.00");
  assert.deepEqual(errors, []);
});
test("upgrade retains the ledger, saves the preferred app and handles a missing app", async (t) => {
  const child = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5138 },
  });
  t.after(() => child.kill());
  await once(child.stdout, "data");
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => b.close());
  const p = await b.newPage({ viewport: { width: 360, height: 720 } });
  p.setDefaultTimeout(6500);
  await p.addInitScript(() => {
    const old = {
      rev: 7,
      name: "Earlier",
      start: 1,
      entries: [{ amount: 120000, status: "Adjustment", time: 1 }],
      reserve: 0,
      events: [],
      cats: [{ name: "Food", limit: 0, created: 1 }],
    };
    window.FinLocal = {
      load: () => localStorage.getItem("testData") || JSON.stringify(old),
      save: (v) => {
        localStorage.setItem("testData", v);
        return true;
      },
      available: () => false,
      pay: () => (window.launched = true),
    };
  });
  await p.goto("http://127.0.0.1:5138");
  await p.waitForSelector("#identity", { timeout: 15000 });
  assert.equal(await p.inputValue("[name=name]"), "Earlier");
  await p.fill("[name=phone]", "9876501234");
  await p.click("#identity button");
  await p.check("[value=gpay]");
  await p.click("#chooseApp button");
  await p.click("#agree button");
  assert.equal(await p.evaluate(() => localStorage.getItem("testData")), null);
  await p.check("[name=terms]");
  await p.click("#agree button");
  await p.waitForSelector(".hero");
  await p.reload();
  await p.waitForSelector(".hero", { timeout: 3500 });
  assert.equal(await p.textContent("h1"), "₹1,200.00");
  const state = await p.evaluate(() => JSON.parse(FinLocal.load()));
  assert.equal(state.preference, "gpay");
  assert.equal(state.phone, "9876501234");
  await p.click("[data-a=Pay]");
  await p.fill("[name=raw]", "shop@bank");
  await p.click("#recipient button");
  await p.fill("[name=amount]", "30");
  await p.click('#details [value="Food"]');
  await p.click("#details button");
  await p.check("[name=accept]");
  await p.click("#consent button");
  await p.getByText("UPI app unavailable").waitFor();
  assert.equal(
    await p.evaluate(
      () => !!window.launched || !!JSON.parse(FinLocal.load()).pending,
    ),
    false,
  );
});
