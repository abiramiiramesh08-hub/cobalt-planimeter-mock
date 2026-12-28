/**
 * Freehand boundary tracer and closed-territory detector.
 * Tracks the Cobalt Wheel player's path, detects when the loop closes
 * back near the starting point, computes area via the shoelace formula,
 * and renders both active traces and captured territories.
 */
class TerritoryTracer {
  constructor(grid, options = {}) {
    this.grid = grid;
    this.minStep = options.minStep || 10;
    this.closeRadius = options.closeRadius || 24;
    this.minClosePoints = options.minClosePoints || 12;
    this.minArea = options.minArea || 1.0; // sq grid units

    this.activePoints = [];
    this.closedTerritories = [];
    this.totalArea = 0;
    this.lastClosedTimer = 0;
    this.lastClosedArea = 0;
    this.time = 0;
  }

  /**
   * Computes polygon area in square grid units using the shoelace formula.
   */
  computeArea(points) {
    if (points.length < 3) return 0;
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      sum += a.x * b.y - b.x * a.y;
    }
    const pxArea = Math.abs(sum) / 2;
    return pxArea / (this.grid.cellSize * this.grid.cellSize);
  }

  /**
   * Computes simple average centroid for placing an area label.
   */
  computeCentroid(points) {
    let sx = 0;
    let sy = 0;
    for (const p of points) {
      sx += p.x;
      sy += p.y;
    }
    return {
      x: sx / points.length,
      y: sy / points.length,
    };
  }

  clearActive() {
    this.activePoints = [];
  }

  clearAll() {
    this.activePoints = [];
    this.closedTerritories = [];
    this.totalArea = 0;
    this.lastClosedTimer = 0;
    this.lastClosedArea = 0;
  }

  update(dt, player) {
    this.time += dt;

    if (this.lastClosedTimer > 0) {
      this.lastClosedTimer = Math.max(0, this.lastClosedTimer - dt);
    }

    for (const t of this.closedTerritories) {
      if (t.flash > 0) {
        t.flash = Math.max(0, t.flash - dt * 1.5);
      }
    }

    if (!player) return;

    const px = player.x;
    const py = player.y;

    if (this.activePoints.length === 0) {
      this.activePoints.push({ x: px, y: py });
      return;
    }

    const last = this.activePoints[this.activePoints.length - 1];
    const distFromLast = Math.hypot(px - last.x, py - last.y);

    if (distFromLast >= this.minStep) {
      this.activePoints.push({ x: px, y: py });
    }

    // Check if the player has returned near the starting point to close the shape
    if (this.activePoints.length >= this.minClosePoints) {
      const start = this.activePoints[0];
      const distToStart = Math.hypot(px - start.x, py - start.y);

      if (distToStart <= this.closeRadius) {
        const area = this.computeArea(this.activePoints);
        if (area >= this.minArea) {
          this.closedTerritories.push({
            points: this.activePoints.slice(),
            area,
            centroid: this.computeCentroid(this.activePoints),
            flash: 1,
          });
          this.totalArea += area;
          this.lastClosedArea = area;
          this.lastClosedTimer = 2.2;
          // Start a fresh trace from the current player position
          this.activePoints = [{ x: px, y: py }];
        }
      }
    }
  }

  render(ctx) {
    // 1. Render previously closed territories
    for (const territory of this.closedTerritories) {
      const pts = territory.points;
      if (pts.length < 3) continue;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();

      const fillAlpha = 0.2 + territory.flash * 0.28;
      ctx.fillStyle = `rgba(0, 194, 255, ${fillAlpha})`;
      ctx.fill();

      ctx.strokeStyle =
        territory.flash > 0 ? "#9cf3ff" : "rgba(56, 214, 255, 0.85)";
      ctx.lineWidth = territory.flash > 0 ? 3 : 2;
      ctx.stroke();

      // Area label at centroid
      ctx.fillStyle = "#e0f7ff";
      ctx.font = "bold 12px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `${territory.area.toFixed(1)} u²`,
        territory.centroid.x,
        territory.centroid.y
      );
      ctx.restore();
    }

    // 2. Render active boundary trace path
    if (this.activePoints.length >= 2) {
      ctx.save();
      ctx.strokeStyle = "#38f0ff";
      ctx.lineWidth = 2.25;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(this.activePoints[0].x, this.activePoints[0].y);
      for (let i = 1; i < this.activePoints.length; i++) {
        ctx.lineTo(this.activePoints[i].x, this.activePoints[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Pulsing start-point ring so player knows where to close the loop
    if (this.activePoints.length > 0) {
      const start = this.activePoints[0];
      const ready = this.activePoints.length >= this.minClosePoints;
      const pulse = 1 + Math.sin(this.time * 5) * 0.18;

      ctx.save();
      ctx.strokeStyle = ready
        ? "rgba(80, 255, 200, 0.9)"
        : "rgba(56, 214, 255, 0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(start.x, start.y, (ready ? 10 : 6) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Brief "TERRITORY CLOSED" banner
    if (this.lastClosedTimer > 0) {
      const alpha = Math.min(1, this.lastClosedTimer);
      ctx.save();
      ctx.fillStyle = `rgba(6, 20, 42, ${0.85 * alpha})`;
      ctx.fillRect(
        this.grid.originX + this.grid.width / 2 - 140,
        this.grid.originY + 14,
        280,
        30
      );
      ctx.strokeStyle = `rgba(80, 255, 200, ${0.9 * alpha})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        this.grid.originX + this.grid.width / 2 - 140,
        this.grid.originY + 14,
        280,
        30
      );
      ctx.fillStyle = `rgba(180, 255, 232, ${alpha})`;
      ctx.font = "bold 13px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `TERRITORY CLOSED: +${this.lastClosedArea.toFixed(1)} u²`,
        this.grid.originX + this.grid.width / 2,
        this.grid.originY + 29
      );
      ctx.restore();
    }
  }
}
