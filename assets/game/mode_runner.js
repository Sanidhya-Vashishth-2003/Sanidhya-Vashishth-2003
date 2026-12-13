/* Mode 03: Skyline Dash — High-Speed Parkour Runner (Double-Jump + Cyber-Slide + Fast-Drop) */
(function (global) {
  const ARENA_W = 900;
  const ARENA_H = 520;
  const GROUND_Y = 416;

  global.createRunnerMode = function (core) {
    const s = {
      score: 0,
      dist: 0,
      speed: 370,
      shields: 3,
      gameOver: false,
      skyOffset: 0,
      spawnTimer: 0.9,
      coinTimer: 0.7,
      player: { x: 165, y: GROUND_Y, vy: 0, jumps: 2, slideTimer: 0, invuln: 0 },
      obstacles: [],
      coins: [],
      buildings: Array.from({ length: 14 }, (_, i) => ({
        x: i * 84,
        w: 48 + (i % 3) * 20,
        h: 90 + ((i * 53) % 150),
      })),
    };

    function restart() {
      s.score = 0;
      s.dist = 0;
      s.speed = 380;
      s.shields = 3;
      s.gameOver = false;
      s.spawnTimer = 0.85;
      s.coinTimer = 0.65;
      s.player = { x: 165, y: GROUND_Y, vy: 0, jumps: 2, slideTimer: 0, invuln: 0 };
      s.obstacles = [];
      s.coins = [];
    }
    restart();

    function doJump() {
      if (s.gameOver) {
        restart();
        core.toast("SKYLINE DASH RESTARTED", "");
        return;
      }
      const p = s.player;
      if (p.jumps > 0) {
        p.slideTimer = 0;
        p.vy = p.jumps === 2 ? -610 : -530;
        p.jumps -= 1;
        core.sfx("jump");
        core.emitBurst(p.x, p.y, p.jumps === 0 ? "#34D399" : "#F59E0B", 7);
      }
    }

    function doSlide() {
      if (s.gameOver) return;
      const p = s.player;
      if (p.y < GROUND_Y - 2) {
        // Mid-air Fast Drop
        p.vy = Math.max(p.vy, 860);
        p.slideTimer = 0.42;
        core.sfx("dash");
      } else {
        p.slideTimer = 0.58;
        core.sfx("dash");
      }
    }

    function spawnObstacle() {
      const r = Math.random();
      if (r < 0.40) {
        // Ground laser barrier (jump)
        s.obstacles.push({ kind: "BARRIER", x: ARENA_W + 40, y: GROUND_Y - 46, w: 30, h: 46, passed: false });
      } else if (r < 0.76) {
        // Low hovering patrol saw (slide under OR double jump over)
        s.obstacles.push({ kind: "SAW", x: ARENA_W + 40, y: GROUND_Y - 76, w: 46, h: 38, passed: false, rot: 0 });
      } else {
        // Tall double barrier (double jump!)
        s.obstacles.push({ kind: "TOWER", x: ARENA_W + 40, y: GROUND_Y - 82, w: 34, h: 82, passed: false });
      }
    }

    function spawnCoinArc() {
      const high = Math.random() < 0.5;
      const baseY = high ? GROUND_Y - 135 : GROUND_Y - 45;
      for (let i = 0; i < 3; i++) {
        s.coins.push({ x: ARENA_W + 50 + i * 42, y: baseY - (i === 1 ? 18 : 0), rot: i * 0.4 });
      }
    }

    function getTransform(cw, ch) {
      const scale = Math.min(cw / ARENA_W, ch / ARENA_H);
      const ox = (cw - ARENA_W * scale) / 2;
      const oy = (ch - ARENA_H * scale) / 2;
      return { scale, ox, oy };
    }

    return {
      id: "runner",
      hint: "<strong>W / UP / SPACE / CLICK RIGHT</strong> Jump (x2) · <strong>S / DOWN / CLICK LEFT</strong> Slide / Fast-Drop",
      enter() {
        core.toast("03 SKYLINE DASH — DOUBLE JUMP BARRIERS & SLIDE UNDER SAWS", "");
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
        return {
          a: `DIST: ${Math.floor(s.dist)}m | SHIELDS: ${s.shields}`,
          b: `SCORE: ${s.score}`,
          c: `SPEED: ${Math.round(s.speed)} px/s`,
          best: core.best.runner || 0,
        };
      },
      update(dt, input) {
        if (s.gameOver) return;
        const p = s.player;
        if (input.down && p.y >= GROUND_Y - 2) p.slideTimer = Math.max(p.slideTimer, 0.14);

        s.speed = Math.min(760, 380 + s.dist * 0.34);
        const stepDist = (s.speed * dt) / 14;
        const prevDist = Math.floor(s.dist);
        s.dist += stepDist;
        if (Math.floor(s.dist / 50) > Math.floor(prevDist / 50)) {
          const pts = core.gainXp(35, `${Math.floor(s.dist)}m MILESTONE`, "mint", true);
          s.score += pts;
          core.updateBest("runner", s.score);
        }

        s.skyOffset = (s.skyOffset + s.speed * 0.25 * dt) % 1000;
        s.buildings.forEach((b) => {
          b.x -= s.speed * 0.28 * dt;
          if (b.x + b.w < -20) b.x += 14 * 84;
        });

        // Player Physics
        if (p.slideTimer > 0) p.slideTimer = Math.max(0, p.slideTimer - dt);
        if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

        p.vy += 1720 * dt;
        p.y += p.vy * dt;
        if (p.y >= GROUND_Y) {
          p.y = GROUND_Y;
          p.vy = 0;
          p.jumps = 2;
        }

        const pH = p.slideTimer > 0 && p.y >= GROUND_Y - 4 ? 26 : 52;
        const pW = p.slideTimer > 0 && p.y >= GROUND_Y - 4 ? 38 : 28;
        const pBox = { x: p.x - pW / 2, y: p.y - pH, w: pW, h: pH };

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          spawnObstacle();
          s.spawnTimer = Math.max(0.68, 1.45 - (s.speed - 380) / 560) + Math.random() * 0.45;
        }
        s.coinTimer -= dt;
        if (s.coinTimer <= 0) {
          spawnCoinArc();
          s.coinTimer = 1.6 + Math.random() * 1.1;
        }

        // Obstacles
        for (let i = s.obstacles.length - 1; i >= 0; i--) {
          const ob = s.obstacles[i];
          ob.x -= s.speed * dt;
          if (ob.kind === "SAW") ob.rot += dt * 9;

          const hit =
            pBox.x + 4 < ob.x + ob.w &&
            pBox.x + pBox.w - 4 > ob.x &&
            pBox.y + 4 < ob.y + ob.h &&
            pBox.y + pBox.h - 4 > ob.y;

          if (hit && p.invuln <= 0) {
            p.invuln = 1.15;
            s.shields -= 1;
            core.kickShake(9);
            core.emitBurst(p.x, p.y - 24, "#FF5E3A", 14);
            core.sfx("damage");
            if (s.shields <= 0) {
              s.gameOver = true;
              core.updateBest("runner", s.score);
              core.toast(`WIPEOUT AT ${Math.floor(s.dist)}m — SPACE / TAP RETRY`, "coral");
            } else {
              core.toast(`BARRIER HIT! (${s.shields} SHIELDS LEFT)`, "coral");
            }
          }

          if (!ob.passed && ob.x + ob.w < pBox.x) {
            ob.passed = true;
            const pts = 15;
            s.score += pts;
            core.updateBest("runner", s.score);
            core.floatText(p.x, p.y - 60, "CLEAR +15", "#FBBF24");
          }

          if (ob.x + ob.w < -60) s.obstacles.splice(i, 1);
        }

        // Coins
        for (let i = s.coins.length - 1; i >= 0; i--) {
          const c = s.coins[i];
          c.x -= s.speed * dt;
          c.rot += dt * 3;
          if (Math.hypot(p.x - c.x, p.y - pH / 2 - c.y) < 30) {
            core.emitBurst(c.x, c.y, "#34D399", 7);
            const pts = core.gainXp(20, "CELL PICKUP", "mint", true);
            s.score += pts;
            core.updateBest("runner", s.score);
            core.floatText(c.x, c.y - 10, `+${pts}`, "#34D399");
            core.sfx("pickup");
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

        // Backdrop
        ctx.fillStyle = "#0C0E12";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        // Parallax Skyline Silhouette
        s.buildings.forEach((b) => {
          ctx.fillStyle = "#13171F";
          ctx.fillRect(b.x, GROUND_Y - b.h, b.w, b.h);
          ctx.strokeStyle = "#222938"; ctx.lineWidth = 1;
          ctx.strokeRect(b.x, GROUND_Y - b.h, b.w, b.h);
        });

        // Ground Floor & Scrolling Grid Ticks
        ctx.fillStyle = "#1A202B";
        ctx.fillRect(0, GROUND_Y, ARENA_W, ARENA_H - GROUND_Y);
        ctx.strokeStyle = "#F59E0B"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(ARENA_W, GROUND_Y); ctx.stroke();

        ctx.strokeStyle = "#2A3344"; ctx.lineWidth = 1.5;
        const off = (s.dist * 14) % 48;
        for (let gx = -off; gx < ARENA_W; gx += 48) {
          ctx.beginPath(); ctx.moveTo(gx, GROUND_Y); ctx.lineTo(gx - 28, ARENA_H); ctx.stroke();
        }

        // Coins
        s.coins.forEach((c) => {
          ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
          ctx.fillStyle = "#34D399";
          ctx.fillRect(-7, -7, 14, 14);
          ctx.strokeStyle = "#0C0E12"; ctx.lineWidth = 1.5; ctx.strokeRect(-7, -7, 14, 14);
          ctx.restore();
        });

        // Obstacles
        s.obstacles.forEach((ob) => {
          if (ob.kind === "SAW") {
            const cx = ob.x + ob.w / 2;
            const cy = ob.y + ob.h / 2;
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(ob.rot);
            ctx.fillStyle = "#FF5E3A";
            ctx.fillRect(-16, -16, 32, 32);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = "#FF5E3A";
            ctx.fillRect(-16, -16, 32, 32);
            ctx.fillStyle = "#0C0E12";
            ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            ctx.fillStyle = "#FF7E5F"; ctx.font = "700 10px Consolas, monospace"; ctx.textAlign = "center";
            ctx.fillText("SLIDE", cx, ob.y - 6);
          } else {
            ctx.fillStyle = "#2A1515";
            ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
            ctx.strokeStyle = "#FF5E3A"; ctx.lineWidth = 2;
            ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
            ctx.fillStyle = "#FF5E3A";
            ctx.fillRect(ob.x, ob.y, ob.w, 6);
          }
        });

        // Runner Character
        const p = s.player;
        const sliding = p.slideTimer > 0 && p.y >= GROUND_Y - 4;
        const pH = sliding ? 26 : 52;
        const pW = sliding ? 38 : 28;
        if (!(p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0)) {
          ctx.fillStyle = sliding ? "#34D399" : "#F59E0B";
          ctx.fillRect(p.x - pW / 2, p.y - pH, pW, pH);
          ctx.strokeStyle = "#F3F6FA"; ctx.lineWidth = 2;
          ctx.strokeRect(p.x - pW / 2, p.y - pH, pW, pH);
          // Visor
          ctx.fillStyle = "#0C0E12";
          ctx.fillRect(p.x - pW / 2 + pW - 12, p.y - pH + 6, 9, 7);
        }

        core.drawEffects(ctx);

        // HUD
        ctx.fillStyle = "#F3F6FA"; ctx.font = "700 14px Consolas, monospace"; ctx.textAlign = "left";
        ctx.fillText(`DIST: ${Math.floor(s.dist)}m   SCORE: ${s.score}`, 20, 32);
        ctx.textAlign = "right";
        ctx.fillStyle = s.shields > 1 ? "#34D399" : "#FF7E5F";
        ctx.fillText(`SHIELDS: ${"◆ ".repeat(Math.max(0, s.shields)).trim()}`, ARENA_W - 20, 32);

        if (s.gameOver) {
          ctx.fillStyle = "rgba(12, 14, 18, 0.86)";
          ctx.fillRect(ARENA_W / 2 - 205, ARENA_H / 2 - 80, 410, 160);
          ctx.strokeStyle = "#FF5E3A"; ctx.lineWidth = 2;
          ctx.strokeRect(ARENA_W / 2 - 205, ARENA_H / 2 - 80, 410, 160);
          ctx.fillStyle = "#FF7E5F"; ctx.font = "700 26px Bahnschrift, Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("RUN TERMINATED", ARENA_W / 2, ARENA_H / 2 - 26);
          ctx.fillStyle = "#F3F6FA"; ctx.font = "700 14px Consolas, monospace";
          ctx.fillText(`DISTANCE: ${Math.floor(s.dist)}m  |  SCORE: ${s.score}  |  BEST: ${core.best.runner || 0}`, ARENA_W / 2, ARENA_H / 2 + 8);
          ctx.fillStyle = "#FBBF24";
          ctx.fillText("PRESS SPACE / W OR TAP TO RUN AGAIN", ARENA_W / 2, ARENA_H / 2 + 44);
        }

        ctx.restore();
      },
      drawMinimap(mctx) {
        mctx.fillStyle = "#F59E0B";
        mctx.fillRect(0, 62, 128, 2);
        mctx.fillStyle = "#34D399";
        mctx.fillRect(18, Math.round((s.player.y / ARENA_H) * 62) - 4, 6, 8);
        mctx.fillStyle = "#FF5E3A";
        s.obstacles.forEach((ob) => {
          mctx.fillRect((ob.x / ARENA_W) * 128, (ob.y / ARENA_H) * 62, 4, 6);
        });
      },
    };
  };
})(window);
