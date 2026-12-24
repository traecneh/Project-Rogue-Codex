// The preview and Worker use identical authorization, validation and SQL.
import "../../js/replay-format.js";
import { auth, account, clearSession, day, headers, reply, sql, token } from "./auth.mjs";

const { valid, maxBytes, storage, perMinute, perDay, flags } = globalThis.ReplayFormat;
const route = /^\/api\/replays\/([0-9a-f]{32})(\/avatar)?$/;
const minute = 60000;
const pageSize = 8;

async function purge(env) {
  if (!env.REPLAYS) return;
  const { results } = await sql(env, "SELECT id FROM removals LIMIT 50").all();
  if (!results.length) return;
  const ids = results.map(row => row.id);
  await env.REPLAYS.delete(ids.map(id => "shares/" + id));
  await sql(env, "DELETE FROM removals WHERE id IN (" + ids.map(() => "?").join(",") + ")", ...ids).run();
}

export async function cleanup(env, now = Date.now()) {
  await sql(env, "DELETE FROM sessions WHERE expires<=?", now).run();
  await sql(env, "DELETE FROM oauth WHERE expires<=?", now).run();
  await sql(env, "DELETE FROM replays WHERE (expires>0 AND expires<=?) OR (ready=0 AND created<=?)", now, now - day).run();
  await sql(env, "DELETE FROM deleted_uploads WHERE created<=?", now - day).run();
  await purge(env);
}

// Include pending reservations, and count deleted copies only for rate limits.
// Check storage and both rates in the INSERT so simultaneous requests can't race.
const usage = `
  SELECT * FROM (
    SELECT coalesce(sum(coalesce(size_bytes, ?)), 0) AS used
    FROM replays WHERE owner=? AND (expires=0 OR expires>?)
  ) CROSS JOIN (
    SELECT count(*) AS daily, min(created) AS firstDay,
      count(CASE WHEN created>? THEN 1 END) AS recent,
      min(CASE WHEN created>? THEN created END) AS firstMinute
    FROM (
      SELECT created FROM replays WHERE owner=? AND created>?
      UNION ALL
      SELECT created FROM deleted_uploads WHERE owner=? AND created>?
    )
  )`;

async function explainLimit(env, values, length, now) {
  const stats = await sql(env, usage, ...values).first();
  if (stats.used + length > storage) return reply(409, { limit: "storage" });
  const daily = stats.daily >= perDay;
  if (!daily && stats.recent < perMinute) return reply(409, { limit: "changed" });
  const retryAt = daily ? stats.firstDay + day : stats.firstMinute + minute;
  return reply(429, { limit: daily ? "day" : "minute", retryAt },
    { "Retry-After": String(Math.ceil((retryAt - now) / 1000)) });
}

// Store the validated numeric copy and ownership in a single D1 statement.
// The original disk preview uses a separate file and a pending slot.
async function upload(request, env, user, now, settings) {
  if (request.headers.get("Content-Type") !== "application/json" || request.headers.has("Content-Encoding"))
    return reply(415);
  const length = Number(request.headers.get("Content-Length"));
  if (!Number.isSafeInteger(length) || length < 1) return reply(411);
  if (length > maxBytes) return reply(413);
  let body, text;
  try {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength !== length) return reply(400);
    text = new TextDecoder().decode(bytes);
    if (text.length !== length || /[^0-9,\[\]]/.test(text)) return reply(400);
    body = JSON.parse(text);
    if (!valid(body)) return reply(400);
  } catch {
    return reply(400);
  }
  const start = Number(request.headers.get("X-Replay-At"));
  if (!Number.isSafeInteger(start) || start < 0 || start > body[1]) return reply(400);
  const id = token(), key = "shares/" + id;
  const { title, credit, expires } = settings;
  const values = [maxBytes, user.id, now, now - minute, now - minute, user.id, now - day, user.id, now - day];
  const added = await sql(env, "INSERT INTO replays(id,owner,title,credit,created,expires,duration,clip,start,payload,ready,size_bytes) " +
    "SELECT ?,?,?,?,?,?,?,?,?,?,?,? FROM (" + usage + ") WHERE used+?<=? AND recent<? AND daily<?",
    id, user.id, title, credit, now, expires, body[1], Number(Boolean(body[2] & flags.clip)), start,
    env.REPLAYS ? null : text, env.REPLAYS ? 0 : 1, length, ...values, length, storage, perMinute, perDay).run();
  if (!added.meta.changes) return explainLimit(env, values, length, now);
  if (!env.REPLAYS) return reply(201, { id, title, expires, start });
  try {
    await env.REPLAYS.put(key, text);
    const done = await sql(env, "UPDATE replays SET ready=1 WHERE id=?", id).run();
    if (!done.meta.changes) {
      await env.REPLAYS.delete(key);
      return reply(410);
    }
  } catch (err) {
    await sql(env, "DELETE FROM replays WHERE id=?", id).run();
    throw err;
  }
  return reply(201, { id, title, expires, start });
}

