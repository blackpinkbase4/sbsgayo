const servers = [
  {
    id: 1,
    name: "Server 1",
    type: "hls",
    url: "https://media.jibs.co.kr/stream/1_2000_152326/index.m3u8"
  },
  {
    id: 2,
    name: "Server 2",
    type: "hls",
    url: "https://hugh.cdn.rumble.cloud/live/za4hy30t/live-hls/r10b-vvio/chunklist_i0.m3u8"
  },
  {
    id: 3,
    name: "Server 3",
    type: "json-hls",
    url: "https://raw.githubusercontent.com/kenpark76/kenpark76.github.io/main/koreatv.json"
  }
];

const replayVideos = [
  {
    id: 1,
    title: "KBS Gayo Replay 1",
    subtitle: "Event Replay",
    label: "GAYO REPLAY",
    thumbnailTitle: "REPLAY 01",
    duration: "WATCH",
    url: "https://ok.ru/videoembed/17154526939828?autoplay=1"
  },
  {
    id: 2,
    title: "KBS Gayo Replay 2",
    subtitle: "Event Replay",
    label: "GAYO REPLAY",
    thumbnailTitle: "REPLAY 02",
    duration: "WATCH",
    url: "https://ok.ru/videoembed/17154554792628?autoplay=1"
  },
  {
    id: 3,
    title: "KBS Gayo Replay 3",
    subtitle: "Event Replay",
    label: "GAYO REPLAY",
    thumbnailTitle: "REPLAY 03",
    duration: "WATCH",
    url: "https://ok.ru/videoembed/17154606041780?autoplay=1"
  }
];

const target = new Date("2026-12-24T16:30:00+09:00");

let hls = null;
let activeServer = null;
let playerGeneration = 0;
let targetReloaded = false;

const player = document.getElementById("streamPlayer");
const directVideo = document.getElementById("directVideo");
const playerLoading = document.getElementById("playerLoading");
const serverTitle = document.getElementById("serverTitle");
const serversEl = document.getElementById("servers");
const countdownEl = document.getElementById("countdown");
const statusText = document.getElementById("statusText");
const countdownCard = document.querySelector(".countdown-card");
const countdownLabel = document.querySelector(".countdown-label");
const countdownNote = document.getElementById("countdownNote");
const replayVideosGrid = document.getElementById("replayVideosGrid");

function destroyHls() {
  if (hls) {
    hls.destroy();
    hls = null;
  }
}

function showLoading() {
  playerLoading.classList.remove("hidden");
}

function hideLoading() {
  playerLoading.classList.add("hidden");
}

