// Loopback-only preview, using the Worker's API with local storage outside the web root.
import { createServer } from "node:http";
import { mkdir, readFile, writeFile, unlink, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import worker, { cleanup } from "./worker.mjs";
import { openDatabase } from "./sqlite.mjs";

const root = await realpath(fileURLToPath(new URL("../../", import.meta.url)));
const port = 8787, host = "127.0.0.1";
const origin = "http://" + host + ":" + port;
const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET } = process.env;
const demo = !DISCORD_CLIENT_ID && !DISCORD_CLIENT_SECRET;
if (!demo && !/^[0-9]{17,20}$/.test(DISCORD_CLIENT_ID || ""))
  throw Error("Use the numeric Discord Application ID from General Information.");
const directory = resolve(process.env.LOCALAPPDATA || homedir(), "ProjectRogueCodex",
  demo ? "replay-demo" : "replay-discord");
await mkdir(directory, { recursive: true, mode: 0o700 });
const pathFor = (key) => resolve(directory, key.slice("shares/".length) + ".json");
const bucket = {
  async get(key) {
    try {
      return JSON.parse(await readFile(pathFor(key), "utf8"));
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
      return null;
    }
  },
  async put(key, body) {
    await writeFile(pathFor(key), JSON.stringify({ body }), { flag: "wx", mode: 0o600 });
  },
  async delete(key) {
    if (Array.isArray(key)) return Promise.all(key.map(id => this.delete(id)));
    await unlink(pathFor(key)).catch((err) => { if (err.code !== "ENOENT") throw err; });
  },
};
function limit(max) {
  let reset = 0, used;
  return { limit() {
    if (Date.now() >= reset) { used = 0; reset = Date.now() + 60000; }
    return { success: ++used <= max };
  } };
}
const env = {
  DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, LOCAL_DEMO: demo, LOCAL_PKCE: true,
  DB: openDatabase(resolve(directory, "accounts.sqlite")),
  REPLAYS: bucket, VIEWER_ORIGIN: origin, WRITES: limit(20), READS: limit(120) };
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".css": "text/css; charset=utf-8", ".png": "image/png",
  ".webp": "image/webp", ".jpg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
};
async function serve(req, res) {
  if (req.headers.host !== host + ":" + port) return res.writeHead(403).end();
  const url = new URL(req.url, origin);
  if (url.origin !== origin) return res.writeHead(403).end();
  if (url.pathname.startsWith("/api/")) {
    const headers = new Headers(req.headers);
    headers.delete("CF-Connecting-IP");
    const body = req.method === "POST" ? req : null;
    const response = await worker.fetch(new Request(url, { method: req.method, headers, body, duplex: "half" }), env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    return res.end(Buffer.from(await response.arrayBuffer()));
  }
  if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(405).end();
  const path = decodeURIComponent(url.pathname).slice(1) || "index.html";
  const type = path === "data/replay-terrain.bin" ? "application/octet-stream" : types[extname(path).toLowerCase()];
  if (!type || !/^(?:index\.html$|nav\.html$|(?:pages|js|css|images|data)\/)/.test(path) ||
      path.includes("\\") || path.includes(":") || path.split("/").some(s => s.startsWith(".")))
    return res.writeHead(404).end();
  const file = await realpath(resolve(root, path));
  if (!file.startsWith(root + sep) || dirname(file) === directory) return res.writeHead(404).end();
  const data = await readFile(file);
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(req.method === "HEAD" ? undefined : data);
}

await cleanup(env);
// Backfill the filtered body size for links made by earlier file-based previews.
const legacy = env.DB.prepare("SELECT id FROM replays WHERE payload IS NULL AND size_bytes IS NULL").bind().all();
for (const { id } of legacy.results) {
  const copy = await bucket.get("shares/" + id);
  if (copy) env.DB.prepare("UPDATE replays SET size_bytes=? WHERE id=?").bind(Buffer.byteLength(copy.body), id).run();
}
setInterval(() => cleanup(env).catch(() => console.error("Cleanup failed")), 60000).unref();
createServer((req, res) => serve(req, res).catch(err => {
  res.writeHead(err.code === "ENOENT" ? 404 : 400).end();
})).listen(port, host, () => console.log((demo ? "Demo accounts" : "Discord sign-in") + " · Local sharing preview at " + origin + "/pages/General/replays.html"));
