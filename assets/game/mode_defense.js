/* Mode 04: Orbital Defense — Tactical Sci-Fi Tower Defense + Commander Orbital Strike */
(function (global) {
  const ARENA_W = 900;
  const ARENA_H = 560;

  const PATH = [
    { x: 42, y: 130 },
    { x: 250, y: 130 },
    { x: 250, y: 430 },
    { x: 520, y: 430 },
    { x: 520, y: 150 },
    { x: 785, y: 150 },
    { x: 785, y: 382 },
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
    PULSE: { name: "PULSE", cost: 40, color: "#F59E0B", glow: "rgba(245, 158, 11, 0.22)", range: 185, dmg: 22, rate: 0.38 },
    CRYO: { name: "CRYO", cost: 55, color: "#34D399", glow: "rgba(52, 211, 153, 0.20)", range: 150, dmg: 14, rate: 1.00 },
    RAIL: { name: "RAIL", cost: 85, color: "#FF5E3A", glow: "rgba(255, 94, 58, 0.22)", range: 295, dmg: 84, rate: 1.25 },
  };

  global.createDefenseMode = function (core) {
    const s = {
      score: 0,
      wave: 1,
      energy: 115,
      coreHp: 10,
      maxCoreHp: 10,
      selectedTool: "PULSE",
      gameOver: false,
      time: 0,
      pads: [],
      enemies: [],
      shots: [],
      beams: [],
      spawnQueue: 0,
      spawnCd: 0,
      wavePause: 0,
      manualCd: 0,
      coreAngle: -Math.PI,
      coreHitFlash: 0,
      hoverPos: null,
      hoverPad: null,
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
      s.coreHitFlash = 0;
    }
    restart();

    function spawnEnemy(waveNum) {
      const isBoss = waveNum % 3 === 0 && s.spawnQueue === 1;
      const roll = Math.random();
      let kind = "DRONE";
      if (isBoss) kind = "BOSS";
      else if (waveNum >= 2 && roll < 0.25) kind = "TANK";
      else if (roll > 0.72) kind = "SWARM";

      const baseHp = 48 + (waveNum - 1) * 26;
      const cfg = {
        SWARM: { hpMul: 0.65, spd: 106 + Math.min(55, waveNum * 4), reward: 11 },
        DRONE: { hpMul: 1.0, spd: 76 + Math.min(50, waveNum * 4), reward: 14 },
        TANK: { hpMul: 1.95, spd: 54 + Math.min(35, waveNum * 2.5), reward: 22 },
        BOSS: { hpMul: 3.6, spd: 50 + Math.min(24, waveNum * 2), reward: 50 },
      }[kind];

      s.enemies.push({
        kind,
        x: PATH[0].x,
        y: PATH[0].y,
        wpIdx: 1,
        angle: 0,
        hp: baseHp * cfg.hpMul,
        maxHp: baseHp * cfg.hpMul,
        spd: cfg.spd,
        slowTimer: 0,
        isBoss: kind === "BOSS",
        reward: cfg.reward,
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
      s.manualCd = 0.48;
      const cx = PATH[PATH.length - 1].x;
      const cy = PATH[PATH.length - 1].y;
      s.coreAngle = Math.atan2(ty - cy, tx - cx);
      s.beams.push({ x1: cx, y1: cy, x2: tx, y2: ty, life: 0.22, maxLife: 0.22, color: "#FBBF24", width: 4 });
      s.beams.push({ blast: true, x: tx, y: ty, r: 58, life: 0.26, maxLife: 0.26, color: "#FBBF24" });
      core.emitBurst(tx, ty, "#FBBF24", 10);
      core.sfx("shoot");
      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const e = s.enemies[i];
        if (Math.hypot(e.x - tx, e.y - ty) <= 60) {
          damageEnemy(i, 45, "#FBBF24");
        }
      }
    }

    function damageEnemy(idx, dmg, color) {
      const e = s.enemies[idx];
      if (!e) return;
      e.hp -= dmg;
      if (e.hp <= 0) {
        core.emitBurst(e.x, e.y, e.isBoss ? "#FF5E3A" : (color || "#F59E0B"), e.isBoss ? 18 : 10);
        s.energy += e.reward;
        const pts = core.gainXp(e.isBoss ? 80 : 20, e.isBoss ? "BOSS INTERCEPTED" : null, "mint", true);
        s.score += pts + e.reward;
        core.updateBest("defense", s.score);
        core.floatText(e.x, e.y - 12, `+${e.reward}⚡`, "#34D399");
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
        pad.turret = { kind: s.selectedTool, lvl: 1, cd: 0, angle: 0, recoil: 0, flash: 0 };
        core.emitBurst(pad.x, pad.y, spec.color, 12);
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
        core.emitBurst(pad.x, pad.y, "#FBBF24", 14);
        core.sfx("turret");
        core.toast(`${pad.turret.kind} UPGRADED -> LVL ${pad.turret.lvl}`, "mint");
      }
    }

    function getTransform(cw, ch) {
      const scale = Math.min(cw / ARENA_W, ch / ARENA_H);
      return { scale, ox: (cw - ARENA_W * scale) / 2, oy: (ch - ARENA_H * scale) / 2 };
    }

    function drawArenaTerrain(ctx) {
      ctx.fillStyle = "#0A0D13";
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      core.drawGrid(ctx, ARENA_W, ARENA_H, 45, 0, 0);

      // Circuit Motherboard Traces connecting pads & core
      ctx.strokeStyle = "rgba(52, 211, 153, 0.08)";
      ctx.lineWidth = 2;
      const corePt = PATH[PATH.length - 1];
      s.pads.forEach((p) => {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(corePt.x, p.y);
        ctx.lineTo(corePt.x, corePt.y);
        ctx.stroke();
      });

      // Corridor Outer Glow
      ctx.strokeStyle = "rgba(245, 158, 11, 0.09)";
      ctx.lineWidth = 48;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      PATH.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Main Armored Conduit Lane
      ctx.strokeStyle = "#171F2C";
      ctx.lineWidth = 36;
      ctx.beginPath();
      PATH.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = "#2A364B";
      ctx.lineWidth = 38;
      ctx.globalCompositeOperation = "destination-over";
      ctx.globalCompositeOperation = "source-over";

      // Animated directional energy pulses flowing toward Core
      ctx.strokeStyle = "#F59E0B";
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 18]);
      ctx.lineDashOffset = -(s.time * 54) % 30;
      ctx.beginPath();
      PATH.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      ctx.globalAlpha = 1;

      // Breach Entry Vortex Portal (PATH[0])
      const bp = PATH[0];
      const bgGlow = ctx.createRadialGradient(bp.x, bp.y, 4, bp.x, bp.y, 38);
      bgGlow.addColorStop(0, "rgba(255, 94, 58, 0.42)");
      bgGlow.addColorStop(1, "rgba(255, 94, 58, 0)");
      ctx.fillStyle = bgGlow;
      ctx.beginPath(); ctx.arc(bp.x, bp.y, 38, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(bp.x, bp.y);
      ctx.rotate(s.time * 2.2);
      ctx.strokeStyle = "#FF5E3A";
      ctx.lineWidth = 2;
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.rotate(-s.time * 4.4);
      ctx.strokeStyle = "#FBBF24";
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.restore();

      ctx.fillStyle = "#FF7E5F";
      ctx.font = "700 10.5px Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillText("BREACH PORTAL ▸", 18, 88);
    }

    function drawPadsAndTurrets(ctx) {
      // Draw Hover / Active Range Ring first under pads
      if (s.hoverPad && !s.gameOver) {
        const hp = s.hoverPad;
        const kind = hp.turret ? hp.turret.kind : s.selectedTool;
        const spec = TURRET_TYPES[kind];
        const lvlBoost = hp.turret ? (hp.turret.lvl - 1) * 24 : 0;
        const range = spec.range + lvlBoost;
        ctx.fillStyle = spec.glow;
        ctx.beginPath(); ctx.arc(hp.x, hp.y, range, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = spec.color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      s.pads.forEach((pad) => {
        const isHover = s.hoverPad && s.hoverPad.id === pad.id;
        ctx.save();
        ctx.translate(pad.x, pad.y);

        // Outer Octagonal Armored Plinth
        ctx.fillStyle = isHover ? "#1B2332" : "#121721";
        ctx.strokeStyle = pad.turret
          ? TURRET_TYPES[pad.turret.kind].color
          : isHover
          ? TURRET_TYPES[s.selectedTool].color
          : "#475569";
        ctx.lineWidth = isHover ? 2.5 : 1.8;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6;
          const rx = Math.cos(a) * 24;
          const ry = Math.sin(a) * 24;
          if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Corner LED studs
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6;
          ctx.fillStyle = pad.turret ? TURRET_TYPES[pad.turret.kind].color : "#334155";
          ctx.fillRect(Math.cos(a) * 18 - 1.5, Math.sin(a) * 18 - 1.5, 3, 3);
        }

        if (!pad.turret) {
          ctx.fillStyle = isHover ? "#FBBF24" : "#8E9BB0";
          ctx.font = "700 12px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText(isHover ? `${TURRET_TYPES[s.selectedTool].cost}⚡` : "+", 0, 4);
        } else {
          const t = pad.turret;
          const spec = TURRET_TYPES[t.kind];
          if (t.kind === "CRYO") {
            // Rotating Cryo Crystal & Orbiting Prisms
            ctx.save();
            ctx.rotate(s.time * (1.8 + t.lvl * 0.5));
            const orbs = 2 + t.lvl;
            for (let k = 0; k < orbs; k++) {
              const oa = (Math.PI * 2 * k) / orbs;
              ctx.fillStyle = "#A7F3D0";
              ctx.fillRect(Math.cos(oa) * 14 - 2.5, Math.sin(oa) * 14 - 2.5, 5, 5);
            }
            ctx.fillStyle = "#34D399";
            ctx.beginPath();
            ctx.moveTo(0, -11); ctx.lineTo(10, 0); ctx.lineTo(0, 11); ctx.lineTo(-10, 0);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = "#ECFDF5"; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.restore();
          } else {
            ctx.save();
            ctx.rotate(t.angle);
            const kick = -(t.recoil || 0);
            if (t.kind === "PULSE") {
              // Pulse Turret (scales barrels by level)
              ctx.fillStyle = "#1E293B";
              ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = spec.color; ctx.lineWidth = 2; ctx.stroke();
              ctx.fillStyle = spec.color;
              if (t.lvl >= 2) {
                ctx.fillRect(4 + kick, -6, 16, 4);
                ctx.fillRect(4 + kick, 2, 16, 4);
              } else {
                ctx.fillRect(4 + kick, -3, 16, 6);
              }
              if (t.lvl >= 3) {
                ctx.fillStyle = "#FEF3C7";
                ctx.fillRect(-6, -4, 8, 8);
              }
            } else {
              // Heavy Rail Sniper Turret
              ctx.fillStyle = "#2A1515";
              ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = spec.color; ctx.lineWidth = 2; ctx.stroke();
              // Twin Magnetic Accelerator Rails
              ctx.fillStyle = "#FF5E3A";
              ctx.fillRect(4 + kick, -6.5, 22, 3.5);
              ctx.fillRect(4 + kick, 3, 22, 3.5);
              ctx.fillStyle = "#FBBF24";
              ctx.fillRect(-3 + kick, -2, 18, 4);
            }
            if (t.flash > 0) {
              ctx.fillStyle = "#FFFFFF";
              ctx.beginPath(); ctx.arc(22 + kick, 0, 5, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
          }

          // Upgrade Pip Indicators & Hover Upgrade Tooltip
          for (let p = 0; p < 3; p++) {
            ctx.fillStyle = p < t.lvl ? "#FBBF24" : "#2A3344";
            ctx.fillRect(-11 + p * 8, 28, 6, 4);
          }
          if (isHover) {
            ctx.fillStyle = "#FBBF24";
            ctx.font = "700 10px Consolas, monospace";
            ctx.textAlign = "center";
            ctx.fillText(t.lvl >= 3 ? "MAX" : `UPG ${t.lvl === 1 ? 50 : 80}⚡`, 0, -29);
          }
        }
        ctx.restore();
      });
    }

    function drawCoreReactor(ctx) {
      const corePt = PATH[PATH.length - 1];
      ctx.save();
      ctx.translate(corePt.x, corePt.y);

      const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
      halo.addColorStop(0, s.coreHitFlash > 0 ? "rgba(255, 94, 58, 0.45)" : "rgba(52, 211, 153, 0.30)");
      halo.addColorStop(1, "rgba(12, 14, 18, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fill();

      // Counter-rotating tech rings
      ctx.save();
      ctx.rotate(s.time * 1.1);
      ctx.strokeStyle = s.coreHitFlash > 0 ? "#FF5E3A" : "#34D399";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([16, 10]);
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(-s.time * 2.2);
      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 14]);
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Core Chassis & Crystal
      ctx.fillStyle = "#111722";
      ctx.strokeStyle = s.coreHp <= 3 ? "#FF5E3A" : "#34D399";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = s.coreHp <= 3 ? "#FF7E5F" : "#34D399";
      ctx.font = "700 10.5px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("CORE", 0, -4);
      ctx.fillStyle = "#F3F6FA";
      ctx.font = "700 12.5px Consolas, monospace";
      ctx.fillText(`${s.coreHp}/${s.maxCoreHp}`, 0, 12);

      // Manual Railgun Cooldown Ring
      if (s.manualCd > 0) {
        const pct = 1 - s.manualCd / 0.48;
        ctx.strokeStyle = "#FBBF24";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawEnemies(ctx) {
      s.enemies.forEach((e) => {
        ctx.save();
        ctx.translate(e.x, e.y);

        // Slow Frost Hex Cage
        if (e.slowTimer > 0) {
          ctx.strokeStyle = "#34D399";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.arc(0, 0, e.isBoss ? 25 : 16, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.rotate(e.angle);
        if (e.kind === "SWARM") {
          // Fast Swept-Wing Dart
          ctx.fillStyle = e.slowTimer > 0 ? "#34D399" : "#FBBF24";
          ctx.beginPath();
          ctx.moveTo(12, 0); ctx.lineTo(-9, -8); ctx.lineTo(-5, 0); ctx.lineTo(-9, 8);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#FF5E3A";
          ctx.fillRect(-10, -2, 5, 4);
        } else if (e.kind === "DRONE") {
          // Spinning Armored Diamond Drone
          ctx.rotate(s.time * 4);
          ctx.fillStyle = e.slowTimer > 0 ? "#34D399" : "#F59E0B";
          ctx.strokeStyle = "#0C0E12"; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(12, 0); ctx.lineTo(0, 12); ctx.lineTo(-12, 0); ctx.lineTo(0, -12);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#0C0E12";
          ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
        } else if (e.kind === "TANK") {
          // Heavy Shielded Hex Hulk
          ctx.fillStyle = e.slowTimer > 0 ? "#34D399" : "#FF7E5F";
          ctx.strokeStyle = "#1E293B"; ctx.lineWidth = 2;
          ctx.fillRect(-13, -11, 26, 22);
          ctx.strokeRect(-13, -11, 26, 22);
          // Front Energy Shield Arc
          ctx.strokeStyle = "#FBBF24"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(3, 0, 13, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
        } else {
          // BOSS TITAN COMMAND VESSEL
          ctx.fillStyle = e.slowTimer > 0 ? "#34D399" : "#FF5E3A";
          ctx.strokeStyle = "#FEF3C7"; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(22, 0); ctx.lineTo(6, -18); ctx.lineTo(-18, -14); ctx.lineTo(-12, 0); ctx.lineTo(-18, 14); ctx.lineTo(6, 18);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          // Counter-rotating shield orbiters
          ctx.rotate(s.time * 3);
          ctx.strokeStyle = "#FBBF24"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 0.7); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, 24, Math.PI, Math.PI * 1.7); ctx.stroke();
        }
        ctx.restore();

        // Crisp Unit Health Bar
        const bw = e.isBoss ? 38 : 26;
        const offY = e.isBoss ? 27 : 18;
        ctx.fillStyle = "#0C0E12";
        ctx.fillRect(e.x - bw / 2, e.y - offY, bw, 4);
        ctx.fillStyle = e.isBoss ? "#FF5E3A" : "#34D399";
        ctx.fillRect(e.x - bw / 2, e.y - offY, bw * Math.max(0, e.hp / e.maxHp), 4);
      });
    }

    function drawProjectilesAndCursor(ctx) {
      // Glowing plasma bolts with motion trail
      s.shots.forEach((sh) => {
        ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x - sh.vx * 0.032, sh.y - sh.vy * 0.032);
        ctx.stroke();
        ctx.fillStyle = "#FEF3C7";
        ctx.beginPath(); ctx.arc(sh.x, sh.y, 3.6, 0, Math.PI * 2); ctx.fill();
      });

      // Beams, Cryo Rings & Orbital Blast Waves
      s.beams.forEach((bm) => {
        const a = Math.max(0, Math.min(1, bm.life / (bm.maxLife || 0.2)));
        ctx.globalAlpha = a;
        if (bm.ring) {
          const rad = bm.r * (1.15 - a * 0.45);
          ctx.strokeStyle = bm.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(bm.x, bm.y, rad, 0, Math.PI * 2); ctx.stroke();
        } else if (bm.blast) {
          const rad = bm.r * (1.05 - a * 0.65);
          ctx.strokeStyle = bm.color;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(bm.x, bm.y, rad, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.strokeStyle = bm.color;
          ctx.lineWidth = bm.width || 3.5;
          ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      });

      // Commander Tactical Reticle when hovering off-pad
      if (s.hoverPos && !s.hoverPad && !s.gameOver) {
        const { x, y } = s.hoverPos;
        ctx.strokeStyle = s.manualCd > 0 ? "rgba(148, 163, 184, 0.45)" : "rgba(251, 191, 36, 0.72)";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 20, y); ctx.lineTo(x - 8, y);
        ctx.moveTo(x + 8, y); ctx.lineTo(x + 20, y);
        ctx.moveTo(x, y - 20); ctx.lineTo(x, y - 8);
        ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 20);
        ctx.stroke();
      }
    }

    return {
      id: "defense",
      hint: "<strong>HOVER + CLICK HEX PAD</strong> Preview Range & Build/Upgrade · <strong>CLICK LANE</strong> Fire Orbital Strike · <strong>1/2/3</strong> Switch Turret",
      enter() {
        core.toast("04 ORBITAL DEFENSE — HOVER PADS FOR RANGE & CLICK BOTS FOR ORBITAL STRIKE", "");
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
      onPointerMove(sx, sy, cw, ch) {
        const { scale, ox, oy } = getTransform(cw, ch);
        const ax = (sx - ox) / scale;
        const ay = (sy - oy) / scale;
        s.hoverPos = { x: ax, y: ay };
        s.hoverPad = s.pads.find((p) => Math.hypot(p.x - ax, p.y - ay) <= 30) || null;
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
        s.time += dt;
        if (s.manualCd > 0) s.manualCd = Math.max(0, s.manualCd - dt);
        if (s.coreHitFlash > 0) s.coreHitFlash = Math.max(0, s.coreHitFlash - dt);

        if (s.spawnQueue > 0) {
          s.spawnCd -= dt;
          if (s.spawnCd <= 0) {
            spawnEnemy(s.wave);
            s.spawnQueue -= 1;
            s.spawnCd = Math.max(0.42, 1.02 - s.wave * 0.05);
          }
        } else if (s.enemies.length === 0) {
          if (s.wavePause <= 0) {
            s.wavePause = 2.6;
            const bonus = core.gainXp(60, `WAVE ${s.wave} CLEARED`, "mint", false);
            s.score += bonus;
            core.updateBest("defense", s.score);
          } else {
            s.wavePause -= dt;
            if (s.wavePause <= 0) {
              s.wave += 1;
              s.spawnQueue = 5 + s.wave * 2;
              s.spawnCd = 0.45;
              s.energy += 25;
              core.toast(`WAVE ${s.wave} ENGAGED`, "");
            }
          }
        }

        // Enemies move along PATH
        for (let i = s.enemies.length - 1; i >= 0; i--) {
          const e = s.enemies[i];
          if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
          const spd = e.spd * (e.slowTimer > 0 ? 0.50 : 1);
          const tgt = PATH[e.wpIdx];
          const dx = tgt.x - e.x;
          const dy = tgt.y - e.y;
          e.angle = Math.atan2(dy, dx);
          const dist = Math.hypot(dx, dy);
          if (dist < spd * dt) {
            e.x = tgt.x; e.y = tgt.y;
            e.wpIdx += 1;
            if (e.wpIdx >= PATH.length) {
              s.coreHp -= e.isBoss ? 3 : 1;
              s.coreHitFlash = 0.4;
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

        // Turrets acquire & fire + recoil decay
        s.pads.forEach((pad) => {
          const t = pad.turret;
          if (!t) return;
          if (t.cd > 0) t.cd = Math.max(0, t.cd - dt);
          if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 24);
          if (t.flash > 0) t.flash = Math.max(0, t.flash - dt);

          const spec = TURRET_TYPES[t.kind];
          const mult = 1 + (t.lvl - 1) * 0.45;
          const range = spec.range + (t.lvl - 1) * 24;
          if (t.cd > 0) return;

          if (t.kind === "CRYO") {
            const inRange = [];
            s.enemies.forEach((e, idx) => {
              if (Math.hypot(e.x - pad.x, e.y - pad.y) <= range) inRange.push(idx);
            });
            if (inRange.length > 0) {
              t.cd = spec.rate / (1 + (t.lvl - 1) * 0.16);
              s.beams.push({ ring: true, x: pad.x, y: pad.y, r: range, life: 0.28, maxLife: 0.28, color: "#34D399" });
              for (let k = inRange.length - 1; k >= 0; k--) {
                const idx = inRange[k];
                if (s.enemies[idx]) {
                  s.enemies[idx].slowTimer = 2.2;
                  damageEnemy(idx, spec.dmg * mult, "#34D399");
                }
              }
            }
          } else {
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
              t.recoil = 5;
              t.flash = 0.06;
              if (t.kind === "RAIL") {
                s.beams.push({ x1: pad.x, y1: pad.y, x2: tgt.x, y2: tgt.y, life: 0.18, maxLife: 0.18, color: "#FF5E3A", width: 3.5 });
                damageEnemy(bestIdx, spec.dmg * mult, "#FF5E3A");
                core.sfx("shoot");
              } else {
                s.shots.push({
                  x: pad.x + Math.cos(t.angle) * 16,
                  y: pad.y + Math.sin(t.angle) * 16,
                  vx: Math.cos(t.angle) * 580,
                  vy: Math.sin(t.angle) * 580,
                  dmg: spec.dmg * mult,
                  life: 0.72,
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

        drawArenaTerrain(ctx);
        drawPadsAndTurrets(ctx);
        drawCoreReactor(ctx);
        drawEnemies(ctx);
        drawProjectilesAndCursor(ctx);
        core.drawEffects(ctx);

        // Arena HUD
        ctx.fillStyle = "#F3F6FA";
        ctx.font = "700 13.5px Consolas, monospace";
        ctx.textAlign = "left";
        ctx.fillText(`WAVE ${s.wave}  ·  SCORE ${s.score}`, 20, 28);
        ctx.textAlign = "right";
        ctx.fillStyle = "#34D399";
        ctx.fillText(`⚡ ENERGY: ${s.energy}   TOOL: ${s.selectedTool} (${TURRET_TYPES[s.selectedTool].cost}⚡)`, ARENA_W - 20, 28);

        if (s.gameOver) {
          ctx.fillStyle = "rgba(12, 14, 18, 0.88)";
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
          mctx.fillStyle = e.isBoss ? "#FF5E3A" : "#F59E0B";
          mctx.fillRect((e.x / ARENA_W) * 128 - 1.5, (e.y / ARENA_H) * 80 - 1.5, 3, 3);
        });
      },
    };
  };
})(window);
