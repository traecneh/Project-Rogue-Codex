// Discord OAuth credentials remain on the server. No Discord tokens are persisted.
export const day = 86400000;
export const token = () => crypto.randomUUID().replaceAll("-", "");
export const sql = (env, query, ...values) => env.DB.prepare(query).bind(...values);
export const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};
export const reply = (status, data = { status }, extra) =>
  Response.json(data, { status, headers: { ...headers, ...extra } });
const redirect = (url, cookie) => new Response(null, { status: 303,
  headers: { ...headers, Location: String(url), "Set-Cookie": cookie } });

async function digest(secret) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
function cookie(env, name, value, age) {
  return name + "=" + value + "; Path=/api; HttpOnly; SameSite=Lax; Max-Age=" + age +
    (env.VIEWER_ORIGIN.startsWith("https:") ? "; Secure" : "");
}
function readCookie(req, name) {
  const part = (req.headers.get("Cookie") || "").split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  const value = part?.slice(name.length + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : "";
}

const loopback = env => env.VIEWER_ORIGIN === "http://127.0.0.1:8787";
const discordHeaders = {
  "User-Agent": "DiscordBot (https://traecneh.github.io/Project-Rogue-Codex/, 1.0)",
  Accept: "application/json",
};
// Discord accepts S256 PKCE alone for the initial code exchange. We never
// refresh tokens. A hosted deployment has to opt in separately over HTTPS.
const discord = env => Boolean(env.DISCORD_CLIENT_ID &&
  (env.DISCORD_CLIENT_SECRET || (loopback(env) && env.LOCAL_PKCE === true) ||
    (env.VIEWER_ORIGIN.startsWith("https://") && env.DISCORD_PKCE_ONLY === true)));
const demo = env => env.LOCAL_DEMO === true && loopback(env) && !env.DISCORD_CLIENT_ID && !env.DISCORD_CLIENT_SECRET;
export async function account(req, env, now) {
  const sid = readCookie(req, "pr_session");
  if (!sid) return null;
  const user = await sql(env, "SELECT a.id,a.name,s.digest FROM sessions s JOIN accounts a ON s.owner=a.id " +
    "WHERE s.digest=? AND s.expires>?", await digest(sid), now).first();
  // A stale tab must never publish to a different signed-in account.
  if (user) user.key = await digest("account:" + user.digest);
  return user;
}

async function signIn(req, env, now, id, name, avatar = "") {
  const previous = readCookie(req, "pr_session");
  if (previous) await sql(env, "DELETE FROM sessions WHERE digest=?", await digest(previous)).run();
  await sql(env, "INSERT INTO accounts(id,name,avatar) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET " +
    "name=excluded.name,avatar=excluded.avatar", id, name, avatar).run();
  const sid = token() + token();
  await sql(env, "INSERT INTO sessions(digest,owner,expires) VALUES(?,?,?)", await digest(sid), id, now + 7 * day).run();
  return cookie(env, "pr_session", sid, 7 * 86400);
}

export async function auth(req, env, now, url) {
  const { pathname, searchParams } = url;
  if (pathname === "/api/account" && req.method === "GET") {
    const user = await account(req, env, now);
    return reply(200, { user: user && { name: user.name, key: user.key }, discord: discord(env), demo: demo(env) });
  }
  if (pathname === "/api/logout" && req.method === "POST") {
    const sid = readCookie(req, "pr_session");
    if (sid) await sql(env, "DELETE FROM sessions WHERE digest=?", await digest(sid)).run();
    return reply(200, { signedOut: true }, { "Set-Cookie": cookie(env, "pr_session", "", 0) });
  }
  if (pathname === "/api/auth/demo" && req.method === "POST" && demo(env)) {
    const slot = searchParams.get("as");
    if (!["Ranger", "Mage"].includes(slot)) return reply(400);
    return reply(200, { signedIn: true }, {
      "Set-Cookie": await signIn(req, env, now, "demo-" + slot, "Demo " + slot),
    });
  }
  if (!discord(env) || req.method !== "GET") return reply(404);
  const redirect_uri = env.VIEWER_ORIGIN + "/api/auth/callback";
  const client_id = env.DISCORD_CLIENT_ID;
  if (pathname === "/api/auth/discord") {
    if (req.headers.get("Sec-Fetch-Site") === "cross-site") return reply(403);
    const state = token(), nonce = token() + token(), verifier = token() + token();
    await sql(env, "INSERT INTO oauth(digest,verifier,expires) VALUES(?,?,?)",
      await digest(state + nonce), verifier, now + 600000).run();
    const authorize = new URL("https://discord.com/oauth2/authorize");
    authorize.search = new URLSearchParams({ response_type: "code", client_id, scope: "identify",
      redirect_uri, state, code_challenge: await digest(verifier), code_challenge_method: "S256" });
    return redirect(authorize, cookie(env, "pr_oauth", nonce, 600));
  }
  if (pathname !== "/api/auth/callback") return reply(404);
  const state = searchParams.get("state"), code = searchParams.get("code");
  const nonce = readCookie(req, "pr_oauth");
  if (!nonce || !/^[a-f0-9]{32}$/.test(state) ||
      (searchParams.has("iss") && searchParams.get("iss") !== "https://discord.com")) return reply(403);
  const entry = await sql(env, "DELETE FROM oauth WHERE digest=? AND expires>? RETURNING verifier",
    await digest(state + nonce), now).first();
  if (!entry) return reply(403);
  const viewer = env.VIEWER_ORIGIN + "/pages/General/replays.html#";
  // Only return a fixed stage or status. Never relay provider messages, codes or tokens.
  let stage = "authorization";
  const failed = reason => redirect(viewer + "signin-" + (reason || stage), cookie(env, "pr_oauth", "", 0));
  const rejected = status => failed(status === 429 ? "busy" : stage + "-" + status);
  if (searchParams.get("error") === "access_denied") return failed("cancelled");
  if (!code || code.length > 512 || searchParams.has("error")) return failed();
  const send = env.discordFetch || fetch;
  try {
    stage = "exchange";
    const body = new URLSearchParams({ grant_type: "authorization_code", code, client_id,
      redirect_uri, code_verifier: entry.verifier });
    if (env.DISCORD_CLIENT_SECRET) body.set("client_secret", env.DISCORD_CLIENT_SECRET);
    // This Worker's compatibility date supports manual redirects. Reject all
    // non-2xx responses below so credentials never follow a redirect.
    const tokens = await send("https://discord.com/api/oauth2/token", {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000),
      headers: { ...discordHeaders, "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!tokens.ok) return rejected(tokens.status);
    const { access_token } = await tokens.json();
    if (!access_token) return failed();
    stage = "profile";
    const profile = await send("https://discord.com/api/v10/users/@me", {
      headers: { ...discordHeaders, Authorization: "Bearer " + access_token }, redirect: "manual", signal: AbortSignal.timeout(10000),
    });
    if (!profile.ok) return rejected(profile.status);
    const { id, global_name, username, avatar } = await profile.json();
    const name = global_name || username;
    if (!/^\d{1,20}$/.test(id) || typeof name !== "string" || !name) return failed();
    stage = "session";
    const session = await signIn(req, env, now, id, name.slice(0, 80), /^(a_)?[a-f0-9]{32}$/.test(avatar) ? avatar : "");
    return redirect(viewer + "signed-in", session);
  } catch {
    return failed();
  }
}

export const clearSession = env => ({ "Set-Cookie": cookie(env, "pr_session", "", 0) });
