/* Arcade App Orchestrator: 4-Mode Cartridge Switcher, Adaptive Desktop/Mobile Controls, Modals & Loop */
(function () {
  const core = window.SVGameCore.createCore();

  const modes = {
    patrol: window.createPatrolMode(core),
    breaker: window.createBreakerMode(core),
    runner: window.createRunnerMode(core),
    defense: window.createDefenseMode(core),
  };

  let activeMode = modes.patrol;
  let questFilter = "all";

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
  const touchDefense = document.getElementById("touchDefense");
  const touchScanBtn = document.getElementById("touchScan");

  const input = { up: false, down: false, left: false, right: false };
  const keys = new Set();

  function syncTopHud(rankedUp) {
    rankChip.textContent = core.RANKS[core.rankIdx].label;
    comboChip.textContent = `x${core.combo} COMBO`;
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
        update: () => { xpVal.textContent = `${core.displayXp} XP`; },
      });
      anime({ targets: xpFill, width: `${pct}%`, duration: 340, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
      if (rankedUp) {
        anime({ targets: rankChip, scale: [1, 1.14, 1], duration: 360, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
      }
    } else {
      core.displayXp = core.xp;
      xpVal.textContent = `${core.xp} XP`;
      xpFill.style.width = `${pct}%`;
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

  function switchMode(modeId) {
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
    defenseTools.style.display = modeId === "defense" ? "grid" : "none";

    touchPatrol.style.display = modeId === "patrol" ? "flex" : "none";
    touchBreaker.style.display = modeId === "breaker" ? "flex" : "none";
    touchRunner.style.display = modeId === "runner" ? "flex" : "none";
    touchDefense.style.display = modeId === "defense" ? "flex" : "none";

    if (modeId !== "patrol") scanPrompt.classList.remove("visible");

    if (!core.reducedMotion && window.anime) {
      anime({ targets: canvas, opacity: [0.35, 1], duration: 240, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
    }
    if (activeMode.enter) activeMode.enter();
  }

  function renderQuestList() {
    const cleared = core.discovered.size;
    clearedText.textContent = `${cleared}/7 CLEARED`;
    mobCleared.textContent = `${cleared}/7`;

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
        ? `<div>ALL 7 PORTALS SCANNED!</div><button class="hud-btn" id="resetRadarBtn" type="button">RESET RADAR</button>`
        : `<div>NO SECTORS MATCHED YET — PLAY SECTOR PATROL TO SCAN.</div>`;
      questListEl.appendChild(empty);
      const rb = document.getElementById("resetRadarBtn");
      if (rb) {
        rb.addEventListener("click", () => {
          core.discovered.clear();
          core.save();
          questFilter = "all";
          syncFilterButtons();
          renderQuestList();
          core.toast("RADAR RESET", "");
        });
      }
      return;
    }

    filtered.forEach((q) => {
      const isCleared = core.discovered.has(q.id);
      const card = document.createElement("div");
      card.className = `quest-card ${q.isBoss ? "boss" : ""} ${isCleared ? "cleared" : ""}`;
      const badgeClass = isCleared ? "cleared" : q.isBoss ? "boss" : "pending";
      const badgeLabel = isCleared ? "CLEARED" : q.isBoss ? "BOSS S-RANK" : `+${q.rewardXp} XP`;
      card.innerHTML = `
        <div class="qc-top">
          <span style="color:${q.isBoss ? "#FF7E5F" : "#8E9BB0"}">[${q.num}] ${q.tag}</span>
          <span class="qc-badge ${badgeClass}">${badgeLabel}</span>
        </div>
        <div class="qc-title">${q.title}</div>
        <p class="qc-desc">${q.desc}</p>
        <div class="qc-actions">
          <button class="qc-btn warp-btn" type="button">WARP</button>
          <button class="qc-btn inspect-btn" type="button">INSPECT</button>
          <a class="qc-btn" href="${q.url}" target="_blank" rel="noopener noreferrer">REPO ↗</a>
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
      core.gainXp(portal.rewardXp, `${portal.title} SCANNED`, portal.isBoss ? "coral" : "mint", false);
      core.sfx("boss");
      renderQuestList();
    }
    document.getElementById("modalKicker").textContent = portal.tag;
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
      anime({ targets: questModal, opacity: [0, 1], translateY: [10, 0], duration: 180, easing: "cubicBezier(0.22, 1, 0.36, 1)" });
    }
  }

  function openArcadeHub() {
    core.modalOpen = true;
    arcadeGrid.innerHTML = core.MODES.map((m) => `
      <div class="hub-card ${core.mode === m.id ? "active" : ""}">
        <div class="hub-top">
          <span class="hub-num">${m.num} // ${m.tag}</span>
          <span class="hub-best">BEST: ${core.best[m.id] || 0}</span>
        </div>
        <h3 class="hub-title">${m.name}</h3>
        <p class="hub-desc">${m.desc}</p>
        <button class="hud-btn hud-btn-amber hub-play" data-launch="${m.id}" type="button">
          ${core.mode === m.id ? "RESUME GAME ▸" : "LAUNCH MODE ▸"}
        </button>
      </div>
    `).join("");
    arcadeGrid.querySelectorAll(".hub-play").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModals();
        switchMode(btn.dataset.launch);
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

  // Defense Turret Tool Selector (Desktop + Mobile)
  function syncToolButtons(tool) {
    modes.defense.setTool(tool);
    document.querySelectorAll(".tool-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
    });
  }
  document.querySelectorAll(".tool-btn").forEach((b) => {
    b.addEventListener("click", () => syncToolButtons(b.dataset.tool));
  });
  document.getElementById("nextWaveBtn").addEventListener("click", () => modes.defense.onActionA());
  document.getElementById("mobNextWave").addEventListener("click", () => modes.defense.onActionA());

  // Sound & Motion Toggles
  document.getElementById("soundBtn").addEventListener("click", (e) => {
    core.soundOn = !core.soundOn;
    e.currentTarget.setAttribute("aria-pressed", String(core.soundOn));
    e.currentTarget.textContent = core.soundOn ? "SFX: ON" : "SFX: OFF";
    e.currentTarget.classList.toggle("active", core.soundOn);
    if (core.soundOn) core.sfx("pickup");
  });
  const motionBtn = document.getElementById("motionBtn");
  motionBtn.setAttribute("aria-pressed", String(core.reducedMotion));
  motionBtn.textContent = core.reducedMotion ? "MOTION: OFF" : "MOTION: ON";
  motionBtn.addEventListener("click", () => {
    core.reducedMotion = !core.reducedMotion;
    motionBtn.setAttribute("aria-pressed", String(core.reducedMotion));
    motionBtn.textContent = core.reducedMotion ? "MOTION: OFF" : "MOTION: ON";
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
    if (core.modalOpen) return;
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    keys.add(k);
    syncKeyInput();
    if (k === "h") { openArcadeHub(); return; }
    if (k === "1" && e.shiftKey) { switchMode("patrol"); return; }
    if (k === "2" && e.shiftKey) { switchMode("breaker"); return; }
    if (k === "3" && e.shiftKey) { switchMode("runner"); return; }
    if (k === "4" && e.shiftKey) { switchMode("defense"); return; }
    if (activeMode.onKeyDown) activeMode.onKeyDown(k);
    if (core.mode === "defense" && ["1", "2", "3"].includes(k)) {
      syncToolButtons(modes.defense.getSelectedTool());
    }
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

  document.getElementById("touchFire").addEventListener("click", () => modes.patrol.onActionA());
  touchScanBtn.addEventListener("click", () => modes.patrol.onActionB());
  document.getElementById("touchBreakerLaunch").addEventListener("click", () => modes.breaker.onActionA());
  document.getElementById("touchBreakerReset").addEventListener("click", () => modes.breaker.onActionB());
  document.getElementById("touchRunnerJump").addEventListener("pointerdown", (e) => { e.preventDefault(); modes.runner.onActionA(); });
  document.getElementById("touchRunnerSlide").addEventListener("pointerdown", (e) => { e.preventDefault(); modes.runner.onActionB(); });

  // Canvas Fallback
  if (!ctx) {
    canvas.style.display = "none";
    const fb = document.getElementById("canvasFallback");
    fb.classList.add("active");
    fb.innerHTML = `<h2 style="font-family:var(--disp);margin-top:0;">Quest Sector Directory</h2>` +
      core.QUESTS.map((q) => `<p><a href="${q.url}" target="_blank" rel="noopener noreferrer" style="color:var(--amber-bright);font-family:var(--mono);">${q.title}</a> — ${q.desc}</p>`).join("");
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
    resizeCanvas();

    if (!core.modalOpen) {
      activeMode.update(dt, input, canvas.clientWidth, canvas.clientHeight);
      core.updateEffects(dt);
    }

    // Update Patrol Scan prompt if active
    if (core.mode === "patrol") {
      const np = modes.patrol.getNearbyPortal();
      if (np) {
        scanPrompt.textContent = window.innerWidth <= 640 ? `SCAN [${np.title}] ▸` : `SCAN [${np.title}] — PRESS E / CLICK`;
        scanPrompt.classList.add("visible");
        touchScanBtn.classList.add("ready");
        touchScanBtn.disabled = false;
        touchScanBtn.textContent = `SCAN ${np.isBoss ? "BOSS" : "PORTAL"}`;
      } else {
        scanPrompt.classList.remove("visible");
        touchScanBtn.classList.remove("ready");
        touchScanBtn.disabled = true;
        touchScanBtn.textContent = "MOVE TO PORTAL";
      }
    }

    // Update Inspector telemetry
    const st = activeMode.getStats();
    statA.textContent = st.a;
    statB.textContent = st.b;
    statC.textContent = st.c;
    statBest.textContent = `BEST: ${st.best}`;

    // Render active canvas
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#0C0E12";
    ctx.fillRect(0, 0, cw, ch);
    if (core.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * core.shake, (Math.random() - 0.5) * core.shake);
    }
    activeMode.draw(ctx, cw, ch, now);
    ctx.restore();

    if (miniCtx && activeMode.drawMinimap) {
      miniCtx.fillStyle = "#090B0E";
      miniCtx.fillRect(0, 0, 128, 80);
      activeMode.drawMinimap(miniCtx);
    }

    requestAnimationFrame(frame);
  }

  renderQuestList();
  syncTopHud(false);
  switchMode("patrol");
  requestAnimationFrame(frame);
})();
