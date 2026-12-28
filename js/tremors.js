/**
 * Moving magnetic ore tremors inside the cobalt mine grid.
 * Cycles through: calm -> slow warning indicator -> sweeping active tremor.
 * Influences player movement with a gentle, fair drift force that can always
 * be countered with normal controls.
 */
class MagneticTremors {
  constructor(grid, level = 1) {
    this.grid = grid;
    this.level = level;

    this.cooldownDuration = level === 3 ? 3.2 : level === 2 ? 4.0 : 5.5;
    this.warningDuration = level === 3 ? 1.8 : 2.2;
    this.activeDuration = level === 3 ? 3.4 : 3.0;
    this.bandWidth = 76;
    this.pullStrength = level === 3 ? 56 : level === 2 ? 48 : 38; // Still well below player speed (130 px/s)
    this.dualZone = level === 3;

    this.phase = "calm"; // "calm" | "warning" | "active"
    this.timer = 2.5;
    this.orientation = "vertical"; // "vertical" (sweeps left->right) | "horizontal" (top->bottom)
    this.progress = 0; // 0..1 sweep progress
    this.time = 0;
    this.waveCount = 0;
  }

  getBandRects() {
    const g = this.grid;
    const rects = [];
    if (this.orientation === "vertical") {
      const x = g.originX + this.progress * (g.width - this.bandWidth);
      rects.push({ x, y: g.originY, w: this.bandWidth, h: g.height, dir: "vertical" });
      if (this.dualZone) {
        const y = g.originY + (1 - this.progress) * (g.height - this.bandWidth);
        rects.push({ x: g.originX, y, w: g.width, h: this.bandWidth, dir: "horizontal" });
      }
    } else {
      const y = g.originY + this.progress * (g.height - this.bandWidth);
      rects.push({ x: g.originX, y, w: g.width, h: this.bandWidth, dir: "horizontal" });
      if (this.dualZone) {
        const x = g.originX + (1 - this.progress) * (g.width - this.bandWidth);
        rects.push({ x, y: g.originY, w: this.bandWidth, h: g.height, dir: "vertical" });
      }
    }
    return rects;
  }

  update(dt, player) {
    this.time += dt;
    this.timer -= dt;

    if (this.phase === "calm") {
      if (this.timer <= 0) {
        this.phase = "warning";
        this.timer = this.warningDuration;
        this.progress = 0;
        this.waveCount += 1;
        this.orientation =
          this.waveCount % 2 === 1 ? "vertical" : "horizontal";
      }
      return;
    }

    if (this.phase === "warning") {
      if (this.timer <= 0) {
        this.phase = "active";
        this.timer = this.activeDuration;
        this.progress = 0;
      }
      return;
    }

    if (this.phase === "active") {
      this.progress = Math.min(1, 1 - this.timer / this.activeDuration);

      // Apply fair magnetic drift if player is inside any sweeping band
      if (player) {
        for (const rect of this.getBandRects()) {
          const inside =
            player.x >= rect.x &&
            player.x <= rect.x + rect.w &&
            player.y >= rect.y &&
            player.y <= rect.y + rect.h;

          if (inside) {
            if (rect.dir === "vertical") {
              player.x += this.pullStrength * dt;
            } else {
              player.y += this.pullStrength * dt;
            }
          }
        }

        // Re-clamp inside game grid boundaries
        const bounds = player.getBounds();
        player.x = Math.max(bounds.minX, Math.min(bounds.maxX, player.x));
        player.y = Math.max(bounds.minY, Math.min(bounds.maxY, player.y));
      }

      if (this.timer <= 0) {
        this.phase = "calm";
        this.timer = this.cooldownDuration;
        this.progress = 0;
      }
    }
  }

  render(ctx) {
    if (this.phase === "calm") return;

    const pulse = 0.55 + Math.sin(this.time * 7) * 0.3;

    for (const rect of this.getBandRects()) {
      ctx.save();

      if (this.phase === "warning") {
        // Slow warning indicator before tremor starts
        ctx.fillStyle = `rgba(255, 165, 50, ${0.09 * pulse})`;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

        ctx.strokeStyle = `rgba(255, 190, 70, ${0.75 * pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
        ctx.setLineDash([]);

        ctx.fillStyle = `rgba(255, 224, 150, ${0.85 * pulse + 0.15})`;
        ctx.font = "bold 11px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const label =
          rect.dir === "vertical" ? "⚠ TREMOR →" : "⚠ TREMOR ↓";
        ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
      } else if (this.phase === "active") {
        // Active sweeping magnetic ore tremor wave
        const grad =
          rect.dir === "vertical"
            ? ctx.createLinearGradient(rect.x, 0, rect.x + rect.w, 0)
            : ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);

        grad.addColorStop(0, "rgba(180, 60, 255, 0.04)");
        grad.addColorStop(0.5, "rgba(190, 90, 255, 0.28)");
        grad.addColorStop(1, "rgba(180, 60, 255, 0.04)");

        ctx.fillStyle = grad;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

        ctx.strokeStyle = "rgba(215, 145, 255, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      }

      ctx.restore();
    }
  }
}
