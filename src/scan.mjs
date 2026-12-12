import jsQR from "jsqr";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
prepareZXingModule({
  overrides: { locateFile: () => new URL("reader.wasm", location.href).href },
});
let serial = 0,
  stream,
  activeVideo,
  canvas;
export function stop() {
  serial++;
  if (nativeMode) window.FinLocal.stopLit();
  nativeMode = false;
  session = null;
  document.querySelector(".lit")?.remove();
  indicator(false);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  if (activeVideo) {
    activeVideo.srcObject = null;
    activeVideo.hidden = true;
  }
  activeVideo = null;
}
let session,
  nativeMode = false,
  torchOn = false;
function indicator(on) {
  torchOn = on;
  document
    .querySelector('[data-a="torch"]')
    ?.setAttribute("aria-pressed", String(on));
}
export async function light() {
  if (!session) throw Error("Start the camera first.");
  const { video, done, fail } = session;
  if (nativeMode) {
    stop();
    await camera(video, done, fail);
    return false;
  }
  const t = stream?.getVideoTracks()[0],
    id = serial;
  if (!t) throw Error("Camera is starting. Try again in a moment.");
  const wanted = !torchOn;
  try {
    await t.applyConstraints({ advanced: [{ torch: wanted }] });
    if (id !== serial) return;
    if (t.getSettings().torch === wanted) {
      indicator(wanted);
      return wanted;
    }
  } catch {}
  if (id !== serial) return;
  if (!wanted) {
    await camera(video, done, fail);
    return false;
  }
  if (!window.FinLocal?.startLit)
    throw Error(
      "Torch control unavailable. Try the rear camera or upload a QR.",
    );
  stop();
  const token = serial;
  activeVideo = video;
  session = { video, done, fail };
  video.hidden = false;
  nativeMode = true;
  const preview = document.createElement("canvas"),
    source = document.createElement("canvas");
  preview.className = "lit";
  video.after(preview);
  let last = Date.now();
  async function read() {
    if (token !== serial) return;
    try {
      const packet = window.FinLocal.litFrame();
      if (packet === "error" || Date.now() - last > 4500)
        throw Error("Torch unavailable. Restarting the camera.");
      if (packet) {
        last = Date.now();
        const [width, height, angle, data] = packet.split(","),
          w = +width,
          h = +height,
          a = +angle;
        const y = atob(data);
        source.width = w;
        source.height = h;
        const ctx = source.getContext("2d"),
          frame = ctx.createImageData(w, h);
        for (let i = 0, j = 0; i < y.length; i++, j += 4) {
          frame.data[j] =
            frame.data[j + 1] =
            frame.data[j + 2] =
              y.charCodeAt(i);
          frame.data[j + 3] = 255;
        }
        ctx.putImageData(frame, 0, 0);
        preview.width = a % 180 ? h : w;
        preview.height = a % 180 ? w : h;
        const p = preview.getContext("2d");
        p.translate(preview.width / 2, preview.height / 2);
        p.rotate((a * Math.PI) / 180);
        p.drawImage(source, -w / 2, -h / 2);
        if (!torchOn) indicator(true);
        const text = await decode(source, w, h, 1280, w / h);
        if (token !== serial) return;
        if (text) {
          stop();
          done(text);
          return;
        }
      }
      setTimeout(read, packet ? 50 : 90);
    } catch (e) {
      if (token !== serial) return;
      stop();
      if (e.message.includes("More than one")) {
        fail(e);
        return;
      }
      camera(video, done, fail);
      document.dispatchEvent(new Event("torchfailed"));
    }
  }
  setTimeout(() => {
    if (token === serial) {
      window.FinLocal.startLit();
      setTimeout(read, 160);
    }
  }, 340);
}
async function decode(source, w, h, limit, ratio) {
  if (!w || !h) return;
  const width = Math.min(w, h * ratio),
    height = Math.min(h, w / ratio);
  canvas ??= document.createElement("canvas");
  const scale = Math.min(1, limit / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(
    source,
    (w - width) / 2,
    (h - height) / 2,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let matches = [];
  try {
    matches = await readBarcodes(pixels, {
      formats: ["QRCode"],
      tryHarder: true,
      tryRotate: true,
      tryInvert: true,
      maxNumberOfSymbols: 2,
    });
  } catch {}
  if (matches.length > 1)
    throw Error("More than one QR detected. Show just one code.");
  return (
    matches[0]?.text ||
    jsQR(pixels.data, pixels.width, pixels.height, {
      inversionAttempts: "attemptBoth",
    })?.data
  );
}
export async function photo(file) {
  if (file.size > 16000000) throw Error("Choose an image smaller than 16 MB.");
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw Error("Cannot read this image. Try a screenshot in PNG or JPEG.");
  }
  try {
    for (const n of [2048, 1024, 640]) {
      const text = await decode(
        bitmap,
        bitmap.width,
        bitmap.height,
        n,
        bitmap.width / bitmap.height,
      );
      if (text) return text;
    }
    throw Error(
      "No QR found. Crop around the full code, leaving a white border.",
    );
  } finally {
    bitmap.close();
  }
}
export async function camera(video, done, fail) {
  stop();
  const id = serial;
  session = { video, done, fail };
  activeVideo = video;
  video.hidden = false;
  try {
    const media = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    if (id !== serial) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = media;
    video.srcObject = media;
    const t = media.getVideoTracks()[0];
    if (t?.getCapabilities?.().focusMode?.includes("continuous"))
      t.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(
        () => {},
      );
    await Promise.race([
      video.play(),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("Camera timed out")), 8000),
      ),
    ]);
    let i = 0;
    async function tick() {
      if (id !== serial) return;
      try {
        const value =
          video.readyState >= 2 &&
          (await decode(
            video,
            video.videoWidth,
            video.videoHeight,
            i++ % 3 ? 800 : 1280,
            i % 3 === 2
              ? video.videoWidth / video.videoHeight
              : video.clientWidth / video.clientHeight || 1,
          ));
        if (id !== serial) return;
        if (value) {
          stop();
          done(value);
        } else setTimeout(tick, 120);
      } catch (e) {
        if (id === serial) {
          stop();
          fail(e);
        }
      }
    }
    tick();
  } catch (e) {
    if (id === serial) {
      stop();
      fail(e);
    }
  }
}
