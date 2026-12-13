/* Mode 04: Nitro Drift — 4-Lane Night Expressway Street Racer & Traffic Dodge */
(function (global) {
  const ARENA_W = 900;
  const ARENA_H = 560;
  const ROAD_X = 180;
  const ROAD_W = 540;
  const LANE_W = ROAD_W / 4; // 135px per lane
  const LANES = [0, 1, 2, 3].map((i) => ROAD_X + LANE_W * i + LANE_W / 2);

  global.createDriftMode = function (core) {
    const s = {
      score: 0,
      dist: 0,
      speed: 440,
      maxSpeed: 0,
      shields: 3,
      nitro: 100,
      boostBurst: 0,
      gameOver: false,
      time: 0,
      roadScroll: 0,
      nextCheckpoint: 500,
      spawnCd: 0.7,
      itemCd: 2.2,
      car: { x: LANES[1], y: ARENA_H - 98, vx: 0, steer: 0, targetX: null, invuln: 0 },
      traffic: [],
      items: [],
      skids: [],
      slipstreams: [],
    };

    function restart() {
      s.score = 0;
      s.dist = 0;
      s.speed = 440;
      s.maxSpeed = 440;
      s.shields = 3;
      s.nitro = 100;
      s.boostBurst = 0;
      s.gameOver = false;
      s.roadScroll = 0;
      s.nextCheckpoint = 500;
      s.spawnCd = 0.65;
      s.itemCd = 1.9;
      s.car = { x: LANES[1], y: ARENA_H - 98, vx: 0, steer: 0, targetX: null, invuln: 0 };
      s.traffic = [];
      s.items = [];
      s.skids = [];
      s.slipstreams = [];
    }
    restart();

    function triggerBoost() {
      if (s.gameOver) {
        restart();
        core.toast("NITRO DRIFT RESTARTED", "");
        return;
      }
      if (s.nitro >= 12) {
        s.boostBurst = 1.45;
        core.sfx("dash");
        core.emitBurst(s.car.x, s.car.y + 42, "#34D399", 8);
      } else {
        core.toast("LOW NITRO — GRAB ⚡ CANISTERS", "coral");
      }
    }

    function spawnTraffic() {
      // Ensure at least 1 of 4 lanes stays clear near top spawn band
      const blocked = new Set();
      s.traffic.forEach((t) => {
        if (t.y < 140) blocked.add(t.lane);
      });
      const openLanes = [0, 1, 2, 3].filter((l) => !blocked.has(l));
      if (openLanes.length <= 1) return; // Keep at least 1 lane always free!

      const lane = openLanes[Math.floor(Math.random() * openLanes.length)];
      const r = Math.random();
      let kind = "COUPE";
      let w = 40;
      let h = 72;
      let spd = 175 + Math.random() * 85;
      let col = r < 0.35 ? "#CBD5E1" : r < 0.7 ? "#38BDF8" : "#A78BFA";

      if (r > 0.78) {
        kind = "TRUCK";
        w = 48;
        h = 122;
        spd = 130 + Math.random() * 45;
        col = "#475569";
      } else if (r > 0.56 && s.dist > 140) {
        kind = "INTERCEPTOR";
        w = 42;
        h = 76;
        spd = 235 + Math.random() * 65;
        col = "#1E293B";
      }

      s.traffic.push({
        kind,
        lane,
        targetLane: lane,
        x: LANES[lane],
        y: -h - 30,
        w,
        h,
        spd,
        col,
        passed: false,
        nearMissed: false,
        signalTimer: kind === "INTERCEPTOR" && Math.random() < 0.45 ? 1.1 : 0,
      });
    }

    function spawnPickup() {
      const lane = Math.floor(Math.random() * 4);
      const isShield = s.shields < 3 && Math.random() < 0.32;
      s.items.push({
        kind: isShield ? "SHIELD" : "NITRO",
        x: LANES[lane],
        y: -36,
        rot: 0,
      });
    }

    function getTransform(cw, ch) {
      const scale = Math.min(cw / ARENA_W, ch / ARENA_H);
      return { scale, ox: (cw - ARENA_W * scale) / 2, oy: (ch - ARENA_H * scale) / 2 };
    }

    function drawExpressway(ctx) {
      // Dark night surroundings
      ctx.fillStyle = "#080A0F";
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Subtle roadside telemetry grid
      ctx.strokeStyle = "#111622";
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= ARENA_W; gx += 60) {
        if (gx > ROAD_X && gx < ROAD_X + ROAD_W) continue;
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, ARENA_H); ctx.stroke();
      }

      // Main Highway Asphalt
      ctx.fillStyle = "#12161F";
      ctx.fillRect(ROAD_X, 0, ROAD_W, ARENA_H);

      // Asphalt Center Sheen
      const sheen = ctx.createLinearGradient(ROAD_X, 0, ROAD_X + ROAD_W, 0);
      sheen.addColorStop(0, "rgba(15, 23, 42, 0.35)");
      sheen.addColorStop(0.5, "rgba(30, 41, 59, 0.25)");
      sheen.addColorStop(1, "rgba(15, 23, 42, 0.35)");
      ctx.fillStyle = sheen;
      ctx.fillRect(ROAD_X, 0, ROAD_W, ARENA_H);

      // Steel Guardrails + Amber Edge Strips
      ctx.fillStyle = "#242D3D";
      ctx.fillRect(ROAD_X - 16, 0, 16, ARENA_H);
      ctx.fillRect(ROAD_X + ROAD_W, 0, 16, ARENA_H);
      ctx.fillStyle = "#F59E0B";
      ctx.fillRect(ROAD_X - 3, 0, 3, ARENA_H);
      ctx.fillRect(ROAD_X + ROAD_W, 0, 3, ARENA_H);

      // Dashed Highway Lane Markings
      const dashCycle = 96;
      const off = s.roadScroll % dashCycle;
      ctx.fillStyle = "rgba(226, 232, 240, 0.32)";
      for (let l = 1; l < 4; l++) {
        const lx = ROAD_X + l * LANE_W - 2;
        for (let y = off - dashCycle; y < ARENA_H + dashCycle; y += dashCycle) {
          ctx.fillRect(lx, y, 4, 46);
        }
      }

      // Roadside Streetlight Poles & Warm Light Pools
      const poleStep = 190;
      const pOff = s.roadScroll % poleStep;
      for (let y = pOff - poleStep; y < ARENA_H + poleStep; y += poleStep) {
        [ROAD_X - 24, ROAD_X + ROAD_W + 24].forEach((px, side) => {
          const glow = ctx.createRadialGradient(px, y, 4, px, y, 76);
          glow.addColorStop(0, "rgba(245, 158, 11, 0.16)");
          glow.addColorStop(1, "rgba(245, 158, 11, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(px, y, 76, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = "#64748B";
          ctx.fillRect(px - 3, y - 3, 6, 6);
          ctx.fillStyle = "#FBBF24";
          ctx.fillRect(side === 0 ? px + 3 : px - 13, y - 2, 10, 4);
        });
      }

      // Upcoming 500m Highway Checkpoint Gantry
      const rem = s.nextCheckpoint - s.dist;
      if (rem < 42) {
        const cy = (42 - rem) * 14 - 40;
        if (cy > -30 && cy < ARENA_H + 30) {
          ctx.fillStyle = "rgba(52, 211, 153, 0.16)";
          ctx.fillRect(ROAD_X, cy - 10, ROAD_W, 20);
          ctx.strokeStyle = "#34D399";
          ctx.lineWidth = 2;
          ctx.setLineDash([12, 8]);
          ctx.beginPath(); ctx.moveTo(ROAD_X, cy); ctx.lineTo(ROAD_X + ROAD_W, cy); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#34D399";
          ctx.font = "700 12px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText(`CHECKPOINT ${s.nextCheckpoint}m`, ROAD_X + ROAD_W / 2, cy - 14);
        }
      }

      // Drift Tire Skids
      s.skids.forEach((sk) => {
        ctx.globalAlpha = Math.max(0, sk.life * 0.45);
        ctx.fillStyle = "#F59E0B";
        ctx.fillRect(sk.x - 12, sk.y, 4, 14);
        ctx.fillRect(sk.x + 8, sk.y, 4, 14);
      });
      ctx.globalAlpha = 1;
    }

    function drawPickups(ctx) {
      s.items.forEach((it) => {
        ctx.save();
        ctx.translate(it.x, it.y);
        const pulse = 1 + Math.sin(s.time * 8) * 0.12;
        ctx.scale(pulse, pulse);
        if (it.kind === "SHIELD") {
          ctx.fillStyle = "rgba(52, 211, 153, 0.2)";
          ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#34D399";
          ctx.strokeStyle = "#ECFDF5";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -12); ctx.lineTo(11, -5); ctx.lineTo(9, 7); ctx.lineTo(0, 13); ctx.lineTo(-9, 7); ctx.lineTo(-11, -5);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#0C0E12";
          ctx.font = "700 11px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText("+", 0, 4);
        } else {
          ctx.fillStyle = "rgba(245, 158, 11, 0.24)";
          ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#F59E0B";
          ctx.strokeStyle = "#FEF3C7";
          ctx.lineWidth = 2;
          ctx.fillRect(-10, -12, 20, 24);
          ctx.strokeRect(-10, -12, 20, 24);
          ctx.fillStyle = "#0C0E12";
          ctx.font = "700 12px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText("⚡", 0, 4);
        }
        ctx.restore();
      });
    }

    function drawTrafficCars(ctx) {
      s.traffic.forEach((t) => {
        ctx.save();
        ctx.translate(t.x, t.y);

        // Headlight pool forward (upward since highway moves downward)
        const hl = ctx.createLinearGradient(0, -t.h / 2, 0, -t.h / 2 - 58);
        hl.addColorStop(0, "rgba(226, 232, 240, 0.14)");
        hl.addColorStop(1, "rgba(226, 232, 240, 0)");
        ctx.fillStyle = hl;
        ctx.beginPath();
        ctx.moveTo(-t.w * 0.4, -t.h / 2);
        ctx.lineTo(-t.w * 0.75, -t.h / 2 - 58);
        ctx.lineTo(t.w * 0.75, -t.h / 2 - 58);
        ctx.lineTo(t.w * 0.4, -t.h / 2);
        ctx.closePath(); ctx.fill();

        if (t.kind === "TRUCK") {
          // Heavy Freight Trailer + Tractor Cab
          ctx.fillStyle = "#334155";
          ctx.fillRect(-t.w / 2, -t.h / 2 + 24, t.w, t.h - 24);
          ctx.strokeStyle = "#64748B";
          ctx.lineWidth = 1.8;
          ctx.strokeRect(-t.w / 2, -t.h / 2 + 24, t.w, t.h - 24);
          // Roof Rib Lines
          ctx.strokeStyle = "#475569";
          for (let ry = -t.h / 2 + 38; ry < t.h / 2 - 8; ry += 18) {
            ctx.beginPath(); ctx.moveTo(-t.w / 2 + 4, ry); ctx.lineTo(t.w / 2 - 4, ry); ctx.stroke();
          }
          // Tractor Cab
          ctx.fillStyle = "#E2E8F0";
          ctx.fillRect(-t.w / 2 + 3, -t.h / 2, t.w - 6, 22);
          ctx.fillStyle = "#0F172A";
          ctx.fillRect(-t.w / 2 + 7, -t.h / 2 + 4, t.w - 14, 9);
        } else {
          // Sleek Coupe or Interceptor Chassis
          ctx.fillStyle = t.col;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(-t.w / 2, -t.h / 2, t.w, t.h, 8) : ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
          ctx.fill();
          ctx.strokeStyle = "#0C0E12";
          ctx.lineWidth = 2;
          ctx.stroke();

          // Windshield & Rear Window
          ctx.fillStyle = "#0B0E14";
          ctx.fillRect(-t.w / 2 + 5, -t.h / 2 + 16, t.w - 10, 14);
          ctx.fillRect(-t.w / 2 + 6, t.h / 2 - 22, t.w - 12, 9);

          if (t.kind === "INTERCEPTOR") {
            // Police Lightbar Flashing Red/Blue-Mint
            const leftOn = Math.floor(s.time * 12) % 2 === 0;
            ctx.fillStyle = leftOn ? "#FF5E3A" : "#34D399";
            ctx.fillRect(-13, -3, 12, 6);
            ctx.fillStyle = leftOn ? "#34D399" : "#FF5E3A";
            ctx.fillRect(1, -3, 12, 6);
          }
        }

        // Glowing Crimson Brake/Taillights
        ctx.fillStyle = "#FF5E3A";
        ctx.fillRect(-t.w / 2 + 4, t.h / 2 - 4, 9, 4);
        ctx.fillRect(t.w / 2 - 13, t.h / 2 - 4, 9, 4);

        // Turn-Signal Blinker before lane shift
        if (t.signalTimer > 0 && Math.floor(s.time * 10) % 2 === 0) {
          ctx.fillStyle = "#FBBF24";
          const sx = t.targetLane > t.lane ? t.w / 2 - 2 : -t.w / 2 - 4;
          ctx.fillRect(sx, -t.h / 2 + 6, 6, 8);
        }
        ctx.restore();
      });
    }

    function drawPlayerCar(ctx, activeBoost) {
      const c = s.car;
      if (c.invuln > 0 && Math.floor(c.invuln * 18) % 2 === 0) return;

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.steer);

      // Long Night Headlight Beam Cones
      const beamLen = activeBoost ? 235 : 185;
      [-12, 12].forEach((hx) => {
        const g = ctx.createLinearGradient(hx, -36, hx, -36 - beamLen);
        g.addColorStop(0, activeBoost ? "rgba(52, 211, 153, 0.34)" : "rgba(251, 191, 36, 0.28)");
        g.addColorStop(1, "rgba(251, 191, 36, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(hx - 5, -36);
        ctx.lineTo(hx - 36, -36 - beamLen);
        ctx.lineTo(hx + 36, -36 - beamLen);
        ctx.lineTo(hx + 5, -36);
        ctx.closePath(); ctx.fill();
      });

      // Nitro Dual Exhaust Flame Cones
      if (activeBoost) {
        const fLen = 28 + Math.random() * 20;
        [-10, 10].forEach((ex) => {
          ctx.fillStyle = "#34D399";
          ctx.beginPath();
          ctx.moveTo(ex - 5, 38); ctx.lineTo(ex, 38 + fLen); ctx.lineTo(ex + 5, 38);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#FEF3C7";
          ctx.beginPath();
          ctx.moveTo(ex - 2.5, 38); ctx.lineTo(ex, 38 + fLen * 0.58); ctx.lineTo(ex + 2.5, 38);
          ctx.closePath(); ctx.fill();
        });
      }

      // Supercar Body (SV-GT)
      ctx.fillStyle = activeBoost ? "#34D399" : "#F59E0B";
      ctx.strokeStyle = "#FEF3C7";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-21, -39, 42, 78, 9) : ctx.fillRect(-21, -39, 42, 78);
      ctx.fill(); ctx.stroke();

      // Twin Racing Stripes
      ctx.fillStyle = "#111722";
      ctx.fillRect(-7, -38, 5, 76);
      ctx.fillRect(2, -38, 5, 76);

      // Tinted Cockpit Canopy
      ctx.fillStyle = "#0B0E14";
      ctx.beginPath();
      ctx.moveTo(-14, -14); ctx.lineTo(14, -14); ctx.lineTo(11, 16); ctx.lineTo(-11, 16);
      ctx.closePath(); ctx.fill();

      // Rear Wing Spoiler
      ctx.fillStyle = "#1E293B";
      ctx.fillRect(-23, 30, 46, 8);
      ctx.strokeStyle = activeBoost ? "#34D399" : "#FBBF24";
      ctx.strokeRect(-23, 30, 46, 8);

      // Headlights & Taillights
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(-16, -39, 8, 4);
      ctx.fillRect(8, -39, 8, 4);
      ctx.fillStyle = "#FF5E3A";
      ctx.fillRect(-16, 36, 9, 4);
      ctx.fillRect(7, 36, 9, 4);

      ctx.restore();

      // Subtle Shield Halo
      if (s.shields > 1) {
        ctx.strokeStyle = s.shields === 3 ? "rgba(52, 211, 153, 0.25)" : "rgba(251, 191, 36, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(c.x, c.y, 48, 0, Math.PI * 2); ctx.stroke();
      }
    }

    function drawSlipstreams(ctx) {
      s.slipstreams.forEach((sl) => {
        ctx.globalAlpha = Math.max(0, sl.life * 2);
        ctx.strokeStyle = "#34D399";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sl.x, sl.y);
        ctx.lineTo(sl.x, sl.y + 42);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }

    return {
      id: "drift",
      hint: "<strong>A/D or ARROWS / DRAG</strong> Weave Traffic · <strong>W / UP / SPACE / CLICK</strong> ⚡ Nitro Boost · <strong>S / DOWN</strong> Brake",
      enter() {
        core.toast("04 NITRO DRIFT — WEAVE TRAFFIC & HIT ⚡ NITRO BOOST", "");
      },
      onKeyDown(k) {
        if (k === " ") triggerBoost();
        if (k === "r") restart();
      },
      onPointerDown(sx, sy, cw, ch) {
        if (s.gameOver) { restart(); return; }
        const { scale, ox } = getTransform(cw, ch);
        const ax = (sx - ox) / scale;
        s.car.targetX = Math.max(ROAD_X + 26, Math.min(ROAD_X + ROAD_W - 26, ax));
        triggerBoost();
      },
      onPointerMove(sx, sy, cw, ch) {
        if (s.gameOver) return;
        const { scale, ox } = getTransform(cw, ch);
        const ax = (sx - ox) / scale;
        if (ax >= ROAD_X - 40 && ax <= ROAD_X + ROAD_W + 40) {
          s.car.targetX = Math.max(ROAD_X + 26, Math.min(ROAD_X + ROAD_W - 26, ax));
        }
      },
      onActionA() { triggerBoost(); },
      onActionB() { restart(); core.toast("NITRO DRIFT RESET", ""); },
      getStats() {
        const kmh = Math.round(s.speed * 0.38);
        return {
          a: `DIST: ${Math.floor(s.dist)}m | SHIELDS: ${s.shields}`,
          b: `SCORE: ${s.score}`,
          c: `SPEED: ${kmh} km/h | NITRO: ${Math.round(s.nitro)}%`,
          best: core.best.drift || 0,
        };
      },
      update(dt, input) {
        if (s.gameOver) return;
        s.time += dt;
        const c = s.car;
        if (c.invuln > 0) c.invuln = Math.max(0, c.invuln - dt);
        if (s.boostBurst > 0) s.boostBurst = Math.max(0, s.boostBurst - dt);

        // Nitro boost activation (hold W/Up or active boostBurst)
        const wantBoost = (input.up || s.boostBurst > 0) && s.nitro > 2;
        if (wantBoost) {
          s.nitro = Math.max(0, s.nitro - dt * 26);
          if (s.nitro <= 2) s.boostBurst = 0;
        } else {
          s.nitro = Math.min(100, s.nitro + dt * 7);
        }

        // Dynamic highway speed
        const baseCruise = Math.min(760, 440 + s.dist * 0.18);
        let targetSpd = baseCruise;
        if (wantBoost) targetSpd *= 1.46;
        else if (input.down) targetSpd *= 0.65;
        s.speed += (targetSpd - s.speed) * Math.min(1, dt * 6);
        if (s.speed > s.maxSpeed) s.maxSpeed = s.speed;

        // Lateral Steering (Keyboard overrides pointer)
        if (input.left || input.right) {
          c.targetX = null;
          const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
          c.vx += dir * 1950 * dt;
        } else if (c.targetX !== null) {
          const dx = c.targetX - c.x;
          c.vx += Math.max(-1800, Math.min(1800, dx * 18)) * dt;
        }
        c.vx *= Math.pow(0.002, dt);
        c.x += c.vx * dt;
        c.x = Math.max(ROAD_X + 26, Math.min(ROAD_X + ROAD_W - 26, c.x));
        c.steer = Math.max(-0.22, Math.min(0.22, c.vx * 0.00045));

        // Drift skid marks when turning aggressively
        if (Math.abs(c.vx) > 220 && Math.random() < 0.6) {
          s.skids.push({ x: c.x, y: c.y + 34, life: 0.4 });
        }
        for (let i = s.skids.length - 1; i >= 0; i--) {
          s.skids[i].y += s.speed * dt;
          s.skids[i].life -= dt;
          if (s.skids[i].life <= 0) s.skids.splice(i, 1);
        }
        for (let i = s.slipstreams.length - 1; i >= 0; i--) {
          s.slipstreams[i].y += s.speed * 0.5 * dt;
          s.slipstreams[i].life -= dt;
          if (s.slipstreams[i].life <= 0) s.slipstreams.splice(i, 1);
        }

        // Scroll road & distance milestones
        s.roadScroll += s.speed * dt;
        s.dist += (s.speed * dt) / 10;
        if (s.dist >= s.nextCheckpoint) {
          const pts = core.gainXp(60, `${s.nextCheckpoint}m CHECKPOINT`, "mint", true);
          s.score += pts;
          core.updateBest("drift", s.score);
          s.nextCheckpoint += 500;
          core.sfx("boss");
        }

        // Traffic & pickup spawning
        s.spawnCd -= dt;
        if (s.spawnCd <= 0) {
          spawnTraffic();
          s.spawnCd = Math.max(0.36, 0.92 - (s.speed - 440) / 800) + Math.random() * 0.28;
        }
        s.itemCd -= dt;
        if (s.itemCd <= 0) {
          spawnPickup();
          s.itemCd = 2.4 + Math.random() * 1.4;
        }

        // Update Traffic + Lane shifts + Collisions + Close-Pass bonus
        for (let i = s.traffic.length - 1; i >= 0; i--) {
          const t = s.traffic[i];
          t.y += (s.speed - t.spd) * dt;

          // Police Interceptor lane switch
          if (t.signalTimer > 0) {
            t.signalTimer -= dt;
            if (t.signalTimer <= 0 && t.y > 40 && t.y < ARENA_H - 180) {
              const adj = t.lane === 0 ? 1 : t.lane === 3 ? 2 : Math.random() < 0.5 ? t.lane - 1 : t.lane + 1;
              const clear = !s.traffic.some((o) => o !== t && o.lane === adj && Math.abs(o.y - t.y) < 125);
              if (clear) t.targetLane = adj;
            }
          }
          if (t.targetLane !== t.lane) {
            const tx = LANES[t.targetLane];
            t.x += (tx - t.x) * Math.min(1, dt * 6);
            if (Math.abs(tx - t.x) < 2) {
              t.x = tx;
              t.lane = t.targetLane;
            }
          }

          // Collision Check
          const hit =
            Math.abs(c.x - t.x) < (40 + t.w) * 0.44 &&
            Math.abs(c.y - t.y) < (76 + t.h) * 0.44;

          if (hit) {
            if (wantBoost) {
              // Nitro Ram! Smashes traffic aside!
              core.emitBurst(t.x, t.y, "#FBBF24", 18);
              core.kickShake(8);
              const pts = core.gainXp(45, "NITRO TAKEDOWN", "mint", true);
              s.score += pts;
              core.updateBest("drift", s.score);
              core.floatText(t.x, t.y, `TAKEDOWN +${pts}`, "#FBBF24");
              core.sfx("hit");
              s.traffic.splice(i, 1);
              continue;
            } else if (c.invuln <= 0) {
              c.invuln = 1.25;
              s.shields -= 1;
              core.kickShake(10);
              core.emitBurst(c.x, c.y, "#FF5E3A", 16);
              core.sfx("damage");
              if (s.shields <= 0) {
                s.gameOver = true;
                core.updateBest("drift", s.score);
                core.toast(`CRASHED AT ${Math.floor(s.dist)}m — SPACE / TAP RETRY`, "coral");
              } else {
                core.toast(`COLLISION! (${s.shields} SHIELDS LEFT)`, "coral");
              }
            }
          }

          // Near-Miss Close Pass bonus
          if (!t.passed && t.y - t.h / 2 > c.y + 30) {
            t.passed = true;
            const latGap = Math.abs(c.x - t.x) - (t.w + 42) * 0.5;
            const bonus = !t.nearMissed && latGap < 34 ? (wantBoost ? 60 : 35) : 15;
            if (bonus >= 35) {
              t.nearMissed = true;
              s.slipstreams.push({ x: (c.x + t.x) / 2, y: c.y, life: 0.4 });
              core.floatText(c.x, c.y - 54, `CLOSE PASS +${bonus}`, "#34D399");
              core.sfx("pickup");
            }
            s.score += bonus;
            core.updateBest("drift", s.score);
          }

          if (t.y > ARENA_H + 140) s.traffic.splice(i, 1);
        }

        // Update Pickups
        for (let i = s.items.length - 1; i >= 0; i--) {
          const it = s.items[i];
          it.y += (s.speed * 0.72) * dt;
          if (Math.hypot(c.x - it.x, c.y - it.y) < 38) {
            if (it.kind === "SHIELD") {
              if (s.shields < 3) {
                s.shields += 1;
                core.toast("HULL SHIELD RESTORED (+1)", "mint");
              } else {
                const pts = core.gainXp(50, "SHIELD BONUS", "mint", true);
                s.score += pts;
              }
              core.emitBurst(it.x, it.y, "#34D399", 10);
            } else {
              s.nitro = Math.min(100, s.nitro + 42);
              const pts = core.gainXp(25, "NITRO CELL +42%", "mint", true);
              s.score += pts;
              core.emitBurst(it.x, it.y, "#FBBF24", 10);
            }
            core.updateBest("drift", s.score);
            core.sfx("pickup");
            s.items.splice(i, 1);
            continue;
          }
          if (it.y > ARENA_H + 40) s.items.splice(i, 1);
        }
      },
      draw(ctx, cw, ch) {
        const { scale, ox, oy } = getTransform(cw, ch);
        const activeBoost = (s.boostBurst > 0 || (s.nitro > 2 && s.speed > Math.min(760, 440 + s.dist * 0.18) * 1.15));
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);
        ctx.beginPath();
        ctx.rect(0, 0, ARENA_W, ARENA_H);
        ctx.clip();

        drawExpressway(ctx);
        drawPickups(ctx);
        drawTrafficCars(ctx);
        drawSlipstreams(ctx);
        drawPlayerCar(ctx, activeBoost);
        core.drawEffects(ctx);

        // Arena Dashboard HUD (cleanly framed on left shoulder clear of guardrail)
        ctx.fillStyle = "#F3F6FA";
        ctx.font = "700 13.5px Consolas, monospace";
        ctx.textAlign = "left";
        ctx.fillText(`${Math.round(s.speed * 0.38)} km/h`, 18, 28);
        ctx.fillStyle = "#CBD5E1";
        ctx.fillText(`DIST ${Math.floor(s.dist)}m`, 18, 48);
        ctx.fillStyle = "#FBBF24";
        ctx.fillText(`SCORE ${s.score}`, 18, 68);

        // Nitro Gauge Top-Right
        ctx.textAlign = "right";
        ctx.fillStyle = s.shields > 1 ? "#34D399" : "#FF7E5F";
        ctx.fillText(`SHIELDS: ${"◆ ".repeat(Math.max(0, s.shields)).trim()}`, ARENA_W - 18, 28);

        ctx.fillStyle = "#0C0E12";
        ctx.fillRect(ARENA_W - 172, 38, 154, 12);
        ctx.strokeStyle = "#64748B";
        ctx.lineWidth = 1;
        ctx.strokeRect(ARENA_W - 172, 38, 154, 12);
        ctx.fillStyle = activeBoost ? "#34D399" : "#F59E0B";
        ctx.fillRect(ARENA_W - 170, 40, Math.round(150 * (s.nitro / 100)), 8);
        ctx.fillStyle = "#FBBF24";
        ctx.font = "700 10px Consolas, monospace";
        ctx.fillText(`⚡ NITRO ${Math.round(s.nitro)}%`, ARENA_W - 18, 63);

        if (s.gameOver) {
          ctx.fillStyle = "rgba(12, 14, 18, 0.88)";
          ctx.fillRect(ARENA_W / 2 - 210, ARENA_H / 2 - 82, 420, 164);
          ctx.strokeStyle = "#FF5E3A"; ctx.lineWidth = 2;
          ctx.strokeRect(ARENA_W / 2 - 210, ARENA_H / 2 - 82, 420, 164);
          ctx.fillStyle = "#FF7E5F"; ctx.font = "700 26px Bahnschrift, Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("WRECKED ON EXPRESSWAY", ARENA_W / 2, ARENA_H / 2 - 26);
          ctx.fillStyle = "#F3F6FA"; ctx.font = "700 14px Consolas, monospace";
          ctx.fillText(`DIST: ${Math.floor(s.dist)}m  |  TOP ${Math.round(s.maxSpeed * 0.38)} km/h  |  BEST: ${core.best.drift || 0}`, ARENA_W / 2, ARENA_H / 2 + 8);
          ctx.fillStyle = "#FBBF24";
          ctx.fillText("PRESS SPACE OR TAP TO RACE AGAIN", ARENA_W / 2, ARENA_H / 2 + 44);
        }

        ctx.restore();
      },
      drawMinimap(mctx) {
        mctx.fillStyle = "#12161F";
        mctx.fillRect(28, 0, 72, 80);
        mctx.fillStyle = "#FF5E3A";
        s.traffic.forEach((t) => {
          const mx = 28 + ((t.x - ROAD_X) / ROAD_W) * 72;
          const my = (t.y / ARENA_H) * 80;
          mctx.fillRect(mx - 2, my - 3, 4, 6);
        });
        mctx.fillStyle = "#34D399";
        s.items.forEach((it) => {
          const mx = 28 + ((it.x - ROAD_X) / ROAD_W) * 72;
          const my = (it.y / ARENA_H) * 80;
          mctx.fillRect(mx - 2, my - 2, 4, 4);
        });
        mctx.fillStyle = "#FBBF24";
        const px = 28 + ((s.car.x - ROAD_X) / ROAD_W) * 72;
        mctx.fillRect(px - 2.5, 62, 5, 8);
      },
    };
  };
})(window);
