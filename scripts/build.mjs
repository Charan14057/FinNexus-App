import { build } from "esbuild";
import fs from "node:fs";
import { createHash } from "node:crypto";
fs.cpSync("public", "www", { recursive: true });
fs.copyFileSync(
  "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm",
  "www/reader.wasm",
);
fs.copyFileSync(
  "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  "www/font.woff2",
);
await build({
  entryPoints: ["src/app.js"],
  outfile: "www/app.js",
  minify: true,
  bundle: true,
  target: "es2022",
});
const paths = [
  "reader.wasm",
  "manifest.webmanifest",
  "index.html",
  "app.js",
  "style.css",
  "logo.svg",
  "icon-192.png",
  "icon-512.png",
  "NOTICE.txt",
  "font.woff2",
];
const hash = createHash("sha256");
for (const p of paths) hash.update(fs.readFileSync("www/" + p));
fs.writeFileSync(
  "www/sw.js",
  'const key="fn-' +
    hash.digest("hex").slice(0, 16) +
    '",paths=' +
    JSON.stringify(paths) +
    ";\n" +
    fs.readFileSync("src/sw.js", "utf8"),
);
