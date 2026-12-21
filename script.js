
const servers = [
  {
    id: 1,
    name: "Server 1",
    type: "auto-hls",
    url: "https://raw.githubusercontent.com/kenpark76/kenpark76.github.io/main/koreatv.json"
  },
  {
    id: 2,
    name: "Server 2",
    type: "hls",
    url: "https://video.twimg.com/amplify_video/2123254215200182272/pl/avc1/1920x1080/6eUPwdcrW6r3zS85.m3u8?tag=29&v=cfc"
  },
  {
    id: 3,
    name: "ARIRANG TV",
    type: "hls",
    url: "https://amdlive-ch04-ctnd-com.akamaized.net/arirang_4ch/smil:arirang_4ch.smil/playlist.m3u8"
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

const target = new Date("2026-12-24T00:00:00+05:30");

let targetReloaded = false;
let hls = null;
let activeHlsServer = null;
let recoveryAttempts = 0;
let stallTimer = null;
let tokenRefreshTimer = null;
let latestSbsUrl = null;
let recoveryInProgress = false;
let playerGeneration = 0;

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

function clearStallTimer() {
  if (stallTimer) {
    clearTimeout(stallTimer);
    stallTimer = null;
  }
}

async function fetchLatestSbsUrl() {
  try {
    const response = await fetch(
      servers[0].url + "?_=" + Date.now(),
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("GitHub playlist request failed: " + response.status);
    }

    const data = await response.json();
    const sbs = data.find(channel => channel.name === "SBS");

    if (!sbs || !sbs.uris || !sbs.uris[0]) {
      throw new Error("SBS stream URL not found in playlist");
    }

    latestSbsUrl = sbs.uris[0];
    return latestSbsUrl;
  } catch (error) {
    console.error("Unable to refresh SBS stream URL:", error);
    return latestSbsUrl;
  }
}

function showRecoveryFailure() {
  playerLoading.classList.add("hidden");
  console.error("HLS recovery limit reached. Try another server or reload the page.");
}

async function recoverHls(generation) {
  if (
    generation !== playerGeneration ||
    recoveryInProgress ||
    recoveryAttempts >= 4 ||
    !activeHlsServer ||
    (activeHlsServer.id !== 1 && activeHlsServer.type !== "hls")
  ) {
    if (recoveryAttempts >= 3) {
      showRecoveryFailure();
    }
    return;
  }

  recoveryInProgress = true;
  recoveryAttempts++;

  playerLoading.classList.remove("hidden");
  clearStallTimer();

  console.log("Attempting HLS recovery:", recoveryAttempts);

  try {
    let streamUrl = activeHlsServer.url;

    if (activeHlsServer.type === "auto-hls") {
      streamUrl = await fetchLatestSbsUrl();
    }

    if (generation !== playerGeneration) {
      recoveryInProgress = false;
      return;
    }

    if (!streamUrl) {
      throw new Error("No stream URL available for recovery");
    }

    if (hls) {
      hls.destroy();
      hls = null;
    }

    directVideo.pause();
    directVideo.removeAttribute("src");
    directVideo.load();

    if (window.Hls && Hls.isSupported()) {
      loadHlsStream(streamUrl, generation);
    } else if (
      directVideo.canPlayType("application/vnd.apple.mpegurl")
    ) {
      directVideo.src = streamUrl;
      directVideo.load();
      directVideo.play().catch(() => {});
    } else {
      throw new Error("HLS playback is not supported");
    }

    recoveryInProgress = false;

  } catch (error) {
    console.error("HLS recovery failed:", error);
    recoveryInProgress = false;

    if (recoveryAttempts < 3) {
      stallTimer = setTimeout(() => {
        recoverHls(generation);
      }, 8000);
    } else {
      showRecoveryFailure();
    }
  }
}

function loadHlsStream(streamUrl, generation) {
  if (generation !== playerGeneration) return;

  hls = new Hls({
    maxBufferLength: 35,
    maxMaxBufferLength: 90,
    maxBufferSize: 50 * 1000 * 1000,
    maxBufferHole: 0.5,
    backBufferLength: 30,

    startLevel: -1,
    capLevelToPlayerSize: true,
    lowLatencyMode: false,
    liveSyncDurationCount: 4,
    liveMaxLatencyDurationCount: 10,
    maxLiveSyncPlaybackRate: 1.05,

    fragLoadingTimeOut: 60000,
    manifestLoadingTimeOut: 60000,
    levelLoadingTimeOut: 60000,
    nudgeMaxRetry: 6
  });

  const currentHls = hls;

  currentHls.loadSource(streamUrl);
  currentHls.attachMedia(directVideo);

  currentHls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (event, data) => {
    console.info("HLS audio tracks detected:", data.audioTracks?.length || 0);
  });

  currentHls.on(Hls.Events.LEVEL_LOADED, (event, data) => {
    console.info("HLS level loaded:", data.level, "live:", data.details?.live);
  });

  currentHls.on(Hls.Events.MANIFEST_PARSED, () => {
    if (generation !== playerGeneration || currentHls !== hls) return;

    directVideo.play().catch(error => {
      console.error("Playback could not start (user interaction may be needed):", error);
    });
  });

  currentHls.on(Hls.Events.ERROR, (event, data) => {
    if (generation !== playerGeneration || currentHls !== hls) return;

    console.warn("HLS playback issue:", data.type, data.details, "fatal:", data.fatal);
    if (!data.fatal) return;

    if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
      console.warn("Restarting HLS network loading...");
      currentHls.startLoad();
    } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
      console.warn("Recovering HLS media decoder...");
      currentHls.recoverMediaError();
    } else {
      recoverHls(generation);
    }
  });
}

