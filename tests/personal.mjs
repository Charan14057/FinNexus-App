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
  await act("Profile");
  await p.fill("[name=id]", "MyBlock@bank");
  await p.click("#blockId button");
  await p.getByText("Personal block", { exact: true }).waitFor();
  await p.reload();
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
  await p.selectOption("select", "Food");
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
