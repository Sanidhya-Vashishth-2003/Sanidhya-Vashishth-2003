/* Mode 02: Core Breaker — Multi-Ball Physics Brick-Breaker + Power-Ups */
(function (global) {
  const ARENA_W = 900;
  const ARENA_H = 580;

  global.createBreakerMode = function (core) {
    const s = {
      score: 0,
      wave: 1,
      lives: 3,
      gameOver: false,
      paddle: { x: ARENA_W / 2, w: 132, baseW: 132, wideTimer: 0, laserTimer: 0 },
      balls: [],
      bricks: [],
      powerups: [],
      lasers: [],
      laserCd: 0,
      pointerTargetX: null,
    };

    function buildWave(waveNum) {
      s.bricks = [];
      const cols = 10;
      const rows = Math.min(6, 4 + Math.floor((waveNum - 1) / 1));
      const padX = 56;
      const gap = 8;
      const bw = (ARENA_W - padX * 2 - gap * (cols - 1)) / cols;
      const bh = 26;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (waveNum % 2 === 0 && (r + c) % 5 === 0) continue;
          const hp = r === 0 ? 3 : r <= 1 ? 2 : 1;
          s.bricks.push({
            x: padX + c * (bw + gap),
            y: 66 + r * (bh + gap),
            w: bw,
            h: bh,
            hp,
            maxHp: hp,
          });
        }
      }
      resetBall(true);
    }

    function resetBall(stuck) {
      const spd = 390 + Math.min(160, (s.wave - 1) * 28);
      s.balls = [{
        x: s.paddle.x,
        y: ARENA_H - 80,
        vx: (Math.random() < 0.5 ? -1 : 1) * spd * 0.55,
        vy: -spd * 0.85,
        r: 8,
        stuck: !!stuck,
        spd,
      }];
    }

    function restartAll() {
      s.score = 0;
      s.wave = 1;
      s.lives = 3;
      s.gameOver = false;
      s.powerups = [];
      s.lasers = [];
      s.paddle = { x: ARENA_W / 2, w: 132, baseW: 132, wideTimer: 0, laserTimer: 0 };
      buildWave(1);
    }
    restartAll();

    function launchOrFire() {
      if (s.gameOver) {
        restartAll();
        core.toast("Brick Breaker Reset", "");
        return;
      }
      let launched = false;
      s.balls.forEach((b) => {
        if (b.stuck) {
          b.stuck = false;
          launched = true;
        }
      });
      if (launched) core.sfx("jump");
      if (s.paddle.laserTimer > 0 && s.laserCd <= 0) {
        s.laserCd = 0.22;
        s.lasers.push({ x: s.paddle.x - s.paddle.w * 0.36, y: ARENA_H - 72 });
        s.lasers.push({ x: s.paddle.x + s.paddle.w * 0.36, y: ARENA_H - 72 });
        core.sfx("shoot");
      }
    }

    function maybeDropPowerup(brick) {
      if (Math.random() > 0.24) return;
      const types = ["WIDE", "MULTI", "LASER"];
      const kind = types[Math.floor(Math.random() * types.length)];
      s.powerups.push({
        x: brick.x + brick.w / 2,
        y: brick.y + brick.h / 2,
        vy: 170,
        kind,
      });
    }

    function hitBrick(bIdx) {
      const br = s.bricks[bIdx];
      br.hp -= 1;
      core.sfx("brick");
      if (br.hp <= 0) {
        const cx = br.x + br.w / 2;
        const cy = br.y + br.h / 2;
        const col = br.maxHp === 3 ? "#3D73A3" : br.maxHp === 2 ? "#6EA8DC" : "#E8AD6E";
        core.emitBurst(cx, cy, col, 10);
        maybeDropPowerup(br);
        s.bricks.splice(bIdx, 1);
        const pts = 20 * br.maxHp;
        s.score += pts;
        core.gainXp(12 * br.maxHp, null, "", true);
        core.updateBest("breaker", s.score);
        core.floatText(cx, cy, `+${pts}`, col);
        if (s.bricks.length === 0) {
          s.wave += 1;
          const waveBonus = core.gainXp(120, `Wave ${s.wave - 1} Cleared`, "mint", false);
          s.score += waveBonus;
          core.updateBest("breaker", s.score);
          core.sfx("boss");
          buildWave(s.wave);
        }
      } else {
        s.score += 5;
      }
    }

    function getTransform(cw, ch) {
      const scale = Math.min(cw / ARENA_W, ch / ARENA_H);
      const ox = (cw - ARENA_W * scale) / 2;
      const oy = (ch - ARENA_H * scale) / 2;
      return { scale, ox, oy };
    }

    return {
      id: "breaker",
      hint: "<strong>A/D or Drag</strong> Move Paddle · <strong>Space / Tap</strong> Launch &amp; Pulse · Collect <strong>Multi / Wide / Dual</strong> upgrades",
      enter() {
        core.toast("02 Brick Breaker — Press Space or tap to launch", "");
      },
      onKeyDown(k) {
        if (k === " " || k === "enter") launchOrFire();
        if (k === "r") restartAll();
      },
      onPointerDown(sx, sy, cw, ch) {
        const { scale, ox } = getTransform(cw, ch);
        s.pointerTargetX = Math.max(s.paddle.w / 2 + 12, Math.min(ARENA_W - s.paddle.w / 2 - 12, (sx - ox) / scale));
        launchOrFire();
      },
      onPointerMove(sx, sy, cw, ch) {
        const { scale, ox } = getTransform(cw, ch);
        s.pointerTargetX = Math.max(s.paddle.w / 2 + 12, Math.min(ARENA_W - s.paddle.w / 2 - 12, (sx - ox) / scale));
      },
      onActionA() { launchOrFire(); },
      onActionB() { restartAll(); },
      getStats() {
        return {
          a: `Wave: ${s.wave} | Shields: ${s.lives}`,
          b: `Score: ${s.score}`,
          c: `Remaining: ${s.bricks.length}`,
          best: core.best.breaker || 0,
        };
      },
      update(dt, input) {
        if (s.gameOver) return;
        const pad = s.paddle;
        if (pad.wideTimer > 0) {
          pad.wideTimer = Math.max(0, pad.wideTimer - dt);
          pad.w = pad.wideTimer > 0 ? pad.baseW * 1.48 : pad.baseW;
        }
        if (pad.laserTimer > 0) pad.laserTimer = Math.max(0, pad.laserTimer - dt);
        if (s.laserCd > 0) s.laserCd = Math.max(0, s.laserCd - dt);

        const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (moveDir !== 0) {
          s.pointerTargetX = null;
          pad.x += moveDir * 590 * dt;
        } else if (s.pointerTargetX !== null) {
          pad.x += (s.pointerTargetX - pad.x) * Math.min(1, dt * 20);
        }
        pad.x = Math.max(pad.w / 2 + 10, Math.min(ARENA_W - pad.w / 2 - 10, pad.x));

        // Update powerups
        for (let i = s.powerups.length - 1; i >= 0; i--) {
          const pu = s.powerups[i];
          pu.y += pu.vy * dt;
          if (pu.y >= ARENA_H - 74 && pu.y <= ARENA_H - 46 && Math.abs(pu.x - pad.x) <= pad.w / 2 + 14) {
            core.sfx("pickup");
            core.emitBurst(pu.x, pu.y, "#E8AD6E", 10);
            if (pu.kind === "WIDE") {
              pad.wideTimer = 11;
              pad.w = pad.baseW * 1.48;
              core.toast("Upgrade: Wide Paddle", "mint");
            } else if (pu.kind === "LASER") {
              pad.laserTimer = 9;
              core.toast("Upgrade: Dual Pulse (Space / Tap)", "");
            } else if (pu.kind === "MULTI" && s.balls.length > 0) {
              const src = s.balls[0];
              [-0.4, 0.4].forEach((offset) => {
                if (s.balls.length < 5) {
                  const spd = src.spd;
                  const ang = -Math.PI / 2 + offset;
                  s.balls.push({
                    x: src.x, y: src.y, r: src.r, spd, stuck: false,
                    vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
                  });
                }
              });
              core.toast("Upgrade: Multi-Ball x3", "mint");
            }
            s.powerups.splice(i, 1);
            continue;
          }
          if (pu.y > ARENA_H + 20) s.powerups.splice(i, 1);
        }

        // Update lasers
        for (let i = s.lasers.length - 1; i >= 0; i--) {
          const lz = s.lasers[i];
          lz.y -= 660 * dt;
          let hit = lz.y < 10;
          if (!hit) {
            for (let b = s.bricks.length - 1; b >= 0; b--) {
              const br = s.bricks[b];
              if (lz.x >= br.x && lz.x <= br.x + br.w && lz.y >= br.y && lz.y <= br.y + br.h) {
                hitBrick(b);
                hit = true;
                break;
              }
            }
          }
          if (hit) s.lasers.splice(i, 1);
        }

        // Update balls
        for (let i = s.balls.length - 1; i >= 0; i--) {
          const ball = s.balls[i];
          if (ball.stuck) {
            ball.x = pad.x;
            ball.y = ARENA_H - 80;
            continue;
          }
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          if (ball.x - ball.r < 10) { ball.x = 10 + ball.r; ball.vx = Math.abs(ball.vx); }
          if (ball.x + ball.r > ARENA_W - 10) { ball.x = ARENA_W - 10 - ball.r; ball.vx = -Math.abs(ball.vx); }
          if (ball.y - ball.r < 10) { ball.y = 10 + ball.r; ball.vy = Math.abs(ball.vy); }

          // Paddle collision with aim angle
          if (
            ball.vy > 0 &&
            ball.y + ball.r >= ARENA_H - 68 &&
            ball.y - ball.r <= ARENA_H - 50 &&
            ball.x >= pad.x - pad.w / 2 - ball.r &&
            ball.x <= pad.x + pad.w / 2 + ball.r
          ) {
            const rel = Math.max(-1, Math.min(1, (ball.x - pad.x) / (pad.w / 2)));
            const angle = rel * 1.12;
            ball.vx = Math.sin(angle) * ball.spd;
            ball.vy = -Math.cos(angle) * ball.spd;
            ball.y = ARENA_H - 69 - ball.r;
            core.sfx("jump");
          }

          // Bricks collision
          for (let b = s.bricks.length - 1; b >= 0; b--) {
            const br = s.bricks[b];
            const closestX = Math.max(br.x, Math.min(ball.x, br.x + br.w));
            const closestY = Math.max(br.y, Math.min(ball.y, br.y + br.h));
            const dx = ball.x - closestX;
            const dy = ball.y - closestY;
            if (dx * dx + dy * dy <= ball.r * ball.r) {
              if (Math.abs(dx) > Math.abs(dy)) ball.vx *= -1; else ball.vy *= -1;
              hitBrick(b);
              break;
            }
          }

          if (ball.y - ball.r > ARENA_H + 10) {
            s.balls.splice(i, 1);
          }
        }

        if (s.balls.length === 0) {
          s.lives -= 1;
          core.kickShake(8);
          core.sfx("damage");
          if (s.lives <= 0) {
            s.gameOver = true;
            core.updateBest("breaker", s.score);
            core.toast(`Session complete — Score ${s.score} (Space / Tap to retry)`, "coral");
          } else {
            resetBall(true);
            core.toast(`Shield lost (${s.lives} remaining) — Launch`, "coral");
          }
        }
      },
      draw(ctx, cw, ch) {
        const { scale, ox, oy } = getTransform(cw, ch);
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);

        core.drawGrid(ctx, ARENA_W, ARENA_H, 45, 0, 0);
        ctx.strokeStyle = "#1D2633"; ctx.lineWidth = 2;
        ctx.strokeRect(8, 8, ARENA_W - 16, ARENA_H - 16);

        // Bricks
        s.bricks.forEach((br) => {
          const col = br.hp === 3 ? "#3D73A3" : br.hp === 2 ? "#6EA8DC" : "#E8AD6E";
          ctx.fillStyle = "#151C26";
          ctx.fillRect(br.x, br.y, br.w, br.h);
          ctx.fillStyle = col;
          ctx.fillRect(br.x, br.y, br.w, 5);
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(br.x, br.y, br.w, br.h);
          if (br.hp > 1) {
            ctx.fillStyle = "#F1F5F9";
            ctx.font = "700 11px 'IBM Plex Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillText(String(br.hp), br.x + br.w / 2, br.y + 19);
          }
        });

        // Powerups
        s.powerups.forEach((pu) => {
          const col = pu.kind === "LASER" ? "#3D73A3" : pu.kind === "WIDE" ? "#E8AD6E" : "#6EA8DC";
          ctx.fillStyle = col;
          ctx.fillRect(pu.x - 22, pu.y - 10, 44, 20);
          ctx.fillStyle = "#090D12";
          ctx.font = "700 10px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(pu.kind, pu.x, pu.y + 4);
        });

        // Lasers
        ctx.fillStyle = "#E8AD6E";
        s.lasers.forEach((lz) => ctx.fillRect(lz.x - 2, lz.y - 10, 4, 14));

        // Paddle
        const p = s.paddle;
        ctx.fillStyle = p.laserTimer > 0 ? "#E8AD6E" : p.wideTimer > 0 ? "#72C8A5" : "#6EA8DC";
        ctx.fillRect(p.x - p.w / 2, ARENA_H - 68, p.w, 14);
        ctx.strokeStyle = "#F1F5F9";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x - p.w / 2, ARENA_H - 68, p.w, 14);

        // Balls
        s.balls.forEach((b) => {
          ctx.fillStyle = "#F1F5F9";
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#6EA8DC"; ctx.lineWidth = 2; ctx.stroke();
        });

        core.drawEffects(ctx);

        // HUD Overlay inside Arena
        ctx.fillStyle = "#7B8A9E";
        ctx.font = "700 13px 'IBM Plex Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText(`Wave ${s.wave}  ·  Score ${s.score}`, 22, 32);
        ctx.textAlign = "right";
        ctx.fillStyle = s.lives > 1 ? "#72C8A5" : "#EB9191";
        ctx.fillText(`Shields: ${"◆ ".repeat(Math.max(0, s.lives)).trim()}`, ARENA_W - 22, 32);

        if (s.balls[0] && s.balls[0].stuck && !s.gameOver) {
          ctx.fillStyle = "#6EA8DC";
          ctx.font = "600 15px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("Press Space or tap to launch", ARENA_W / 2, ARENA_H / 2 + 40);
        }

        if (s.gameOver) {
          ctx.fillStyle = "rgba(9, 13, 18, 0.92)";
          ctx.fillRect(ARENA_W / 2 - 200, ARENA_H / 2 - 80, 400, 160);
          ctx.strokeStyle = "#6EA8DC"; ctx.lineWidth = 1.5;
          ctx.strokeRect(ARENA_W / 2 - 200, ARENA_H / 2 - 80, 400, 160);
          ctx.fillStyle = "#F1F5F9"; ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("Session Ended", ARENA_W / 2, ARENA_H / 2 - 26);
          ctx.fillStyle = "#B6C2D2"; ctx.font = "600 14px 'IBM Plex Mono', monospace";
          ctx.fillText(`Score: ${s.score}  |  Best: ${core.best.breaker || 0}`, ARENA_W / 2, ARENA_H / 2 + 8);
          ctx.fillStyle = "#6EA8DC";
          ctx.fillText("Press Space or click to retry", ARENA_W / 2, ARENA_H / 2 + 44);
        }

        ctx.restore();
      },
      drawMinimap(mctx) {
        s.bricks.forEach((br) => {
          mctx.fillStyle = br.hp === 3 ? "#3D73A3" : br.hp === 2 ? "#6EA8DC" : "#E8AD6E";
          mctx.fillRect((br.x / ARENA_W) * 128, (br.y / ARENA_H) * 80, Math.max(2, (br.w / ARENA_W) * 128), 3);
        });
        mctx.fillStyle = "#F1F5F9";
        mctx.fillRect((s.paddle.x / ARENA_W) * 128 - 8, 72, 16, 3);
      },
    };
  };
})(window);