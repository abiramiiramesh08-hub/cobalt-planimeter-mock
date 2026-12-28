/**
 * Angled bumper walls inside the planimeter play area.
 * Performs circle-vs-segment collision detection against the player wheel,
 * pushes the wheel out along the surface normal, and renders hit feedback.
 */
class BumperWalls {
  constructor(grid, level = 1) {
    this.grid = grid;
    this.halfThickness = 4;
    this.sparks = [];
    this.time = 0;
    this.walls = this.createWallsForLevel(level);
  }

  createWallsForLevel(level) {
    const g = this.grid;
    const toPt = (col, row) => g.gridToScreen(col, row);

    if (level === 3) {
      // Level 3: 4 static angled walls + 2 moving obstacle bumpers
      return [
        { a: toPt(8, 3), b: toPt(10, 5), moveAmp: 0, moveSpeed: 0, phase: 0 },
        { a: toPt(18, 3), b: toPt(16, 5), moveAmp: 0, moveSpeed: 0, phase: 0 },
        { a: toPt(8, 11), b: toPt(10, 9), moveAmp: 0, moveSpeed: 0, phase: 0 },
        { a: toPt(18, 11), b: toPt(16, 9), moveAmp: 0, moveSpeed: 0, phase: 0 },
        { a: toPt(12, 4), b: toPt(14, 4), moveAmp: 58, moveSpeed: 1.4, phase: 0, axis: "y" },
        { a: toPt(12, 10), b: toPt(14, 10), moveAmp: 58, moveSpeed: 1.4, phase: Math.PI, axis: "y" },
      ].map((w) => ({
        ax: w.a.x,
        ay: w.a.y,
        bx: w.b.x,
        by: w.b.y,
        baseAx: w.a.x,
        baseAy: w.a.y,
        baseBx: w.b.x,
        baseBy: w.b.y,
        moveAmp: w.moveAmp,
        moveSpeed: w.moveSpeed,
        phase: w.phase,
        axis: w.axis || "y",
        hitFlash: 0,
      }));
    }

    const defs =
      level === 2
        ? [
            // Level 2: 4 angled bumper walls inside the 24x14 Deep Vein Chamber
            [toPt(8, 2), toPt(11, 4)],
            [toPt(16, 2), toPt(13, 4)],
            [toPt(8, 12), toPt(11, 10)],
            [toPt(16, 12), toPt(13, 10)],
          ]
        : [
            // Level 1: 2 angled bumper walls inside the 20x11 grid
            [toPt(7, 2), toPt(10, 4)],
            [toPt(13, 9), toPt(10, 7)],
          ];

    return defs.map(([a, b]) => ({
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      baseAx: a.x,
      baseAy: a.y,
      baseBx: b.x,
      baseBy: b.y,
      moveAmp: 0,
      moveSpeed: 0,
      phase: 0,
      axis: "y",
      hitFlash: 0,
    }));
  }

  /**
   * Resolves collision between the player wheel and all angled bumper walls.
   */
  resolveCollisions(dt, player, onHit) {
    this.time += dt;

    // Update moving obstacles and decay visual feedback timers
    for (const wall of this.walls) {
      if (wall.moveAmp > 0) {
        const offset = Math.sin(this.time * wall.moveSpeed + wall.phase) * wall.moveAmp;
        if (wall.axis === "x") {
          wall.ax = wall.baseAx + offset;
          wall.bx = wall.baseBx + offset;
        } else {
          wall.ay = wall.baseAy + offset;
          wall.by = wall.baseBy + offset;
        }
      }
      if (wall.hitFlash > 0) {
        wall.hitFlash = Math.max(0, wall.hitFlash - dt * 3.5);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt * 3.2;
      s.radius += dt * 48;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    if (!player) return;

    const minDist = player.radius + this.halfThickness;

    for (const wall of this.walls) {
      const abx = wall.bx - wall.ax;
      const aby = wall.by - wall.ay;
      const lenSq = abx * abx + aby * aby;
      if (lenSq === 0) continue;

      // Closest point on the segment to the player center
      const t = Math.max(
        0,
        Math.min(1, ((player.x - wall.ax) * abx + (player.y - wall.ay) * aby) / lenSq)
      );
      const cx = wall.ax + t * abx;
      const cy = wall.ay + t * aby;

      const dx = player.x - cx;
      const dy = player.y - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < minDist) {
        // Push player wheel cleanly outside the bumper wall
        let nx = 0;
        let ny = -1;
        if (dist > 0.0001) {
          nx = dx / dist;
          ny = dy / dist;
        }
        const overlap = minDist - dist;
        player.x += nx * overlap;
        player.y += ny * overlap;

        // Calculate angled rebound direction on impact
        if (typeof player.applyRebound === "function") {
          player.applyRebound(nx, ny);
        }

        // Visual feedback on contact
        if (wall.hitFlash < 0.6) {
          this.sparks.push({ x: cx, y: cy, radius: 5, life: 1 });
          if (typeof onHit === "function") onHit();
        }
        wall.hitFlash = 1;
      }
    }
  }

  render(ctx) {
    for (const wall of this.walls) {
      const hit = wall.hitFlash;

      ctx.save();
      ctx.lineCap = "round";

      // Outer glow (intensifies brightly when hit)
      ctx.strokeStyle =
        hit > 0
          ? `rgba(255, 196, 66, ${0.45 + hit * 0.5})`
          : "rgba(0, 175, 255, 0.28)";
      ctx.lineWidth = this.halfThickness * 2 + 8 + hit * 6;
      ctx.beginPath();
      ctx.moveTo(wall.ax, wall.ay);
      ctx.lineTo(wall.bx, wall.by);
      ctx.stroke();

      // Main bumper bar
      ctx.strokeStyle = hit > 0 ? "#ffd166" : "#2e8bc0";
      ctx.lineWidth = this.halfThickness * 2;
      ctx.beginPath();
      ctx.moveTo(wall.ax, wall.ay);
      ctx.lineTo(wall.bx, wall.by);
      ctx.stroke();

      // Bright inner bevel highlight
      ctx.strokeStyle = hit > 0 ? "#fff3c4" : "#8ee7ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wall.ax, wall.ay);
      ctx.lineTo(wall.bx, wall.by);
      ctx.stroke();

      // End caps
      for (const [ex, ey] of [
        [wall.ax, wall.ay],
        [wall.bx, wall.by],
      ]) {
        ctx.fillStyle = hit > 0 ? "#ff9f1c" : "#124e78";
        ctx.beginPath();
        ctx.arc(ex, ey, this.halfThickness + 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = hit > 0 ? "#fff3c4" : "#5ee7ff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.restore();
    }

    // Impact spark rings
    for (const s of this.sparks) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 214, 102, ${Math.max(0, s.life)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
