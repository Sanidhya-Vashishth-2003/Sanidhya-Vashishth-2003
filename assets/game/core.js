/* Shared Game Core: Persistent Ranks/Scores, WebAudio SFX, Particle Pool, Floating Combat Text, Quests */
(function (global) {
  const STORAGE_KEY = "sv_arcade_profile_v1";

  const RANKS = [
    { min: 0, label: "RECON_01" },
    { min: 150, label: "SYS_02" },
    { min: 350, label: "NET_03" },
    { min: 650, label: "CORE_04" },
    { min: 1000, label: "APEX_05" },
    { min: 1600, label: "TITAN_06" },
    { min: 2500, label: "LEGEND_07" },
  ];

  const QUESTS = [
    {
      id: "swiftdesk", num: 1, tag: "BOSS QUEST // S-RANK", title: "SwiftDesk",
      x: 800, y: 185, radius: 52, isBoss: true, rewardXp: 200,
      tech: ["Python", "Kotlin", "Jetpack Compose", "FastAPI", "DXGI <=60FPS", "X25519 + AES-256"],
      desc: "Free, ultra-fast E2EE remote desktop for Windows and Android (Laptop ↔ Laptop, Mobile ↔ Mobile, Laptop ↔ Mobile) over LAN/Wi-Fi and Internet Wireless.",
      extra: "Features 4-tier transport, 35s resume after drops, and pixel-accurate Android accessibility cursor.",
      url: "https://github.com/Sanidhya-Vashishth-2003/SwiftDesk",
    },
    {
      id: "parekh", num: 2, tag: "QUEST 01 // WEB OPS", title: "parekh-consultancy-service",
      x: 270, y: 270, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["HTML5", "CSS3", "Responsive Web"],
      desc: "Production client website built for Parekh Consultancy Service, a tax consultant and financial advisory firm.",
      extra: "Structured service navigation and direct consultation workflows.",
      url: "https://github.com/Sanidhya-Vashishth-2003/parekh-consultancy-service",
    },
    {
      id: "astronaveen", num: 3, tag: "QUEST 02 // FRONTEND", title: "Astronaveen",
      x: 340, y: 740, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["React", "JavaScript", "Component UI"],
      desc: "Interactive frontend web application built with modular React components and responsive state transitions.",
      extra: "Clean visual flow tailored for interactive client presentation.",
      url: "https://github.com/Sanidhya-Vashishth-2003/Astronaveen",
    },
    {
      id: "fullstack", num: 4, tag: "QUEST 03 // FULL-STACK", title: "frontend + backend",
      x: 1330, y: 270, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["JavaScript", "Node.js", "REST APIs"],
      desc: "Separated client frontend and Node.js backend service modules structured for scalable full-stack workflows.",
      extra: "Includes both frontend UI and companion backend repository.",
      url: "https://github.com/Sanidhya-Vashishth-2003/frontend",
      secondaryUrl: "https://github.com/Sanidhya-Vashishth-2003/backend",
    },
    {
      id: "java", num: 5, tag: "QUEST 04 // OOP ARSENAL", title: "JAVA_Programs",
      x: 1260, y: 740, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["Java", "OOP", "Data Structures"],
      desc: "Object-oriented Java programs tackling core abstractions, algorithms, and classical problem-solving sets.",
      extra: "Strong emphasis on clean class hierarchies and modularity.",
      url: "https://github.com/Sanidhya-Vashishth-2003/JAVA_Programs",
    },
    {
      id: "python", num: 6, tag: "QUEST 05 // AUTOMATION", title: "Python-Programming",
      x: 560, y: 815, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["Python", "Utilities", "Logic"],
      desc: "Modular Python scripts, utility tools, and foundational problem-solving modules written for readability.",
      extra: "Covers core language idioms, automation, and algorithmic drills.",
      url: "https://github.com/Sanidhya-Vashishth-2003/Python-Programming",
    },
    {
      id: "cpp", num: 7, tag: "QUEST 06 // SYSTEMS CORE", title: "C-Programming-",
      x: 1040, y: 815, radius: 38, isBoss: false, rewardXp: 100,
      tech: ["C", "C++", "Memory & DSA"],
      desc: "Low-level C and C++ implementations covering memory control, pointers, data structures, and systems fundamentals.",
      extra: "Hands-on foundation in low-level algorithmic performance.",
      url: "https://github.com/Sanidhya-Vashishth-2003/C-Programming-",
    },
  ];

  const MODES = [
    { id: "patrol", num: "01", name: "SECTOR PATROL", tag: "EXPLORE & SHOOT", desc: "Free-roam cyber-drone explorer. Blast Glitch Drones, collect Data Packets, and scan all 7 repo portals." },
    { id: "breaker", num: "02", name: "CORE BREAKER", tag: "PHYSICS ARCADE", desc: "High-speed neon brick-breaker with aimable paddle physics, Multi-Ball x3 splits, Wide Shield, & Dual Lasers." },
    { id: "runner", num: "03", name: "SKYLINE DASH", tag: "ROOFTOP PARKOUR", desc: "Multi-layer cyber-city parkour. Double-jump plasma gates, vault sky-bridges, slide under razor saws & unleash ⚡ Overdrive." },
    { id: "defense", num: "04", name: "ORBITAL DEFENSE", tag: "SCI-FI BASTION", desc: "Hover hex pads to preview firing ranges, upgrade twin Pulse/Cryo/Railgun turrets, and fire Commander Orbital Strikes." },
  ];

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          xp: Number(parsed.xp) || 0,
          discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
          best: Object.assign({ patrol: 0, breaker: 0, runner: 0, defense: 0 }, parsed.best || {}),
        };
      }
    } catch (_) {}
    return { xp: 0, discovered: [], best: { patrol: 0, breaker: 0, runner: 0, defense: 0 } };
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
            shoot: [520, 320, 0.07, "sawtooth", 0.045],
            hit: [240, 140, 0.11, "square", 0.05],
            brick: [640, 440, 0.07, "triangle", 0.05],
            pickup: [680, 960, 0.11, "sine", 0.055],
            jump: [300, 560, 0.11, "triangle", 0.05],
            dash: [420, 220, 0.09, "sawtooth", 0.04],
            turret: [480, 720, 0.09, "triangle", 0.045],
            boss: [520, 990, 0.24, "triangle", 0.06],
            damage: [180, 80, 0.19, "sawtooth", 0.06],
            rankup: [587, 1046, 0.28, "square", 0.055],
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
          core.toast(`RANK UP! PROMOTED -> ${RANKS[core.rankIdx].label}`, "mint");
          core.sfx("rankup");
        } else if (reason) {
          core.toast(`+${pts} XP (${reason})`, tone || "");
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
            size: 2.5 + Math.random() * 3,
            color,
          });
        }
      },

      floatText(x, y, text, color) {
        if (core.reducedMotion) return;
        if (core.floaters.length > 30) core.floaters.shift();
        core.floaters.push({ x, y, text, color: color || "#FBBF24", life: 0.75 });
      },

      kickShake(amount) {
        if (!core.reducedMotion) core.shake = Math.min(12, Math.max(core.shake, amount));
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
        ctx.font = "700 13px Consolas, monospace";
        ctx.textAlign = "center";
        core.floaters.forEach((f) => {
          ctx.fillStyle = f.color;
          ctx.globalAlpha = Math.min(1, f.life * 2);
          ctx.fillText(f.text, f.x, f.y);
        });
        ctx.globalAlpha = 1;
      },

      drawGrid(ctx, w, h, step, offsetX, offsetY) {
        ctx.strokeStyle = "#171D28";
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
