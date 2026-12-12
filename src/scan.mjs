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
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  if (activeVideo) {
    activeVideo.srcObject = null;
    activeVideo.hidden = true;
  }
  activeVideo = null;
}
export async function light() {
  const t = stream?.getVideoTracks()[0];
  if (!t?.getCapabilities?.().torch)
    throw Error("Flash is unavailable on this camera.");
  const torch = !t.getSettings().torch;
  await t.applyConstraints({ advanced: [{ torch }] });
  return torch;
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
    await video.play();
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
