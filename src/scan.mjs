import jsQR from "jsqr";
let serial = 0,
  stream;
export function stop() {
  serial++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}
function decode(source, w, h) {
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 1500 / Math.max(w, h));
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return jsQR(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data,
    canvas.width,
    canvas.height,
  )?.data;
}
export async function photo(file) {
  if (file.size > 12000000) throw Error("Choose an image smaller than 12 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    return decode(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}
export async function camera(video, done, fail) {
  stop();
  const id = serial;
  try {
    const media = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    if (id !== serial) return media.getTracks().forEach((t) => t.stop());
    stream = media;
    video.srcObject = media;
    await video.play();
    function tick() {
      if (id !== serial) return;
      try {
        const value =
          video.readyState >= 2 &&
          decode(video, video.videoWidth, video.videoHeight);
        if (value) {
          stop();
          done(value);
        } else setTimeout(tick, 220);
      } catch {
        stop();
        fail();
      }
    }
    tick();
  } catch {
    if (id === serial) {
      stop();
      fail();
    }
  }
}
