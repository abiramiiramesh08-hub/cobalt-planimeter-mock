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

    this.width = canvas.width;
    this.height = canvas.height;
    this.isPaused = false;

    this.lastTime = 0;
    this.fpsTimer = 0;
    this.frameCount = 0;

    this.background = new CobaltMineBackground(this.width, this.height);
    this.grid = new PlanimeterGrid(this.width, this.height);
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

    this.canvas.addEventListener("mousemove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.width / rect.width;
      const scaleY = this.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      const coord = this.grid.setHoverFromScreen(x, y);
      if (this.coordEl) {
        this.coordEl.textContent = coord
          ? `COORD: (${coord.col}, ${coord.row})`
          : "COORD: (--, --)";
      }
    });

    this.canvas.addEventListener("mouseleave", () => {
      this.grid.hoverCoord = null;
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
  }

  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.background.render(this.ctx);
    this.grid.render(this.ctx);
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
