/* Foundry project page — progressive enhancements only. */
(() => {
  "use strict";

  const PLAY_ICON =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.14-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z"/></svg>';


  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /* Videos: show a clear unavailable state when a file is absent and
     match the frame aspect ratio to the video once metadata is available. */
  function initVideos() {
    document.querySelectorAll(".video-frame").forEach((frame) => {
      const video = frame.querySelector("video");
      if (!video) return;

      const markMissing = () => {
        if (frame.classList.contains("is-missing")) return;
        frame.classList.add("is-missing");

        const source = video.querySelector("source");
        const src =
          (source && source.getAttribute("src")) ||
          video.getAttribute("src") ||
          "";
        const fileName = src.split("/").pop() || "video";

        const overlay = document.createElement("div");
        overlay.className = "video-missing";
        overlay.dataset.dynamic = "true";

        const icon = document.createElement("span");
        icon.className = "video-missing-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.innerHTML = PLAY_ICON;

        const label = document.createElement("strong");
        label.textContent = "Video unavailable";

        const file = document.createElement("span");
        file.className = "video-missing-file";
        file.textContent = fileName;

        overlay.append(icon, label, file);
        frame.appendChild(overlay);
      };

      const clearMissing = () => {
        frame.classList.remove("is-missing");
        frame
          .querySelectorAll('.video-missing[data-dynamic="true"]')
          .forEach((overlay) => overlay.remove());
      };

      video.addEventListener("loadedmetadata", () => {
        clearMissing();
        if (
          video.videoWidth > 0 &&
          video.videoHeight > 0 &&
          !frame.closest(".video-card")
        ) {
          frame.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
        }
      });
      video.addEventListener("error", markMissing);
      video.querySelectorAll("source").forEach((source) => {
        source.addEventListener("error", markMissing);
      });

      const check = () => {
        if (video.readyState >= 1) return;
        if (
          video.error ||
          video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE
        ) {
          markMissing();
        }
      };

      check();
      window.setTimeout(check, 1200);
    });
  }

  /* BibTeX: copy to clipboard, with a text-selection fallback. */
  function initCopyButton() {
    const button = document.querySelector("[data-copy-target]");
    if (!button) return;
    const target = document.getElementById(button.dataset.copyTarget);
    if (!target) return;

    const resetLabel = () => {
      button.textContent = "Copy";
    };

    const selectTarget = () => {
      const selection = window.getSelection();
      if (!selection) return;
      const range = document.createRange();
      range.selectNodeContents(target);
      selection.removeAllRanges();
      selection.addRange(range);
    };

    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(target.innerText);
        button.textContent = "Copied";
      } catch (error) {
        selectTarget();
        button.textContent = "Selected";
      }
      window.setTimeout(resetLabel, 1800);
    });
  }

  /* Optional manifest.json: fills seed / description lines when present. */
  function normalizeManifest(data) {
    if (!data) return [];
    if (Array.isArray(data)) {
      return data.filter((item) => item && typeof item === "object");
    }
    const containers = [
      data.videos,
      data.clips,
      data.items,
      data.files,
      data.entries,
    ];
    for (const container of containers) {
      if (Array.isArray(container)) {
        return container.filter((item) => item && typeof item === "object");
      }
      if (container && typeof container === "object") {
        return Object.entries(container).map(([id, value]) =>
          value && typeof value === "object"
            ? { id, ...value }
            : { id, src: value }
        );
      }
    }
    return Object.entries(data)
      .filter(([, value]) => value && typeof value === "object")
      .map(([id, value]) => ({ id, ...value }));
  }

  function entryKeys(entry) {
    const keys = new Set();
    ["id", "name", "key", "video", "file", "filename", "src", "path"].forEach(
      (field) => {
        const value = entry[field];
        if (typeof value !== "string" || !value.trim()) return;
        const trimmed = value.trim();
        const base = trimmed
          .split(/[\\/]/)
          .pop()
          .replace(/\.(mp4|webm|mov|m4v)$/i, "");
        keys.add(base);
        keys.add(trimmed);
      }
    );
    return keys;
  }

  function formatSeed(value) {
    if (value == null || value === "") return "";
    if (typeof value !== "object") return `seed ${value}`;
    const pairs = Object.entries(value).filter(
      ([, v]) => typeof v === "string" || typeof v === "number"
    );
    if (!pairs.length) return "";
    const unique = [...new Set(pairs.map(([, v]) => String(v)))];
    if (unique.length === 1) return `seed ${unique[0]}`;
    return pairs.map(([k, v]) => `${k} seed ${v}`).join(" · ");
  }

  function describeEntry(entry) {
    const parts = [];
    const rawDescription = entry.description ?? entry.caption ?? entry.note;
    const description =
      typeof rawDescription === "string" ? rawDescription.trim() : "";
    const seedPattern = (value) =>
      new RegExp(`\\b${String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);

    const baselineSeed = entry.baseline_seed ?? entry.baselineSeed;
    const variantSeed = entry.variant_seed ?? entry.variantSeed;
    const seed =
      entry.seed ??
      entry.scenario_seed ??
      entry.task_seed ??
      entry.demo_seed ??
      entry.seed_id;

    if (baselineSeed != null && variantSeed != null) {
      if (String(baselineSeed) === String(variantSeed)) {
        if (!description || !seedPattern(baselineSeed).test(description)) {
          parts.push(`Scenario seed ${baselineSeed}`);
        }
      } else {
        parts.push(`Baseline seed ${baselineSeed} · variant seed ${variantSeed}`);
      }
    } else if (seed != null && seed !== "") {
      const formatted = formatSeed(seed);
      const compactSeed =
        typeof seed === "object"
          ? [...new Set(Object.values(seed).map(String))].join(",")
          : String(seed);
      if (
        formatted &&
        (!description || !seedPattern(compactSeed).test(description))
      ) {
        parts.push(`Scenario ${formatted}`);
      }
    }

    const trainSeed = entry.train_seed ?? entry.trainSeed;
    if (trainSeed != null && trainSeed !== "" && trainSeed !== seed) {
      parts.push(`Training seed ${trainSeed}`);
    }

    const heldOutSeed = entry.held_out_seed ?? entry.heldOutSeed;
    if (heldOutSeed != null && heldOutSeed !== "") {
      parts.push(`Held-out seed ${heldOutSeed}`);
    }

    if (description) {
      parts.push(description);
    }

    return parts.join(" · ");
  }

  async function initManifest() {
    const targets = document.querySelectorAll("[data-video-id]");
    if (!targets.length) return;

    let data;
    try {
      const response = await fetch("assets/videos/manifest.json", {
        cache: "no-store",
      });
      if (!response.ok) return;
      data = await response.json();
    } catch (error) {
      return; // Optional file: ignore when absent or opened via file://.
    }

    const byKey = new Map();
    normalizeManifest(data).forEach((entry) => {
      const text = describeEntry(entry);
      if (!text) return;
      entryKeys(entry).forEach((key) => byKey.set(key, text));
    });

    targets.forEach((target) => {
      const text = byKey.get(target.dataset.videoId);
      if (!text) return;
      target.textContent = text;
      target.hidden = false;
    });
  }

  /* Play every video by default: autoplay the ones on screen, pause
     off-screen ones to save decoders, and keep a viewer's own pause sticky. */
  function initAutoplayVideos() {
    if (prefersReducedMotion()) return;
    const videos = Array.from(document.querySelectorAll("video"));
    if (!videos.length) return;

    const userPaused = new WeakSet();
    const autoPaused = new WeakSet();

    function start(video) {
      if (userPaused.has(video)) return;
      autoPaused.delete(video);
      const p = video.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }

    function stop(video) {
      autoPaused.add(video);
      if (!video.paused) video.pause();
    }

    function onScreen(video) {
      const rect = video.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      const vh = window.innerHeight || document.documentElement.clientHeight || 0;
      const vw = window.innerWidth || document.documentElement.clientWidth || 0;
      return rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
    }

    videos.forEach((video) => {
      video.addEventListener("play", () => {
        userPaused.delete(video);
        autoPaused.delete(video);
      });
      video.addEventListener("pause", () => {
        if (!autoPaused.has(video) && !video.ended) userPaused.add(video);
        autoPaused.delete(video);
      });
      /* Control-less tiles (asset wall) toggle on click like a native player. */
      if (!video.hasAttribute("controls")) {
        video.addEventListener("click", () => {
          if (video.paused) {
            userPaused.delete(video);
            start(video);
          } else {
            autoPaused.delete(video);
            video.pause();
          }
        });
      }
    });

    if (!("IntersectionObserver" in window)) {
      videos.forEach(start);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) start(entry.target);
          else stop(entry.target);
        });
      },
      { rootMargin: "120px 0px", threshold: 0.01 }
    );

    videos.forEach((video) => {
      observer.observe(video);
      if (!onScreen(video)) stop(video);
      else start(video);
    });
  }

  /* Respect reduced-motion preferences: keep autoplaying videos paused. */
  function initMotionPreference() {
    if (!prefersReducedMotion()) return;
    document.querySelectorAll("video[autoplay]").forEach((video) => {
      video.removeAttribute("autoplay");
      video.pause();
    });
  }

  /* Scene wall: category filter only. Videos are static in the DOM. */
  function initSceneWall() {
    const list = document.getElementById("scene-list");
    if (!list) return;
    const chips = Array.from(document.querySelectorAll(".filter-bar .chip"));
    const rows = Array.from(list.querySelectorAll(".scene-row"));
    const countEl = document.getElementById("scene-visible-count");
    const emptyEl = document.getElementById("scene-empty");

    function applyFilter(filter) {
      let visible = 0;
      rows.forEach((row) => {
        const match = filter === "all" || row.dataset.category === filter;
        row.hidden = !match;
        if (match) visible += 1;
      });
      chips.forEach((chip) => {
        const on = (chip.dataset.filter || "all") === filter;
        chip.setAttribute("aria-pressed", on ? "true" : "false");
        chip.classList.toggle("is-active", on);
      });
      if (countEl) countEl.textContent = String(visible);
      if (emptyEl) emptyEl.hidden = visible !== 0;
    }

    chips.forEach((chip) => {
      chip.addEventListener("click", () => applyFilter(chip.dataset.filter || "all"));
    });
    applyFilter("all");
  }

  initVideos();
  initCopyButton();
  initManifest();
  initMotionPreference();
  initAutoplayVideos();
  initSceneWall();
})();
