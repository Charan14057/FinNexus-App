import { setup } from "./onboard.js";
import { chromium } from "@playwright/test";
import qr from "qrcode";
import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
test("mobile QR, consent, pending recovery, paid, cancellation, desktop and offline", async (t) => {
  const server = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5128 },
  });
  t.after(() => server.kill());
  await once(server.stdout, "data");
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => browser.close());
  const p = await browser.newPage({
    viewport: { width: 390, height: 820 },
    userAgent: "Android Chromium",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(4000);
  const click = (sel) => p.click(sel),
    a = (name) => click('[data-a="' + name + '"]'),
    fill = (name, text) => p.fill("[name=" + name + "]", text);
  const url = "http://127.0.0.1:5128/";
  await p.goto(url);
  await setup(p);
  await a("balance");
  await fill("amount", "500");
  await click("dialog form button");
  await a("Wallet");
  await a("edit0");
  await fill("amount", "10");
  await click("dialog form button");
  await a("Home");
  await a("Pay");
  await fill("raw", "TEST@upi");
  await click("#recipient button");
  await p.waitForSelector(".danger");
  await a("flag0");
  await p.getByText("Flagged").waitFor();
  await a("Home");
  await a("Pay");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.context().setOffline(true);
  await p.reload();
  const upload = async () => {
    await a("Home");
    await a("Pay");
    await p.setInputFiles("#file", {
      name: "test.png",
      mimeType: "image/png",
      buffer: await qr.toBuffer("upi://pay?pa=sample@bank&am=15.50&pn=Sample"),
    });
    await p.click('#details [value="Food"]');
    await click("#details button");
    await p.check("[name=accept]");
  };
  await upload();
  await click("#consent button");
  assert.equal(await p.locator("[name=override]").isChecked(), false);
  await p.check("[name=override]");
  await click("#consent button");
  await p.waitForSelector("[data-a=paid]");
  await p.reload();
  await a("Cancelled");
  await p.getByText("₹500.00", { exact: true }).first().waitFor();
  await upload();
  await p.check("[name=override]");
  await click("#consent button");
  await a("paid");
  await a("Paid");
  await p.getByText("₹484.50").waitFor();
  await a("Savings");
  await a("allocate");
  await fill("amount", "100");
  await click("dialog form button");
  await a("Home");
  await p.getByText("₹384.50").waitFor();
  for (const width of [320, 390, 820, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.deepEqual(errors, []);
});
test("camera permission denial, simulated camera frames and desktop fallback", async (t) => {
  const server = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5129 },
  });
  t.after(() => server.kill());
  await once(server.stdout, "data");
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => browser.close());
  const p = await browser.newPage();
  p.setDefaultTimeout(5000);
  await p.goto("http://127.0.0.1:5129/");
  await setup(p);
  await p.click("[data-a=Pay]");
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw Error("denied");
    };
  });
  await p.click("[data-a=camera]");
  await p.getByText(/Camera unavailable/).waitFor();
  const code = await qr.toDataURL("upi://pay?pa=test@upi");
  await p.evaluate(async (code) => {
    const img = new Image();
    img.src = URL.createObjectURL(
      new Blob(
        [Uint8Array.from(atob(code.split(",")[1]), (c) => c.charCodeAt(0))],
        { type: "image/png" },
      ),
    );
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 450;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(12);
      window.track = stream.getVideoTracks()[0];
      setTimeout(() => ctx.drawImage(img, 0, 0, 450, 450), 200);
      return stream;
    };
  }, code);
  await p.click("[data-a=camera]");
  await p.waitForSelector(".danger");
  assert.equal(await p.evaluate(() => window.track.readyState), "ended");
  await p.click("[data-a=close]");
  await p.fill("[name=raw]", "sample@bank");
  await p.click("#recipient button");
  await p.fill("[name=amount]", "10");
  await p.click('#details [value="Food"]');
  await p.click("#details button");
  await p.getByText("Copy UPI ID").waitFor();
});
test("mock native intent failure leaves balance unchanged", async (t) => {
  const server = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5130 },
  });
  t.after(() => server.kill());
  await once(server.stdout, "data");
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => browser.close());
  const p = await browser.newPage();
  p.setDefaultTimeout(4000);
  await p.addInitScript(() => {
    window.androidBridge = {};
    window.Capacitor = {
      PluginHeaders: [
        { name: "Upi", methods: [{ name: "open", rtype: "promise" }] },
      ],
      nativePromise: async (plugin, method, data) => {
        window.called = [plugin, method, data];
        throw Error("no app");
      },
    };
  });
  await p.goto("http://127.0.0.1:5130/");
  await setup(p);
  await p.click("[data-a=Pay]");
  await p.fill("[name=raw]", "sample@bank");
  await p.click("#recipient button");
  await p.fill("[name=amount]", "10");
  await p.click('#details [value="Food"]');
  await p.click("#details button");
  await p.check("[name=accept]");
  await p.check("[name=override]");
  await p.click("#consent button");
  await p.getByText(/Could not open/).waitFor();
  assert.deepEqual(await p.evaluate(() => window.called), [
    "Upi",
    "open",
    { uri: "upi://pay?pa=sample%40bank&pn=sample%40bank&am=10.00&cu=INR" },
  ]);
  assert.equal(await p.textContent("h1"), "₹0.00");
});
test("torch starts camera, toggles off and falls back to native grayscale merchant QR", async (t) => {
  const server = spawn(process.execPath, ["scripts/review-server.js"], {
    env: { ...process.env, PORT: 5168 },
  });
  t.after(() => server.kill());
  await once(server.stdout, "data");
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 360, height: 790 } });
  p.setDefaultTimeout(6000);
  await p.goto("http://127.0.0.1:5168/");
  await setup(p);
  await p.click("[data-a=Pay]");
  const code = await qr.toDataURL(
    "upi://pay?pa=test@upi&pn=Test&source=print&paytmqr=TEST123&qrType=static&cu=INR&cu=INR",
  );
  await p.evaluate(async (data) => {
    const image = new Image();
    image.src = URL.createObjectURL(
      new Blob(
        [Uint8Array.from(atob(data.split(",")[1]), (c) => c.charCodeAt(0))],
        { type: "image/png" },
      ),
    );
    await image.decode();
    const el = document.createElement("canvas");
    el.width = el.height = 340;
    const ctx = el.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, 340, 340);
    const pixels = ctx.getImageData(0, 0, 340, 340).data;
    let raw = "";
    for (let i = 0; i < pixels.length; i += 4)
      raw += String.fromCharCode(pixels[i]);
    ctx.clearRect(0, 0, 340, 340);
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = el.captureStream(10),
        track = stream.getVideoTracks()[0];
      let state = false;
      track.applyConstraints = async (c) => {
        if (!window.unsupported) state = c.advanced[0].torch;
      };
      track.getSettings = () => ({ torch: state });
      setTimeout(() => ctx.fillRect(0, 0, 340, 340), 80);
      return stream;
    };
    window.FinLocal = {
      startLit() {
        window.started = true;
      },
      litFrame() {
        return window.started ? "340,340,90," + btoa(raw) : null;
      },
      stopLit() {
        window.stopped = true;
      },
    };
  }, code);
  const torch = p.locator("[data-a=torch]");
  await torch.click();
  await p.waitForSelector("[aria-pressed=true]");
  await torch.click();
  await p.waitForSelector("[aria-pressed=false]");
  await p.evaluate(() => (window.unsupported = true));
  await torch.click();
  await p.waitForSelector(".danger");
  assert.equal(await p.evaluate(() => window.stopped), true);
  assert.equal(await p.locator(".lit").count(), 0);
});
