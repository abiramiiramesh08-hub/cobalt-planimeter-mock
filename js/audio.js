/**
 * Zero-dependency Web Audio API manager for Cobalt Planimeter.
 * Generates subtle ambient mine background music and sound effects
 * for movement, bumper collision, success, and failure.
 */
class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.moveCooldown = 0;
    this.noteIndex = 0;
    // Calm minor ambient cobalt-mine sequence (Hz)
    this.notes = [110, 130.81, 164.81, 146.83, 110, 98, 130.81, 123.47];
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicTimer) {
      this.startMusic();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = "sine", volume = 0.06, slideTo = null) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, slideTo),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  startMusic() {
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const freq = this.notes[this.noteIndex % this.notes.length];
      this.noteIndex += 1;
      this.playTone(freq, 1.4, "triangle", 0.022);
    }, 950);
  }

  playMove(dt) {
    this.moveCooldown -= dt;
    if (this.moveCooldown <= 0) {
      this.playTone(190, 0.05, "sine", 0.012, 165);
      this.moveCooldown = 0.18;
    }
  }

  playCollision() {
    this.playTone(340, 0.12, "square", 0.04, 120);
  }

  playSuccess() {
    this.playTone(440, 0.18, "triangle", 0.07, 554.37);
    setTimeout(() => this.playTone(554.37, 0.2, "triangle", 0.07, 659.25), 110);
    setTimeout(() => this.playTone(659.25, 0.35, "sine", 0.08), 220);
  }

  playFailure() {
    this.playTone(220, 0.22, "sawtooth", 0.045, 130);
    setTimeout(() => this.playTone(155, 0.28, "sawtooth", 0.04, 98), 160);
  }
}
