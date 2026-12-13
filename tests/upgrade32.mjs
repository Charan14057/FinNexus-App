import { setup } from "./onboard.js";
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";

async function start(t, native) {
  const server = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5192 },
  });
  t.after(() => server.kill());
  await once(server.stdout, "data");
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
  p.setDefaultTimeout(6500);
  if (native)
    await p.addInitScript(() => {
      window.FinLocal = {
        load: () => localStorage.getItem("vault") || "null",
        save: (v) => {
          localStorage.setItem("vault", v);
          return true;
        },
        available: () => true,
        keyboard: () => (window.keyboard = true),
        logout: () => (window.locked = true),
        pay: () => {
          window.called = (window.called || 0) + 1;
          window.fnLaunch(true);
        },
      };
    });
  await p.goto("http://127.0.0.1:5192");
  await setup(p);
  return [p, (a) => p.click('[data-a="' + a + '"]')];
}

test("custom budgets, duplicates, keyboard focus, editing and web logout", async (t) => {
  const [p, a] = await start(t, false);
  await a("Wallet");
  await a("add");
  assert.equal(await p.evaluate(() => document.activeElement.name), "name");
  await p.fill("#budget [name=name]", " Food ");
  await p.click("#budget button");
  await p.getByText("Category already exists.").waitFor();
  await p.fill("#budget [name=name]", "Books");
  await p.click("#budget button");
  await p.getByText("Books", { exact: true }).waitFor();
  await a("edit4");
  assert.equal(await p.evaluate(() => document.activeElement.name), "amount");
  await p.fill("#budget [name=amount]", "450");
  await p.check("[name=week]");
  await p.click("#budget button");
  await p.getByText(/450.00 · Weekly/).waitFor();
  await a("Profile");
  await a("logout");
  await a("signOut");
  await p.waitForSelector("[data-a=reopen]");
  await p.reload();
  await a("reopen");
  await a("Wallet");
  await p.getByText(/450.00 · Weekly/).waitFor();
});
test("in-app payment choices, blocked result, new category persistence, Android logout", async (t) => {
  const [p, a] = await start(t, true);
  const snap = async (name) => {
    if (process.env.PREVIEW) {
      await p.waitForTimeout(450);
      await p.screenshot({ path: process.env.PREVIEW + "/" + name + ".png" });
    }
  };
  await a("Profile");
  await p.check("[value=choose]");
  await p.click("#profile button");
  await a("Wallet");
  await a("add");
  await p.fill("#budget [name=name]", "Books");
  await p.fill("#budget [name=amount]", "500");
  await snap("budget");
  await p.click("#budget button");
  await a("Home");
  await a("Pay");
  await p.fill("[name=raw]", "example@bank");
  await p.click("#recipient button");
  assert.equal(await p.locator("select").count(), 0);
  await p.fill("#details [name=amount]", "45");
  await p.click("#newCategory");
  assert.equal(
    await p.evaluate(() => document.activeElement.name),
    "customName",
  );
  assert.equal(await p.evaluate(() => window.keyboard), true);
  await p.fill("[name=customName]", "Study supplies");
  await p.fill("[name=customLimit]", "300");
  await snap("category");
  await p.click("#details button");
  await p.check("[name=accept]");
  await p.check("[name=override]");
  await p.check("[value=gpay]");
  await snap("review");
  await p.click("#consent button");
  await a("risk");
  await snap("blocked");
  await a("Blocked");
  await p.waitForSelector("dialog", { state: "hidden" });
  const state = await p.evaluate(() => JSON.parse(FinLocal.load()));
  assert.equal(state.pending, null);
  assert.equal(state.entries[0].status, "Blocked");
  assert.equal(state.entries[0].chosen, "gpay");
  assert.equal(state.cats.at(-1).limit, 30000);
  assert.equal(await p.evaluate(() => window.called), 1);
  assert.equal(await p.textContent("h1"), "₹0.00");
  await p.reload();
  await a("Profile");
  await snap("profile");
  await a("logout");
  await a("signOut");
  assert.ok(await p.evaluate(() => window.locked));
});
