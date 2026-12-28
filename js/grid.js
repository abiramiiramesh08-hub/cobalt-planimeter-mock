/**
 * Square grid and coordinate system for the Planimeter playing area.
 */
class PlanimeterGrid {
  constructor(canvasWidth, canvasHeight, options = {}) {
    this.cellSize = options.cellSize || 36;
    this.cols = options.cols || 20;
    this.rows = options.rows || 11;

    this.width = this.cols * this.cellSize;
    this.height = this.rows * this.cellSize;

    // Center horizontally; position vertically above the mine floor
    this.originX = Math.floor((canvasWidth - this.width) / 2);
    this.originY = options.originY ?? 64;

    this.hoverCoord = null;
  }

  /**
   * Converts grid coordinates (col, row) to canvas pixel coordinates.
   */
  gridToScreen(col, row) {
    return {
      x: this.originX + col * this.cellSize,
      y: this.originY + row * this.cellSize,
    };
  }

  /**
   * Converts canvas pixel coordinates to snapped grid coordinates (col, row),
   * or null if outside the playing area.
   */
  screenToGrid(x, y) {
    if (
      x < this.originX ||
      x > this.originX + this.width ||
      y < this.originY ||
      y > this.originY + this.height
    ) {
      return null;
    }

    const col = Math.round((x - this.originX) / this.cellSize);
    const row = Math.round((y - this.originY) / this.cellSize);

    return {
      col: Math.max(0, Math.min(this.cols, col)),
      row: Math.max(0, Math.min(this.rows, row)),
    };
  }

  setHoverFromScreen(x, y) {
    this.hoverCoord = this.screenToGrid(x, y);
    return this.hoverCoord;
  }

  render(ctx) {
    const { originX, originY, width, height, cellSize, cols, rows } = this;

    // 1. Playing area semi-transparent backdrop
    ctx.fillStyle = "rgba(6, 14, 28, 0.72)";
    ctx.fillRect(originX, originY, width, height);

    // 2. Vertical & horizontal square grid lines
    for (let c = 0; c <= cols; c++) {
      const x = originX + c * cellSize;
      const isMajor = c % 5 === 0;
      ctx.strokeStyle = isMajor
        ? "rgba(64, 185, 255, 0.35)"
        : "rgba(64, 185, 255, 0.14)";
      ctx.lineWidth = isMajor ? 1.25 : 1;
      ctx.beginPath();
      ctx.moveTo(x, originY);
      ctx.lineTo(x, originY + height);
      ctx.stroke();
    }

    for (let r = 0; r <= rows; r++) {
      const y = originY + r * cellSize;
      const isMajor = r % 5 === 0;
      ctx.strokeStyle = isMajor
        ? "rgba(64, 185, 255, 0.35)"
        : "rgba(64, 185, 255, 0.14)";
      ctx.lineWidth = isMajor ? 1.25 : 1;
      ctx.beginPath();
      ctx.moveTo(originX, y);
      ctx.lineTo(originX + width, y);
      ctx.stroke();
    }

    // 3. Outer playing area border
    ctx.strokeStyle = "rgba(0, 194, 255, 0.75)";
    ctx.lineWidth = 2;
    ctx.strokeRect(originX, originY, width, height);

    // 4. Coordinate axis labels
    ctx.fillStyle = "rgba(140, 205, 255, 0.8)";
    ctx.font = "11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (let c = 0; c <= cols; c += 2) {
      const x = originX + c * cellSize;
      ctx.fillText(String(c), x, originY - 5);
    }

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let r = 0; r <= rows; r += 2) {
      const y = originY + r * cellSize;
      ctx.fillText(String(r), originX - 7, y);
    }

    // 5. Hover snap indicator
    if (this.hoverCoord) {
      const { x, y } = this.gridToScreen(
        this.hoverCoord.col,
        this.hoverCoord.row
      );

      ctx.strokeStyle = "rgba(0, 229, 255, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#00e5ff";
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
