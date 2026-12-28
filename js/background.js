/**
 * Renders an atmospheric 2D cobalt mine background with layered rock,
 * glowing cobalt crystal veins, wooden support beams, minecart rails,
 * and floating ambient particles.
 */
class CobaltMineBackground {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.time = 0;

    // Pre-generate cobalt crystal clusters along walls and ceiling
    this.crystals = [
      { x: 95, y: 120, size: 24, angle: 0.3, phase: 0.0 },
      { x: 220, y: 85, size: 18, angle: -0.2, phase: 1.2 },
      { x: 410, y: 105, size: 28, angle: 0.15, phase: 2.4 },
      { x: 640, y: 92, size: 22, angle: -0.35, phase: 0.8 },
      { x: 830, y: 130, size: 26, angle: 0.25, phase: 3.1 },
      { x: 145, y: 415, size: 20, angle: -0.4, phase: 1.7 },
      { x: 520, y: 430, size: 24, angle: 0.2, phase: 2.9 },
      { x: 790, y: 410, size: 22, angle: -0.15, phase: 0.5 },
    ];

    // Pre-generate floating cobalt dust / spore particles
    this.particles = Array.from({ length: 40 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1 + Math.random() * 2.2,
      speedY: -8 - Math.random() * 14,
      speedX: (Math.random() - 0.5) * 10,
      alpha: 0.25 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  update(dt) {
    this.time += dt;

    for (const p of this.particles) {
      p.x += p.speedX * dt + Math.sin(this.time * 1.5 + p.phase) * 4 * dt;
      p.y += p.speedY * dt;

      if (p.y < -10) {
        p.y = this.height + 10;
        p.x = Math.random() * this.width;
      }
      if (p.x < -10) p.x = this.width + 10;
      if (p.x > this.width + 10) p.x = -10;
    }
  }

  render(ctx) {
    const { width, height } = this;

    // 1. Deep cavern backdrop gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#050914");
    bgGrad.addColorStop(0.5, "#0b1528");
    bgGrad.addColorStop(1, "#070d1a");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Distant cavern silhouettes
    this.drawRockLayer(ctx, "#0e1a30", 0.55, [
      [0, 180], [110, 130], [240, 165], [380, 110],
      [530, 150], [690, 115], [840, 155], [width, 125],
    ]);

    // 3. Ceiling stalactites & rock overhang
    ctx.fillStyle = "#101c33";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const ceilingPoints = [
      [0, 75], [80, 95], [140, 55], [210, 110], [290, 65],
      [370, 98], [450, 52], [540, 105], [630, 60], [720, 95],
      [810, 58], [890, 90], [width, 70],
    ];
    for (const [x, y] of ceilingPoints) {
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, 0);
    ctx.closePath();
    ctx.fill();

    // 4. Wooden mine support beams
    this.drawSupportBeams(ctx);

    // 5. Glowing cobalt crystal clusters
    for (const c of this.crystals) {
      this.drawCobaltCrystal(ctx, c);
    }

    // 6. Mine floor & rails
    this.drawMineFloor(ctx);

    // 7. Floating cobalt dust particles
    for (const p of this.particles) {
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 2.5 + p.phase);
      ctx.fillStyle = `rgba(64, 185, 255, ${p.alpha * pulse})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRockLayer(ctx, color, yScale, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (const [x, y] of points) {
      ctx.lineTo(x, y * yScale + 120);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fill();
  }

  drawSupportBeams(ctx) {
    const beamPositions = [180, 480, 780];
    for (const bx of beamPositions) {
      // Vertical timber
      ctx.fillStyle = "#2b1d14";
      ctx.fillRect(bx - 10, 65, 20, this.height - 135);
      ctx.fillStyle = "#3c281c";
      ctx.fillRect(bx - 6, 65, 5, this.height - 135);

      // Diagonal brace
      ctx.strokeStyle = "#2b1d14";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(bx, 115);
      ctx.lineTo(bx + 42, 72);
      ctx.stroke();
    }

    // Horizontal overhead timber
    ctx.fillStyle = "#241810";
    ctx.fillRect(0, 62, this.width, 16);
  }

  drawCobaltCrystal(ctx, crystal) {
    const glow = 0.7 + 0.3 * Math.sin(this.time * 2.2 + crystal.phase);
    ctx.save();
    ctx.translate(crystal.x, crystal.y);
    ctx.rotate(crystal.angle);

    // Outer glow
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, crystal.size * 1.8);
    grad.addColorStop(0, `rgba(0, 195, 255, ${0.38 * glow})`);
    grad.addColorStop(1, "rgba(0, 110, 255, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, crystal.size * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Crystal shard
    ctx.fillStyle = `rgba(45, 175, 255, ${0.85 * glow})`;
    ctx.beginPath();
    ctx.moveTo(0, -crystal.size);
    ctx.lineTo(crystal.size * 0.42, 0);
    ctx.lineTo(0, crystal.size * 0.55);
    ctx.lineTo(-crystal.size * 0.42, 0);
    ctx.closePath();
    ctx.fill();

    // Inner highlight
    ctx.fillStyle = `rgba(190, 240, 255, ${0.75 * glow})`;
    ctx.beginPath();
    ctx.moveTo(0, -crystal.size * 0.85);
    ctx.lineTo(crystal.size * 0.16, -crystal.size * 0.1);
    ctx.lineTo(0, crystal.size * 0.25);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  drawMineFloor(ctx) {
    const floorY = this.height - 72;

    // Ground slab
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, this.height);
    floorGrad.addColorStop(0, "#142038");
    floorGrad.addColorStop(1, "#090f1d");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, this.width, 72);

    // Rail ties
    ctx.fillStyle = "#2b1d14";
    for (let x = 20; x < this.width; x += 38) {
      ctx.fillRect(x, floorY + 14, 16, 8);
    }

    // Steel rails
    ctx.fillStyle = "#6c88b5";
    ctx.fillRect(0, floorY + 12, this.width, 4);
    ctx.fillStyle = "#3c5278";
    ctx.fillRect(0, floorY + 16, this.width, 2);
  }
}
