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
    this.targetEl = document.getElementById("targetDisplay");
    this.levelTitleEl = document.getElementById("levelTitle");
    this.timeEl = document.getElementById("timeDisplay");
    this.scoreEl = document.getElementById("scoreDisplay");
    this.doneEl = document.getElementById("doneDisplay");
    this.levelDisplayEl = document.getElementById("levelDisplay");
    this.audio = new GameAudio();

    this.score = 0;
    this.completedCount = 0;
    this.lastReward = 0;
    this.timeUp = false;
    this.timeRemaining = 60;
    this.level3Unlocked = false;

    this.width = canvas.width;
    this.height = canvas.height;
    this.isPaused = false;

    this.lastTime = 0;
    this.fpsTimer = 0;
    this.frameCount = 0;

    this.background = new CobaltMineBackground(this.width, this.height);
    this.keys = new Set();

    // Load Level 1 by default (unchanged)
    this.loadLevel(1);

    this.bindEvents();
  }

  loadLevel(levelNum) {
    this.level = levelNum;
    this.levelComplete = false;
    this.timeUp = false;
    this.timeRemaining = levelNum === 3 ? 90 : levelNum === 2 ? 75 : 60;
    this.lastReward = 0;
    this.lastEnclosedArea = 0;
    this.resultMessage = "";
    this.resultStatus = "";
    this.resultTimer = 0;
    this.prevClosedCount = 0;
    this.isPaused = false;
    this.statusEl.textContent = "RUNNING";
    this.background.setTheme(levelNum);

    if (levelNum === 3) {
      // Phase 17: Level 3 — 3 sequential target territory objectives
      this.objectives = [
        { area: 20.0, tolerance: 2.5 },
        { area: 34.0, tolerance: 2.5 },
        { area: 48.0, tolerance: 2.5 },
      ];
      this.objectiveIndex = 0;
      this.targetArea = this.objectives[0].area;
      this.tolerance = this.objectives[0].tolerance;
      this.grid = new PlanimeterGrid(this.width, this.height, {
        cols: 26,
        rows: 14,
        cellSize: 28,
        originY: 56,
      });
      this.nodes = new PlanimeterNodes(this.grid, {
        initialNodes: [
          { id: "A", col: 9, row: 2 },
          { id: "B", col: 17, row: 2 },
          { id: "C", col: 22, row: 7 },
          { id: "D", col: 17, row: 12 },
          { id: "E", col: 9, row: 12 },
          { id: "F", col: 4, row: 7 },
        ],
      });
      if (this.levelTitleEl) {
        this.levelTitleEl.textContent = "Level 3 — Core Reactor Cavern";
      }
    } else if (levelNum === 2) {
      // Phase 7: Deep Vein Chamber — denser grid, 4 nodes, tighter target
      this.objectives = [{ area: 36.0, tolerance: 3.0 }];
      this.objectiveIndex = 0;
      this.targetArea = this.objectives[0].area;
      this.tolerance = this.objectives[0].tolerance;
      this.grid = new PlanimeterGrid(this.width, this.height, {
        cols: 24,
        rows: 14,
        cellSize: 30,
        originY: 56,
      });
      this.nodes = new PlanimeterNodes(this.grid, {
        initialNodes: [
          { id: "A", col: 5, row: 4 },
          { id: "B", col: 19, row: 4 },
          { id: "C", col: 19, row: 10 },
          { id: "D", col: 5, row: 10 },
        ],
      });
      if (this.levelTitleEl) {
        this.levelTitleEl.textContent = "Level 2 — Deep Vein Chamber";
      }
    } else {
      // Level 1: Unchanged original grid, 2 nodes, and target
      this.objectives = [{ area: 24.0, tolerance: 4.0 }];
      this.objectiveIndex = 0;
      this.targetArea = this.objectives[0].area;
      this.tolerance = this.objectives[0].tolerance;
      this.grid = new PlanimeterGrid(this.width, this.height);
      this.nodes = new PlanimeterNodes(this.grid);
      if (this.levelTitleEl) {
        this.levelTitleEl.textContent = "Level 1 — Cobalt Mine";
      }
    }

    this.tremors = new MagneticTremors(this.grid, levelNum);
    this.bumpers = new BumperWalls(this.grid, levelNum);
    this.tracer = new TerritoryTracer(this.grid);
    this.player = new CobaltWheelPlayer(this.grid);

    if (this.targetEl) {
      const objLabel =
        this.objectives && this.objectives.length > 1
          ? ` (${this.objectiveIndex + 1}/${this.objectives.length})`
          : "";
      this.targetEl.textContent = `TARGET${objLabel}: ${this.targetArea.toFixed(1)} u²`;
    }
    if (this.areaEl) {
      this.areaEl.textContent = "CALC: 0.0 u²";
    }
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
      this.audio.unlock();

      if (e.code === "KeyM") {
        this.audio.toggleMute();
        return;
      }

      if (e.code === "Digit1") {
        this.loadLevel(1);
        return;
      }

      if (e.code === "Digit2") {
        this.loadLevel(2);
        return;
      }

      if (e.code === "Digit3") {
        if (this.level3Unlocked) {
          this.loadLevel(3);
        } else {
          this.resultStatus = "fail";
          this.resultMessage = "LEVEL 3 LOCKED — Complete Level 2 to unlock!";
          this.resultTimer = 2.5;
        }
        return;
      }

      if (e.code === "KeyR") {
        e.preventDefault();
        this.restartLevel();
        return;
      }

      if (this.levelComplete && e.code === "Enter") {
        e.preventDefault();
        if (this.level === 1) {
          this.loadLevel(2);
        } else if (this.level === 2 && this.level3Unlocked) {
          this.loadLevel(3);
        } else {
          this.loadLevel(1);
        }
        return;
      }

      if (e.code === "Space" || e.code === "KeyP") {
        e.preventDefault();
        this.togglePause();
        return;
      }

      if (e.code === "KeyC") {
        this.tracer.clearAll();
        this.prevClosedCount = 0;
        this.resultTimer = 0;
        return;
      }

      if (e.code === "KeyN") {
        this.nodes.focusNextNode(this.player);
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

  updateHud() {
    if (this.timeEl) {
      const secs = Math.max(0, Math.ceil(this.timeRemaining));
      this.timeEl.textContent = `TIME: ${secs}s`;
      this.timeEl.style.color = secs <= 10 ? "#ff6b7a" : "";
    }
    if (this.scoreEl) {
      this.scoreEl.textContent = `SCORE: ${this.score}`;
    }
    if (this.doneEl) {
      this.doneEl.textContent = `DONE: ${this.completedCount}`;
    }
    if (this.levelDisplayEl) {
      this.levelDisplayEl.textContent = `LVL: ${this.level}`;
    }
  }

  restartLevel() {
    this.levelComplete = false;
    this.timeUp = false;
    this.timeRemaining = this.level === 2 ? 75 : 60;
    this.lastReward = 0;
    this.lastEnclosedArea = 0;
    this.resultMessage = "";
    this.resultStatus = "";
    this.resultTimer = 0;
    this.prevClosedCount = 0;
    this.isPaused = false;
    this.statusEl.textContent = "RUNNING";
    this.background.setTheme(this.level);
    this.tracer.clearAll();
    this.player.x = this.grid.originX + this.grid.width / 2;
    this.player.y = this.grid.originY + this.grid.height / 2;
    this.updateHud();
  }

  togglePause() {
    if (this.levelComplete) return;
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
    if (this.levelComplete || this.timeUp) return;

    // Countdown timer
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.timeUp = true;
      this.statusEl.textContent = "TIME UP";
      this.updateHud();
      return;
    }

    if (this.resultTimer > 0) {
      this.resultTimer = Math.max(0, this.resultTimer - dt);
    }

    this.player.update(dt, this.keys);
    if (Math.hypot(this.player.vx, this.player.vy) > 5) {
      this.audio.playMove(dt);
    }
    this.tremors.update(dt, this.player);
    this.bumpers.resolveCollisions(dt, this.player, () =>
      this.audio.playCollision()
    );
    this.tracer.update(dt, this.player);
    this.nodes.update(dt, this.player);

    // Evaluate newly closed territory against level target
    const closedCount = this.tracer.closedTerritories.length;
    if (closedCount > this.prevClosedCount) {
      const latest = this.tracer.closedTerritories[closedCount - 1];
      this.lastEnclosedArea = latest.area;
      this.prevClosedCount = closedCount;

      const diff = latest.area - this.targetArea;
      if (Math.abs(diff) <= this.tolerance) {
        this.audio.playSuccess();
        const accuracy = Math.max(
          0,
          100 - (Math.abs(diff) / this.targetArea) * 100
        );
        const accuracyBonus = Math.round(accuracy * 5);
        const timeBonus = Math.round(this.timeRemaining * 4);
        this.lastReward = accuracyBonus + timeBonus;
        this.score += this.lastReward;
        this.completedCount += 1;

        if (this.level === 2) {
          this.level3Unlocked = true;
        }

        const hasMoreObjectives =
          this.objectives &&
          this.objectiveIndex + 1 < this.objectives.length;

        if (hasMoreObjectives) {
          const doneNum = this.objectiveIndex + 1;
          this.objectiveIndex += 1;
          const nextObj = this.objectives[this.objectiveIndex];
          this.targetArea = nextObj.area;
          this.tolerance = nextObj.tolerance;
          if (this.targetEl) {
            this.targetEl.textContent = `TARGET (${this.objectiveIndex + 1}/${this.objectives.length}): ${this.targetArea.toFixed(1)} u²`;
          }
          this.resultStatus = "success";
          this.resultMessage = `OBJECTIVE ${doneNum}/${this.objectives.length} DONE! +${this.lastReward} pts — Next: ${this.targetArea.toFixed(1)} u²`;
          this.resultTimer = 3.0;
        } else {
          this.resultStatus = "success";
          this.resultMessage = `SUCCESS! +${this.lastReward} pts`;
          this.levelComplete = true;
          this.statusEl.textContent = "COMPLETE";
        }
      } else {
        this.audio.playFailure();
        this.resultStatus = "fail";
        const hint = diff < 0 ? "Too small" : "Too large";
        this.resultMessage = `FAILED: ${latest.area.toFixed(1)} u² (${hint} — target ${this.targetArea.toFixed(1)} ± ${this.tolerance.toFixed(1)})`;
        this.resultTimer = 3.5;
      }
    }

    if (this.areaEl) {
      const calcArea =
        this.lastEnclosedArea ||
        this.tracer.computeArea(this.tracer.activePoints);
      this.areaEl.textContent = `CALC: ${calcArea.toFixed(1)} u²`;
    }
    this.updateHud();
  }

  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.background.render(this.ctx);
    this.grid.render(this.ctx);
    this.tremors.render(this.ctx);
    this.bumpers.render(this.ctx);
    this.tracer.render(this.ctx);
    this.nodes.render(this.ctx, this.player);
    this.player.render(this.ctx);

    // Success / Failure feedback banner during active play
    if (!this.levelComplete && this.resultTimer > 0 && this.resultStatus) {
      const alpha = Math.min(1, this.resultTimer);
      const isOk = this.resultStatus === "success";
      const bw = 460;
      const bx = this.width / 2 - bw / 2;
      const by = this.grid.originY + this.grid.height - 46;

      this.ctx.save();
      this.ctx.fillStyle = isOk
        ? `rgba(8, 38, 28, ${0.9 * alpha})`
        : `rgba(45, 10, 18, ${0.88 * alpha})`;
      this.ctx.fillRect(bx, by, bw, 32);
      this.ctx.strokeStyle = isOk
        ? `rgba(92, 255, 200, ${0.9 * alpha})`
        : `rgba(255, 92, 114, ${0.9 * alpha})`;
      this.ctx.lineWidth = 1.5;
      this.ctx.strokeRect(bx, by, bw, 32);
      this.ctx.fillStyle = isOk
        ? `rgba(180, 255, 232, ${alpha})`
        : `rgba(255, 200, 208, ${alpha})`;
      this.ctx.font = "bold 13px Consolas, monospace";
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      this.ctx.fillText(this.resultMessage, this.width / 2, by + 16);
      this.ctx.restore();
    }

    if (this.levelComplete) {
      const accuracy = Math.max(
        0,
        100 -
          (Math.abs(this.lastEnclosedArea - this.targetArea) /
            this.targetArea) *
            100
      );

      this.ctx.save();
      this.ctx.fillStyle = "rgba(4, 12, 26, 0.78)";
      this.ctx.fillRect(0, 0, this.width, this.height);

      const cw = 380;
      const ch = 220;
      const cx = this.width / 2 - cw / 2;
      const cy = this.height / 2 - ch / 2;

      this.ctx.fillStyle = "rgba(8, 26, 52, 0.96)";
      this.ctx.fillRect(cx, cy, cw, ch);
      this.ctx.strokeStyle = "#38e8ff";
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(cx, cy, cw, ch);

      this.ctx.textAlign = "center";
      this.ctx.fillStyle = "#5cffc8";
      this.ctx.font = "bold 24px 'Segoe UI', sans-serif";
      const victoryTitle =
        this.level === 2
          ? "LEVEL 2 VICTORY!"
          : `LEVEL ${this.level} COMPLETE!`;
      this.ctx.fillText(victoryTitle, this.width / 2, cy + 44);

      if (this.level === 2 && this.level3Unlocked) {
        this.ctx.fillStyle = "#ffd166";
        this.ctx.font = "bold 13px Consolas, monospace";
        this.ctx.fillText("★ LEVEL 3 UNLOCKED ★", this.width / 2, cy + 68);
      }

      this.ctx.fillStyle = "#d8f3ff";
      this.ctx.font = "15px Consolas, monospace";
      this.ctx.fillText(
        `Target Area   : ${this.targetArea.toFixed(1)} u²`,
        this.width / 2,
        cy + 94
      );
      this.ctx.fillText(
        `Enclosed Area : ${this.lastEnclosedArea.toFixed(1)} u²${
          this.tracer.lastClosedShape ? ` (${this.tracer.lastClosedShape})` : ""
        }`,
        this.width / 2,
        cy + 122
      );
      this.ctx.fillText(
        `Accuracy      : ${accuracy.toFixed(0)}%`,
        this.width / 2,
        cy + 150
      );

      this.ctx.fillText(
        `Reward        : +${this.lastReward} pts  (Total: ${this.score})`,
        this.width / 2,
        cy + 174
      );

      this.ctx.fillStyle = "#8fdcff";
      this.ctx.font = "13px 'Segoe UI', sans-serif";
      const nextHint =
        this.level === 1
          ? "Press Enter for Level 2  ·  R to Replay"
          : this.level === 2
          ? "Press Enter for Level 3  ·  R to Replay"
          : "Press Enter for Level 1  ·  R to Replay";
      this.ctx.fillText(nextHint, this.width / 2, cy + 202);
      this.ctx.restore();
    } else if (this.timeUp) {
      this.ctx.save();
      this.ctx.fillStyle = "rgba(26, 6, 12, 0.8)";
      this.ctx.fillRect(0, 0, this.width, this.height);

      this.ctx.textAlign = "center";
      this.ctx.fillStyle = "#ff6b7a";
      this.ctx.font = "bold 30px 'Segoe UI', sans-serif";
      this.ctx.fillText(
        `LEVEL ${this.level} DEFEAT — TIME UP!`,
        this.width / 2,
        this.height / 2 - 26
      );

      this.ctx.fillStyle = "#ffd6dc";
      this.ctx.font = "16px Consolas, monospace";
      this.ctx.fillText(
        `Score: ${this.score}  |  Completed: ${this.completedCount}`,
        this.width / 2,
        this.height / 2 + 12
      );

      this.ctx.fillStyle = "#ff9ea8";
      this.ctx.font = "14px 'Segoe UI', sans-serif";
      this.ctx.fillText(
        "Press R to Retry Level",
        this.width / 2,
        this.height / 2 + 48
      );
      this.ctx.restore();
    } else if (this.isPaused) {
      this.ctx.fillStyle = "rgba(5, 10, 22, 0.55)";
      this.ctx.fillRect(0, 0, this.width, this.height);

      this.ctx.fillStyle = "#d8e6ff";
      this.ctx.font = "bold 32px 'Segoe UI', sans-serif";
      this.ctx.textAlign = "center";
      this.ctx.fillText("PAUSED", this.width / 2, this.height / 2);
    }
  }
}
