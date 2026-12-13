import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const files = [
  "NOTICE.txt",
  "app.js",
  "font.woff2",
  "icon-192.png",
  "icon-512.png",
  "index.html",
  "logo.svg",
  "manifest.webmanifest",
  "reader.wasm",
  "style.css",
  "sw.js",
];
assert.deepEqual(fs.readdirSync("www").sort(), files);
const read = (name) => fs.readFileSync("www/" + name);
const sw = read("sw.js").toString();
const paths = JSON.parse(sw.match(/paths=(\[.*?\]);/)[1]);
assert.deepEqual(
  [...paths].sort(),
  files.filter((p) => p !== "sw.js"),
);
const hash = createHash("sha256");
for (const path of paths) {
  const bytes = read(path);
  assert(bytes.length > 0);
  hash.update(bytes);
}
assert(
  sw.includes('key="fn-' + hash.digest("hex").slice(0, 16) + '"'),
  "Rebuild the web bundle",
);
assert(WebAssembly.validate(read("reader.wasm")));
for (const icon of JSON.parse(read("manifest.webmanifest")).icons) {
  assert(files.includes(icon.src));
  if (icon.type === "image/png") {
    const image = read(icon.src);
    assert.equal(
      image.readUInt32BE(16) + "x" + image.readUInt32BE(20),
      icon.sizes,
    );
  }
}
console.log("Verified static files, QR decoder, offline cache and icons.");