function visibility(req, now) {
  const mode = req.headers.get("X-Replay-Visibility") || "unlisted";
  const days = req.headers.get("X-Replay-Days");
  const credit = req.headers.get("X-Replay-Credit");
  if (mode === "unlisted" && ["1", "7", "30"].includes(days) && !credit)
    return { title: "", credit: 0, expires: now + Number(days) * day };
  if (mode !== "public" || days || (credit && credit !== "1")) return null;
  let title;
  try {
    title = decodeURIComponent(req.headers.get("X-Replay-Title") || "").normalize("NFC").trim();
  } catch { return null; }
  if (!title || title.length > 60 || /[\p{Cc}\p{Cf}<>]/u.test(title)) return null;
  return { title, credit: Number(credit === "1"), expires: 0 };
}

async function list(env, url, user, now) {
  const page = Number(url.searchParams.get("page") || 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > 100000) return reply(400);
  if (user) {
    const active = " FROM replays WHERE owner=? AND ready=1 AND (expires=0 OR expires>?)";
    const { count, used } = await sql(env, "SELECT count(*) AS count, coalesce(sum(size_bytes),0) AS used" +
      active, user.id, now).first();
    const { results } = await sql(env, "SELECT id,title,created,expires,duration,clip,start,credit,size_bytes AS bytes" +
      active + " ORDER BY created DESC,id LIMIT ? OFFSET ?", user.id, now, pageSize, page * pageSize).all();
    return reply(200, { items: results, count, used, storage, more: count > (page + 1) * pageSize });
  }
  const search = (url.searchParams.get("q") || "").trim().slice(0, 60);
  const { results } = await sql(env, "SELECT r.id,r.title,r.created,r.duration,r.clip,r.start," +
    "CASE WHEN r.credit=1 THEN a.name END AS author, (r.credit=1 AND a.avatar<>'') AS avatar " +
    "FROM replays r JOIN accounts a ON a.id=r.owner WHERE r.expires=0 AND r.ready=1 " +
    "AND instr(lower(r.title),lower(?))>0 ORDER BY r.created DESC,r.id LIMIT ? OFFSET ?",
    search, pageSize + 1, page * pageSize).all();
  return reply(200, { items: results.slice(0, pageSize), more: results.length > pageSize });
}

