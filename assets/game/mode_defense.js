/* Mode 04: Orbital Defense — Real-Time Tower Strategy + Manual Commander Railgun */
(function (global) {
  const ARENA_W = 900;
  const ARENA_H = 560;

  const PATH = [
    { x: 32, y: 130 },
    { x: 250, y: 130 },
    { x: 250, y: 430 },
    { x: 520, y: 430 },
    { x: 520, y: 150 },
    { x: 785, y: 150 },
    { x: 785, y: 375 },
  ];

  const PAD_COORDS = [
    { x: 155, y: 215 },
    { x: 155, y: 350 },
    { x: 345, y: 215 },
    { x: 345, y: 345 },
    { x: 430, y: 215 },
    { x: 615, y: 345 },
    { x: 615, y: 235 },
    { x: 700, y: 290 },
  ];

  const TURRET_TYPES = {
    PULSE: { name: "PULSE", cost: 40, color: "#F59E0B", range: 185, dmg: 22, rate: 0.40 },
    CRYO: { name: "CRYO", cost: 55, color: "#34D399", range: 145, dmg: 14, rate: 1.05 },
    RAIL: { name: "RAIL", cost: 85, color: "#FF5E3A", range: 290, dmg: 82, rate: 1.30 },
  };

  global.createDefenseMode = function (core) {
    const s = {
      score: 0,
      wave: 1,
      energy: 110,
      coreHp: 10,
      maxCoreHp: 10,
      selectedTool: "PULSE",
      gameOver: false,
      pads: [],
      enemies: [],
      shots: [],
      beams: [],
      spawnQueue: 0,
      spawnCd: 0,
      wavePause: 1.5,
      manualCd: 0,
      coreAngle: -Math.PI,
    };

    function restart() {
      s.score = 0;
      s.wave = 1;
      s.energy = 115;
      s.coreHp = 10;
      s.selectedTool = "PULSE";
      s.gameOver = false;
      s.pads = PAD_COORDS.map((c, idx) => ({ id: idx, x: c.x, y: c.y, turret: null }));
      s.enemies = [];
      s.shots = [];
      s.beams = [];
      s.spawnQueue = 6;
      s.spawnCd = 0.6;
      s.wavePause = 0;
      s.manualCd = 0;
    }
    restart();

    function spawnEnemy(waveNum) {
      const isBoss = waveNum % 3 === 0 && s.spawnQueue === 1;
      const baseHp = 48 + (waveNum - 1) * 26;
      s.enemies.push({
        x: PATH[0].x,
        y: PATH[0].y,
        wpIdx: 1,
        hp: isBoss ? baseHp * 3.4 : baseHp,
        maxHp: isBoss ? baseHp * 3.4 : baseHp,
        spd: isBoss ? 54 : 74 + Math.min(55, waveNum * 4),
        slowTimer: 0,
        isBoss,
        reward: isBoss ? 45 : 14,
      });
    }

    function sendNextWave() {
      if (s.gameOver) {
        restart();
        core.toast("ORBITAL DEFENSE RESTARTED", "");
        return;
      }
      if (s.spawnQueue === 0 && s.enemies.length === 0) {
        s.wave += 1;
        s.spawnQueue = 5 + s.wave * 2;
        s.spawnCd = 0.4;
        s.energy += 25;
        core.toast(`WAVE ${s.wave} INCOMING (+25 ⚡)`, "mint");
        core.sfx("boss");
      } else if (s.wavePause > 0) {
        s.wavePause = 0;
        s.energy += 25;
        core.toast("EARLY WAVE CALL (+25 ⚡)", "mint");
      }
    }

    function fireManualBeam(tx, ty) {
      if (s.gameOver || s.manualCd > 0) return;
      s.manualCd = 0.52;
      const cx = PATH[PATH.length - 1].x;
      const cy = PATH[PATH.length - 1].y;
      s.coreAngle = Math.atan2(ty - cy, tx - cx);
      s.beams.push({ x1: cx, y1: cy, x2: tx, y2: ty, life: 0.18, color: "#FBBF24" });
      core.sfx("shoot");
      // Hit enemies near target point (Splash radius 56px)
      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const e = s.enemies[i];
        if (Math.hypot(e.x - tx, e.y - ty) <= 58) {
          damageEnemy(i, 44, "#FBBF24");
        }
      }
    }

    function damageEnemy(idx, dmg, color) {
      const e = s.enemies[idx];
      if (!e) return;
      e.hp -= dmg;
      if (e.hp <= 0) {
        core.emitBurst(e.x, e.y, e.isBoss ? "#FF5E3A" : (color || "#F59E0B"), e.isBoss ? 16 : 9);
        s.energy += e.reward;
        const pts = core.gainXp(e.isBoss ? 75 : 20, e.isBoss ? "BOSS INTERCEPTED" : null, "mint", true);
        s.score += pts + e.reward;
        core.updateBest("defense", s.score);
        core.floatText(e.x, e.y - 10, `+${e.reward}⚡`, "#34D399");
        core.sfx("hit");
        s.enemies.splice(idx, 1);
      }
    }

    function clickPad(pad) {
      if (s.gameOver) return;
      if (!pad.turret) {
        const spec = TURRET_TYPES[s.selectedTool];
        if (s.energy < spec.cost) {
          core.toast(`NEED ${spec.cost}⚡ FOR ${spec.name}`, "coral");
          core.sfx("damage");
          return;
        }
        s.energy -= spec.cost;
        pad.turret = { kind: s.selectedTool, lvl: 1, cd: 0, angle: 0 };
        core.emitBurst(pad.x, pad.y, spec.color, 10);
        core.sfx("turret");
        core.toast(`${spec.name} TURRET DEPLOYED`, "mint");
      } else {
        if (pad.turret.lvl >= 3) {
          core.toast("TURRET AT MAX LEVEL (LVL 3)", "");
          return;
        }
        const upgCost = pad.turret.lvl === 1 ? 50 : 80;
        if (s.energy < upgCost) {
          core.toast(`NEED ${upgCost}⚡ TO UPGRADE`, "coral");
          return;
        }
        s.energy -= upgCost;
        pad.turret.lvl += 1;
        core.emitBurst(pad.x, pad.y, "#FBBF24", 12);
        core.sfx("turret");
        core.toast(`${pad.turret.kind} UPGRADED -> LVL ${pad.turret.lvl}`, "mint");
      }
    }

    function getTransform(cw, ch) {
      const scale = Math.min(cw / ARENA_W, ch / ARENA_H);
      const ox = (cw - ARENA_W * scale) / 2;
      const oy = (ch - ARENA_H * scale) / 2;
      return { scale, ox, oy };
    }

    return {
      id: "defense",
      hint: "<strong>CLICK HEX PADS</strong> Build / Upgrade Turrets · <strong>CLICK ENEMY</strong> Fire Manual Railgun · <strong>1/2/3</strong> Switch Turret",
      enter() {
        core.toast("04 ORBITAL DEFENSE — CLICK HEX PADS TO BUILD & CLICK BOTS TO SNIPE", "");
      },
      setTool(kind) {
        if (TURRET_TYPES[kind]) s.selectedTool = kind;
      },
      getSelectedTool() { return s.selectedTool; },
      onKeyDown(k) {
        if (k === "1") s.selectedTool = "PULSE";
        if (k === "2") s.selectedTool = "CRYO";
        if (k === "3") s.selectedTool = "RAIL";
        if (k === " ") sendNextWave();
        if (k === "r") restart();
      },
      onPointerDown(sx, sy, cw, ch) {
        if (s.gameOver) { restart(); return; }
        const { scale, ox, oy } = getTransform(cw, ch);
        const ax = (sx - ox) / scale;
        const ay = (sy - oy) / scale;

        const pad = s.pads.find((p) => Math.hypot(p.x - ax, p.y - ay) <= 30);
        if (pad) {
          clickPad(pad);
          return;
        }
        fireManualBeam(ax, ay);
      },
      onActionA() { sendNextWave(); },
      onActionB() {
        const order = ["PULSE", "CRYO", "RAIL"];
        s.selectedTool = order[(order.indexOf(s.selectedTool) + 1) % order.length];
        core.toast(`SELECTED: ${s.selectedTool} (${TURRET_TYPES[s.selectedTool].cost}⚡)`, "");
      },
      getStats() {
        const turrets = s.pads.filter((p) => p.turret).length;
        return {
          a: `WAVE ${s.wave} | CORE ${s.coreHp}/${s.maxCoreHp}`,
          b: `ENERGY: ${s.energy}⚡ | SCORE: ${s.score}`,
          c: `TURRETS: ${turrets}/8 | TOOL: ${s.selectedTool}`,
          best: core.best.defense || 0,
        };
      },
      update(dt) {
        if (s.gameOver) return;
        if (s.manualCd > 0) s.manualCd = Math.max(0, s.manualCd - dt);

        if (s.spawnQueue > 0) {
          s.spawnCd -= dt;
          if (s.spawnCd <= 0) {
            spawnEnemy(s.wave);
            s.spawnQueue -= 1;
            s.spawnCd = Math.max(0.45, 1.05 - s.wave * 0.05);
          }
        } else if (s.enemies.length === 0) {
          if (s.wavePause <= 0) {
            s.wavePause = 2.8;
            const bonus = core.gainXp(60, `WAVE ${s.wave} CLEARED`, "mint", false);
            s.score += bonus;
            core.updateBest("defense", s.score);
          } else {
            s.wavePause -= dt;
            if (s.wavePause <= 0) {
              s.wave += 1;
              s.spawnQueue = 5 + s.wave * 2;
              s.spawnCd = 0.5;
              s.energy += 25;
              core.toast(`WAVE ${s.wave} ENGAGED`, "");
            }
          }
        }

        // Enemies move along PATH
        for (let i = s.enemies.length - 1; i >= 0; i--) {
          const e = s.enemies[i];
          if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
          const spd = e.spd * (e.slowTimer > 0 ? 0.52 : 1);
          const tgt = PATH[e.wpIdx];
          const dx = tgt.x - e.x;
          const dy = tgt.y - e.y;
          const dist = Math.hypot(dx, dy);
          if (dist < spd * dt) {
            e.x = tgt.x; e.y = tgt.y;
            e.wpIdx += 1;
            if (e.wpIdx >= PATH.length) {
              // Core hit!
              s.coreHp -= e.isBoss ? 3 : 1;
              s.enemies.splice(i, 1);
              core.kickShake(8);
              core.sfx("damage");
              if (s.coreHp <= 0) {
                s.coreHp = 0;
                s.gameOver = true;
                core.updateBest("defense", s.score);
                core.toast(`CORE OVERRUN AT WAVE ${s.wave} — CLICK TO RETRY`, "coral");
              }
            }
          } else {
            e.x += (dx / dist) * spd * dt;
            e.y += (dy / dist) * spd * dt;
          }
        }

        // Turrets acquire & fire
        s.pads.forEach((pad) => {
          const t = pad.turret;
          if (!t) return;
          if (t.cd > 0) t.cd = Math.max(0, t.cd - dt);
          const spec = TURRET_TYPES[t.kind];
          const mult = 1 + (t.lvl - 1) * 0.45;
          const range = spec.range + (t.lvl - 1) * 22;
          if (t.cd > 0) return;

          if (t.kind === "CRYO") {
            const inRange = [];
            s.enemies.forEach((e, idx) => {
              if (Math.hypot(e.x - pad.x, e.y - pad.y) <= range) inRange.push(idx);
            });
            if (inRange.length > 0) {
              t.cd = spec.rate / (1 + (t.lvl - 1) * 0.15);
              s.beams.push({ ring: true, x: pad.x, y: pad.y, r: range, life: 0.25, color: "#34D399" });
              for (let k = inRange.length - 1; k >= 0; k--) {
                const idx = inRange[k];
                if (s.enemies[idx]) {
                  s.enemies[idx].slowTimer = 2.1;
                  damageEnemy(idx, spec.dmg * mult, "#34D399");
                }
              }
            }
          } else {
            // Pick furthest-along enemy in range
            let bestIdx = -1;
            let bestProgress = -1;
            s.enemies.forEach((e, idx) => {
              if (Math.hypot(e.x - pad.x, e.y - pad.y) <= range && e.wpIdx > bestProgress) {
                bestProgress = e.wpIdx;
                bestIdx = idx;
              }
            });
            if (bestIdx !== -1) {
              const tgt = s.enemies[bestIdx];
              t.angle = Math.atan2(tgt.y - pad.y, tgt.x - pad.x);
              t.cd = spec.rate / (1 + (t.lvl - 1) * 0.2);
              if (t.kind === "RAIL") {
                s.beams.push({ x1: pad.x, y1: pad.y, x2: tgt.x, y2: tgt.y, life: 0.16, color: "#FF5E3A" });
                damageEnemy(bestIdx, spec.dmg * mult, "#FF5E3A");
                core.sfx("shoot");
              } else {
                s.shots.push({
                  x: pad.x, y: pad.y, tx: tgt.x, ty: tgt.y,
                  vx: Math.cos(t.angle) * 540, vy: Math.sin(t.angle) * 540,
                  dmg: spec.dmg * mult, life: 0.7,
                });
              }
            }
          }
        });

        // Projectile shots
        for (let i = s.shots.length - 1; i >= 0; i--) {
          const sh = s.shots[i];
          sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt;
          let hit = sh.life <= 0;
          if (!hit) {
            for (let j = s.enemies.length - 1; j >= 0; j--) {
              const e = s.enemies[j];
              if (Math.hypot(sh.x - e.x, sh.y - e.y) < 18) {
                damageEnemy(j, sh.dmg, "#F59E0B");
                hit = true;
                break;
              }
            }
          }
          if (hit) s.shots.splice(i, 1);
        }

        // Beams / Cryo rings fade
        for (let i = s.beams.length - 1; i >= 0; i--) {
          s.beams[i].life -= dt;
          if (s.beams[i].life <= 0) s.beams.splice(i, 1);
        }
      },
      draw(ctx, cw, ch) {
        const { scale, ox, oy } = getTransform(cw, ch);
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);

        core.drawGrid(ctx, ARENA_W, ARENA_H, 45, 0, 0);

        // Circuit Track Lane
        ctx.strokeStyle = "#1E2635"; ctx.lineWidth = 34; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath();
        PATH.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        ctx.strokeStyle = "#334155"; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
        ctx.beginPath();
        PATH.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.setLineDash([]);

        // Entry Gate
        ctx.fillStyle = "#FF5E3A"; ctx.font = "700 12px Consolas, monospace"; ctx.textAlign = "left";
        ctx.fillText("BREACH ENTRY ▸", 18, 96);

        // Build Pads & Turrets
        s.pads.forEach((pad) => {
          ctx.save(); ctx.translate(pad.x, pad.y);
          ctx.fillStyle = "#13171F";
          ctx.strokeStyle = pad.turret ? TURRET_TYPES[pad.turret.kind].color : "#64748B";
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 * i) / 6;
            const rx = Math.cos(a) * 23; const ry = Math.sin(a) * 23;
            if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();

          if (!pad.turret) {
            ctx.fillStyle = "#8E9BB0"; ctx.font = "700 11px Consolas, monospace"; ctx.textAlign = "center";
            ctx.fillText("+", 0, 4);
          } else {
            const spec = TURRET_TYPES[pad.turret.kind];
            ctx.rotate(pad.turret.angle);
            ctx.fillStyle = spec.color;
            ctx.fillRect(-7, -7, 14, 14);
            ctx.fillRect(4, -3, 14, 6);
            ctx.rotate(-pad.turret.angle);
            ctx.fillStyle = "#F3F6FA"; ctx.font = "700 10px Consolas, monospace"; ctx.textAlign = "center";
            ctx.fillText(`L${pad.turret.lvl}`, 0, 34);
          }
          ctx.restore();
        });

        // Core Reactor
        const corePt = PATH[PATH.length - 1];
        ctx.save(); ctx.translate(corePt.x, corePt.y);
        ctx.fillStyle = "#1A202B"; ctx.strokeStyle = "#34D399"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#34D399"; ctx.font = "700 12px Consolas, monospace"; ctx.textAlign = "center";
        ctx.fillText("CORE", 0, -2);
        ctx.fillStyle = "#F3F6FA";
        ctx.fillText(`${s.coreHp}/${s.maxCoreHp}`, 0, 14);
        ctx.restore();

        // Enemies
        s.enemies.forEach((e) => {
          const r = e.isBoss ? 17 : 11;
          ctx.fillStyle = e.slowTimer > 0 ? "#34D399" : e.isBoss ? "#FF5E3A" : "#F59E0B";
          ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#0C0E12"; ctx.lineWidth = 2; ctx.stroke();
          // HP bar
          ctx.fillStyle = "#0C0E12"; ctx.fillRect(e.x - 14, e.y - r - 8, 28, 4);
          ctx.fillStyle = "#34D399"; ctx.fillRect(e.x - 14, e.y - r - 8, 28 * Math.max(0, e.hp / e.maxHp), 4);
        });

        // Shots & Beams
        ctx.fillStyle = "#FBBF24";
        s.shots.forEach((sh) => { ctx.beginPath(); ctx.arc(sh.x, sh.y, 4, 0, Math.PI * 2); ctx.fill(); });
        s.beams.forEach((bm) => {
          ctx.globalAlpha = Math.min(1, bm.life * 5);
          ctx.strokeStyle = bm.color;
          if (bm.ring) {
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r, 0, Math.PI * 2); ctx.stroke();
          } else {
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        });

        core.drawEffects(ctx);

        // Top HUD Strip inside Arena
        ctx.fillStyle = "#F3F6FA"; ctx.font = "700 13.5px Consolas, monospace"; ctx.textAlign = "left";
        ctx.fillText(`WAVE ${s.wave}  ·  SCORE ${s.score}`, 20, 28);
        ctx.textAlign = "right";
        ctx.fillStyle = "#34D399";
        ctx.fillText(`⚡ ENERGY: ${s.energy}   TOOL: ${s.selectedTool} (${TURRET_TYPES[s.selectedTool].cost}⚡)`, ARENA_W - 20, 28);

        if (s.gameOver) {
          ctx.fillStyle = "rgba(12, 14, 18, 0.86)";
          ctx.fillRect(ARENA_W / 2 - 205, ARENA_H / 2 - 80, 410, 160);
          ctx.strokeStyle = "#FF5E3A"; ctx.lineWidth = 2;
          ctx.strokeRect(ARENA_W / 2 - 205, ARENA_H / 2 - 80, 410, 160);
          ctx.fillStyle = "#FF7E5F"; ctx.font = "700 26px Bahnschrift, Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("CORE DESTROYED", ARENA_W / 2, ARENA_H / 2 - 26);
          ctx.fillStyle = "#F3F6FA"; ctx.font = "700 14px Consolas, monospace";
          ctx.fillText(`REACHED WAVE ${s.wave}  |  SCORE: ${s.score}  |  BEST: ${core.best.defense || 0}`, ARENA_W / 2, ARENA_H / 2 + 8);
          ctx.fillStyle = "#FBBF24";
          ctx.fillText("CLICK ANYWHERE OR PRESS SPACE TO RETRY", ARENA_W / 2, ARENA_H / 2 + 44);
        }

        ctx.restore();
      },
      drawMinimap(mctx) {
        mctx.strokeStyle = "#2A3344"; mctx.lineWidth = 2;
        mctx.beginPath();
        PATH.forEach((pt, idx) => {
          const mx = (pt.x / ARENA_W) * 128; const my = (pt.y / ARENA_H) * 80;
          if (idx === 0) mctx.moveTo(mx, my); else mctx.lineTo(mx, my);
        });
        mctx.stroke();
        s.pads.forEach((p) => {
          if (p.turret) {
            mctx.fillStyle = TURRET_TYPES[p.turret.kind].color;
            mctx.fillRect((p.x / ARENA_W) * 128 - 2, (p.y / ARENA_H) * 80 - 2, 4, 4);
          }
        });
        s.enemies.forEach((e) => {
          mctx.fillStyle = "#FF5E3A";
          mctx.fillRect((e.x / ARENA_W) * 128 - 1.5, (e.y / ARENA_H) * 80 - 1.5, 3, 3);
        });
      },
    };
  };
})(window);
