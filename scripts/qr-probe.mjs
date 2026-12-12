import qr from "qrcode";
import fs from "node:fs";
const raw =
  "upi://pay?pa=blocked%40finnexusdemo&pn=FinNexus%20Demo&mode=02&orgid=000000&cu=INR";
const data = await qr.toBuffer(raw, { width: 820, errorCorrectionLevel: "H" });
fs.writeFileSync(
  "personal/DeviceProbe.java",
  fs
    .readFileSync("tests/DeviceProbe.java", "utf8")
    .replace("TEST_QR_IMAGE", data.toString("base64")),
);
