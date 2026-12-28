(() => {
  "use strict";
  const season = window.RogueCodexUtils.season;
  const gate = document.querySelector(".world-gate");
  const home = gate.classList.contains("gate-home");
  const stage = gate.closest(".gate-stage");
  const byId = (id) => document.getElementById(id);
  const clock = gate.querySelector(".gate-time");
  const numbers = clock.querySelectorAll("b");
  const finish = gate.querySelector(".gate-finish");
  const heading = gate.querySelector(".gate-eyebrow");
  const time = gate.querySelector("time");
  const play = gate.querySelector(".gate-play");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
  const preview = local && byId("preview-gate");
  const visitor = local && byId("preview-visitor");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const title = season.name || "Project Rogue";
  const launchDate = new Date(season.launch);
  const previewDuration = 11500; // Both entrances, then a few seconds together on the steps.
  let rehearsal = local && new URLSearchParams(location.search).get("preview") === "launch" ? Date.now() + 10000 : 0;
  let timer, scene, audio, previous, retired;

  function localTime() {
    time.dateTime = launchDate.toISOString();
    time.textContent = season.when();
    time.title = launchDate.toUTCString();
  }

  function tick() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = Date.now();
    const actual = season.state(now);
    if (rehearsal && now >= rehearsal + previewDuration) rehearsal = 0;
    if (!actual.left) {
      rehearsal = 0;
      const history = byId("january-2027");
      if (history) history.hidden = false;
    }
    gate.hidden = home && actual.retired;
    if (gate.hidden) return;
    const state = rehearsal ? season.state(season.launch + now - rehearsal) : actual;
    if (!scene) {
      scene = window.createWorldGate?.(gate.querySelector("canvas"), state, reduced);
      if (visitor && scene) {
        for (const name of scene.visitorNames) visitor.add(new Option(name, name));
        visitor.onchange = () => scene.previewVisitor(visitor.value);
        if (new URLSearchParams(location.search).get("preview") === "visitors" && actual.left > 17) {
          scene.previewVisitor("all");
        }
      }
    }
    const { left, digits, phase } = state;
    const phaseChanged = gate.dataset.phase !== phase;
    if (previous !== left || phaseChanged || retired !== actual.retired) {
      if (left <= 10 && previous === left + 1) strike(left);
      previous = left;
      retired = actual.retired;
      gate.dataset.phase = phase;
      clock.hidden = !left;
      finish.hidden = !!left;
      heading.textContent = rehearsal
        ? "Launch preview"
        : !left
          ? title
          : season.name
            ? season.name + " begins in"
            : "Next season begins in";
      if (left) {
        numbers.forEach((node, i) => {
          if (node.textContent !== digits[i]) node.textContent = digits[i];
        });
      } else {
        finish.textContent = actual.retired ? "January 2027 season" : "It’s launch time";
      }
      if (play) play.hidden = !!left;
      if (home && phaseChanged) {
        gate.href = left ? "pages/General/season.html" : "pages/General/play-the-game.html";
        gate.querySelector(".gate-link-label").textContent = left ? "Season details" : "Play the Game";
      }
      if (stage) {
        byId("gate-calendar").hidden = !actual.left;
        byId("gate-sound").hidden = !actual.left;
        if (preview) {
          preview.parentElement.hidden = !actual.left;
          visitor.disabled = !!rehearsal || actual.left <= 17;
          preview.hidden = !actual.left;
          preview.textContent = rehearsal ? "End preview" : "Preview final 10s";
          preview.setAttribute("aria-pressed", String(!!rehearsal));
        }
      }
    }
    scene?.update(state);
    if (visitor && scene && visitor.value !== scene.visitorMode) visitor.value = scene.visitorMode;
    // Resynchronize after throttling or sleep. The demo cannot replace the real launch.
    if (left) {
      const next = (((rehearsal || season.launch) - now - 1) % 1000) + 1;
      timer = setTimeout(tick, Math.min(next, season.launch - now) + 4);
    } else if (rehearsal) {
      timer = setTimeout(tick, Math.min(rehearsal + previewDuration, season.launch) - now);
    } else if (!actual.retired) {
      timer = setTimeout(tick, 60000);
    }
  }

  function strike(left) {
    if (!audio || audio.state !== "running") return;
    // Short impact with a falling pitch. No sound is initialized until requested.
    const at = audio.currentTime;
    const source = audio.createOscillator();
    const level = audio.createGain();
    source.frequency.setValueAtTime(left ? 410 : 196, at);
    source.frequency.exponentialRampToValueAtTime(left ? 104 : 48, at + (left ? 0.11 : 1.2));
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(0.12, at + 0.008);
    level.gain.exponentialRampToValueAtTime(0.0001, at + (left ? 0.32 : 2));
    source.connect(level).connect(audio.destination);
    source.start(at);
    source.stop(at + (left ? 0.35 : 2.1));
  }

  function controls() {
    const status = stage.querySelector(".gate-notice");
    const calendar = byId("gate-calendar");
    const screen = byId("gate-screen");
    const sound = byId("gate-sound");
    const url = new URL("pages/General/season.html", document.baseURI).href;
    const event = title + " season launch";
    let noticeTimer;
    function notify(message) {
      clearTimeout(noticeTimer);
      status.textContent = message;
      noticeTimer = setTimeout(() => {
        status.textContent = "";
      }, 2700);
    }
    async function copy(text, message) {
      try {
        await navigator.clipboard.writeText(text);
        notify(message);
      } catch {
        clearTimeout(noticeTimer);
        status.textContent = "Copy the selected text";
        const input = document.createElement("input");
        input.readOnly = true;
        input.value = text;
        input.setAttribute("aria-label", "Text to copy");
        input.addEventListener("blur", () => {
          status.textContent = "";
        });
        status.append(input);
        input.select();
      }
    }
    byId("gate-discord").onclick = () => {
      const stamp = Math.floor(season.launch / 1000);
      copy("<t:" + stamp + ":F> (<t:" + stamp + ":R>)", "Discord timestamp copied");
    };
    byId("gate-share").onclick = () => copy(url, "Countdown link copied");
    const iso = (date) => date.toISOString().replace(/[-:]/g, "").replace(".000", "");
    const start = iso(launchDate);
    const dates = start + "/" + iso(new Date(season.launch + 30 * 60000));
    const google = new URL("https://calendar.google.com/calendar/render");
    google.search = new URLSearchParams({ action: "TEMPLATE", text: event, dates, details: url });
    byId("gate-google").href = google.href;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Project Rogue Codex//Season//EN",
      "BEGIN:VEVENT",
      "UID:" + start + "@traecneh.github.io",
      "DTSTAMP:" + iso(new Date()),
      "DTSTART:" + start,
      "DURATION:PT30M",
      "SUMMARY:" + event,
      "URL:" + url,
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    byId("gate-ics").href = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#gate-calendar summary")) calendar.open = false;
    });
    sound.disabled = !window.AudioContext;
    sound.onclick = async () => {
      try {
        if (audio) {
          await audio.close();
          audio = null;
        } else {
          audio = new AudioContext();
          await audio.resume();
        }
        sound.setAttribute("aria-pressed", String(!!audio));
        notify(audio ? "Sound on for the final 10 seconds" : "Sound off");
      } catch {
        audio = null;
        sound.setAttribute("aria-pressed", "false");
        notify("Sound unavailable");
      }
    };
    function updateScreen() {
      const full = document.fullscreenElement === stage || stage.classList.contains("expanded");
      screen.setAttribute("aria-pressed", String(full));
      screen.title = full ? "Exit full screen" : "Full screen";
      screen.setAttribute("aria-label", screen.title);
    }
    screen.onclick = async () => {
      if (document.fullscreenElement === stage) await document.exitFullscreen();
      else if (stage.classList.contains("expanded")) stage.classList.remove("expanded");
      else {
        try {
          await stage.requestFullscreen();
        } catch {
          stage.classList.add("expanded");
        }
      }
      updateScreen();
    };
    document.addEventListener("fullscreenchange", updateScreen);
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (calendar.open) {
        calendar.open = false;
        calendar.querySelector("summary").focus();
      } else if (stage.classList.contains("expanded")) {
        stage.classList.remove("expanded");
        updateScreen();
      }
    });
    // Rehearsals never affect the sidebar, reminders, shared links or historical entry.
    if (preview) {
      preview.onclick = () => {
        rehearsal = rehearsal ? 0 : Date.now() + 10000;
        previous = undefined;
        tick();
      };
    } else {
      byId("preview-gate").parentElement.remove();
    }
  }

  if (stage) controls();
  localTime();
  tick();
  function refresh() {
    if (!document.hidden) localTime();
    tick();
  }
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
})();
