import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "@playwright/test";
import { phase } from "../src/appearance.mjs";
import { setup } from "./onboard.js";
test("local hour boundaries", () => {
  assert.deepEqual([0, 5, 6, 7, 8, 16, 17, 18, 19, 23].map(phase), [
    "night",
    "night",
    "dawn",
    "dawn",
    "day",
    "day",
    "dusk",
    "dusk",
    "night",
    "night",
  ]);
});
test("Vercel headers, local clock, payment draft, saved override and offline root", async (t) => {
  const child = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5184 },
  });
  t.after(() => child.kill());
  await once(child.stdout, "data");
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => b.close());
  const p = await b.newPage({
    timezoneId: "Asia/Kolkata",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.setDefaultTimeout(8000);
  const time = async (hr) => {
    await p.clock.setFixedTime(new Date("2026-12-14T" + hr + ":00:00+05:30"));
    await p.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  };
  const snap = async (name) => {
    if (process.env.THEME_SHOTS) {
      await p.waitForTimeout(850);
      await p.screenshot({
        path: process.env.THEME_SHOTS + "/" + name + ".png",
      });
    }
  };
  const a = (name) => p.click('[data-a="' + name + '"]');
  const url = "http://127.0.0.1:5184/";
  const r = await p.goto(url);
  assert.equal(r.headers()["x-frame-options"], "DENY");
  assert.match(r.headers()["permissions-policy"], /camera=\(self\)/);
  await setup(p);
  await a("balance");
  await p.fill("dialog [name=amount]", "12450");
  await p.click("dialog form button");
  await p.waitForSelector("dialog", { state: "hidden" });
  if (process.env.THEME_SHOTS) await p.waitForTimeout(5300);
  for (const [hour, scene] of [
    ["06", "dawn"],
    ["13", "day"],
    ["18", "dusk"],
    ["22", "night"],
  ]) {
    await time(hour);
    assert.equal(await p.getAttribute("html", "data-scene"), scene);
    await snap(scene);
  }
  await a("manual");
  await p.fill("[name=raw]", "example@bank");
  await p.click("#recipient button");
  await p.fill("#details [name=amount]", "34");
  await snap("review");
  await time("10");
  assert.equal(await p.inputValue("#details [name=amount]"), "34");
  await a("close");
  await a("Profile");
  await p.check("[value=night]");
  await snap("preferences");
  await p.click("#profile button");
  await p.waitForSelector(".hero");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.context().setOffline(true);
  await p.goto(url + "?installed=1");
  await p.waitForSelector(".hero");
  await time("12");
  assert.equal(await p.getAttribute("html", "data-scene"), "night");
  await p.setViewportSize({ width: 1280, height: 920 });
  await snap("desktop");
  await a("Profile");
  await p.check("[value=auto]");
  await p.click("#profile button");
  await p.waitForSelector(".hero");
  assert.equal(await p.getAttribute("html", "data-scene"), "day");
  assert.deepEqual(errors, []);
});
