const $ = (id) => document.getElementById(id);

// --- Theme (shares the "theme" setting with the rest of the site) ---
$("theme").addEventListener("click", () => {
  const root = document.documentElement;
  const current =
    root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  root.dataset.theme = current === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("theme", root.dataset.theme);
  } catch {}
});

// The 404 page only needs the theme button
if ($("projects")) {
  // --- Age: rolls over on September 1 so the page doesn't publish a birthday ---
  const now = new Date();
  $("age").textContent = now.getFullYear() - 2007 - (now.getMonth() < 8 ? 1 : 0);

  // --- Pridebot stats. Always round down so "+" stays true ---
  const compact = (n) =>
    n >= 1e6 ? `${(Math.floor(n / 1e5) / 10).toFixed(1)}M+` : n.toLocaleString("en-US");

  const getJson = (url) =>
    fetch(url).then((res) => (res.ok ? res.json() : Promise.reject(new Error(`${url}: ${res.status}`))));

  getJson("https://api.pridebot.xyz/stats")
    .then((data) => {
      const stats = { servers: data.currentGuildCount, users: data.totalUserCount, uses: data.totalUsage };
      for (const [key, value] of Object.entries(stats)) {
        if (!(value > 0)) continue;
        document.querySelectorAll(`[data-stat="${key}"]`).forEach((el) => (el.textContent = compact(value)));
        document
          .querySelectorAll(`[data-floor="${key}"]`)
          .forEach((el) => (el.textContent = (Math.floor(value / 1000) * 1000).toLocaleString("en-US")));
      }
    })
    .catch((err) => console.warn("Pridebot stats unavailable:", err.message));

  // --- The server this page came from ---
  function refreshHomelab() {
    if (document.hidden) return;
    getJson("/api/homelab")
      .then(({ server, uptimeDays, servicesUp, servicesTotal }) => {
        $("row-services").hidden = !servicesTotal;
        $("services-text").textContent =
          servicesUp === servicesTotal ? `All ${servicesTotal} online` : `${servicesUp} of ${servicesTotal} online`;
        // The backup server's uptime isn't shown on the status page
        const days = `${uptimeDays} day${uptimeDays === 1 ? "" : "s"}`;
        $("served-by").textContent =
          server === "backup"
            ? "my backup server, because the main one is down"
            : `my main server${uptimeDays ? `, which has been running for ${days}` : ""}`;
      })
      .catch(() => ($("row-services").hidden = true));
  }
  refreshHomelab();
  setInterval(refreshHomelab, 30_000);

  // --- Discord status, project and song. Rows hide when there is nothing to show ---
  const BOT = "https://sbot1-api.sdriver1.dev";
  const STATUS = { online: "Online", idle: "Idle", dnd: "Do not disturb", offline: "Offline" };
  const HIDDEN_GAMES = ["Bongo Cat"]; // never shown under "Right now"

  function ago(date) {
    const midnight = (d) => new Date(d).setHours(0, 0, 0, 0);
    const days = Math.round((midnight(Date.now()) - midnight(date)) / 86_400_000);
    if (days <= 0) return "today";
    if (days === 1) return "yesterday";
    return days < 60 ? `${days} days ago` : `${Math.round(days / 30)} months ago`;
  }

  function showProject(project, coding) {
    $("row-project").hidden = !project;
    if (!project) return;
    const live = coding && Date.now() - new Date(project.at) < 3 * 3_600_000;
    $("project-key").textContent = live ? "Working on" : "Last worked on";
    $("project-text").textContent = live ? project.name : `${project.name}, ${ago(project.at)}`;
  }

  function showSong(song) {
    $("row-song").hidden = !song;
    if (!song) return;
    $("song-key").textContent = song.playing ? "Listening to" : "Last listened to";
    $("song-title").textContent = song.title;
    $("song-artist").textContent = (song.artist || "").replaceAll("; ", ", ");
  }

  async function refreshDiscord() {
    if (document.hidden) return;
    const orNull = (url) => getJson(url).catch(() => null);
    const [presence, rich, song, project] = await Promise.all([
      orNull(`${BOT}/status`),
      orNull(`${BOT}/rich-current`),
      orNull(`${BOT}/song`),
      orNull("/api/project"),
    ]);

    const status = STATUS[presence?.status];
    $("row-discord").hidden = !status;
    $("discord-text").textContent = status || "";
    $("discord-dot").dataset.s = presence?.status || "";

    const activities = rich?.activities || [];
    const isCoding = (a) => a.name === "Visual Studio Code" || a.name === "Code";
    const isHidden = (a) => HIDDEN_GAMES.includes(a.name);
    const game = activities.find((a) => a.type === 0 && a.name && !isCoding(a) && !isHidden(a));
    $("row-doing").hidden = !game;
    $("doing-text").textContent = game ? `Playing ${game.name}` : "";

    showProject(project, activities.some(isCoding));
    showSong(song);
  }
  refreshDiscord();
  setInterval(refreshDiscord, 30_000);

  // --- Failover demo: a sped-up version of what the watchdog script does ---
  const box = $("failover");
  const button = $("unplug");
  const text = $("failover-text");
  const mainState = box.querySelector("[data-main]");
  const standbyState = box.querySelector("[data-standby]");
  const intro = text.textContent;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function show(state, main, standby, message) {
    box.dataset.state = state;
    mainState.textContent = main;
    standbyState.textContent = standby;
    text.textContent = message;
  }

  button.hidden = false;
  button.addEventListener("click", async () => {
    button.disabled = true;
    if (box.dataset.state === "normal") {
      button.textContent = "Unplugged…";
      show("down", "Offline", "Checking every 30 seconds",
        "The backup can't reach the main server over Tailscale or Cloudflare. It waits three minutes, in case it's only a blip. (Sped up here.)");
      await wait(3500);
      show("failover", "Offline", "Serving traffic",
        "Three minutes are up. The backup has started its copies of this site, my status page and my Discord bot, and Cloudflare now sends visitors to it.");
      button.textContent = "Plug it back in";
    } else {
      button.textContent = "Plugged in…";
      show("returning", "Back online, waiting", "Serving traffic",
        "The main server is back. The backup waits two minutes to be sure, then stops its copies and sends the bot's new data back.");
      await wait(3500);
      show("normal", "Serving traffic", "Copying code and data every minute", intro);
      button.textContent = "Unplug the main server";
    }
    button.disabled = false;
  });

  // --- Extra projects ---
  const more = document.querySelector(".more");
  const label = more.querySelector("summary .btn");
  const closed = label.textContent;
  more.addEventListener("toggle", () => (label.textContent = more.open ? "Show fewer" : closed));
}
