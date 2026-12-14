/* Arcade App Orchestrator: 4-Mode Cartridge Switcher, Adaptive Desktop/Mobile Controls, Modals & Loop */
(function () {
  const core = window.SVGameCore.createCore();

  const modes = {
    patrol: window.createPatrolMode(core),
    breaker: window.createBreakerMode(core),
    runner: window.createRunnerMode(core),
    drift: window.createDriftMode(core),
  };

  let activeMode = modes.patrol;
  let questFilter = "all";
  let inWorkspace = false;

  // DOM References
  const canvas = document.getElementById("arenaCanvas");
  const ctx = canvas.getContext ? canvas.getContext("2d") : null;
  const miniCanvas = document.getElementById("minimapCanvas");
  const miniCtx = miniCanvas.getContext ? miniCanvas.getContext("2d") : null;

  const rankChip = document.getElementById("rankChip");
  const xpFill = document.getElementById("xpFill");
  const xpVal = document.getElementById("xpVal");
  const comboChip = document.getElementById("comboChip");
  const clearedText = document.getElementById("clearedText");
  const mobCleared = document.getElementById("mobCleared");
  const arenaHint = document.getElementById("arenaHint");
  const scanPrompt = document.getElementById("scanPrompt");
  const toastFeed = document.getElementById("toastFeed");

  const statA = document.getElementById("statA");
  const statB = document.getElementById("statB");
  const statC = document.getElementById("statC");
  const statBest = document.getElementById("statBest");
  const defenseTools = document.getElementById("defenseTools");
  const inspectorPanel = document.getElementById("inspectorPanel");
  const questListEl = document.getElementById("questList");

  const questModal = document.getElementById("questModal");
  const arcadeModal = document.getElementById("arcadeModal");
  const arcadeGrid = document.getElementById("arcadeGrid");

  const touchPatrol = document.getElementById("touchPatrol");
  const touchBreaker = document.getElementById("touchBreaker");
  const touchRunner = document.getElementById("touchRunner");
  const touchDrift = document.getElementById("touchDrift");
  const touchScanBtn = document.getElementById("touchScan");

  const input = { up: false, down: false, left: false, right: false };
  const keys = new Set();

  function syncTopHud(rankedUp) {
    rankChip.textContent = core.RANKS[core.rankIdx].label;
    comboChip.textContent = `${core.combo}× Multiplier`;
    const curFloor = core.RANKS[core.rankIdx].min;
    const nextCeil = core.RANKS[Math.min(core.RANKS.length - 1, core.rankIdx + 1)].min;
    const pct = nextCeil > curFloor ? Math.min(100, ((core.xp - curFloor) / (nextCeil - curFloor)) * 100) : 100;

    if (!core.reducedMotion && window.anime) {
      anime({
        targets: core,
        displayXp: core.xp,
        round: 1,
        duration: 340,
        easing: "cubicBezier(0.22, 1, 0.36, 1)",
        update: () => { xpVal.textContent = `${core.displayXp} pts`; },
      });
      anime({
        targets: xpFill,
        scaleX: pct / 100,
        duration: 360,
        easing: "cubicBezier(0.22, 1, 0.36, 1)",
      });
      if (rankedUp) {
        anime({ targets: rankChip, scale: [1, 1.035, 1], duration: 320, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
      }
    } else {
      core.displayXp = core.xp;
      xpVal.textContent = `${core.xp} pts`;
      xpFill.style.transform = `scaleX(${pct / 100})`;
    }
  }

  core.onUiSync = syncTopHud;
  core.onToast = (msg, tone) => {
    toastFeed.innerHTML = "";
    const el = document.createElement("div");
    el.className = "toast-item " + (tone || "");
    el.textContent = msg;
    toastFeed.appendChild(el);
    if (!core.reducedMotion && window.anime) {
      anime({ targets: el, opacity: [0, 1], translateY: [-8, 0], duration: 200, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
    }
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1650);
  };
  core.onOpenModal = openPortalModal;
  core.onRenderInspector = renderQuestList;

  const MODE_THUMBS = {
    patrol: `<svg viewBox="0 0 280 76" aria-hidden="true"><line x1="0" y1="38" x2="280" y2="38" stroke="#151C26"/><line x1="140" y1="0" x2="140" y2="76" stroke="#151C26"/><circle cx="232" cy="38" r="18" fill="#151C26" stroke="#6EA8DC" stroke-width="2"/><polygon points="56,38 36,28 42,38 36,48" fill="#F1F5F9"/><rect x="78" y="36" width="26" height="4" rx="2" fill="#6EA8DC"/><circle cx="164" cy="38" r="9" fill="#D16C6C" fill-opacity="0.9"/><rect x="116" y="14" width="11" height="11" rx="2" transform="rotate(45 121 19)" fill="#E8AD6E"/></svg>`,
    breaker: `<svg viewBox="0 0 280 76" aria-hidden="true"><rect x="28" y="10" width="50" height="8" rx="2" fill="#3D73A3"/><rect x="84" y="10" width="50" height="8" rx="2" fill="#3D73A3"/><rect x="140" y="10" width="50" height="8" rx="2" fill="#3D73A3"/><rect x="196" y="10" width="50" height="8" rx="2" fill="#3D73A3"/><rect x="28" y="22" width="50" height="8" rx="2" fill="#6EA8DC"/><rect x="140" y="22" width="50" height="8" rx="2" fill="#6EA8DC"/><rect x="196" y="22" width="50" height="8" rx="2" fill="#D89451"/><rect x="84" y="22" width="50" height="8" rx="2" fill="#D89451"/><circle cx="116" cy="44" r="5" fill="#F1F5F9"/><rect x="172" y="38" width="38" height="11" rx="5.5" fill="#E8AD6E"/><rect x="92" y="61" width="76" height="7" rx="3.5" fill="#6EA8DC"/></svg>`,
    runner: `<svg viewBox="0 0 280 76" aria-hidden="true"><circle cx="242" cy="24" r="14" fill="none" stroke="#E8AD6E" stroke-opacity="0.35"/><rect x="18" y="20" width="24" height="42" fill="#0F141C"/><rect x="52" y="14" width="26" height="48" fill="#151C26"/><rect x="52" y="14" width="26" height="2" fill="#E8AD6E"/><rect x="128" y="34" width="44" height="4" rx="2" fill="#E8AD6E"/><line x1="0" y1="62" x2="280" y2="62" stroke="#3D73A3" stroke-width="2.5"/><path d="M 38 38 Q 48 32 56 26" fill="none" stroke="#6EA8DC" stroke-width="2.5" stroke-linecap="round"/><rect x="55" y="25" width="10" height="13" rx="2" fill="#6EA8DC"/><circle cx="60" cy="19" r="4" fill="#F1F5F9"/><rect x="112" y="42" width="5" height="20" fill="#D16C6C"/><circle cx="198" cy="34" r="9" fill="#151C26" stroke="#D16C6C" stroke-width="1.8" stroke-dasharray="3 2"/></svg>`,
    drift: `<svg viewBox="0 0 280 76" aria-hidden="true"><rect x="74" y="0" width="132" height="76" fill="#0F141C"/><rect x="70" y="0" width="4" height="76" fill="#3D73A3"/><rect x="206" y="0" width="4" height="76" fill="#3D73A3"/><line x1="118" y1="0" x2="118" y2="76" stroke="#1D2633" stroke-dasharray="10 8"/><line x1="162" y1="0" x2="162" y2="76" stroke="#1D2633" stroke-dasharray="10 8"/><polygon points="104,58 92,70 116,70" fill="#E8AD6E" opacity="0.45"/><rect x="96" y="34" width="16" height="28" rx="4" fill="#6EA8DC"/><rect x="132" y="10" width="16" height="28" rx="4" fill="#B6C2D2"/><rect x="174" y="24" width="18" height="34" rx="3" fill="#334155"/></svg>`,
  };

  function resolveInitialMode() {
    const params = new URLSearchParams(window.location.search);
    const aliases = {
      patrol: "patrol", sector: "patrol", "1": "patrol", "01": "patrol",
      breaker: "breaker", brick: "breaker", "2": "breaker", "02": "breaker",
      runner: "runner", skyline: "runner", dash: "runner", "3": "runner", "03": "runner",
      drift: "drift", nitro: "drift", race: "drift", racing: "drift", defense: "drift", "4": "drift", "04": "drift",
    };
    const raw = (params.get("mode") || window.location.hash.replace("#", "")).trim().toLowerCase();
    const resolved = aliases[raw] || "";
    const wantHub = params.get("hub") === "1";
    const wantWorkspace = Boolean(resolved) || wantHub || params.get("workspace") === "1";
    return { modeId: resolved || "patrol", wantHub, wantWorkspace };
  }

  function renderFeaturedProjects() {
    const grid = document.getElementById("featuredProjectsGrid");
    if (!grid) return;
    const ICONS = {
      swiftdesk: `<span class="proj-badge swiftdesk" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></span>`,
      "myntra-extension": `<span class="proj-badge myntra" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18V6l8 6 8-6v12"/></svg></span>`,
      "thermal-printer": `<span class="proj-badge thermal" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg></span>`,
      "amazon-mapping": `<span class="proj-badge amazon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 13a4 4 0 1 1 8 0v-2a3 3 0 0 0-6 0"/><path d="M5 17c3.5 2.6 10.5 2.6 14 0"/><polyline points="17 15 19.5 16.5 18 19"/></svg></span>`,
    };
    const featuredMeta = [
      { id: "swiftdesk", title: "SwiftDesk", desc: "Encrypted remote desktop · Windows & Android · E2EE", tags: ["E2EE", "Windows", "Android"] },
      { id: "myntra-extension", title: "Myntra Order Processing", desc: "Chrome Extension · Manifest V3 · Automation", tags: ["Chrome MV3", "Automation", "React"] },
      { id: "thermal-printer", title: "PrintOS Thermal", desc: "Desktop batch printing · TSPL / BTW · Windows GDI", tags: ["TSPL", "BTW", "Desktop"] },
      { id: "amazon-mapping", title: "Amazon Clothing Mapping", desc: "FastAPI · Automated catalogue & price monitoring", tags: ["FastAPI", "Monitoring", "Python"] },
    ];
    grid.innerHTML = "";
    featuredMeta.forEach((item) => {
      const q = core.QUESTS.find((entry) => entry.id === item.id);
      if (!q) return;
      const card = document.createElement("div");
      card.className = "proj-card";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Inspect ${item.title} details`);
      card.innerHTML = `
        <div class="proj-info">
          <div class="proj-brand-row">
            <div class="proj-head">
              ${ICONS[item.id] || ""}
              <a class="proj-ext" href="${q.url}" target="_blank" rel="noopener noreferrer" aria-label="Open ${item.title} repository on GitHub">↗</a>
            </div>
            <div>
              <h3 class="proj-name">${item.title}</h3>
              <p class="proj-desc">${item.desc}</p>
            </div>
          </div>
          <div class="proj-tags">${item.tags.map((t) => `<span class="tag-pill">${t} <span aria-hidden="true" style="opacity:0.65;">↗</span></span>`).join("")}</div>
        </div>
        <div class="proj-thumb-wrap">
          <img class="proj-thumb" src="${q.preview}" alt="${item.title} preview" loading="lazy" />
        </div>
      `;
      const ext = card.querySelector(".proj-ext");
      if (ext) ext.addEventListener("click", (e) => e.stopPropagation());
      card.addEventListener("click", () => openPortalModal(q));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPortalModal(q);
        }
      });
      grid.appendChild(card);
    });
  }

  function enterWorkspace(modeId, updateHistory = true) {
    inWorkspace = true;
    document.documentElement.classList.add("in-workspace");
    window.scrollTo(0, 0);
    switchMode(modeId || core.mode || "patrol", updateHistory);
    resizeCanvas();
  }

  function exitWorkspace(updateHistory = true) {
    inWorkspace = false;
    closeModals();
    inspectorPanel.classList.remove("open");
    document.documentElement.classList.remove("in-workspace");
    if (updateHistory) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("mode");
        url.searchParams.delete("hub");
        url.searchParams.delete("workspace");
        window.history.replaceState(null, "", url.pathname + url.search);
      } catch (_) {}
    }
  }

  function syncUrlMode(modeId) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("hub");
      url.searchParams.set("mode", modeId);
      window.history.replaceState(null, "", url.pathname + url.search);
    } catch (_) {}
  }

  function switchMode(modeId, updateHistory = true) {
    if (!modes[modeId]) return;
    core.mode = modeId;
    activeMode = modes[modeId];
    core.particles = [];
    core.floaters = [];

    document.querySelectorAll(".mode-tab").forEach((btn) => {
      const on = btn.dataset.mode === modeId;
      btn.setAttribute("aria-pressed", String(on));
      btn.classList.toggle("active", on);
    });

    arenaHint.innerHTML = activeMode.hint;
    if (defenseTools) defenseTools.style.display = "none";

    touchPatrol.style.display = modeId === "patrol" ? "flex" : "none";
    touchBreaker.style.display = modeId === "breaker" ? "flex" : "none";
    touchRunner.style.display = modeId === "runner" ? "flex" : "none";
    touchDrift.style.display = modeId === "drift" ? "flex" : "none";

    if (modeId !== "patrol") scanPrompt.classList.remove("visible");

    if (!core.reducedMotion && window.anime) {
      anime({ targets: canvas, opacity: [0.35, 1], duration: 240, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
    }
    if (updateHistory) syncUrlMode(modeId);
    if (activeMode.enter) activeMode.enter();
  }

  function renderQuestList() {
    const total = core.QUESTS.length;
    const cleared = core.discovered.size;
    clearedText.textContent = `${cleared}/${total} Reviewed`;
    mobCleared.textContent = `${cleared}/${total}`;

    const filtered = core.QUESTS.filter((q) => {
      if (questFilter === "cleared") return core.discovered.has(q.id);
      if (questFilter === "pending") return !core.discovered.has(q.id);
      return true;
    });

    questListEl.innerHTML = "";
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = questFilter === "pending"
        ? `<div>All ${total} repositories reviewed!</div><button class="hud-btn" id="resetRadarBtn" type="button">Reset Progress</button>`
        : `<div>No repositories reviewed yet — explore the 2D map to inspect modules.</div>`;
      questListEl.appendChild(empty);
      const rb = document.getElementById("resetRadarBtn");
      if (rb) {
        rb.addEventListener("click", () => {
          core.discovered.clear();
          core.save();
          questFilter = "all";
          syncFilterButtons();
          renderQuestList();
          core.toast("Progress reset", "");
        });
      }
      return;
    }

    filtered.forEach((q) => {
      const isCleared = core.discovered.has(q.id);
      const card = document.createElement("div");
      card.className = `quest-card ${q.isBoss ? "boss" : ""} ${isCleared ? "cleared" : ""}`;
      const badgeClass = isCleared ? "cleared" : q.isBoss ? "boss" : "pending";
      const badgeLabel = isCleared ? "Reviewed" : q.isBoss ? "Flagship" : `+${q.rewardXp} pts`;
      card.innerHTML = `
        <div class="qc-top">
          <span style="color:${q.isBoss ? "var(--accent-bright)" : "var(--ink-muted)"}">${q.tag}</span>
          <span class="qc-badge ${badgeClass}">${badgeLabel}</span>
        </div>
        <div class="qc-title">${q.title}</div>
        ${q.preview ? `<div class="qc-thumb-wrap"><img class="qc-thumb" src="${q.preview}" alt="${q.title} preview" loading="lazy" /></div>` : ""}
        <p class="qc-desc">${q.desc}</p>
        <div class="qc-actions">
          <button class="qc-btn warp-btn" type="button">Focus</button>
          <button class="qc-btn inspect-btn" type="button">Details</button>
          <a class="qc-btn" href="${q.url}" target="_blank" rel="noopener noreferrer">Source ↗</a>
        </div>
      `;
      card.querySelector(".warp-btn").addEventListener("click", () => {
        inspectorPanel.classList.remove("open");
        if (core.mode !== "patrol") switchMode("patrol");
        modes.patrol.warpTo(q);
      });
      card.querySelector(".inspect-btn").addEventListener("click", () => openPortalModal(q));
      questListEl.appendChild(card);
    });

    if (!core.reducedMotion && window.anime) {
      anime({
        targets: questListEl.querySelectorAll(".quest-card"),
        opacity: [0, 1],
        translateY: [10, 0],
        delay: anime.stagger(32),
        duration: 260,
        easing: "cubicBezier(0.22, 1, 0.36, 1)",
      });
    }
  }

  function syncFilterButtons() {
    document.querySelectorAll(".filter-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.filter === questFilter));
    });
  }
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      questFilter = btn.dataset.filter;
      syncFilterButtons();
      renderQuestList();
    });
  });

  function openPortalModal(portal) {
    core.modalOpen = true;
    if (!core.discovered.has(portal.id)) {
      core.discovered.add(portal.id);
      core.gainXp(portal.rewardXp, `${portal.title} inspected`, portal.isBoss ? "" : "mint", false);
      core.sfx("boss");
      renderQuestList();
    }
    document.getElementById("modalKicker").textContent = portal.tag;
    const prevWrap = document.getElementById("modalPreviewWrap");
    const prevEl = document.getElementById("modalPreview");
    if (prevWrap && prevEl) {
      if (portal.preview) {
        prevEl.src = portal.preview;
        prevEl.alt = `${portal.title} preview`;
        prevWrap.style.display = "block";
      } else {
        prevEl.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
        prevWrap.style.display = "none";
      }
    }
    document.getElementById("modalTitle").textContent = portal.title;
    document.getElementById("modalDesc").textContent = portal.desc;
    document.getElementById("modalExtra").textContent = portal.extra;
    document.getElementById("modalChips").innerHTML = portal.tech.map((t) => `<span class="chip">${t}</span>`).join("");
    document.getElementById("modalOpenRepo").href = portal.url;
    const sec = document.getElementById("modalSecondaryRepo");
    if (portal.secondaryUrl) {
      sec.style.display = "inline-flex";
      sec.href = portal.secondaryUrl;
    } else {
      sec.style.display = "none";
    }
    if (questModal.showModal) questModal.showModal();
    if (!core.reducedMotion && window.anime) {
      anime({ targets: questModal, opacity: [0, 1], translateY: [12, 0], duration: 220, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
      if (portal.preview && prevWrap) {
        anime({ targets: prevWrap, opacity: [0, 1], scale: [0.97, 1], duration: 300, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
      }
      anime({
        targets: "#modalChips .chip",
        opacity: [0, 1],
        translateY: [6, 0],
        delay: anime.stagger(28, { start: 80 }),
        duration: 220,
        easing: "cubicBezier(0.22, 1, 0.36, 1)",
      });
    }
  }

  function openArcadeHub() {
    core.modalOpen = true;
    arcadeGrid.innerHTML = core.MODES.map((m) => `
      <div class="hub-card ${core.mode === m.id ? "active" : ""}">
        <div class="hub-art">${MODE_THUMBS[m.id] || ""}</div>
        <div class="hub-top">
          <span class="hub-num">${m.num} · ${m.tag}</span>
          <span class="hub-best">Best: ${core.best[m.id] || 0}</span>
        </div>
        <h3 class="hub-title">${m.name}</h3>
        <p class="hub-desc">${m.desc}</p>
        <button class="hud-btn hud-btn-primary hub-play" data-launch="${m.id}" type="button">
          ${core.mode === m.id ? "Resume Demo →" : "Open Demo →"}
        </button>
      </div>
    `).join("");
    arcadeGrid.querySelectorAll(".hub-play").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModals();
        switchMode(btn.dataset.launch, true);
      });
    });
    if (arcadeModal.showModal) arcadeModal.showModal();
    if (!core.reducedMotion && window.anime) {
      anime({ targets: arcadeModal, opacity: [0, 1], translateY: [10, 0], duration: 180, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
    }
  }

  function closeModals() {
    core.modalOpen = false;
    if (questModal.open && questModal.close) questModal.close();
    if (arcadeModal.open && arcadeModal.close) arcadeModal.close();
  }

  document.getElementById("modalCloseX").addEventListener("click", closeModals);
  document.getElementById("modalResume").addEventListener("click", closeModals);
  document.getElementById("arcadeCloseX").addEventListener("click", closeModals);
  document.getElementById("openArcadeHub").addEventListener("click", openArcadeHub);
  questModal.addEventListener("close", () => { core.modalOpen = false; });
  arcadeModal.addEventListener("close", () => { core.modalOpen = false; });

  [questModal, arcadeModal].forEach((dlg) => {
    dlg.addEventListener("click", (e) => {
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModals();
    });
  });

  // Mode Switch Tabs
  document.querySelectorAll(".mode-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchMode(btn.dataset.mode));
  });

  // Defense Tools hidden (removed in favor of Nitro Drift)

  // Audio & Motion Toggles
  document.getElementById("soundBtn").addEventListener("click", (e) => {
    core.soundOn = !core.soundOn;
    e.currentTarget.setAttribute("aria-pressed", String(core.soundOn));
    e.currentTarget.textContent = core.soundOn ? "Audio: On" : "Audio: Off";
    e.currentTarget.classList.toggle("active", core.soundOn);
    if (core.soundOn) core.sfx("pickup");
  });
  const motionBtn = document.getElementById("motionBtn");

  function syncMotionPreference() {
    document.documentElement.classList.toggle("motion-off", core.reducedMotion);
    motionBtn.setAttribute("aria-pressed", String(core.reducedMotion));
    motionBtn.textContent = core.reducedMotion ? "Motion: Off" : "Motion: On";
  }

  syncMotionPreference();

  motionBtn.addEventListener("click", () => {
    core.reducedMotion = !core.reducedMotion;
    syncMotionPreference();
  });

  const enterHeroBtn = document.getElementById("enterWorkspaceHero");
  if (enterHeroBtn) enterHeroBtn.addEventListener("click", () => enterWorkspace("patrol", true));
  const enterLabBtn = document.getElementById("enterWorkspaceLabBtn");
  if (enterLabBtn) enterLabBtn.addEventListener("click", () => {
    enterWorkspace("patrol", true);
    openArcadeHub();
  });
  const backBtn = document.getElementById("backToPortfolioBtn");
  if (backBtn) backBtn.addEventListener("click", () => exitWorkspace(true));
  const dirBtn = document.getElementById("openLabDirectoryBtn");
  if (dirBtn) dirBtn.addEventListener("click", () => {
    enterWorkspace("patrol", true);
    if (window.innerWidth <= 960) inspectorPanel.classList.add("open");
  });
  document.querySelectorAll("[data-launch-mode]").forEach((btn) => {
    btn.addEventListener("click", () => enterWorkspace(btn.dataset.launchMode, true));
  });
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".nav-link").forEach((n) => n.classList.toggle("active", n === link));
    });
  });

  document.getElementById("mobileQuestToggle").addEventListener("click", () => inspectorPanel.classList.toggle("open"));
  document.getElementById("closeInspector").addEventListener("click", () => inspectorPanel.classList.remove("open"));
  scanPrompt.addEventListener("click", () => { if (activeMode.onActionB) activeMode.onActionB(); });

  // Keyboard Input
  function syncKeyInput() {
    input.up = keys.has("w") || keys.has("arrowup");
    input.down = keys.has("s") || keys.has("arrowdown");
    input.left = keys.has("a") || keys.has("arrowleft");
    input.right = keys.has("d") || keys.has("arrowright");
  }
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModals();
      inspectorPanel.classList.remove("open");
      return;
    }
    if (!inWorkspace || core.modalOpen) return;
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    keys.add(k);
    syncKeyInput();
    if (k === "h") { openArcadeHub(); return; }
    if (k === "1" && e.shiftKey) { switchMode("patrol"); return; }
    if (k === "2" && e.shiftKey) { switchMode("breaker"); return; }
    if (k === "3" && e.shiftKey) { switchMode("runner"); return; }
    if (k === "4" && e.shiftKey) { switchMode("drift"); return; }
    if (activeMode.onKeyDown) activeMode.onKeyDown(k);
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.key.toLowerCase());
    syncKeyInput();
  });

  // Canvas Pointer Input
  canvas.addEventListener("pointerdown", (e) => {
    if (!ctx || core.modalOpen) return;
    const rect = canvas.getBoundingClientRect();
    if (activeMode.onPointerDown) activeMode.onPointerDown(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!ctx || core.modalOpen) return;
    if (activeMode.onPointerMove) {
      const rect = canvas.getBoundingClientRect();
      activeMode.onPointerMove(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    }
  });

  // Touch Buttons Binding Helper
  function bindHoldBtn(selector, dirKey) {
    document.querySelectorAll(selector).forEach((btn) => {
      const setOn = (on) => {
        input[dirKey || btn.dataset.dir] = on;
        btn.classList.toggle("active", on);
      };
      btn.addEventListener("pointerdown", (e) => { e.preventDefault(); setOn(true); });
      btn.addEventListener("pointerup", () => setOn(false));
      btn.addEventListener("pointercancel", () => setOn(false));
      btn.addEventListener("pointerleave", () => setOn(false));
    });
  }
  bindHoldBtn(".dpad-btn", null);
  bindHoldBtn(".brk-left", "left");
  bindHoldBtn(".brk-right", "right");
  bindHoldBtn(".drift-left", "left");
  bindHoldBtn(".drift-right", "right");

  document.getElementById("touchFire").addEventListener("click", () => modes.patrol.onActionA());
  touchScanBtn.addEventListener("click", () => modes.patrol.onActionB());
  document.getElementById("touchBreakerLaunch").addEventListener("click", () => modes.breaker.onActionA());
  document.getElementById("touchBreakerReset").addEventListener("click", () => modes.breaker.onActionB());
  document.getElementById("touchRunnerJump").addEventListener("pointerdown", (e) => { e.preventDefault(); modes.runner.onActionA(); });
  document.getElementById("touchRunnerSlide").addEventListener("pointerdown", (e) => { e.preventDefault(); modes.runner.onActionB(); });
  document.getElementById("touchDriftBoost").addEventListener("pointerdown", (e) => { e.preventDefault(); modes.drift.onActionA(); });
  document.getElementById("touchDriftReset").addEventListener("click", () => modes.drift.onActionB());

  // Canvas Fallback
  if (!ctx) {
    canvas.style.display = "none";
    const fb = document.getElementById("canvasFallback");
    fb.classList.add("active");
    fb.innerHTML = `<h2 style="font-family:var(--sans);margin-top:0;">Project Repository Directory</h2>` +
      core.QUESTS.map((q) => `<p><a href="${q.url}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-bright);font-family:var(--mono);">${q.title}</a> — ${q.desc}</p>`).join("");
    renderQuestList();
    syncTopHud(false);
    return;
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w && h && (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr))) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
  }
  window.addEventListener("resize", resizeCanvas);

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (!inWorkspace) {
      requestAnimationFrame(frame);
      return;
    }
    resizeCanvas();

    if (!core.modalOpen) {
      activeMode.update(dt, input, canvas.clientWidth, canvas.clientHeight);
      core.updateEffects(dt);
    }

    // Update Patrol Scan prompt if active
    if (core.mode === "patrol") {
      const np = modes.patrol.getNearbyPortal();
      if (np) {
        scanPrompt.textContent = window.innerWidth <= 640 ? `Inspect ${np.title}` : `Inspect ${np.title} (E or Click)`;
        scanPrompt.classList.add("visible");
        touchScanBtn.classList.add("ready");
        touchScanBtn.disabled = false;
        touchScanBtn.textContent = "Inspect Details";
      } else {
        scanPrompt.classList.remove("visible");
        touchScanBtn.classList.remove("ready");
        touchScanBtn.disabled = true;
        touchScanBtn.textContent = "Move Near Node";
      }
    }

    // Update Inspector telemetry
    const st = activeMode.getStats();
    statA.textContent = st.a;
    statB.textContent = st.b;
    statC.textContent = st.c;
    statBest.textContent = `Best: ${st.best}`;

    // Render active canvas
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#090D12";
    ctx.fillRect(0, 0, cw, ch);
    if (core.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * core.shake, (Math.random() - 0.5) * core.shake);
    }
    activeMode.draw(ctx, cw, ch, now);
    ctx.restore();

    if (miniCtx && activeMode.drawMinimap) {
      miniCtx.fillStyle = "#070A0F";
      miniCtx.fillRect(0, 0, 128, 80);
      activeMode.drawMinimap(miniCtx);
    }

    requestAnimationFrame(frame);
  }

  const initRoute = resolveInitialMode();
  renderFeaturedProjects();
  renderQuestList();
  syncTopHud(false);
  if (initRoute.wantWorkspace) {
    enterWorkspace(initRoute.modeId, false);
    if (initRoute.wantHub) openArcadeHub();
  } else {
    switchMode(initRoute.modeId, false);
  }
  requestAnimationFrame(frame);
})();