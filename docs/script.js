/* Foundry project page — progressive enhancements only. */
(() => {
  "use strict";

  const PLAY_ICON =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.14-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z"/></svg>';

  const JUDGE_LABELS = {
    initial_on_table: "initial",
    observed_window: "observed",
    lifted: "lifted",
    inside_target: "target",
    upright: "upright",
    on_table: "on table",
    linear_still: "linear",
    angular_still: "angular",
    released: "released",
  };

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
        if (video.videoWidth > 0 && video.videoHeight > 0) {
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

  /* Respect reduced-motion preferences: keep autoplaying videos paused. */
  function initMotionPreference() {
    if (!prefersReducedMotion()) return;
    document.querySelectorAll("video[autoplay]").forEach((video) => {
      video.removeAttribute("autoplay");
      video.pause();
    });
  }

  /* ------------------------------------------------------------------
     Scene wall: category filter, episode modal, episode lightbox.
     Data comes from the inline JSON payload built into index.html.
     ------------------------------------------------------------------ */

  function prettify(text) {
    return String(text).replace(/-/g, "\u2212");
  }

  function fmtNum(value, digits = 2) {
    return value == null || !Number.isFinite(Number(value))
      ? "\u2014"
      : Number(value).toFixed(digits);
  }

  function cmVal(meters, digits = 1) {
    return meters == null || !Number.isFinite(Number(meters))
      ? "\u2014"
      : (Number(meters) * 100).toFixed(digits);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function buildEpMeta(ep) {
    const meta = el("div", "ep-meta");

    const addRow = (cls, tag, text) => {
      const row = el("div", `ep-row ${cls}`);
      row.append(el("span", "ep-tag", tag), el("span", "", text));
      meta.append(row);
    };

    const at = ep.adatempo || {};
    if (at.applied !== false && at.speed_min != null) {
      const speed =
        Number(at.speed_min) === Number(at.speed_max)
          ? `\u00d7${fmtNum(at.speed_min)}`
          : `\u00d7${fmtNum(at.speed_min, 2)}\u2013${fmtNum(at.speed_max, 2)}`;
      addRow(
        "ep-row-rhythm",
        "AdaTempo",
        prettify(`${speed} speed \u00b7 dwell ${at.dwell_steps ?? "\u2014"} steps`)
      );
    } else {
      addRow("ep-row-rhythm", "AdaTempo", "not applied");
    }

    const mg = ep.mimicgen || {};
    if (mg.applied !== false && mg.pregrasp_height_m != null) {
      addRow(
        "ep-row-motion",
        "MimicGen",
        prettify(
          `pre ${cmVal(mg.pregrasp_height_m)} \u00b7 approach ${cmVal(mg.approach_offset_m)} \u00b7 ` +
            `lift ${cmVal(mg.lift_height_m)} \u00b7 transfer ${cmVal(mg.transfer_height_m)} \u00b7 detour ${cmVal(mg.transfer_detour_m)} cm`
        )
      );
    } else {
      addRow("ep-row-motion", "MimicGen", "not applied");
    }

    const gx = ep.graspgenx || {};
    if (gx.applied !== false && gx.confidence != null) {
      addRow(
        "ep-row-grasp",
        "GraspGenX",
        prettify(
          `conf ${fmtNum(gx.confidence)} \u00b7 pitch ${fmtNum(gx.pitch_deg, 1)}\u00b0 \u00b7 ` +
            `${gx.n_validated ?? "\u2014"}/${gx.n_candidates ?? "\u2014"} validated`
        )
      );
    } else {
      addRow("ep-row-grasp", "GraspGenX", "not applied");
    }

    const judge = ep.judge;
    const jWrap = el("div", "ep-judge");
    if (judge && Array.isArray(judge.conditions) && judge.conditions.length) {
      const passed = judge.conditions.filter((entry) => entry[1]).length;
      const total = judge.conditions.length;
      const allOk = passed === total;
      let headText = `Judge ${passed}/${total} ${allOk ? "\u2713" : "\u2717"}`;
      if (judge.replay_max_error != null) {
        headText += prettify(` \u00b7 replay err ${fmtNum(judge.replay_max_error, 1)}`);
      }
      if (judge.attempt != null) {
        headText += prettify(` \u00b7 attempt ${judge.attempt}`);
      }
      const head = el(
        "div",
        "judge-head" + (allOk ? "" : " is-fail"),
        headText
      );
      const list = el("ul", "judge-chips");
      judge.conditions.forEach(([name, ok]) => {
        const flag = ok ? "\u2713" : "\u2717";
        const chip = el(
          "li",
          "judge-chip " + (ok ? "is-ok" : "is-fail"),
          `${flag} ${JUDGE_LABELS[name] || name}`
        );
        chip.title = `${name}: ${ok ? "pass" : "fail"}`;
        list.append(chip);
      });
      jWrap.append(head, list);
    } else {
      jWrap.append(
        el("div", "judge-head", "Judge conditions are not recorded for this clip.")
      );
    }
    meta.append(jWrap);
    return meta;
  }

  function initSceneWall() {
    const dataNode = document.getElementById("site-data");
    const grid = document.getElementById("task-grid");
    if (!dataNode || !grid) return;

    let data;
    try {
      data = JSON.parse(dataNode.textContent || "{}");
    } catch (error) {
      return;
    }
    const tasks = Array.isArray(data.tasks) ? data.tasks : [];
    const taskById = new Map(tasks.map((task) => [task.id, task]));

    const chips = Array.from(document.querySelectorAll(".filter-bar .chip"));
    const cards = Array.from(grid.querySelectorAll(".task-card"));
    const countEl = document.getElementById("scene-visible-count");
    const emptyEl = document.getElementById("scene-empty");

    function applyFilter(filter) {
      let visible = 0;
      cards.forEach((card) => {
        const match = filter === "all" || card.dataset.category === filter;
        card.hidden = !match;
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
      chip.addEventListener("click", () =>
        applyFilter(chip.dataset.filter || "all")
      );
    });
    applyFilter("all");

    const modal = document.getElementById("task-modal");
    const modalBody = document.getElementById("task-modal-body");
    const modalEyebrow = document.getElementById("task-modal-kicker");
    const modalTitle = document.getElementById("task-modal-title");
    const modalInstruction = document.getElementById("task-modal-instruction");
    const modalMeta = document.getElementById("task-modal-meta");
    const lightbox = document.getElementById("ep-lightbox");
    const lightboxTitle = document.getElementById("lightbox-title");
    const lightboxVideo = document.getElementById("lightbox-video");
    const lightboxMeta = document.getElementById("lightbox-meta");
    if (!modal || !modalBody) return;

    let lastTrigger = null;
    let lightboxTrigger = null;
    let lightboxCleanup = null;

    function clearModalVideos() {
      modalBody.querySelectorAll("video").forEach((video) => {
        try {
          video.pause();
          video.removeAttribute("src");
          video.load();
        } catch (error) {
          /* noop */
        }
      });
      modalBody.textContent = "";
    }

    function buildEpCard(task, ep) {
      const card = el("article", "ep-card");
      card.dataset.episode = String(ep.index);

      const wrap = el("div", "ep-video-wrap");
      const video = document.createElement("video");
      const reduced = prefersReducedMotion();
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.setAttribute("muted", "");
      video.poster = ep.poster;
      video.src = ep.video;
      video.setAttribute("preload", reduced ? "metadata" : "auto");
      if (reduced) {
        video.controls = true;
      } else {
        video.autoplay = true;
      }
      video.setAttribute(
        "aria-label",
        prettify(`Episode ${ep.index} for ${task.label}, seed ${ep.seed}`)
      );
      wrap.append(video);

      const zoom = el("button", "ep-zoom");
      zoom.type = "button";
      zoom.setAttribute(
        "aria-label",
        prettify(`Enlarge episode ${ep.index} of ${task.label}`)
      );
      zoom.append(el("span", "ep-zoom-chip", "\u2922 Enlarge"));
      zoom.addEventListener("click", () => openLightbox(task, ep, zoom, video));
      wrap.append(zoom);

      const meta = buildEpMeta(ep);
      const head = el("div", "ep-head");
      head.append(
        el("strong", "", prettify(`Episode ${ep.index}`)),
        el("span", "ep-seed", prettify(`seed ${ep.seed}`))
      );
      meta.prepend(head);
      card.append(wrap, meta);
      return card;
    }

    function openModal(taskId, targetEpisode, trigger) {
      const task = taskById.get(taskId);
      if (!task) return;
      lastTrigger =
        trigger || (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);

      modalEyebrow.textContent = `${task.categoryLabel} \u00b7 ${task.episodes.length} distinct episodes`;
      modalTitle.textContent = `${task.label} \u2014 ${task.id}`;
      modalInstruction.textContent = task.instruction;
      const bits = [];
      if (task.massG != null) bits.push(prettify(`Mass ${task.massG} g`));
      if (Array.isArray(task.bboxCm)) {
        bits.push(
          prettify(
            `Size ${task.bboxCm.map((v) => fmtNum(v, 1)).join(" \u00d7 ")} cm`
          )
        );
      }
      bits.push("480 \u00d7 360 H.264 \u00b7 2\u00d7 playback \u00b7 autoplay muted");
      modalMeta.textContent = bits.join(" \u00b7 ");

      clearModalVideos();
      const holder = el("div", "modal-episodes");
      task.episodes.forEach((ep) => {
        const card = buildEpCard(task, ep);
        if (
          targetEpisode != null &&
          String(ep.index) === String(targetEpisode)
        ) {
          card.classList.add("is-target");
        }
        holder.append(card);
      });
      modalBody.append(holder);
      modal.hidden = false;
      document.body.classList.add("modal-open");

      if (!prefersReducedMotion()) {
        holder.querySelectorAll("video").forEach((video) => {
          const played = video.play();
          if (played && typeof played.catch === "function") {
            played.catch(() => {});
          }
        });
      }

      const closeBtn = modal.querySelector(".modal-close");
      if (closeBtn) closeBtn.focus({ preventScroll: true });

      if (targetEpisode != null) {
        const selector = `.ep-card[data-episode="${String(targetEpisode).replace(
          /"/g,
          '\\"'
        )}"]`;
        const target = holder.querySelector(selector);
        if (target && typeof target.scrollIntoView === "function") {
          target.scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
            inline: "center",
            block: "nearest",
          });
        }
      }
    }

    function closeModal() {
      if (modal.hidden) return;
      closeLightbox(true);
      clearModalVideos();
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus({ preventScroll: true });
      }
    }

    function openLightbox(task, ep, trigger, sourceVideo) {
      if (!lightbox || !lightboxVideo || !lightboxTitle || !lightboxMeta) return;
      lightboxTrigger = trigger || null;
      lightboxTitle.textContent = `${task.label} \u2014 Episode ${ep.index} \u00b7 seed ${ep.seed}`;

      const meta = buildEpMeta(ep);
      const head = el("div", "ep-head");
      head.append(
        el("strong", "", prettify(`Episode ${ep.index}`)),
        el("span", "ep-seed", prettify(`seed ${ep.seed}`))
      );
      meta.prepend(head);
      lightboxMeta.textContent = "";
      lightboxMeta.append(meta);

      const startAt =
        sourceVideo && Number.isFinite(sourceVideo.currentTime)
          ? sourceVideo.currentTime
          : 0;
      lightboxVideo.poster = ep.poster;
      lightboxVideo.src = ep.video;
      lightboxVideo.muted = true;
      lightboxVideo.loop = true;
      lightboxVideo.controls = true;

      const onLoaded = () => {
        try {
          if (startAt > 0) lightboxVideo.currentTime = startAt;
        } catch (error) {
          /* noop */
        }
        const played = lightboxVideo.play();
        if (played && typeof played.catch === "function") played.catch(() => {});
      };
      lightboxVideo.addEventListener("loadedmetadata", onLoaded, { once: true });
      if (lightboxCleanup) lightboxCleanup();
      lightboxCleanup = () =>
        lightboxVideo.removeEventListener("loadedmetadata", onLoaded);
      lightboxVideo.load();

      lightbox.hidden = false;
      const closeBtn = lightbox.querySelector(".modal-close");
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }

    function closeLightbox(silent) {
      if (!lightbox || lightbox.hidden) return;
      try {
        lightboxVideo.pause();
        lightboxVideo.removeAttribute("src");
        lightboxVideo.load();
      } catch (error) {
        /* noop */
      }
      if (lightboxCleanup) {
        lightboxCleanup();
        lightboxCleanup = null;
      }
      lightbox.hidden = true;
      if (!silent && lightboxTrigger && typeof lightboxTrigger.focus === "function") {
        lightboxTrigger.focus({ preventScroll: true });
      }
    }

    grid.addEventListener("click", (event) => {
      const target = event.target;
      const trigger =
        target && typeof target.closest === "function"
          ? target.closest("[data-open-task]")
          : null;
      if (!trigger) return;
      openModal(
        trigger.getAttribute("data-open-task"),
        trigger.getAttribute("data-episode"),
        trigger
      );
    });

    modal.querySelectorAll("[data-close-modal]").forEach((node) => {
      node.addEventListener("click", closeModal);
    });
    if (lightbox) {
      lightbox.querySelectorAll("[data-close-lightbox]").forEach((node) => {
        node.addEventListener("click", () => closeLightbox(false));
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (lightbox && !lightbox.hidden) {
          event.preventDefault();
          closeLightbox(false);
        } else if (!modal.hidden) {
          event.preventDefault();
          closeModal();
        }
        return;
      }
      if (event.key === "Tab") {
        let layer = null;
        if (lightbox && !lightbox.hidden) layer = lightbox;
        else if (!modal.hidden) layer = modal;
        if (!layer) return;
        const focusables = Array.from(
          layer.querySelectorAll(
            'button, [href], video[controls], [tabindex]:not([tabindex="-1"])'
          )
        ).filter((node) => !node.disabled && node.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  initVideos();
  initCopyButton();
  initManifest();
  initMotionPreference();
  initSceneWall();
})();
