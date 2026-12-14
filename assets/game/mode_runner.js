/* Mode 03: Skyline Dash — Multi-Layer Parallax Rooftop Parkour + Overdrive Boost */
(function (global) {
  const ARENA_W = 900;
  const ARENA_H = 520;
  const GROUND_Y = 418;

  global.createRunnerMode = function (core) {
    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 193) % ARENA_W,
      y: 26 + ((i * 71) % 240),
      r: 0.9 + (i % 3) * 0.65,
      tw: i * 0.9,
    }));

    function makeFarBuildings() {
      return Array.from({ length: 12 }, (_, i) => ({
        x: i * 95,
        w: 62 + (i % 3) * 22,
        h: 135 + ((i * 67) % 145),
        wins: ((i * 7) % 4) + 2,
        beacon: i % 2 === 0,
      }));
    }

    function makeMidBuildings() {
      const tags = ["SV-03", "60FPS", "E2EE", "CORE", "NODE", "SYNC"];
      return Array.from({ length: 10 }, (_, i) => ({
        x: i * 116,
        w: 76 + (i % 4) * 18,
        h: 72 + ((i * 43) % 108),
        accent: i % 3 === 0 ? "#6EA8DC" : i % 3 === 1 ? "#E8AD6E" : "#7B8A9E",
        tag: tags[i % tags.length],
        hasSign: i % 2 === 0,
      }));
    }

    const s = {
      score: 0,
      dist: 0,
      speed: 390,
      shields: 3,
      gameOver: false,
      time: 0,
      runPhase: 0,
      overdrive: 0,
      spawnTimer: 0.85,
      coinTimer: 0.7,
      platTimer: 2.2,
      farB: makeFarBuildings(),
      midB: makeMidBuildings(),
      streaks: Array.from({ length: 14 }, (_, i) => ({
        x: (i * 73) % ARENA_W,
        y: 60 + ((i * 49) % 340),
        len: 28 + (i % 4) * 18,
        spd: 1.4 + (i % 3) * 0.35,
      })),
      player: {
        x: 168,
        y: GROUND_Y,
        prevY: GROUND_Y,
        vy: 0,
        jumps: 2,
        slideTimer: 0,
        invuln: 0,
        flipAngle: 0,
        scarf: Array.from({ length: 6 }, () => ({ x: 168, y: GROUND_Y - 40 })),
        ghosts: [],
      },
      obstacles: [],
      platforms: [],
      coins: [],
    };

    function restart() {
      s.score = 0;
      s.dist = 0;
      s.speed = 395;
      s.shields = 3;
      s.gameOver = false;
      s.overdrive = 0;
      s.spawnTimer = 0.85;
      s.coinTimer = 0.65;
      s.platTimer = 1.9;
      s.player = {
        x: 168,
        y: GROUND_Y,
        prevY: GROUND_Y,
        vy: 0,
        jumps: 2,
        slideTimer: 0,
        invuln: 0,
        flipAngle: 0,
        scarf: Array.from({ length: 6 }, (_, i) => ({ x: 168 - i * 10, y: GROUND_Y - 40 })),
        ghosts: [],
      };
      s.obstacles = [];
      s.platforms = [];
      s.coins = [];
    }
    restart();

    function doJump() {
      if (s.gameOver) {
        restart();
        core.toast("Skyline Runner Reset", "");
        return;
      }
      const p = s.player;
      if (p.jumps > 0) {
        p.slideTimer = 0;
        const isSecond = p.jumps === 1;
        p.vy = isSecond ? -555 : -625;
        p.jumps -= 1;
        if (isSecond) p.flipAngle = 0.01;
        core.sfx("jump");
        core.emitBurst(p.x, p.y, isSecond ? "#E8AD6E" : "#6EA8DC", 9);
      }
    }

    function doSlide() {
      if (s.gameOver) return;
      const p = s.player;
      if (p.y < GROUND_Y - 2) {
        p.vy = Math.max(p.vy, 900);
        p.slideTimer = 0.45;
      } else {
        p.slideTimer = 0.62;
      }
      core.sfx("dash");
    }

    function spawnObstacle() {
      const r = Math.random();
      if (r < 0.36) {
        s.obstacles.push({ kind: "BARRIER", x: ARENA_W + 50, y: GROUND_Y - 52, w: 28, h: 52, passed: false, nearMissed: false });
      } else if (r < 0.72) {
        s.obstacles.push({ kind: "SAW", x: ARENA_W + 50, y: GROUND_Y - 82, w: 48, h: 42, passed: false, nearMissed: false, rot: 0 });
      } else {
        s.obstacles.push({ kind: "TOWER", x: ARENA_W + 50, y: GROUND_Y - 92, w: 32, h: 92, passed: false, nearMissed: false });
      }
    }

    function spawnPlatform() {
      const w = 165 + Math.random() * 75;
      const y = GROUND_Y - 108;
      const startX = ARENA_W + 50;
      s.platforms.push({ x: startX, y, w, h: 14 });
      // Place bonus cells or rare Overdrive boost above bridge
      const boostChance = Math.random() < 0.24 && s.overdrive <= 0;
      const count = 4;
      for (let i = 0; i < count; i++) {
        const isBoost = boostChance && i === 2;
        s.coins.push({
          x: startX + 26 + i * 38,
          y: y - 34,
          rot: i * 0.4,
          boost: isBoost,
        });
      }
    }

    function spawnCoinArc() {
      const high = Math.random() < 0.52;
      const baseY = high ? GROUND_Y - 140 : GROUND_Y - 46;
      const addBoost = Math.random() < 0.14 && s.overdrive <= 0;
      for (let i = 0; i < 3; i++) {
        s.coins.push({
          x: ARENA_W + 50 + i * 42,
          y: baseY - (i === 1 ? 20 : 0),
          rot: i * 0.5,
          boost: addBoost && i === 1,
        });
      }
    }

    function getTransform(cw, ch) {
      const scale = Math.min(cw / ARENA_W, ch / ARENA_H);
      return { scale, ox: (cw - ARENA_W * scale) / 2, oy: (ch - ARENA_H * scale) / 2 };
    }

    function drawBackground(ctx) {
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, "#070A0F");
      sky.addColorStop(0.6, "#090D12");
      sky.addColorStop(1, "#121923");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, ARENA_W, GROUND_Y);

      // Stars
      stars.forEach((st) => {
        ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(s.time * 1.6 + st.tw));
        ctx.fillStyle = st.r > 1.3 ? "#E8AD6E" : "#B6C2D2";
        ctx.fillRect(st.x, st.y, st.r * 1.4, st.r * 1.4);
      });
      ctx.globalAlpha = 1;

      // Orbital Telemetry Ring / Halo
      const orbX = 715;
      const orbY = 128;
      const rad = ctx.createRadialGradient(orbX, orbY, 12, orbX, orbY, 130);
      rad.addColorStop(0, s.overdrive > 0 ? "rgba(232, 173, 110, 0.24)" : "rgba(61, 115, 163, 0.22)");
      rad.addColorStop(1, "rgba(9, 13, 18, 0)");
      ctx.fillStyle = rad;
      ctx.beginPath(); ctx.arc(orbX, orbY, 130, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = "rgba(110, 168, 220, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(orbX, orbY, 54, 0, Math.PI * 2); ctx.stroke();
      ctx.save();
      ctx.translate(orbX, orbY);
      ctx.rotate(-0.24);
      ctx.strokeStyle = "rgba(232, 173, 110, 0.30)";
      ctx.beginPath(); ctx.ellipse(0, 0, 86, 18, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // Far Parallax Megastructures
      s.farB.forEach((b, idx) => {
        const bx = b.x;
        const by = GROUND_Y - b.h;
        ctx.fillStyle = "#0D1219";
        ctx.fillRect(bx, by, b.w, b.h);
        ctx.strokeStyle = "#19222E";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, b.w, b.h);
        if (b.beacon) {
          ctx.strokeStyle = "#263345";
          ctx.beginPath(); ctx.moveTo(bx + b.w * 0.5, by); ctx.lineTo(bx + b.w * 0.5, by - 18); ctx.stroke();
          ctx.fillStyle = Math.sin(s.time * 4 + idx) > 0 ? "#E8AD6E" : "#5B697C";
          ctx.fillRect(bx + b.w * 0.5 - 2, by - 20, 4, 4);
        }
        // Lit micro window strip
        ctx.fillStyle = "rgba(110, 168, 220, 0.14)";
        for (let wy = by + 14; wy < GROUND_Y - 22; wy += 16) {
          for (let wx = bx + 10; wx < bx + b.w - 12; wx += 14) {
            if (((wx + wy + idx * 7) % 5) !== 0) {
              ctx.fillRect(wx, wy, 5, 6);
            }
          }
        }
      });

      // Mid Parallax Rooftops & Signs
      s.midB.forEach((b) => {
        const bx = b.x;
        const by = GROUND_Y - b.h;
        ctx.fillStyle = "#111822";
        ctx.fillRect(bx, by, b.w, b.h);
        ctx.fillStyle = b.accent;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(bx, by, b.w, 3);
        ctx.globalAlpha = 1;
        if (b.hasSign) {
          ctx.fillStyle = "#090D12";
          ctx.fillRect(bx + 10, by + 12, Math.min(54, b.w - 16), 16);
          ctx.strokeStyle = b.accent;
          ctx.lineWidth = 1;
          ctx.strokeRect(bx + 10, by + 12, Math.min(54, b.w - 16), 16);
          ctx.fillStyle = b.accent;
          ctx.font = "700 9px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(b.tag, bx + 10 + Math.min(54, b.w - 16) / 2, by + 23);
        }
      });

      // Horizon Atmospheric Glow
      const haze = ctx.createLinearGradient(0, GROUND_Y - 42, 0, GROUND_Y);
      haze.addColorStop(0, "rgba(61, 115, 163, 0)");
      haze.addColorStop(1, s.overdrive > 0 ? "rgba(232, 173, 110, 0.18)" : "rgba(61, 115, 163, 0.14)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, GROUND_Y - 42, ARENA_W, 42);

      // Speed Streaks
      s.streaks.forEach((st) => {
        ctx.strokeStyle = s.overdrive > 0 ? "rgba(232, 173, 110, 0.35)" : "rgba(182, 194, 210, 0.14)";
        ctx.lineWidth = s.overdrive > 0 ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x + st.len * (s.overdrive > 0 ? 1.8 : 1), st.y);
        ctx.stroke();
      });
    }

    function drawTrack(ctx) {
      const floorG = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_H);
      floorG.addColorStop(0, "#151C26");
      floorG.addColorStop(1, "#090D12");
      ctx.fillStyle = floorG;
      ctx.fillRect(0, GROUND_Y, ARENA_W, ARENA_H - GROUND_Y);

      // Track Top Lip
      ctx.strokeStyle = s.overdrive > 0 ? "#E8AD6E" : "#3D73A3";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(ARENA_W, GROUND_Y); ctx.stroke();

      // Perspective Truss Ties
      ctx.strokeStyle = "#1D2633";
      ctx.lineWidth = 1.6;
      const off = (s.dist * 14) % 52;
      for (let gx = -off; gx < ARENA_W + 40; gx += 52) {
        ctx.beginPath();
        ctx.moveTo(gx, GROUND_Y + 2);
        ctx.lineTo(gx - 34, ARENA_H);
        ctx.stroke();
        ctx.fillStyle = "#6EA8DC";
        ctx.fillRect(gx - 4, GROUND_Y + 3, 8, 3);
      }

      // Elevated Sky-Bridges
      s.platforms.forEach((pl) => {
        ctx.fillStyle = "#151C26";
        ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
        ctx.fillStyle = "#E8AD6E";
        ctx.fillRect(pl.x, pl.y, pl.w, 3);
        ctx.strokeStyle = "#2A3647";
        ctx.lineWidth = 1;
        ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
        // Hover Thruster Vents underneath
        ctx.fillStyle = "rgba(232, 173, 110, 0.30)";
        ctx.fillRect(pl.x + 14, pl.y + pl.h, 18, 4);
        ctx.fillRect(pl.x + pl.w - 32, pl.y + pl.h, 18, 4);
      });
    }

    function drawObstaclesAndCoins(ctx) {
      // Collectibles
      s.coins.forEach((c) => {
        ctx.save();
        ctx.translate(c.x, c.y);
        if (c.boost) {
          const pulse = 1 + Math.sin(s.time * 8) * 0.14;
          ctx.scale(pulse, pulse);
          ctx.fillStyle = "#E8AD6E";
          ctx.strokeStyle = "#F1F5F9";
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 * i) / 6 + c.rot;
            const px = Math.cos(a) * 13;
            const py = Math.sin(a) * 13;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#090D12";
          ctx.font = "700 11px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("⚡", 0, 4);
        } else {
          ctx.rotate(c.rot);
          ctx.fillStyle = "#6EA8DC";
          ctx.fillRect(-7, -7, 14, 14);
          ctx.fillStyle = "#F1F5F9";
          ctx.fillRect(-3, -3, 6, 6);
          ctx.strokeStyle = "#090D12";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-7, -7, 14, 14);
        }
        ctx.restore();
      });

      // Obstacles
      s.obstacles.forEach((ob) => {
        if (ob.kind === "SAW") {
          const cx = ob.x + ob.w / 2;
          const cy = ob.y + ob.h / 2;
          // Danger glow
          const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 32);
          glow.addColorStop(0, "rgba(209, 108, 108, 0.34)");
          glow.addColorStop(1, "rgba(209, 108, 108, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill();

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ob.rot);
          ctx.fillStyle = "#D16C6C";
          ctx.strokeStyle = "#EB9191";
          ctx.lineWidth = 1.2;
          for (let b = 0; b < 8; b++) {
            ctx.rotate(Math.PI / 4);
            ctx.beginPath();
            ctx.moveTo(8, -4);
            ctx.lineTo(23, 0);
            ctx.lineTo(8, 5);
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = "#151C26";
          ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#EB9191"; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = "#D16C6C";
          ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          ctx.fillStyle = "#EB9191";
          ctx.font = "700 10px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("Slide ▼", cx, ob.y - 7);
        } else {
          // Dual-Pylon Plasma Barrier or Tall Tower
          const cx = ob.x + ob.w / 2;
          // Base plinth
          ctx.fillStyle = "#151C26";
          ctx.fillRect(ob.x - 2, ob.y + ob.h - 10, ob.w + 4, 10);
          ctx.strokeStyle = "#D16C6C";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(ob.x - 2, ob.y + ob.h - 10, ob.w + 4, 10);
          // Outer beam field
          ctx.fillStyle = "rgba(209, 108, 108, 0.22)";
          ctx.fillRect(ob.x + 3, ob.y + 8, ob.w - 6, ob.h - 18);
          // Inner beam
          ctx.fillStyle = "#D16C6C";
          ctx.fillRect(cx - 4, ob.y + 6, 8, ob.h - 14);
          ctx.fillStyle = "#F1F5F9";
          ctx.fillRect(cx - 1.5, ob.y + 8, 3, ob.h - 18);
          // Emitter Head
          ctx.fillStyle = "#1B2431";
          ctx.fillRect(ob.x, ob.y, ob.w, 10);
          ctx.fillStyle = "#EB9191";
          ctx.fillRect(ob.x + 4, ob.y + 3, ob.w - 8, 4);
        }
      });
    }

    function drawRunner(ctx) {
      const p = s.player;
      const sliding = p.slideTimer > 0 && p.y >= GROUND_Y - 4;
      const invFlash = p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0;
      const bodyCol = s.overdrive > 0 ? "#E8AD6E" : sliding ? "#6EA8DC" : "#3D73A3";
      const accentCol = s.overdrive > 0 ? "#F1F5F9" : "#6EA8DC";

      // Afterimage Ghosts
      p.ghosts.forEach((g) => {
        ctx.globalAlpha = g.life * 0.4;
        ctx.fillStyle = g.col;
        ctx.fillRect(g.x - 11, g.y - (g.sliding ? 24 : 46), g.sliding ? 30 : 20, g.sliding ? 22 : 44);
      });
      ctx.globalAlpha = 1;

      // Flowing Scarf
      ctx.strokeStyle = bodyCol;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      p.scarf.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      if (invFlash) return;

      ctx.save();
      if (sliding) {
        ctx.translate(p.x, p.y - 12);
        ctx.rotate(-0.22);
        // Sliding Chassis
        ctx.fillStyle = "#151C26";
        ctx.fillRect(-18, -8, 36, 16);
        ctx.fillStyle = bodyCol;
        ctx.fillRect(-16, -6, 32, 12);
        // Helmet & Visor
        ctx.fillStyle = "#F1F5F9";
        ctx.beginPath(); ctx.arc(12, -8, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#090D12";
        ctx.fillRect(14, -11, 7, 5);
        // Skid sparks
        ctx.fillStyle = "#E8AD6E";
        ctx.fillRect(-24, 6, 8, 3);
      } else {
        const airborne = p.y < GROUND_Y - 2 && !s.platforms.some((pl) => p.x > pl.x && p.x < pl.x + pl.w && Math.abs(p.y - pl.y) < 3);
        ctx.translate(p.x, p.y - 26);
        if (p.flipAngle > 0) ctx.rotate(p.flipAngle);
        else ctx.rotate(airborne ? -0.08 : 0.14);

        const swing = airborne ? 0.65 : Math.sin(s.runPhase);
        // Back & Front Articulated Legs
        ctx.lineWidth = 5.5;
        ctx.strokeStyle = "#475569";
        ctx.beginPath();
        ctx.moveTo(-2, 8);
        ctx.lineTo(-2 - swing * 12, 18);
        ctx.lineTo(-8 - swing * 10, 26);
        ctx.stroke();

        ctx.strokeStyle = "#B6C2D2";
        ctx.beginPath();
        ctx.moveTo(2, 8);
        ctx.lineTo(4 + swing * 12, 18);
        ctx.lineTo(1 + swing * 13, 26);
        ctx.stroke();

        // Armored Jacket Torso
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(-9, -12);
        ctx.lineTo(10, -10);
        ctx.lineTo(7, 10);
        ctx.lineTo(-8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = accentCol;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Swinging Arm
        ctx.strokeStyle = bodyCol;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(2, -7);
        ctx.lineTo(10 - swing * 8, 3);
        ctx.stroke();

        // Sleek Helmet & Visor
        ctx.fillStyle = "#F1F5F9";
        ctx.beginPath();
        ctx.arc(3, -19, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#090D12";
        ctx.fillRect(3, -22, 10, 6);
        ctx.fillStyle = accentCol;
        ctx.fillRect(6, -20.5, 7, 2.5);
      }
      ctx.restore();
    }

    return {
      id: "runner",
      hint: "<strong>W / Up / Space / Tap Right</strong> Double-Jump &amp; Vault · <strong>S / Down / Tap Left</strong> Slide / Drop",
      enter() {
        core.toast("03 Skyline Runner — Vault bridges & collect ⚡ Boost", "");
      },
      onKeyDown(k) {
        if (k === "w" || k === "arrowup" || k === " ") doJump();
        if (k === "s" || k === "arrowdown") doSlide();
        if (k === "r") restart();
      },
      onPointerDown(sx, sy, cw) {
        if (s.gameOver) { doJump(); return; }
        if (sx < cw * 0.36) doSlide(); else doJump();
      },
      onActionA() { doJump(); },
      onActionB() { doSlide(); },
      getStats() {
        const modeTag = s.overdrive > 0 ? "⚡ Boost" : `${Math.round(s.speed)} px/s`;
        return {
          a: `Dist: ${Math.floor(s.dist)}m | Shields: ${s.shields}`,
          b: `Score: ${s.score}`,
          c: `Speed: ${modeTag}`,
          best: core.best.runner || 0,
        };
      },
      update(dt, input) {
        if (s.gameOver) return;
        s.time += dt;
        const p = s.player;
        p.prevY = p.y;

        if (input.down && p.y >= GROUND_Y - 2) p.slideTimer = Math.max(p.slideTimer, 0.14);
        if (s.overdrive > 0) s.overdrive = Math.max(0, s.overdrive - dt);

        const baseSpd = Math.min(780, 395 + s.dist * 0.35);
        s.speed = s.overdrive > 0 ? Math.min(920, baseSpd * 1.25) : baseSpd;
        s.runPhase += dt * (s.speed * 0.036);

        const stepDist = (s.speed * dt) / 14;
        const prevDist = Math.floor(s.dist);
        s.dist += stepDist;
        if (Math.floor(s.dist / 50) > Math.floor(prevDist / 50)) {
          const pts = core.gainXp(35, `${Math.floor(s.dist)}m Milestone`, "mint", true);
          s.score += pts;
          core.updateBest("runner", s.score);
        }

        // Scroll parallax layers & streaks
        s.farB.forEach((b) => {
          b.x -= s.speed * 0.14 * dt;
          if (b.x + b.w < -20) b.x += 12 * 95;
        });
        s.midB.forEach((b) => {
          b.x -= s.speed * 0.36 * dt;
          if (b.x + b.w < -20) b.x += 10 * 116;
        });
        s.streaks.forEach((st) => {
          st.x -= s.speed * st.spd * dt;
          if (st.x + st.len < -40) st.x = ARENA_W + 40;
        });

        // Player Physics
        if (p.slideTimer > 0) p.slideTimer = Math.max(0, p.slideTimer - dt);
        if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
        if (p.flipAngle > 0) {
          p.flipAngle += dt * 13.5;
          if (p.flipAngle >= Math.PI * 2) p.flipAngle = 0;
        }

        p.vy += 1760 * dt;
        p.y += p.vy * dt;

        // Sky-Bridge Platform landing (drop through if holding Down!)
        let landedOnBridge = false;
        if (!input.down && p.vy >= 0) {
          for (const pl of s.platforms) {
            if (p.x >= pl.x - 10 && p.x <= pl.x + pl.w + 10 && p.prevY <= pl.y + 8 && p.y >= pl.y) {
              p.y = pl.y;
              p.vy = 0;
              p.jumps = 2;
              p.flipAngle = 0;
              landedOnBridge = true;
              break;
            }
          }
        }
        if (!landedOnBridge && p.y >= GROUND_Y) {
          p.y = GROUND_Y;
          p.vy = 0;
          p.jumps = 2;
          p.flipAngle = 0;
        }

        // Scarf trailing nodes & ghost frames
        const anchorY = p.y - (p.slideTimer > 0 ? 18 : 42);
        p.scarf[0] = { x: p.x - 4, y: anchorY };
        for (let k = 1; k < p.scarf.length; k++) {
          const prev = p.scarf[k - 1];
          const cur = p.scarf[k];
          cur.x -= s.speed * dt * 0.42;
          cur.x += (prev.x - 9 - cur.x) * Math.min(1, dt * 18);
          cur.y += (prev.y + Math.sin(s.time * 16 + k) * 2.2 - cur.y) * Math.min(1, dt * 18);
        }
        if (s.overdrive > 0 || p.flipAngle > 0 || p.slideTimer > 0) {
          if (Math.random() < 0.45) {
            p.ghosts.push({
              x: p.x,
              y: p.y,
              sliding: p.slideTimer > 0,
              life: 0.3,
              col: s.overdrive > 0 ? "#E8AD6E" : "#6EA8DC",
            });
          }
        }
        for (let i = p.ghosts.length - 1; i >= 0; i--) {
          p.ghosts[i].x -= s.speed * dt * 0.7;
          p.ghosts[i].life -= dt;
          if (p.ghosts[i].life <= 0) p.ghosts.splice(i, 1);
        }

        const pH = p.slideTimer > 0 && p.y >= GROUND_Y - 4 ? 24 : 50;
        const pW = p.slideTimer > 0 && p.y >= GROUND_Y - 4 ? 38 : 26;
        const pBox = { x: p.x - pW / 2, y: p.y - pH, w: pW, h: pH };

        // Spawning
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          spawnObstacle();
          s.spawnTimer = Math.max(0.65, 1.42 - (s.speed - 395) / 560) + Math.random() * 0.42;
        }
        s.coinTimer -= dt;
        if (s.coinTimer <= 0) {
          spawnCoinArc();
          s.coinTimer = 1.55 + Math.random() * 1.05;
        }
        s.platTimer -= dt;
        if (s.platTimer <= 0) {
          spawnPlatform();
          s.platTimer = 3.2 + Math.random() * 2.2;
        }

        // Scroll platforms
        for (let i = s.platforms.length - 1; i >= 0; i--) {
          s.platforms[i].x -= s.speed * dt;
          if (s.platforms[i].x + s.platforms[i].w < -40) s.platforms.splice(i, 1);
        }

        // Obstacles + Overdrive Smash + Near-Miss bonus
        for (let i = s.obstacles.length - 1; i >= 0; i--) {
          const ob = s.obstacles[i];
          ob.x -= s.speed * dt;
          if (ob.kind === "SAW") ob.rot += dt * 11;

          const hit =
            pBox.x + 4 < ob.x + ob.w &&
            pBox.x + pBox.w - 4 > ob.x &&
            pBox.y + 4 < ob.y + ob.h &&
            pBox.y + pBox.h - 4 > ob.y;

          if (hit) {
            if (s.overdrive > 0) {
              // Smash obstacle cleanly in Overdrive!
              core.emitBurst(ob.x + ob.w / 2, ob.y + ob.h / 2, "#E8AD6E", 16);
              core.kickShake(6);
              const pts = core.gainXp(40, "Boost Clear", "mint", true);
              s.score += pts;
              core.updateBest("runner", s.score);
              core.floatText(ob.x, ob.y, `Clear +${pts}`, "#E8AD6E");
              core.sfx("hit");
              s.obstacles.splice(i, 1);
              continue;
            } else if (p.invuln <= 0) {
              p.invuln = 1.15;
              s.shields -= 1;
              core.kickShake(9);
              core.emitBurst(p.x, p.y - 24, "#D16C6C", 14);
              core.sfx("damage");
              if (s.shields <= 0) {
                s.gameOver = true;
                core.updateBest("runner", s.score);
                core.toast(`Run ended at ${Math.floor(s.dist)}m — Space / Tap to retry`, "coral");
              } else {
                core.toast(`Barrier hit (${s.shields} remaining)`, "coral");
              }
            }
          }

          if (!ob.passed && ob.x + ob.w < pBox.x) {
            ob.passed = true;
            const dyGap = Math.min(Math.abs(pBox.y - (ob.y + ob.h)), Math.abs((pBox.y + pBox.h) - ob.y));
            const bonus = !ob.nearMissed && dyGap < 24 ? 30 : 15;
            if (bonus === 30) {
              ob.nearMissed = true;
              core.floatText(p.x, p.y - 64, "Near Miss +30", "#E8AD6E");
            } else {
              core.floatText(p.x, p.y - 58, "Clear +15", "#6EA8DC");
            }
            s.score += bonus;
            core.updateBest("runner", s.score);
          }

          if (ob.x + ob.w < -60) s.obstacles.splice(i, 1);
        }

        // Coins & Overdrive Pickup
        for (let i = s.coins.length - 1; i >= 0; i--) {
          const c = s.coins[i];
          c.x -= s.speed * dt;
          c.rot += dt * 3.4;
          // Magnet pull while in Overdrive
          if (s.overdrive > 0 && Math.hypot(p.x - c.x, p.y - pH / 2 - c.y) < 130) {
            c.x += (p.x - c.x) * Math.min(1, dt * 10);
            c.y += (p.y - pH / 2 - c.y) * Math.min(1, dt * 10);
          }
          if (Math.hypot(p.x - c.x, p.y - pH / 2 - c.y) < 32) {
            if (c.boost) {
              s.overdrive = 4.6;
              core.emitBurst(c.x, c.y, "#E8AD6E", 16);
              const pts = core.gainXp(45, "⚡ Boost Active", "mint", true);
              s.score += pts;
              core.updateBest("runner", s.score);
              core.floatText(c.x, c.y - 12, "Speed Boost", "#E8AD6E");
              core.sfx("boss");
            } else {
              core.emitBurst(c.x, c.y, "#6EA8DC", 7);
              const pts = core.gainXp(20, "Speed Cell", "mint", true);
              s.score += pts;
              core.updateBest("runner", s.score);
              core.floatText(c.x, c.y - 10, `+${pts}`, "#6EA8DC");
              core.sfx("pickup");
            }
            s.coins.splice(i, 1);
            continue;
          }
          if (c.x < -30) s.coins.splice(i, 1);
        }
      },
      draw(ctx, cw, ch) {
        const { scale, ox, oy } = getTransform(cw, ch);
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);
        ctx.beginPath();
        ctx.rect(0, 0, ARENA_W, ARENA_H);
        ctx.clip();

        drawBackground(ctx);
        drawTrack(ctx);
        drawObstaclesAndCoins(ctx);
        drawRunner(ctx);
        core.drawEffects(ctx);

        // Arena HUD
        ctx.fillStyle = "#F1F5F9";
        ctx.font = "700 14px 'IBM Plex Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText(`Dist: ${Math.floor(s.dist)}m   Score: ${s.score}`, 20, 30);
        if (s.overdrive > 0) {
          ctx.fillStyle = "#E8AD6E";
          ctx.fillText(`⚡ Boost: ${s.overdrive.toFixed(1)}s`, 20, 50);
        }
        ctx.textAlign = "right";
        ctx.fillStyle = s.shields > 1 ? "#72C8A5" : "#EB9191";
        ctx.fillText(`Shields: ${"◆ ".repeat(Math.max(0, s.shields)).trim()}`, ARENA_W - 20, 30);

        if (s.gameOver) {
          ctx.fillStyle = "rgba(9, 13, 18, 0.92)";
          ctx.fillRect(ARENA_W / 2 - 210, ARENA_H / 2 - 82, 420, 164);
          ctx.strokeStyle = "#D16C6C"; ctx.lineWidth = 2;
          ctx.strokeRect(ARENA_W / 2 - 210, ARENA_H / 2 - 82, 420, 164);
          ctx.fillStyle = "#F1F5F9"; ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("Run Complete", ARENA_W / 2, ARENA_H / 2 - 28);
          ctx.fillStyle = "#F1F5F9"; ctx.font = "700 14px 'IBM Plex Mono', monospace";
          ctx.fillText(`Distance: ${Math.floor(s.dist)}m  |  Score: ${s.score}  |  Best: ${core.best.runner || 0}`, ARENA_W / 2, ARENA_H / 2 + 8);
          ctx.fillStyle = "#6EA8DC";
          ctx.fillText("Press Space / W or tap to retry", ARENA_W / 2, ARENA_H / 2 + 44);
        }

        ctx.restore();
      },
      drawMinimap(mctx) {
        mctx.fillStyle = s.overdrive > 0 ? "#E8AD6E" : "#3D73A3";
        mctx.fillRect(0, 62, 128, 2);
        mctx.fillStyle = "#E8AD6E";
        s.platforms.forEach((pl) => mctx.fillRect((pl.x / ARENA_W) * 128, (pl.y / ARENA_H) * 62, (pl.w / ARENA_W) * 128, 2));
        mctx.fillStyle = "#6EA8DC";
        mctx.fillRect(18, Math.round((s.player.y / ARENA_H) * 62) - 4, 6, 8);
        mctx.fillStyle = "#D16C6C";
        s.obstacles.forEach((ob) => {
          mctx.fillRect((ob.x / ARENA_W) * 128, (ob.y / ARENA_H) * 62, 4, 6);
        });
      },
    };
  };
})(window);