async function fetchLatestSbsUrl(jsonUrl) {
  try {
    const response = await fetch(jsonUrl);

    if (!response.ok) {
      throw new Error(`JSON request failed: ${response.status}`);
    }

    const data = await response.json();
    const urls = [];

    function scan(value) {
      if (!value) return;

      if (typeof value === "string") {
        if (/https?:\/\/[^\s"'<>]+?\.(m3u8|mpd)(\?[^\s"'<>]*)?/i.test(value)) {
          const matches = value.match(/https?:\/\/[^\s"'<>]+?\.(?:m3u8|mpd)(?:\?[^\s"'<>]*)?/ig);
          if (matches) urls.push(...matches);
        }
        return;
      }

      if (Array.isArray(value)) {
        value.forEach(scan);
        return;
      }

      if (typeof value === "object") {
        Object.values(value).forEach(scan);
      }
    }

    scan(data);

    const uniqueUrls = [...new Set(urls)];

    if (!uniqueUrls.length) {
      throw new Error("No HLS or DASH stream URL found in JSON.");
    }

    const sbsUrl = uniqueUrls.find(url => /sbs/i.test(url));

    return sbsUrl || uniqueUrls[0];
  } catch (error) {
    console.error("Could not fetch Server 3 stream URL:", error);
    throw error;
  }
}

function loadHlsStream(url, generation) {
  if (!window.Hls || !Hls.isSupported()) {
    directVideo.src = url;
    directVideo.load();

    directVideo.addEventListener("loadedmetadata", () => {
      if (generation === playerGeneration) {
        hideLoading();
      }
    }, { once: true });

    directVideo.play().catch(() => {});
    return;
  }

  hls = new Hls({
    maxBufferLength: 30,
    maxMaxBufferLength: 60,
    backBufferLength: 30,
    capLevelToPlayerSize: true
  });

  const currentHls = hls;

  currentHls.loadSource(url);
  currentHls.attachMedia(directVideo);

  currentHls.on(Hls.Events.MANIFEST_PARSED, () => {
    if (generation !== playerGeneration) return;

    directVideo.play().catch(() => {});
  });

  currentHls.on(Hls.Events.ERROR, (event, data) => {
    if (generation !== playerGeneration) return;

    if (data.fatal) {
      console.error("HLS stream error:", data.details);
      hideLoading();
    }
  });
}

async function selectServer(server, button) {
  const generation = ++playerGeneration;

  activeServer = server;
  serverTitle.textContent = server.name;

  showLoading();

  document.querySelectorAll(".server-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  button.classList.add("active");

  document.querySelectorAll(".replay-card").forEach(card => {
    card.classList.remove("active");
  });

  destroyHls();

  directVideo.pause();
  directVideo.removeAttribute("src");
  directVideo.load();
  directVideo.style.display = "none";

  player.style.display = "block";

  // EMBED SERVER
  if (server.type === "embed") {
    player.src = server.url;

    setTimeout(() => {
      if (generation === playerGeneration) {
        hideLoading();
      }
    }, 7000);

    return;
  }

  // HLS SERVERS
  player.src = "";
  player.style.display = "none";
  directVideo.style.display = "block";

  try {
    let streamUrl = server.url;

    if (server.type === "json-hls") {
      streamUrl = await fetchLatestSbsUrl(server.url);

      if (generation !== playerGeneration) return;
    }

    loadHlsStream(streamUrl, generation);
  } catch (error) {
    if (generation !== playerGeneration) return;

    console.error("Server loading failed:", error);
    hideLoading();
  }
}

// CREATE SERVER BUTTONS
servers.forEach((server, index) => {
  const button = document.createElement("button");

  button.className = "server-btn";
  button.type = "button";
  button.textContent = server.name;

  button.addEventListener("click", () => {
    selectServer(server, button);
  });

  serversEl.appendChild(button);

  if (index === 0) {
    button.classList.add("active");
  }
});

// REPLAY PLAYER
function selectReplay(replay, button) {
  const generation = ++playerGeneration;

  destroyHls();

  directVideo.pause();
  directVideo.removeAttribute("src");
  directVideo.load();
  directVideo.style.display = "none";

  player.style.display = "block";
  player.src = replay.url;

  showLoading();

  serverTitle.textContent = replay.title;

  document.querySelectorAll(".server-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  document.querySelectorAll(".replay-card").forEach(card => {
    card.classList.remove("active");
  });

  button.classList.add("active");

  setTimeout(() => {
    if (generation === playerGeneration) {
      hideLoading();
    }
  }, 7000);

  document.querySelector(".player-card").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// CREATE REPLAY CARDS
replayVideos.forEach(replay => {
  const button = document.createElement("button");

  button.type = "button";
  button.className = "replay-card";

  button.innerHTML = `
    <div class="replay-thumbnail">
      <span class="replay-thumbnail-label">${replay.label}</span>
      <span class="replay-thumbnail-title">${replay.thumbnailTitle}</span>
      <span class="replay-play">▶</span>
      <span class="replay-duration">${replay.duration}</span>
    </div>

    <div class="replay-info">
      <h3>${replay.title}</h3>
      <p>${replay.subtitle}</p>
    </div>
  `;

  button.addEventListener("click", () => {
    selectReplay(replay, button);
  });

  replayVideosGrid.appendChild(button);
});

// PLAYER EVENTS
player.addEventListener("load", () => {
  if (player.style.display !== "none") {
    hideLoading();
  }
});

directVideo.addEventListener("playing", () => {
  hideLoading();
});

directVideo.addEventListener("waiting", () => {
  showLoading();
});

directVideo.addEventListener("stalled", () => {
  showLoading();
});

// COUNTDOWN
function refreshPlayerAtStart() {
  if (targetReloaded) return;

  targetReloaded = true;

  const activeButton = document.querySelector(".server-btn.active");

  if (activeServer && activeButton) {
    selectServer(activeServer, activeButton);
  }
}

function updateCountdown() {
  const diff = target.getTime() - Date.now();

  if (diff <= 0) {
    countdownCard.style.display = "none";
    statusText.textContent = "LIVE";

    refreshPlayerAtStart();

    return;
  }

  countdownCard.classList.remove("is-live");
  countdownLabel.textContent = "EVENT STARTS IN";

  const total = Math.floor(diff / 1000);

  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  countdownEl.textContent =
    `${days}d ${String(hours).padStart(2, "0")}:` +
    `${String(mins).padStart(2, "0")}:` +
    `${String(secs).padStart(2, "0")}`;

  statusText.textContent = "COMING SOON";
}

updateCountdown();

setInterval(updateCountdown, 1000);

// INITIALIZE SERVER 1
const firstButton = document.querySelector(".server-btn");

if (firstButton) {
  selectServer(servers[0], firstButton);
}