async function selectServer(server, button) {
  const generation = ++playerGeneration;

  playerLoading.classList.remove("hidden");

  clearStallTimer();

  recoveryAttempts = 0;
  recoveryInProgress = false;
  activeHlsServer = server;

  serverTitle.textContent = server.name;

  document.querySelectorAll(".server-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  button.classList.add("active");

  document.querySelectorAll(".replay-card").forEach(card => {
    card.classList.remove("active");
  });

  if (hls) {
    hls.destroy();
    hls = null;
  }

  directVideo.pause();
  directVideo.removeAttribute("src");
  directVideo.load();

  player.src = "";

  let streamUrl = server.url;

  if (server.type === "auto-hls") {
    streamUrl = await fetchLatestSbsUrl();

    if (generation !== playerGeneration) return;

    if (!streamUrl) {
      playerLoading.classList.add("hidden");
      alert("Unable to retrieve the latest SBS stream. Please try again.");
      return;
    }
  }

  if (server.type === "hls" || server.type === "auto-hls") {
    player.style.display = "none";
    directVideo.style.display = "block";

    if (window.Hls && Hls.isSupported()) {
      loadHlsStream(streamUrl, generation);

    } else if (
      directVideo.canPlayType("application/vnd.apple.mpegurl")
    ) {
      directVideo.src = streamUrl;
      directVideo.load();

      directVideo.addEventListener("loadedmetadata", () => {
        if (generation === playerGeneration) {
          playerLoading.classList.add("hidden");
        }
      }, { once: true });

      directVideo.play().catch(() => {});

    } else {
      playerLoading.classList.add("hidden");
      alert("HLS playback is not supported in this browser.");
    }

  } else {
    directVideo.style.display = "none";
    player.style.display = "block";

    player.src = streamUrl;

    setTimeout(() => {
      if (generation === playerGeneration) {
        playerLoading.classList.add("hidden");
      }
    }, 8000);
  }
}

servers.forEach((server, index) => {
  const button = document.createElement("button");

  button.className =
    "server-btn" + (index === 0 ? " active" : "");

  button.type = "button";
  button.textContent = server.name;

  button.addEventListener("click", () => {
    selectServer(server, button);
  });

  serversEl.appendChild(button);
});

function selectReplay(replay, button) {
  const generation = ++playerGeneration;

  clearStallTimer();

  recoveryAttempts = 0;
  recoveryInProgress = false;
  activeHlsServer = null;

  if (hls) {
    hls.destroy();
    hls = null;
  }

  directVideo.pause();
  directVideo.removeAttribute("src");
  directVideo.load();
  directVideo.style.display = "none";

  player.style.display = "block";
  playerLoading.classList.remove("hidden");

  player.src = replay.url;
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
      playerLoading.classList.add("hidden");
    }
  }, 8000);

  document.querySelector(".player-card").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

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

player.addEventListener("load", () => {
  if (player.style.display !== "none") {
    playerLoading.classList.add("hidden");
  }
});

directVideo.addEventListener("playing", () => {
  playerLoading.classList.add("hidden");
  recoveryAttempts = 0;
  recoveryInProgress = false;
  clearStallTimer();
});

directVideo.addEventListener("waiting", () => {
  if (!hls || directVideo.paused) return;

  playerLoading.classList.remove("hidden");
  clearStallTimer();

  const generation = playerGeneration;

  stallTimer = setTimeout(() => {
    if (
      generation === playerGeneration &&
      hls &&
      !directVideo.paused &&
      directVideo.readyState < 3
    ) {
      recoverHls(generation);
    }
  }, 25000);
});

directVideo.addEventListener("stalled", () => {
  if (!hls || directVideo.paused) return;

  playerLoading.classList.remove("hidden");
  clearStallTimer();

  const generation = playerGeneration;

  stallTimer = setTimeout(() => {
    if (
      generation === playerGeneration &&
      hls &&
      !directVideo.paused
    ) {
      recoverHls(generation);
    }
  }, 25000);
});

directVideo.addEventListener("error", () => {
  if (hls && recoveryAttempts < 4) {
    recoverHls(playerGeneration);
  }
});

setTimeout(() => {
  playerLoading.classList.add("hidden");
}, 8000);

async function refreshPlayerAtStart() {
  if (targetReloaded) return;

  targetReloaded = true;

  const activeButton = document.querySelector(".server-btn.active");

  const activeServerId = activeButton
    ? servers.find(s => s.name === serverTitle.textContent)?.id
    : 1;

  const activeServer = servers.find(s => s.id === activeServerId);

  if (activeServer && activeButton) {
    await selectServer(activeServer, activeButton);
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
  countdownLabel.textContent = "EVENT DATE IN";

  const total = Math.floor(diff / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  countdownEl.textContent =
    `${days}d ${String(hours).padStart(2, "0")}:` +
    `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  statusText.textContent = "COMING SOON";
}

async function initializePlayer() {
  await fetchLatestSbsUrl();

  const firstButton = document.querySelector(".server-btn");

  if (firstButton) {
    await selectServer(servers[0], firstButton);
  }

  tokenRefreshTimer = setInterval(async () => {
    await fetchLatestSbsUrl();
  }, 60000);
}

updateCountdown();
setInterval(updateCountdown, 1000);

initializePlayer();

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() >= target.getTime()) {
    refreshPlayerAtStart();
  }
});
