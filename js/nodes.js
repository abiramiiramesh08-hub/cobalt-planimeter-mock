/**
 * Interactive Planimeter Nodes and territory tracing system.
 * Places two nodes inside the grid, connects them visually, supports
 * drag-and-drop snapping, hover/selection, and live territory area tracing
 * with the Cobalt Wheel player.
 */
class PlanimeterNodes {
  constructor(grid, options = {}) {
    this.grid = grid;
    this.nodeRadius = options.nodeRadius || 10;
    this.hitRadius = options.hitRadius || 18;
    this.interactDistance = options.interactDistance || 30;

    // Two default planimeter nodes inside the grid
    this.nodes = [
      { id: "A", col: 5, row: 5, active: false, hovered: false, pulse: 0 },
      { id: "B", col: 15, row: 5, active: false, hovered: false, pulse: 0 },
    ];

    this.draggingIndex = -1;
    this.time = 0;

    // Territory tracing state
    this.traceActive = false;
    this.tracedArea = 0;
  }

  getNodeScreenPos(node) {
    return this.grid.gridToScreen(node.col, node.row);
  }

  /**
   * Returns index of node under screen coordinates, or -1 if none.
   */
  findNodeAt(x, y) {
    for (let i = 0; i < this.nodes.length; i++) {
      const pos = this.getNodeScreenPos(this.nodes[i]);
      if (Math.hypot(x - pos.x, y - pos.y) <= this.hitRadius) {
        return i;
      }
    }
    return -1;
  }

  handlePointerMove(x, y) {
    if (this.draggingIndex !== -1) {
      const snapped = this.grid.screenToGrid(x, y);
      if (snapped) {
        const node = this.nodes[this.draggingIndex];
        // Prevent dropping both nodes on the exact same intersection
        const other = this.nodes[1 - this.draggingIndex];
        if (snapped.col !== other.col || snapped.row !== other.row) {
          node.col = snapped.col;
          node.row = snapped.row;
        }
      }
      return true;
    }

    let hoveringAny = false;
    for (const node of this.nodes) {
      const pos = this.getNodeScreenPos(node);
      node.hovered = Math.hypot(x - pos.x, y - pos.y) <= this.hitRadius;
      if (node.hovered) hoveringAny = true;
    }
    return hoveringAny;
  }

  handlePointerDown(x, y) {
    const idx = this.findNodeAt(x, y);
    if (idx === -1) return false;

    this.draggingIndex = idx;
    this.nodes[idx].active = !this.nodes[idx].active;
    this.nodes[idx].pulse = 1;
    return true;
  }

  handlePointerUp() {
    this.draggingIndex = -1;
  }

  /**
   * Updates node animations and checks player proximity for territory tracing.
   */
  update(dt, player) {
    this.time += dt;

    for (const node of this.nodes) {
      if (node.pulse > 0) {
        node.pulse = Math.max(0, node.pulse - dt * 2.2);
      }

      if (player) {
        const pos = this.getNodeScreenPos(node);
        const dist = Math.hypot(player.x - pos.x, player.y - pos.y);
        if (dist <= this.interactDistance) {
          node.active = true;
          node.pulse = 1;
        }
      }
    }

    // Activate territory tracing when at least one node is active
    this.traceActive = this.nodes[0].active || this.nodes[1].active;

    if (player && this.traceActive) {
      const a = this.nodes[0];
      const b = this.nodes[1];
      const pCol = (player.x - this.grid.originX) / this.grid.cellSize;
      const pRow = (player.y - this.grid.originY) / this.grid.cellSize;

      // Triangle area in grid units (shoelace formula)
      this.tracedArea =
        Math.abs(
          (a.col * (b.row - pRow) +
            b.col * (pRow - a.row) +
            pCol * (a.row - b.row)) /
            2
        );
    } else {
      this.tracedArea = 0;
    }
  }

  render(ctx, player) {
    const posA = this.getNodeScreenPos(this.nodes[0]);
    const posB = this.getNodeScreenPos(this.nodes[1]);

    // 1. Territory tracing polygon (between Node A, Node B, and Player)
    if (player && this.traceActive) {
      ctx.save();
      ctx.fillStyle = "rgba(0, 194, 255, 0.14)";
      ctx.beginPath();
      ctx.moveTo(posA.x, posA.y);
      ctx.lineTo(posB.x, posB.y);
      ctx.lineTo(player.x, player.y);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(56, 214, 255, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(posA.x, posA.y);
      ctx.lineTo(player.x, player.y);
      ctx.lineTo(posB.x, posB.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. Visual connecting line between the two planimeter nodes
    ctx.save();
    ctx.strokeStyle = this.traceActive
      ? "rgba(0, 229, 255, 0.9)"
      : "rgba(64, 185, 255, 0.65)";
    ctx.lineWidth = this.traceActive ? 2.5 : 2;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -this.time * 24;
    ctx.beginPath();
    ctx.moveTo(posA.x, posA.y);
    ctx.lineTo(posB.x, posB.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Midpoint distance badge
    const midX = (posA.x + posB.x) / 2;
    const midY = (posA.y + posB.y) / 2;
    const distUnits = Math.hypot(
      this.nodes[1].col - this.nodes[0].col,
      this.nodes[1].row - this.nodes[0].row
    ).toFixed(1);

    ctx.fillStyle = "rgba(6, 16, 34, 0.85)";
    ctx.fillRect(midX - 30, midY - 11, 60, 20);
    ctx.strokeStyle = "rgba(0, 194, 255, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(midX - 30, midY - 11, 60, 20);

    ctx.fillStyle = "#b8eaff";
    ctx.font = "11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${distUnits} u`, midX, midY - 1);
    ctx.restore();

    // 3. Draw both nodes
    for (const node of this.nodes) {
      this.renderNode(ctx, node);
    }
  }

  renderNode(ctx, node) {
    const { x, y } = this.getNodeScreenPos(node);
    const r = this.nodeRadius;
    const pulseScale = 1 + node.pulse * 0.45;

    ctx.save();
    ctx.translate(x, y);

    // Outer pulse / active ring
    if (node.active || node.hovered || node.pulse > 0) {
      ctx.strokeStyle = node.active
        ? "rgba(0, 229, 255, 0.8)"
        : "rgba(142, 231, 255, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, (r + 5) * pulseScale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Node body
    ctx.fillStyle = node.active ? "#0c4f8a" : "#0a2240";
    ctx.strokeStyle = node.hovered || node.active ? "#5ee7ff" : "#38a8ff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Center dot
    ctx.fillStyle = node.active ? "#a8f2ff" : "#4cc3ff";
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Node label (A / B)
    ctx.fillStyle = "#d8f3ff";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(node.id, 0, -r - 6);

    ctx.restore();
  }
}
