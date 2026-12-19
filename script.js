
const servers = [
  {
    id: 1,
    url: "https://streamable.com/e/sev3dk?quality=highest"
  },
  {
    id: 2,
    url: "https://tvlive.sbs.co.kr/sbsch6/sbsch61.stream/playlist.m3u8?token=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJleHAiOjE3OTc3MDMyMDIsInBhdGgiOiIvc2JzY2g2MS5zdHJlYW0iLCJkdXJhdGlvbiI6LTEsInVubyI6ImY2Njk4MDdiLWE3NzUtNDA1NC1iODM0LTAxNmI0MDRhYmM0OSIsImlhdCI6MTc5NzY5NjAwMn0.rizlLZ7elfQrgvt4QnrTnpuKKqJrSX2U_yAcSDYkcPs"
  },
  {
    id: 3,
    type: "hls",
    url: "https://cdn.kpopindex.fans/out/v2/01807a051c5bd290/index.m3u8"
  }
];

const target = new Date("2026-12-24T00:00:00+05:30");
let targetReloaded = false;
let hls = null;
let activeHlsServer = null;
let recoveryAttempts = 0;
let stallTimer = null;

const player = document.getElementById("streamPlayer");
const directVideo = document.getElementById("directVideo");
const playerLoading = document.getElementById("playerLoading");
const serverTitle = document.getElementById("serverTitle");
const openSource = document.getElementById("openSource");
const serversEl = document.getElementById("servers");
const countdownEl = document.getElementById("countdown");
const statusText = document.getElementById("statusText");
const countdownCard = document.querySelector(".countdown-card");
const countdownLabel = document.querySelector(".countdown-label");
const countdownNote = document.getElementById("countdownNote");

function clearStallTimer() {
  if (stallTimer) {
    clearTimeout(stallTimer);
    stallTimer = null;
  }
}

function recoverHls() {
  if (!hls || recoveryAttempts >= 4) {
    playerLoading.classList.add("hidden");
    return;
  }

  recoveryAttempts++;
  playerLoading.classList.remove("hidden");

  try {
    hls.startLoad();

    if (directVideo.error || directVideo.readyState < 3) {
      hls.recoverMediaError();
    }
  } catch (error) {
    console.error("HLS recovery failed:", error);
  }

  clearStallTimer();

  stallTimer = setTimeout(() => {
    if (directVideo.readyState < 3 && !directVideo.paused) {
      recoverHls();
    }
  }, 12000);
}

function selectServer(server, button) {
  playerLoading.classList.remove("hidden");

  clearStallTimer();
  recoveryAttempts = 0;
  activeHlsServer = server;

  serverTitle.textContent = `Server ${server.id}`;

  if (openSource) {
    openSource.href = server.url;
  }

  document.querySelectorAll(".server-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  button.classList.add("active");

  if (hls) {
    hls.destroy();
    hls = null;
  }

  directVideo.pause();
  directVideo.removeAttribute("src");
  directVideo.load();

  player.src = "";

  if (server.type === "hls") {
    player.style.display = "none";
    directVideo.style.display = "block";

    if (window.Hls && Hls.isSupported()) {
      hls = new Hls({
        maxBufferLength: 60,
        maxMaxBufferLength: 120,
        maxBufferSize: 60 * 1000 * 1000,
        maxBufferHole: 0.8,
        liveSyncDuration: 15,
        liveMaxLatencyDuration: 60,
        maxLiveSyncPlaybackRate: 1.05,
        backBufferLength: 30,
        nudgeMaxRetry: 10,
        fragLoadingTimeOut: 30000,
        manifestLoadingTimeOut: 30000,
        levelLoadingTimeOut: 30000
      });

      hls.loadSource(server.url);
      hls.attachMedia(directVideo);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        playerLoading.classList.remove("hidden");
        directVideo.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        console.error("HLS playback error:", data.type, data.details);

        if (!data.fatal) {
          return;
        }

        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          recoverHls();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          if (recoveryAttempts < 4) {
            recoveryAttempts++;
            hls.recoverMediaError();
          } else {
            playerLoading.classList.add("hidden");
          }
        } else {
          playerLoading.classList.add("hidden");
        }
      });

    } else if (
      directVideo.canPlayType("application/vnd.apple.mpegurl")
    ) {
      directVideo.src = server.url;

      directVideo.addEventListener("loadedmetadata", () => {
        playerLoading.classList.add("hidden");
      }, { once: true });

      directVideo.play().catch(() => {});

    } else {
      playerLoading.classList.add("hidden");
      alert("HLS playback is not supported in this browser.");
    }

  } else {
    directVideo.style.display = "none";
    player.style.display = "block";

    player.src = server.url;

    setTimeout(() => {
      playerLoading.classList.add("hidden");
    }, 8000);
  }
}

servers.forEach((server, index) => {
  const button = document.createElement("button");

  button.className =
    "server-btn" + (index === 0 ? " active" : "");

  button.type = "button";
  button.innerHTML = `<span class="dot"></span>SERVER ${server.id}`;

  button.addEventListener("click", () => {
    selectServer(server, button);
  });

  serversEl.appendChild(button);
});

player.addEventListener("load", () => {
  if (player.style.display !== "none") {
    playerLoading.classList.add("hidden");
  }
});

directVideo.addEventListener("playing", () => {
  playerLoading.classList.add("hidden");
  recoveryAttempts = 0;
  clearStallTimer();
});

directVideo.addEventListener("waiting", () => {
  playerLoading.classList.remove("hidden");

  clearStallTimer();

  stallTimer = setTimeout(() => {
    if (
      hls &&
      !directVideo.paused &&
      directVideo.readyState < 3
    ) {
      recoverHls();
    }
  }, 12000);
});

directVideo.addEventListener("stalled", () => {
  playerLoading.classList.remove("hidden");

  clearStallTimer();

  stallTimer = setTimeout(() => {
    if (hls && !directVideo.paused) {
      recoverHls();
    }
  }, 12000);
});

directVideo.addEventListener("error", () => {
  if (hls && recoveryAttempts < 4) {
    recoverHls();
  }
});

setTimeout(() => {
  playerLoading.classList.add("hidden");
}, 8000);

function refreshPlayerAtStart() {
  if (targetReloaded) return;

  targetReloaded = true;

  const activeButton = document.querySelector(".server-btn.active");
  const activeServerId = activeButton
    ? Number(activeButton.textContent.replace("SERVER", "").trim())
    : 1;

  const activeServer = servers.find(s => s.id === activeServerId);

  if (activeServer && activeButton) {
    selectServer(activeServer, activeButton);
  }
}

function updateCountdown() {
  const diff = target.getTime() - Date.now();

  if (diff <= 0) {
    countdownCard.classList.add("is-live");
    countdownLabel.textContent = "EVENT DATE";
    countdownEl.textContent = "DEC 24–25";
    countdownNote.textContent = "SBS Gayo Daejeon 2026";
    statusText.textContent = "EVENT DAY";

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
    `${String(mins).padStart(2, "0")}:` +
    `${String(secs).padStart(2, "0")}`;

  statusText.textContent = "COMING SOON";
}

updateCountdown();
setInterval(updateCountdown, 1000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() >= target.getTime()) {
    refreshPlayerAtStart();
  }
});
