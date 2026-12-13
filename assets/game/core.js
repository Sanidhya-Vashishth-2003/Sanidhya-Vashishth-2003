/* Shared Workspace Core: Persistent Scores, WebAudio Feedback, Particles, Floating Text & Project Directory */
(function (global) {
  const STORAGE_KEY = "sv_arcade_profile_v1";

  const RANKS = [
    { min: 0, label: "Systems Engineer" },
    { min: 250, label: "Builder · Tier 2" },
    { min: 700, label: "Systems · Tier 3" },
    { min: 1500, label: "Architect · Tier 4" },
  ];

  const QUESTS = [
    {
      id: "swiftdesk", num: 1, tag: "Flagship · Cross-Platform", title: "SwiftDesk",
      x: 800, y: 185, radius: 52, isBoss: true, rewardXp: 200,
      preview: "./assets/previews/swiftdesk.webp",
      tech: ["Python", "Kotlin", "Jetpack Compose", "FastAPI", "DXGI <=60FPS", "X25519 + AES-256"],
      desc: "Low-latency, end-to-end encrypted remote desktop for Windows and Android (Laptop ↔ Laptop, Mobile ↔ Mobile, Laptop ↔ Mobile) over LAN/Wi-Fi and internet wireless.",
      extra: "Includes 4-tier transport fallback, 35s resume after connection drops, and pixel-accurate Android accessibility pointer mapping.",
      url: "https://github.com/Sanidhya-Vashishth-2003/SwiftDesk",
    },
    {
      id: "amazon-mapping", num: 2, tag: "01 · E-Commerce Ops", title: "amazon-clothing-mapping",
      x: 270, y: 270, radius: 38, isBoss: false, rewardXp: 100,
      preview: "./assets/previews/amazon-clothing-mapping.webp",
      tech: ["Python", "FastAPI", "Google Sheets", "Scraper"],
      desc: "Automated Amazon catalog price, deal, and buybox seller monitor built for clean e-commerce ops tracking.",
      extra: "Uses sanitized demo catalogs, scheduled scan cycles, Excel reporting, and configurable alerts.",
      url: "https://github.com/Sanidhya-Vashishth-2003/amazon-clothing-mapping",
    },
    {
      id: "thermal-printer", num: 3, tag: "02 · Desktop Printing", title: "thermal-batch-label-printer",
      x: 340, y: 740, radius: 38, isBoss: false, rewardXp: 100,
      preview: "./assets/previews/thermal-batch-label-printer.webp",
      tech: ["Python", "PyWebView", "TSPL", "Windows GDI"],
      desc: "Desktop thermal barcode label batch printer supporting native TSPL, Windows GDI, and .NET fallback.",
      extra: "Features barcode PNG caching, Excel batch queue loading, and dual desktop/HTTP runtime.",
      url: "https://github.com/Sanidhya-Vashishth-2003/thermal-batch-label-printer",
    },
    {
      id: "myntra-extension", num: 4, tag: "03 · Browser Extension", title: "myntra-order-processing-extension",
      x: 800, y: 690, radius: 38, isBoss: false, rewardXp: 100,
      preview: "./assets/previews/myntra-extension.webp",
      tech: ["JavaScript", "Chrome MV3", "HUD Overlays", "Offline Simulator"],
      desc: "Manifest V3 Chrome extension automating warehouse picklist packing and manual tracking label reprints.",
      extra: "Includes 8 live HUD overlay themes, checkpoint auto-resume, and a standalone simulator testbed.",
      url: "https://github.com/Sanidhya-Vashishth-2003/myntra-order-processing-extension",
    },
    {
      id: "fullstack", num: 5, tag: "04 · Full-Stack", title: "frontend + backend",
      x: 1330, y: 270, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["JavaScript", "Node.js", "REST APIs"],
      desc: "Decoupled client frontend and Node.js backend service modules structured for maintainable full-stack workflows.",
      extra: "Pairs both UI client source and companion backend REST services.",
      url: "https://github.com/Sanidhya-Vashishth-2003/frontend",
      secondaryUrl: "https://github.com/Sanidhya-Vashishth-2003/backend",
    },
    {
      id: "java", num: 6, tag: "05 · OOP Architecture", title: "JAVA_Programs",
      x: 1260, y: 740, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["Java", "OOP", "Data Structures"],
      desc: "Object-oriented Java implementations covering core abstractions, algorithms, and classical problem sets.",
      extra: "Emphasis on clean class hierarchies and modular problem solving.",
      url: "https://github.com/Sanidhya-Vashishth-2003/JAVA_Programs",
    },
    {
      id: "python", num: 7, tag: "06 · Scripting", title: "Python-Programming",
      x: 560, y: 845, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["Python", "Utilities", "Algorithms"],
      desc: "Modular Python automation scripts, utilities, and structured foundational logic modules.",
      extra: "Covers core Python idioms, file processing, and algorithmic exercises.",
      url: "https://github.com/Sanidhya-Vashishth-2003/Python-Programming",
    },
    {
      id: "cpp", num: 8, tag: "07 · Systems Core", title: "C-Programming-",
      x: 1040, y: 845, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["C", "C++", "Memory & DSA"],
      desc: "Low-level C and C++ implementations covering memory management, pointers, data structures, and systems fundamentals.",
      extra: "Hands-on foundation in low-level data structures and execution performance.",
      url: "https://github.com/Sanidhya-Vashishth-2003/C-Programming-",
    },
  ];

  const MODES = [
    { id: "patrol", num: "01", name: "Project Navigator", tag: "Interactive Map", desc: "Explore a 2D map of 8 shipped repositories, clear active nodes, and inspect project previews." },
    { id: "breaker", num: "02", name: "Brick Breaker", tag: "Physics Arcade", desc: "Precision paddle-and-ball arcade physics featuring multi-ball splits, wide paddle, and dual-beam upgrades." },
    { id: "runner", num: "03", name: "Skyline Runner", tag: "Side-Scrolling", desc: "Multi-layer night cityscape runner with sky-bridges, obstacle slides, and magnetic boost cells." },
    { id: "drift", num: "04", name: "Highway Express", tag: "Traffic Racer", desc: "Four-lane expressway traffic dodger with boost pacing, lane tracking, and slipstream passing." },
  ];

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          xp: Number(parsed.xp) || 0,
          discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
          best: Object.assign({ patrol: 0, breaker: 0, runner: 0, drift: 0 }, parsed.best || {}),
        };
      }
    } catch (_) {}
    return { xp: 0, discovered: [], best: { patrol: 0, breaker: 0, runner: 0, drift: 0 } };
  }

  function createCore() {
    const saved = loadSave();
    let audioCtx = null;

    const core = {
      RANKS,
      QUESTS,
      MODES,
      xp: saved.xp,
      displayXp: saved.xp,
      rankIdx: RANKS.reduce((a, r, i) => (saved.xp >= r.min ? i : a), 0),
      combo: 1,
      lastScoreAt: 0,
      discovered: new Set(saved.discovered),
      best: saved.best,
      mode: "patrol",
      soundOn: false,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      modalOpen: false,
      shake: 0,
      particles: [],
      floaters: [],
      onUiSync: null,
      onToast: null,
      onOpenModal: null,
      onRenderInspector: null,

      save() {
        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              xp: core.xp,
              discovered: Array.from(core.discovered),
              best: core.best,
            })
          );
        } catch (_) {}
      },

      sfx(kind) {
        if (!core.soundOn) return;
        try {
          if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          if (audioCtx.state === "suspended") audioCtx.resume();
          const t = audioCtx.currentTime;
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          const presets = {
            shoot: [480, 300, 0.06, "triangle", 0.04],
            hit: [240, 140, 0.10, "sine", 0.045],
            brick: [600, 420, 0.06, "triangle", 0.045],
            pickup: [660, 880, 0.10, "sine", 0.045],
            jump: [300, 520, 0.10, "triangle", 0.045],
            dash: [400, 240, 0.08, "triangle", 0.04],
            turret: [460, 680, 0.08, "triangle", 0.04],
            boss: [520, 920, 0.22, "sine", 0.05],
            damage: [180, 90, 0.16, "triangle", 0.05],
            rankup: [587, 988, 0.24, "sine", 0.05],
          };
          const [f0, f1, dur, type, vol] = presets[kind] || presets.pickup;
          osc.type = type;
          osc.frequency.setValueAtTime(f0, t);
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
          gain.gain.setValueAtTime(vol, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(t);
          osc.stop(t + dur);
        } catch (_) {}
      },

      toast(msg, tone) {
        if (core.onToast) core.onToast(msg, tone || "");
      },

      updateBest(modeId, score) {
        if (score > (core.best[modeId] || 0)) {
          core.best[modeId] = Math.floor(score);
          core.save();
          if (core.onUiSync) core.onUiSync(false);
          return true;
        }
        return false;
      },

      gainXp(base, reason, tone, allowCombo) {
        const now = performance.now();
        if (allowCombo !== false) {
          core.combo = now - core.lastScoreAt < 3800 ? Math.min(4, core.combo + 1) : 1;
          core.lastScoreAt = now;
        }
        const pts = Math.round(base * (allowCombo === false ? 1 : core.combo));
        core.xp += pts;
        const nextRankIdx = RANKS.reduce((a, r, i) => (core.xp >= r.min ? i : a), 0);
        const rankedUp = nextRankIdx > core.rankIdx;
        if (rankedUp) {
          core.rankIdx = nextRankIdx;
          core.toast(`Milestone reached: ${RANKS[core.rankIdx].label}`, "mint");
          core.sfx("rankup");
        } else if (reason) {
          core.toast(`+${pts} pts · ${reason}`, tone || "");
        }
        core.save();
        if (core.onUiSync) core.onUiSync(rankedUp);
        return pts;
      },

      emitBurst(x, y, color, count) {
        if (core.reducedMotion) return;
        for (let i = 0; i < count; i++) {
          if (core.particles.length > 220) core.particles.shift();
          const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
          const spd = 65 + Math.random() * 175;
          core.particles.push({
            x, y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            life: 0.42 + Math.random() * 0.2,
            maxLife: 0.62,
            size: 2.5 + Math.random() * 2.5,
            color,
          });
        }
      },

      floatText(x, y, text, color) {
        if (core.reducedMotion) return;
        if (core.floaters.length > 30) core.floaters.shift();
        core.floaters.push({ x, y, text, color: color || "#60A5FA", life: 0.75 });
      },

      kickShake(amount) {
        if (!core.reducedMotion) core.shake = Math.min(10, Math.max(core.shake, amount));
      },

      updateEffects(dt) {
        if (core.shake > 0) core.shake = Math.max(0, core.shake - dt * 36);
        for (let i = core.particles.length - 1; i >= 0; i--) {
          const p = core.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.life -= dt;
          if (p.life <= 0) core.particles.splice(i, 1);
        }
        for (let i = core.floaters.length - 1; i >= 0; i--) {
          const f = core.floaters[i];
          f.y -= 36 * dt;
          f.life -= dt;
          if (f.life <= 0) core.floaters.splice(i, 1);
        }
      },

      drawEffects(ctx) {
        core.particles.forEach((p) => {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        });
        ctx.globalAlpha = 1;
        ctx.font = "600 12px 'JetBrains Mono', Consolas, monospace";
        ctx.textAlign = "center";
        core.floaters.forEach((f) => {
          ctx.fillStyle = f.color;
          ctx.globalAlpha = Math.min(1, f.life * 2);
          ctx.fillText(f.text, f.x, f.y);
        });
        ctx.globalAlpha = 1;
      },

      drawGrid(ctx, w, h, step, offsetX, offsetY) {
        ctx.strokeStyle = "#161E2E";
        ctx.lineWidth = 1;
        const sx = -(offsetX || 0) % step;
        const sy = -(offsetY || 0) % step;
        for (let gx = sx; gx <= w; gx += step) {
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
        }
        for (let gy = sy; gy <= h; gy += step) {
          ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
        }
      },
    };

    return core;
  }

  global.SVGameCore = { createCore };
})(window);