async function view(env, id, now, avatar) {
  if (avatar) {
    // Proxy only opted-in public avatars. Never send Discord IDs to viewers.
    const author = await sql(env, "SELECT a.id,a.avatar FROM accounts a JOIN replays r ON r.owner=a.id " +
      "WHERE r.id=? AND r.ready=1 AND r.expires=0 AND r.credit=1 AND a.avatar<>''", id).first();
    if (!author) return reply(404);
    const res = await (env.discordFetch || fetch)("https://cdn.discordapp.com/avatars/" +
      author.id + "/" + author.avatar + ".png?size=64", { redirect: "manual", signal: AbortSignal.timeout(5000) });
    if (!res.ok || res.headers.get("Content-Type") !== "image/png") return reply(404);
    return new Response(res.body, { headers: { ...headers, "Content-Type": "image/png" } });
  }
  const item = await sql(env, "SELECT title,expires,CASE WHEN expires=0 OR expires>? THEN payload END AS payload " +
    "FROM replays WHERE id=? AND ready=1", now, id).first();
  if (!item) return reply(404);
  if (item.expires && item.expires <= now) return reply(410);
  const body = item.payload ?? (await env.REPLAYS?.get("shares/" + id))?.body;
  if (!body) return reply(404);
  return new Response(body, { headers: { ...headers, "X-Replay-Expires": String(item.expires),
    "X-Replay-Title": encodeURIComponent(item.title) } });
}

export async function handle(request, env, now = Date.now()) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  const origin = request.headers.get("Origin");
  if (url.origin !== env.VIEWER_ORIGIN || ((origin || method !== "GET") && origin !== url.origin)) return reply(403);
  const limiter = method === "GET" && !path.startsWith("/api/auth/") ? env.READS : env.WRITES;
  if (!(await limiter.limit({ key: request.headers.get("CF-Connecting-IP") || "local" })).success) return reply(429);
  if (path.startsWith("/api/auth/") || path === "/api/logout" || (path === "/api/account" && method === "GET"))
    return auth(request, env, now, url);
  const match = route.exec(path);
  if (method === "GET" && path === "/api/replays/public") return list(env, url, null, now);
  if (method === "GET" && match) return view(env, match[1], now, match[2]);
  const user = await account(request, env, now);
  if (!user || request.headers.get("X-Replay-Session") !== user.key) return reply(401);
  if (path === "/api/account" && method === "DELETE") {
    await sql(env, "DELETE FROM accounts WHERE id=?", user.id).run();
    await purge(env);
    return reply(200, { deleted: true }, clearSession(env));
  }
  if (path === "/api/replays/mine" && method === "GET") return list(env, url, user, now);
  if (path === "/api/replays" && method === "POST") {
    const settings = visibility(request, now);
    return settings ? upload(request, env, user, now, settings) : reply(400);
  }
  if (!match || match[2]) return reply(404);
  const id = match[1];
  if (method === "DELETE") {
    const removed = await sql(env, "DELETE FROM replays WHERE id=? AND owner=?", id, user.id).run();
    if (!removed.meta.changes) return reply(404);
    await purge(env);
    return reply(200, { deleted: true });
  }
  if (method === "PATCH") {
    const settings = visibility(request, now);
    if (!settings) return reply(400);
    const { title, credit, expires } = settings;
    const changed = await sql(env, "UPDATE replays SET title=?,credit=?,expires=? WHERE id=? AND owner=? " +
      "AND ready=1 AND (expires=0 OR expires>?)", title, credit, expires, id, user.id, now).run();
    if (!changed.meta.changes) return reply(404);
    return reply(200, { id, title, expires });
  }
  return reply(405);
}

export default {
  async fetch(request, env) {
    try {
      // Static assets serve the viewer first. Keep other Codex pages on GitHub
      // Pages, including links from navigation, search and Build Planner imports.
      const { pathname, search, origin } = new URL(request.url);
      if (request.method === "GET" && origin === env.VIEWER_ORIGIN) {
        if (pathname === "/") return Response.redirect(origin + "/pages/General/replays.html", 302);
        if (pathname === "/index.html" || /^\/pages\/[\w-]+\/[\w-]+\.html$/.test(pathname))
          return Response.redirect("https://traecneh.github.io/Project-Rogue-Codex" + pathname + search, 302);
      }
      if (!pathname.startsWith("/api/")) return reply(404);
      return await handle(request, env);
    } catch {
      return reply(503);
    }
  },
  async scheduled(_event, env) { await cleanup(env); },
};
