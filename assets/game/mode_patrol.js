/* Mode 01: Sector Patrol — Open-Map Explorer & Glitch Drone Shooter */
(function (global) {
  const WORLD_W = 1600;
  const WORLD_H = 1000;

  global.createPatrolMode = function (core) {
    const s = {
      score: 0,
      packetsCollected: 0,
      dronesDefeated: 0,
      player: { x: 800, y: 520, angle: -Math.PI / 2, hitFlash: 0 },
      cam: { x: 800, y: 520 },
      waypoint: null,
      warpTargetId: null,
      nearbyPortal: null,
      lastAutoOpenedId: null,
      bullets: [],
      lastShotAt: 0,
      packets: [],
      drones: [],
    };

    function spawnPacket() {
      if (s.packets.length >= 6) return;
      s.packets.push({
        x: 130 + Math.random() * (WORLD_W - 260),
        y: 120 + Math.random() * (WORLD_H - 240),
        rot: Math.random() * Math.PI,
      });
    }

    function spawnDrone() {
      if (s.drones.length >= 5) return;
      const edge = Math.random() < 0.5;
      s.drones.push({
        x: edge ? (Math.random() < 0.5 ? 100 : WORLD_W - 100) : 200 + Math.random() * (WORLD_W - 400),
        y: edge ? 160 + Math.random() * (WORLD_H - 320) : (Math.random() < 0.5 ? 90 : WORLD_H - 90),
        vx: (Math.random() - 0.5) * 165,
        vy: (Math.random() - 0.5) * 165,
      });
    }

    function reset() {
      s.bullets = [];
      s.packets = [];
      s.drones = [];
      s.player = { x: 800, y: 520, angle: -Math.PI / 2, hitFlash: 0 };
      s.cam = { x: 800, y: 520 };
      for (let i = 0; i < 6; i++) spawnPacket();
      for (let i = 0; i < 5; i++) spawnDrone();
    }
    reset();

    function firePulse(ang) {
      const now = performance.now();
      if (now - s.lastShotAt < 200) return;
      s.lastShotAt = now;
      const a = typeof ang === "number" ? ang : s.player.angle;
      s.player.angle = a;
      s.bullets.push({
        x: s.player.x + Math.cos(a) * 20,
        y: s.player.y + Math.sin(a) * 20,
        vx: Math.cos(a) * 680,
        vy: Math.sin(a) * 680,
        life: 1.15,
      });
      core.sfx("shoot");
    }

    return {
      id: "patrol",
      hint: "<strong>WASD / Arrows</strong> Navigate · <strong>Click</strong> Move / Pulse · <strong>Space</strong> Pulse · <strong>1-8</strong> Jump Project",
      enter() {
        core.toast("01 Project Navigator — Inspect nodes or clear blockers", "");
      },
      warpTo(quest) {
        s.waypoint = { x: quest.x, y: quest.y };
        s.warpTargetId = quest.id;
        core.toast(`Navigating to ${quest.title}`, "");
      },
      onKeyDown(k) {
        if (k === " ") firePulse();
        if ((k === "e" || k === "enter") && s.nearbyPortal && core.onOpenModal) core.onOpenModal(s.nearbyPortal);
        if (k >= "1" && k <= "8") {
          const q = core.QUESTS[Number(k) - 1];
          if (q) this.warpTo(q);
        }
      },
      onPointerDown(sx, sy, cw, ch) {
        const wx = sx - cw / 2 + s.cam.x;
        const wy = sy - ch / 2 + s.cam.y;
        const drone = s.drones.find((d) => Math.hypot(d.x - wx, d.y - wy) < 46);
        if (drone) {
          firePulse(Math.atan2(wy - s.player.y, wx - s.player.x));
          return;
        }
        const portal = core.QUESTS.find((q) => Math.hypot(q.x - wx, q.y - wy) <= q.radius + 16);
        if (portal) {
          if (Math.hypot(s.player.x - portal.x, s.player.y - portal.y) <= portal.radius + 36) {
            if (core.onOpenModal) core.onOpenModal(portal);
          } else {
            this.warpTo(portal);
          }
          return;
        }
        s.waypoint = { x: Math.max(40, Math.min(WORLD_W - 40, wx)), y: Math.max(40, Math.min(WORLD_H - 40, wy)) };
        s.warpTargetId = null;
        s.player.angle = Math.atan2(wy - s.player.y, wx - s.player.x);
      },
      onActionA() { firePulse(); },
      onActionB() { if (s.nearbyPortal && core.onOpenModal) core.onOpenModal(s.nearbyPortal); },
      getNearbyPortal() { return s.nearbyPortal; },
      getStats() {
        return {
          a: `Pos: ${Math.round(s.player.x)}, ${Math.round(s.player.y)}`,
          b: `Score: ${s.score}`,
          c: `Cleared: ${s.dronesDefeated} | Nodes: ${s.packetsCollected}`,
          best: core.best.patrol || 0,
        };
      },
      update(dt, input, cw, ch) {
        const p = s.player;
        let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
        if (dx !== 0 || dy !== 0) {
          s.waypoint = null; s.warpTargetId = null;
          const m = Math.hypot(dx, dy);
          p.x += (dx / m) * 300 * dt;
          p.y += (dy / m) * 300 * dt;
          p.angle = Math.atan2(dy, dx);
        } else if (s.waypoint) {
          const wx = s.waypoint.x - p.x;
          const wy = s.waypoint.y - p.y;
          const dist = Math.hypot(wx, wy);
          if (dist < 14) {
            const wid = s.warpTargetId;
            s.waypoint = null; s.warpTargetId = null;
            if (wid && core.onOpenModal) {
              const pq = core.QUESTS.find((q) => q.id === wid);
              if (pq) core.onOpenModal(pq);
            }
          } else {
            p.x += (wx / dist) * 330 * dt;
            p.y += (wy / dist) * 330 * dt;
            p.angle = Math.atan2(wy, wx);
          }
        }
        p.x = Math.max(36, Math.min(WORLD_W - 36, p.x));
        p.y = Math.max(36, Math.min(WORLD_H - 36, p.y));
        if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);

        const tCamX = cw >= WORLD_W ? WORLD_W / 2 : Math.max(cw / 2, Math.min(WORLD_W - cw / 2, p.x));
        const tCamY = ch >= WORLD_H ? WORLD_H / 2 : Math.max(ch / 2, Math.min(WORLD_H - ch / 2, p.y));
        s.cam.x += (tCamX - s.cam.x) * Math.min(1, dt * 8);
        s.cam.y += (tCamY - s.cam.y) * Math.min(1, dt * 8);

        for (let i = s.bullets.length - 1; i >= 0; i--) {
          const b = s.bullets[i];
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
          let hit = b.life <= 0 || b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H;
          if (!hit) {
            for (let j = s.drones.length - 1; j >= 0; j--) {
              const d = s.drones[j];
              if (Math.hypot(b.x - d.x, b.y - d.y) < 23) {
                hit = true;
                core.emitBurst(d.x, d.y, "#D16C6C", 12);
                core.kickShake(4);
                s.drones.splice(j, 1);
                s.dronesDefeated += 1;
                const pts = core.gainXp(50, "Anomaly", "coral", true);
                s.score += pts;
                core.updateBest("patrol", s.score);
                core.floatText(d.x, d.y - 10, `+${pts}`, "#EB9191");
                core.sfx("hit");
                setTimeout(spawnDrone, 1200);
                break;
              }
            }
          }
          if (hit) s.bullets.splice(i, 1);
        }

        for (let i = s.packets.length - 1; i >= 0; i--) {
          const pk = s.packets[i];
          pk.rot += dt * 2.4;
          if (Math.hypot(p.x - pk.x, p.y - pk.y) < 28) {
            core.emitBurst(pk.x, pk.y, "#E8AD6E", 8);
            s.packets.splice(i, 1);
            s.packetsCollected += 1;
            const pts = core.gainXp(25, "Data Node", "mint", true);
            s.score += pts;
            core.updateBest("patrol", s.score);
            core.floatText(pk.x, pk.y - 8, `+${pts}`, "#E8AD6E");
            core.sfx("pickup");
            setTimeout(spawnPacket, 1100);
          }
        }

        s.drones.forEach((d) => {
          if (!core.reducedMotion) {
            d.x += d.vx * dt; d.y += d.vy * dt;
            if (d.x < 60 || d.x > WORLD_W - 60) d.vx *= -1;
            if (d.y < 60 || d.y > WORLD_H - 60) d.vy *= -1;
          }
          const dist = Math.hypot(p.x - d.x, p.y - d.y);
          if (dist < 26 && p.hitFlash <= 0) {
            p.hitFlash = 0.65;
            p.x += ((p.x - d.x) / (dist || 1)) * 44;
            p.y += ((p.y - d.y) / (dist || 1)) * 44;
            core.kickShake(6);
            core.sfx("damage");
          }
        });

        let found = null;
        for (const q of core.QUESTS) {
          if (Math.hypot(p.x - q.x, p.y - q.y) <= q.radius + 26) { found = q; break; }
        }
        s.nearbyPortal = found;
        if (found && !core.discovered.has(found.id) && s.lastAutoOpenedId !== found.id) {
          s.lastAutoOpenedId = found.id;
          core.discovered.add(found.id);
          const pts = core.gainXp(found.rewardXp, `${found.title} inspected`, found.isBoss ? "" : "mint", false);
          s.score += pts;
          core.updateBest("patrol", s.score);
          core.sfx("boss");
          if (core.onRenderInspector) core.onRenderInspector();
        } else if (!found) {
          s.lastAutoOpenedId = null;
        }
      },
      draw(ctx, cw, ch, now) {
        ctx.save();
        ctx.translate(cw / 2 - s.cam.x, ch / 2 - s.cam.y);
        core.drawGrid(ctx, WORLD_W, WORLD_H, 64, 0, 0);
        ctx.strokeStyle = "#1D2633"; ctx.lineWidth = 2;
        ctx.strokeRect(16, 16, WORLD_W - 32, WORLD_H - 32);

        ctx.strokeStyle = "#151C26"; ctx.setLineDash([6, 6]);
        core.QUESTS.forEach((q) => { ctx.beginPath(); ctx.moveTo(800, 520); ctx.lineTo(q.x, q.y); ctx.stroke(); });
        ctx.setLineDash([]);

        if (s.waypoint) {
          ctx.strokeStyle = "#6EA8DC"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(s.waypoint.x, s.waypoint.y, 12, 0, Math.PI * 2); ctx.stroke();
        }

        core.QUESTS.forEach((q) => {
          const cleared = core.discovered.has(q.id);
          const near = s.nearbyPortal && s.nearbyPortal.id === q.id;
          const col = cleared ? "#72C8A5" : q.isBoss ? "#E8AD6E" : "#6EA8DC";
          const pulse = core.reducedMotion ? 0 : Math.sin(now / 360 + q.num) * 4;
          ctx.save(); ctx.translate(q.x, q.y);
          ctx.fillStyle = "#0F141C"; ctx.strokeStyle = near ? "#F1F5F9" : col; ctx.lineWidth = near ? 3 : 2;
          ctx.beginPath();
          const sides = q.isBoss ? 8 : 6;
          for (let i = 0; i < sides; i++) {
            const a = (Math.PI * 2 * i) / sides;
            const rx = Math.cos(a) * q.radius; const ry = Math.sin(a) * q.radius;
            if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = col; ctx.globalAlpha = 0.25; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(0, 0, q.radius + 10 + pulse, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = col; ctx.font = "600 11px 'IBM Plex Mono', monospace"; ctx.textAlign = "center";
          ctx.fillText(cleared ? "✓" : q.isBoss ? "Flagship" : `0${q.num - 1}`, 0, 4);
          ctx.fillStyle = "#F1F5F9"; ctx.font = "600 13px 'Plus Jakarta Sans', sans-serif";
          ctx.fillText(q.title, 0, q.radius + 24);
          ctx.restore();
        });

        s.packets.forEach((pk) => {
          ctx.save(); ctx.translate(pk.x, pk.y); ctx.rotate(core.reducedMotion ? 0 : pk.rot);
          ctx.fillStyle = "#E8AD6E"; ctx.fillRect(-7, -7, 14, 14);
          ctx.strokeStyle = "#090D12"; ctx.lineWidth = 1.5; ctx.strokeRect(-7, -7, 14, 14);
          ctx.restore();
        });

        s.drones.forEach((d) => {
          ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.vy, d.vx));
          ctx.fillStyle = "#D16C6C"; ctx.beginPath();
          ctx.moveTo(16, 0); ctx.lineTo(-12, 11); ctx.lineTo(-7, 0); ctx.lineTo(-12, -11);
          ctx.closePath(); ctx.fill(); ctx.restore();
        });

        ctx.fillStyle = "#6EA8DC";
        s.bullets.forEach((b) => { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); });

        core.drawEffects(ctx);

        const p = s.player;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
        ctx.fillStyle = p.hitFlash > 0 ? "#D16C6C" : "#3D73A3";
        ctx.strokeStyle = "#F1F5F9"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, 12); ctx.lineTo(-6, 0); ctx.lineTo(-12, -12);
        ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();

        ctx.restore();
      },
      drawMinimap(mctx) {
        core.QUESTS.forEach((q) => {
          mctx.fillStyle = core.discovered.has(q.id) ? "#72C8A5" : q.isBoss ? "#E8AD6E" : "#6EA8DC";
          mctx.fillRect((q.x / WORLD_W) * 128 - 2.5, (q.y / WORLD_H) * 80 - 2.5, 5, 5);
        });
        mctx.fillStyle = "#F1F5F9";
        mctx.fillRect((s.player.x / WORLD_W) * 128 - 2, (s.player.y / WORLD_H) * 80 - 2, 4, 4);
      },
    };
  };
})(window);