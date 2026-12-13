const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "www");
const port = Number(process.env.PORT || 5173);

const types = {
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function resolveRequest(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split("?")[0]);
  const requested = cleanPath === "/" ? "/index.html" : cleanPath;
  const filePath = path.normalize(path.join(root, requested));

  if (!filePath.startsWith(root + path.sep)) {
    return null;
  }

  return filePath;
}

const server = http.createServer((req, res) => {
  let filePath;
  try {
    filePath = resolveRequest(req.url || "/");
  } catch {
    res.writeHead(400);
    return res.end();
  }

  if (!filePath) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, body) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    for (const { key, value } of require("../vercel.json").headers[0].headers)
      res.setHeader(key, value);
    res.writeHead(200, {
      "Content-Type": types[ext] || "application/octet-stream",
    });
    res.end(body);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`FinNexus review server running at http://localhost:${port}`);
});
