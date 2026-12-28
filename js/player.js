/**
 * Cobalt Boundary Wheel player entity.
 * Moves slowly with Arrow keys or WASD and stays inside the grid boundaries.
 */
class CobaltWheelPlayer {
  constructor(grid, options = {}) {
    this.grid = grid;
    this.radius = options.radius || 16;
    this.speed = options.speed || 130; // Slow, steady planimeter wheel speed (px/s)

    // Start at the center of the grid playing area
    this.x = grid.originX + grid.width / 2;
    this.y = grid.originY + grid.height / 2;

    this.angle = 0;
    this.pulseTime = 0;

    // Velocity & rebound state for angled bumper reflections
    this.vx = 0;
    this.vy = 0;
    this.reboundVx = 0;
    this.reboundVy = 0;
    this.reboundTimer = 0;
    this.reboundDuration = 0.22;
  }

  /**
   * Reflects the player's velocity across collision normal (nx, ny)
   * so the wheel rebounds smoothly at the true collision angle.
   */
  applyRebound(nx, ny) {
    const dot = this.vx * nx + this.vy * ny;
    let rx;
    let ry;

    if (dot < 0) {
      // Standard reflection: r = v - 2(v·n)n
      rx = this.vx - 2 * dot * nx;
      ry = this.vy - 2 * dot * ny;
    } else {
      // Fallback: push out along the surface normal
      rx = nx;
      ry = ny;
    }

    const rLen = Math.hypot(rx, ry);
    const bounceSpeed = this.speed * 1.2;
    if (rLen > 0.0001) {
      this.reboundVx = (rx / rLen) * bounceSpeed;
      this.reboundVy = (ry / rLen) * bounceSpeed;
    } else {
      this.reboundVx = nx * bounceSpeed;
      this.reboundVy = ny * bounceSpeed;
    }

    this.vx = this.reboundVx;
    this.vy = this.reboundVy;
    this.reboundTimer = this.reboundDuration;
  }

  /**
   * Returns movement boundaries keeping the entire wheel inside the grid.
   */
  getBounds() {
    return {
      minX: this.grid.originX + this.radius,
      maxX: this.grid.originX + this.grid.width - this.radius,
      minY: this.grid.originY + this.radius,
      maxY: this.grid.originY + this.grid.height - this.radius,
    };
  }

  update(dt, keys) {
    this.pulseTime += dt;

    let dx = 0;
    let dy = 0;

    if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;

    if (this.reboundTimer > 0) {
      // Smoothly apply rebound impulse and fade back into player control
      const ratio = this.reboundTimer / this.reboundDuration;
      const moveX = this.reboundVx * ratio;
      const moveY = this.reboundVy * ratio;

      this.x += moveX * dt;
      this.y += moveY * dt;
      this.angle += Math.hypot(moveX, moveY) * dt / this.radius;

      this.reboundTimer = Math.max(0, this.reboundTimer - dt);
    } else if (dx !== 0 || dy !== 0) {
      // Normalize diagonal movement so speed is consistent in all directions
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;

      this.vx = dx * this.speed;
      this.vy = dy * this.speed;

      const moveDist = this.speed * dt;
      this.x += dx * moveDist;
      this.y += dy * moveDist;

      // Rotate the wheel slowly as it rolls across the grid
      this.angle += moveDist / this.radius;
    } else {
      this.vx = 0;
      this.vy = 0;
      // Very gentle idle rotation
      this.angle += dt * 0.25;
    }

    // Clamp player strictly within game grid boundaries
    const bounds = this.getBounds();
    this.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.x));
    this.y = Math.max(bounds.minY, Math.min(bounds.maxY, this.y));
  }

  render(ctx) {
    const r = this.radius;
    const pulse = 0.85 + Math.sin(this.pulseTime * 3) * 0.15;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 1. Soft outer cobalt aura
    const glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.9);
    glow.addColorStop(0, `rgba(0, 194, 255, ${0.38 * pulse})`);
    glow.addColorStop(1, "rgba(0, 102, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // 2. Rotating cobalt boundary wheel
    ctx.rotate(this.angle);

    // Wheel rim
    ctx.strokeStyle = "#38d6ff";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
    ctx.stroke();

    // Inner rim ring
    ctx.strokeStyle = "#0e5a9c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
    ctx.stroke();

    // 6 spokes + outer notches
    const spokes = 6;
    ctx.strokeStyle = "#8ee7ff";
    ctx.lineWidth = 1.75;
    for (let i = 0; i < spokes; i++) {
      const a = (i * Math.PI * 2) / spokes;
      const cos = Math.cos(a);
      const sin = Math.sin(a);

      ctx.beginPath();
      ctx.moveTo(cos * 4, sin * 4);
      ctx.lineTo(cos * (r - 2), sin * (r - 2));
      ctx.stroke();

      // Tiny boundary notch on outer edge
      ctx.beginPath();
      ctx.moveTo(cos * (r - 2), sin * (r - 2));
      ctx.lineTo(cos * (r + 1.5), sin * (r + 1.5));
      ctx.stroke();
    }

    // Center cobalt crystal hub
    ctx.fillStyle = "#0b2d56";
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#5ee7ff";
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
