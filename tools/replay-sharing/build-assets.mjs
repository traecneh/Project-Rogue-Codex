// Build an isolated public directory. Copy only the viewer and its public
// dependencies. Never publish the working tree, tests, local data or secrets.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = join(root, "generated-output/replay-sharing-cloudflare/public");
const viewer = "pages/General/replays.html";
const source = readFileSync(join(root, viewer), "utf8");
if (!source.includes("<body data-local-replay>") || !source.includes("Local preview · This computer only"))
  throw Error("Replay viewer template changed. Check hosting markers.");
const files = new Set([
  viewer, "nav.html", "data/browser-release.json", "data/search-index.json",
  "data/replay-world.json", "data/replay-items.json", "data/replay-terrain.bin", "images/replay-tiles.png", "_headers",
]);
for (const match of source.matchAll(/(?:src|href)="((?:js|css)\/[\w-]+\.(?:js|css))[?"]/g)) files.add(match[1]);
const images = execFileSync("git", ["ls-files", "-z", "--", "images"], { cwd: root, encoding: "utf8" });
for (const image of images.split("\0")) if (/\.(png|ico|gif|webp)$/i.test(image)) files.add(image);
if (!files.has("js/replay-sharing.js") || !files.has("images/replay-map.png")) throw Error("Viewer assets missing.");

function rejectExtras(dir) {
  if (!lstatSync(dir).isDirectory()) throw Error("Expected an asset directory.");
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) rejectExtras(path);
    else if (!entry.isFile() || !files.has(relative(output, path).split(sep).join("/")))
      throw Error("Unexpected file in asset directory: " + path);
  }
}
if (existsSync(output)) rejectExtras(output);
for (const file of files) {
  const dest = join(output, file);
  mkdirSync(dirname(dest), { recursive: true });
  if (file === viewer) {
    writeFileSync(dest, source.replace("<body data-local-replay>", "<body data-local-replay data-hosted-replays>")
      .replace("Local preview · This computer only", "Project Rogue Codex"));
  } else if (file === "_headers") {
    writeFileSync(dest, "/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n");
  } else {
    const src = join(root, file);
    if (!lstatSync(src).isFile()) throw Error("Expected a regular file: " + file);
    copyFileSync(src, dest);
  }
}
console.log("Built " + files.size + " viewer files in " + relative(root, output));
