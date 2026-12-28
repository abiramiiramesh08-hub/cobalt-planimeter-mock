/**
 * Core 2D HTML5 Canvas game loop and state manager.
 */
class Game {
  constructor(canvas, fpsEl, statusEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.fpsEl = fpsEl;
    this.statusEl = statusEl;
    this.coordEl = document.getElementById("coordDisplay");
    this.areaEl = document.getElementById("areaDisplay");

    this.width = canvas.width;
    this.height = canvas.height;
    this.isPaused = false;

    this.lastTime = 0;
    this.fpsTimer = 0;
    this.frameCount = 0;

    this.background = new CobaltMineBackground(this.width, this.height);
    this.grid = new PlanimeterGrid(this.width, this.height);
    this.tracer = new TerritoryTracer(this.grid);
    this.nodes = new PlanimeterNodes(this.grid);
    this.player = new CobaltWheelPlayer(this.grid);

    this.keys = new Set();

    this.bindEvents();
  }

  bindEvents() {
    const moveKeys = new Set([
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
    ]);

    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" || e.code === "KeyP") {
        e.preventDefault();
        this.togglePause();
        return;
      }

      if (e.code === "KeyC") {
        this.tracer.clearAll();
        return;
      }

      if (moveKeys.has(e.code)) {
        e.preventDefault();
        this.keys.add(e.code);
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
    });

    const getCanvasPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (this.width / rect.width),
        y: (e.clientY - rect.top) * (this.height / rect.height),
      };
    };

    this.canvas.addEventListener("mousemove", (e) => {
      const { x, y } = getCanvasPos(e);

      const hoveringNode = this.nodes.handlePointerMove(x, y);
      this.canvas.style.cursor = hoveringNode ? "pointer" : "default";

      const coord = this.grid.setHoverFromScreen(x, y);
      if (this.coordEl) {
        this.coordEl.textContent = coord
          ? `COORD: (${coord.col}, ${coord.row})`
          : "COORD: (--, --)";
      }
    });

    this.canvas.addEventListener("mousedown", (e) => {
      const { x, y } = getCanvasPos(e);
      this.nodes.handlePointerDown(x, y);
    });

    window.addEventListener("mouseup", () => {
      this.nodes.handlePointerUp();
    });

    this.canvas.addEventListener("mouseleave", () => {
      this.grid.hoverCoord = null;
      this.canvas.style.cursor = "default";
      if (this.coordEl) {
        this.coordEl.textContent = "COORD: (--, --)";
      }
    });
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    this.statusEl.textContent = this.isPaused ? "PAUSED" : "RUNNING";
  }

  start() {
    this.lastTime = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  loop(timestamp) {
    // Clamp dt to 0.05s to prevent large jumps when switching tabs
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    this.updateFps(dt);

    if (!this.isPaused) {
      this.update(dt);
    }

    this.render();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  updateFps(dt) {
    this.fpsTimer += dt;
    this.frameCount += 1;
    if (this.fpsTimer >= 0.5) {
      const fps = Math.round(this.frameCount / this.fpsTimer);
      this.fpsEl.textContent = `FPS: ${fps}`;
      this.fpsTimer = 0;
      this.frameCount = 0;
    }
  }

  update(dt) {
    this.background.update(dt);
    this.player.update(dt, this.keys);
    this.tracer.update(dt, this.player);
    this.nodes.update(dt, this.player);
    if (this.areaEl) {
      const total = this.tracer.totalArea + this.nodes.tracedArea;
      this.areaEl.textContent = `AREA: ${total.toFixed(1)} u²`;
    }
  }

  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.background.render(this.ctx);
    this.grid.render(this.ctx);
    this.tracer.render(this.ctx);
    this.nodes.render(this.ctx, this.player);
    this.player.render(this.ctx);

    if (this.isPaused) {
      this.ctx.fillStyle = "rgba(5, 10, 22, 0.55)";
      this.ctx.fillRect(0, 0, this.width, this.height);

      this.ctx.fillStyle = "#d8e6ff";
      this.ctx.font = "bold 32px 'Segoe UI', sans-serif";
      this.ctx.textAlign = "center";
      this.ctx.fillText("PAUSED", this.width / 2, this.height / 2);
    }
  }
}
