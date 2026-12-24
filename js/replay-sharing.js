(() => {
  "use strict";
  // Only the preview and the viewer built for the Worker have a same-origin API.
  const local = location.origin === "http://127.0.0.1:8787";
  const hosted = document.body.hasAttribute("data-hosted-replays");
  const api = local || hosted ? location.origin + "/api" : null;
  function loginError(hash) {
    const match = /^#signin-(failed|cancelled|authorization|busy|exchange|profile|session)(?:-(\d{3}))?$/.exec(hash);
    if (!match) return "";
    const messages = {
      failed: "Discord sign-in failed.",
      cancelled: "Discord sign-in was cancelled.",
      authorization: "Discord didn’t return authorization.",
      busy: "Discord is busy. Wait a minute before trying again.",
      exchange: "The viewer couldn’t complete authorization with Discord.",
      profile: "The viewer couldn’t retrieve your Discord profile.",
      session: "The viewer couldn’t start your session.",
    };
    return messages[match[1]] + (match[2] ? " (HTTP " + match[2] + ")" : "");
  }
  if (api && (location.hash === "#signed-in" || loginError(location.hash))) {
    const channel = new BroadcastChannel("codex-replay-login");
    channel.postMessage(location.hash);
    channel.close();
    history.replaceState(null, "", location.pathname);
    window.close();
  }
  const idPattern = /^[a-f0-9]{32}$/;
  const $ = (id) => document.getElementById(id);
  const dialog = $("sharing");
  const { maxBytes, storage, perMinute, perDay } = ReplayFormat;
  $("uploadPolicy").textContent = size(maxBytes) + " per saved copy · " + size(storage) +
    " per account. Public and unlisted uploads share these limits. " +
    perMinute + " uploads per minute, " + perDay + " per 24 hours. No duration limit.";
  const notice = (msg) => { $("shareNotice").textContent = msg; };
  const date = (ms) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  function size(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return +(bytes / 1024).toFixed(2) + " KiB";
    return +(bytes / 1048576).toFixed(2) + " MiB";
  }
  const stamp = (ms) => String(Math.floor(ms / 60000)).padStart(2, "0") + ":" +
    ((ms % 60000) / 1000).toFixed(3).padStart(6, "0").replace(/\.000$/, "");
  function parseTime(text) {
    const m = /^(?:(\d{1,5}):)?(\d{1,7})(?:\.(\d{1,3}))?$/.exec(text.trim());
    if (!m || (m[1] && Number(m[2]) >= 60)) return NaN;
    return (Number(m[1] || 0) * 60 + Number(m[2])) * 1000 + Number((m[3] || "").padEnd(3, "0"));
  }
  function address(id, at = 0, base = location.href) {
    const url = new URL(base);
    url.search = "";
    url.hash = "replay=" + id + (at > 0 ? "&t=" + at / 1000 : "");
    return url.href;
  }
  function target() {
    const params = new URLSearchParams(location.hash.slice(1));
    if (!params.has("replay")) return null;
    const id = params.get("replay"), seconds = params.get("t") || "0";
    const ms = /^\d{1,7}(\.\d{1,3})?$/.test(seconds) ? Math.round(Number(seconds) * 1000) : 0;
    return { id, at: ms };
  }
  function clearTarget() {
    if (target()) history.replaceState(null, "", location.pathname + location.search);
  }

  const unavailable = "This link expired, was deleted, or is unavailable.";
  async function request(path, opts) {
    if (!api) throw new Error("Sharing is unavailable on this copy of the viewer.");
    let response;
    try {
      response = await fetch(api + path, { ...opts, cache: "no-store", credentials: "same-origin",
        redirect: "error", referrerPolicy: "same-origin", signal: AbortSignal.timeout(20000) });
    } catch {
      throw new Error("Could not reach the sharing service. Please try again.");
    }
    if (response.status === 401) throw new Error("Your session changed. Close this panel and sign in again.");
    if ([409, 413, 429].includes(response.status)) {
      const { limit, retryAt } = await response.json().catch(() => ({}));
      if (limit === "storage") throw new Error("This would exceed " + size(storage) + ". Shorten the clip or delete a replay in My replays.");
      if (limit === "day") throw new Error(perDay + " uploads in 24 hours. Try again after " + date(retryAt) + ".");
      if (limit === "minute") throw new Error(perMinute + " uploads in one minute. Try again in " + response.headers.get("Retry-After") + " seconds.");
      if (response.status === 413) throw new Error("Shorten the clip or leave out inventory.");
      if (response.status === 429) throw new Error("Too many requests. Please wait a minute.");
      throw new Error("Your uploads changed. Try again.");
    }
    if (response.status === 404 || response.status === 410) {
      throw new Error(unavailable);
    }
    if (response.status === 403) throw new Error("This browser does not have permission for that action.");
    if (!response.ok) throw new Error("Could not process that replay. Please try again.");
    return response;
  }
  async function read(link, catalog) {
    if (!idPattern.test(link.id)) throw new Error(unavailable);
    const res = await request("/replays/" + link.id);
    const expires = Number(res.headers.get("X-Replay-Expires"));
    const raw = await res.text();
    if (!Number.isSafeInteger(expires) || expires < 0 || !res.headers.has("X-Replay-Expires") || raw.length > ReplayFormat.maxBytes) throw new Error(unavailable);
    const result = ReplayCopy.unpack(JSON.parse(raw), catalog);
    result.link = { id: link.id, expires, title: decodeURIComponent(res.headers.get("X-Replay-Title") || ""), at: Math.min(link.at, result.duration) };
    return result;
  }

  let source, catalog, point, editing, active, busy = false;
  let session, resume, modifying, page, searchTimer, version = 0;
  let sizeTimer, prepared;
  function resetEstimate() {
    clearTimeout(sizeTimer);
    prepared = null;
    $("uploadHint").hidden = true;
    $("uploadSize").title = "";
    $("uploadSize").textContent = "";
  }
  function show(section, title) {
    ++version;
    resetEstimate();
    clearTimeout(searchTimer);
    for (const id of ["signInPanel", "shareSetup", "shareResult", "library"]) $(id).hidden = id !== section;
    $("sharingTitle").textContent = title;
    $("manageShares").hidden = section === "signInPanel" || (section === "library" && $("findReplay").hidden);
    $("browseLibrary").hidden = section === "library" && !$("findReplay").hidden;
    dialog.classList.toggle("isLibrary", section === "library");
    notice("");
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function accountAction(method, headers = {}) {
    return { method, headers: { ...headers, "X-Replay-Session": session?.key || "" } };
  }
  async function signedIn(next) {
    resume = next;
    show("signInPanel", "Replay account");
    $("demoLogin").hidden = $("discordLogin").hidden = $("accountPrivacy").hidden = true;
    notice("Checking account…");
    const check = version;
    try {
      const state = await (await request("/account")).json();
      if (version !== check) return;
      session = state.user;
      if (session) return next();
      $("demoLogin").hidden = !state.demo;
      $("discordLogin").hidden = $("accountPrivacy").hidden = !state.discord;
      notice(state.discord || state.demo ? "" : "Sign-in hasn’t been configured.");
    } catch (err) {
      if (version === check) notice(err.message);
    }
  }
  async function demoLogin(name) {
    lock(true);
    try {
      await request("/auth/demo?as=" + name, { method: "POST" });
      await signedIn(resume);
    } catch (err) {
      notice(err.message);
    } finally { lock(false); }
  }
  $("demoRanger").onclick = () => demoLogin("Ranger");
  $("demoMage").onclick = () => demoLogin("Mage");
  $("discordLogin").onclick = () => {
    window.open(api + "/auth/discord", "_blank", "popup,noopener,width=540,height=760");
    notice("Finish signing in in the Discord window. Allow pop-ups if it didn’t open.");
  };
  if (api) {
    const channel = new BroadcastChannel("codex-replay-login");
    channel.onmessage = e => {
      if (!dialog.open || $("signInPanel").hidden) return;
      if (e.data === "#signed-in") return signedIn(resume);
      const error = loginError(e.data);
      if (error) notice(error);
    };
  }
  function lock(on) {
    busy = on;
    for (const el of dialog.querySelectorAll("button, input, select")) el.inert = on;
    dialog.setAttribute("aria-busy", String(on));
  }
  function bounds() {
    return editing ? [parseTime($("clipStart").value), parseTime($("clipEnd").value)] : [0, source.duration];
  }
  function estimate(from, to, ok) {
    resetEstimate();
    $("createShare").disabled = true;
    const output = $("uploadSize");
    function display(bytes) {
      output.textContent = size(bytes) + " / " + size(ReplayFormat.maxBytes);
      output.title = bytes.toLocaleString() + " bytes in the shared copy";
    }
    function warn(message) {
      $("uploadHint").textContent = message;
      $("uploadHint").hidden = false;
      if (!output.title) output.textContent = "—";
    }
    if (!ok) return warn("Choose a start before the end, between 00:00 and " + stamp(source.duration) + ".");
    // Don't repeatedly rebuild a busy scene while the user drags a handle.
    output.textContent = "Calculating…";
    sizeTimer = setTimeout(() => {
      try {
        prepared = ReplayCopy.serialize(source, catalog, { from, to, gear: $("withGear").checked,
          bag: $("withBag").checked, combat: $("withCombat").checked });
        display(prepared.length);
        $("createShare").disabled = false;
      } catch (err) {
        if (err.bytes) display(err.bytes);
        warn(err.message);
        if (err.overLimit) output.textContent = "> " + size(maxBytes);
      }
    }, 90);
  }
  function updateBounds() {
    const [from, to] = bounds();
    const ok = from >= 0 && to <= source.duration && from < to;
    notice("");
    estimate(from, to, ok);
    $("clipLength").textContent = ok ? stamp(to - from) : "Check times";
    if (ok) {
      $("cutIn").value = from;
      $("cutOut").value = to;
      $("selectedRange").style.left = from * 100 / source.duration + "%";
      $("selectedRange").style.right = (source.duration - to) * 100 / source.duration + "%";
    }
    const usePoint = ok && point > from && point <= to;
    $("atMoment").disabled = !usePoint;
    $("atMoment").closest("label").hidden = !usePoint;
    $("momentTime").textContent = stamp(point);
    $("atMoment").closest("label").title = editing ? "The watch link is timed relative to the start of this clip." : "";
  }
  function mode(clip) {
    editing = clip;
    $("shareFull").setAttribute("aria-pressed", String(!clip));
    $("shareClip").setAttribute("aria-pressed", String(clip));
    $("clipEditor").hidden = !clip;
    updateBounds();
  }
  function open(run, at, data, comparing, range) {
    source = run;
    catalog = data;
    point = Math.floor(at);
    if (run.link) return result(run.link, point, point > 0);
    signedIn(() => {
      setup();
      prepare(run, comparing, range);
    });
  }
  function prepare(run, comparing, range) {
    $("primaryOnly").hidden = !comparing;
    $("uploadLimits").open = false;
    $("atMoment").checked = true;

    $("withCombat").checked = true;
    $("withGear").checked = $("withBag").checked = false;
    $("cutIn").max = $("cutOut").max = run.duration;
    $("clipStart").value = stamp(range?.from ?? Math.max(0, point - 10000));
    $("clipEnd").value = stamp(range?.to ?? Math.min(run.duration, point + 10000));
    mode(!!range);
  }
  function setup(item = null) {
    modifying = item;
    show("shareSetup", item ? "Edit visibility" : "Share replay");
    $("uploadOptions").hidden = !!item;
    $("shareDays").value = "7";
    $("replayTitle").value = item?.title || "";
    $("showCredit").checked = !!item?.credit;
    $("publishingAs").textContent = "Signed in as " + session.name;
    $("createShare").disabled = false;
    visibility(!!item && !item.expires);
  }
  function visibility(listed) {
    $("publicOptions").hidden = !listed;
    $("unlistedOptions").hidden = listed;
    $("publicMode").setAttribute("aria-pressed", String(listed));
    $("unlistedMode").setAttribute("aria-pressed", String(!listed));
    $("createShare").textContent = modifying ? "Save changes" : listed ? "Publish to Browse" : "Create unlisted link";
    $("changeNote").hidden = !modifying;
    $("changeNote").textContent = listed ? "The existing link will keep working."
      : "The link stays the same. Expiration restarts now. Delete the replay to disable the link.";
    notice("");
  }
  function refreshAddress() {
    const url = address(active.id, $("linkAt").checked ? active.at : 0, window.RogueCodexUtils.replayShareBase());
    $("shareAddress").value = $("watchShare").href = url;
    notice("");
  }
  function result(link, at, checked) {
    active = { id: link.id, at };
    show("shareResult", link.expires ? "Unlisted link" : "Public replay");
    $("shareSummary").textContent = link.expires ? "Watch until " + date(link.expires) + "."
      : link.title + " · Listed in Browse · No expiration";
    $("linkTime").textContent = stamp(at);
    $("linkAt").closest("label").hidden = !at;
    $("linkAt").checked = checked && at > 0;
    refreshAddress();
    $("ownerDelete").replaceChildren();
  }
  async function publish() {
    if (busy || (!modifying && (!source || source.link || !prepared)) || $("createShare").disabled) return;
    const headers = {};
    if ($("publicOptions").hidden) {
      headers["X-Replay-Days"] = $("shareDays").value;
    } else {
      const title = $("replayTitle").value.trim();
      if (!title || /[\p{Cc}\p{Cf}\p{Cs}<>]/u.test(title)) {
        $("replayTitle").focus();
        return notice("Enter a public title without angle brackets or hidden characters.");
      }
      headers["X-Replay-Visibility"] = "public";
      headers["X-Replay-Title"] = encodeURIComponent(title);
      if ($("showCredit").checked) headers["X-Replay-Credit"] = "1";
    }
    lock(true);
    try {
      if (modifying) {
        await request("/replays/" + modifying.id, accountAction("PATCH", headers));
        if (target()?.id === modifying.id) window.ReplaySharing.reload();
        else await historyList();
        return;
      }
      notice("Uploading copy…");
      const [from, to] = bounds();
      const at = point > from && point <= to ? point - from : 0;
      const startHere = at && $("atMoment").checked;
      headers["Content-Type"] = "application/json";
      headers["X-Replay-At"] = String(startHere ? at : 0);
      const res = await request("/replays", { ...accountAction("POST", headers), body: prepared });
      const link = await res.json();
      if (!idPattern.test(link.id) || !Number.isSafeInteger(link.expires)) throw new Error("Invalid replay link.");
      result(link, at, startHere);
      $("ownerDelete").append(deleteButton(link));
    } catch (err) {
      notice(err.message);
    } finally {
      lock(false);
      if (!$("shareResult").hidden) $("copyAddress").focus();
    }
  }
  function node(tag, text) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    return el;
  }
  function button(text, click) {
    const el = node("button", text);
    el.onclick = click;
    return el;
  }
  async function signOut(remove = false) {
    lock(true);
    try {
      await request(remove ? "/account" : "/logout", accountAction(remove ? "DELETE" : "POST"));
      session = null;
      dialog.close();
      if (remove && target()) $("close").click();
      $("status").textContent = remove ? "Codex replay account and uploads deleted." : "Signed out.";
    } catch (err) {
      notice(err.message);
    } finally { lock(false); }
  }
  function deleteButton(item) {
    const box = node("span");
    const label = item ? "Delete" : "Delete replay account";
    const del = button(label, async () => {
      if (busy) return;
      if (cancel.hidden) {
        notice(item ? "Deleting stops new views. People may have already saved a copy."
          : "Delete your Codex replay account, all uploads and sessions? Your Discord account is unaffected.");
        del.textContent = item ? "Delete now" : "Delete account and uploads";
        cancel.hidden = false;
        return;
      }
      if (!item) return signOut(true);
      lock(true);
      try {
        await request("/replays/" + item.id, accountAction("DELETE"));
        if (target()?.id === item.id) $("close").click();
        await historyList();
        notice("Replay deleted.");
      } catch (err) {
        notice(err.message);
      } finally { lock(false); }
    });
    del.className = "deleteShare";
    const cancel = button("Keep", () => {
      cancel.hidden = true;
      del.textContent = label;
      notice("");
    });
    cancel.hidden = true;
    box.append(del, cancel);
    return box;
  }
  function row(item, mine) {
    const entry = node("div"), info = node("div");
    const kind = item.clip ? "Clip" : "Replay";
    const watch = node("a", (item.title || "Unlisted " + kind.toLowerCase()) + " ↗");
    watch.href = address(item.id, item.start);
    watch.target = "_blank";
    watch.rel = "noopener noreferrer";
    const details = [stamp(item.duration)];
    if (item.title) details.unshift(kind);
    if (item.expires) details.push("Expires " + date(item.expires));
    else {
      if (mine) details.push("Public");
      else if (item.author) details.push(item.author);
      details.push(new Date(item.created).toLocaleDateString());
    }
    if (mine) details.push(size(item.bytes));
    info.append(watch, node("small", details.join(" · ")));
    if (mine) {
      entry.append(info, button("Link", () => result(item, item.start, !!item.start)),
        button("Edit", () => setup(item)), deleteButton(item));
    } else {
      if (item.avatar) {
        const image = node("img");
        image.alt = "";
        image.onerror = () => image.remove();
        image.src = api + "/replays/" + item.id + "/avatar";
        entry.append(image);
      }
      entry.append(info);
      const play = node("a", "Watch");
      play.className = "watchPublic";
      play.href = watch.href;
      if (!$("switcher").hidden) {
        play.target = "_blank";
        play.rel = watch.rel;
        play.textContent = "Watch ↗";
      }
      entry.append(play);
    }
    return entry;
  }
  async function list(mine) {
    const check = ++version;
    const box = $("shareHistory");
    $("pageControls").hidden = true;
    box.textContent = "Loading…";
    notice("");
    try {
      const query = new URLSearchParams({ page, q: $("findReplay").value });
      const res = mine ? await request("/replays/mine?page=" + page, accountAction("GET")) : await request("/replays/public?" + query);
      const { items, count, used, storage, more } = await res.json();
      if (version !== check) return;
      box.replaceChildren(...items.map(item => row(item, mine)));
      if (!items.length) box.textContent = mine ? "No active uploads. Open a replay and choose Share."
        : $("findReplay").value ? "No matching replays." : "No public replays yet. Try the sample, then choose Share → Public.";
      if (mine) {
        $("accountName").textContent = session.name + " · " + count + (count === 1 ? " replay" : " replays") +
          " · " + size(used) + " / " + size(storage);
        $("accountControls").replaceChildren(deleteButton(null));
      }
      $("pageControls").hidden = !page && !more;
      $("previousPage").disabled = !page;
      $("nextPage").disabled = !more;
      $("pageNumber").textContent = "Page " + (page + 1);
    } catch (err) {
      if (check === version) box.textContent = err.message;
    }
  }
  function library(mine) {
    page = 0;
    $("findReplay").value = "";
    $("findReplay").hidden = mine;
    $("reportPublic").hidden = mine || !hosted;
    $("accountBar").hidden = $("accountControls").hidden = !mine;
    $("accountControls").replaceChildren();
    $("accountName").textContent = mine ? session.name : "";
    show("library", mine ? "My replays" : "Public replays");
    return list(mine);
  }
  function historyList() { return signedIn(() => library(true)); }
  function browse() { return library(false); }
  $("findReplay").oninput = () => {
    ++version;
    clearTimeout(searchTimer);
    page = 0;
    searchTimer = setTimeout(() => list(false), 200);
  };
  $("previousPage").onclick = () => { page--; list($("findReplay").hidden); };
  $("nextPage").onclick = () => { page++; list($("findReplay").hidden); };
  $("logOut").onclick = () => signOut();
  $("publicMode").onclick = () => visibility(true);
  $("unlistedMode").onclick = () => visibility(false);
  $("browseLibrary").onclick = browse;
  $("copyAddress").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("shareAddress").value);
      notice("Link copied.");
    } catch {
      $("shareAddress").select();
      notice("Select Copy to copy the highlighted link.");
    }
  };
  $("clipStart").oninput = $("clipEnd").oninput = updateBounds;
  for (const id of ["withCombat", "withGear", "withBag"]) $(id).onchange = updateBounds;
  for (const edge of ["cutIn", "cutOut"]) {
    $(edge).oninput = () => {
      const low = edge === "cutIn";
      const v = low ? Math.min(+$(edge).value, +$("cutOut").value - 1)
        : Math.max(+$(edge).value, +$("cutIn").value + 1);
      $(low ? "clipStart" : "clipEnd").value = stamp(v);
      updateBounds();
    };
  }
  $("linkAt").onchange = refreshAddress;
  $("shareFull").onclick = () => mode(false);
  $("shareClip").onclick = () => mode(true);
  $("createShare").onclick = publish;
  $("dismissShare").onclick = () => dialog.close();
  dialog.oncancel = (event) => { if (busy) event.preventDefault(); };
  dialog.onclose = () => {
    ++version;
    resetEstimate();
    clearTimeout(searchTimer);
    source = catalog = active = session = resume = modifying = null;
    $("shareAddress").value = "";
    $("watchShare").removeAttribute("href");
    $("ownerDelete").replaceChildren();
    $("shareHistory").replaceChildren();
  };
  $("manageShares").onclick = historyList;
  if (api) {
    $("shareReplay").hidden = false;
    $("myShares").hidden = $("browseActive").hidden = $("browseReplays").hidden = false;
  }
  window.ReplaySharing = { open, target, clearTarget, read, historyList, browse, parseTime };
})();
