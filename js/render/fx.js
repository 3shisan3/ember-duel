/**
 * Canvas 2D 粒子层：背景余烬 + 反应爆点 / 冲击环
 * 轻量、固定人数，全部程序化绘制，不加载贴图。
 */

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  const bigint = parseInt(value.length === 3
    ? value.split('').map((c) => c + c).join('')
    : value, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
}

const AMBIENT_COLORS = ['#ff7a3d', '#ffb35a', '#ffd98a', '#4da9ff', '#8fe0ff'];

export class FXEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.embers = [];
    this.particles = [];
    this.rings = [];
    this.raf = 0;
    this.last = 0;
    this.theme = 'ember';
    this.running = false;
  }

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.last = performance.now();
    });
    this.spawnEmbers();
    this.start();
    return this;
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setTheme(theme) {
    this.theme = theme;
  }

  spawnEmbers() {
    const target = this.width < 520 ? 26 : 44;
    this.embers = Array.from({ length: target }, () => this.makeEmber(true));
  }

  makeEmber(initial = false) {
    const color = AMBIENT_COLORS[Math.floor(Math.random() * AMBIENT_COLORS.length)];
    return {
      x: Math.random() * this.width,
      y: initial ? Math.random() * this.height : this.height + Math.random() * 40,
      vy: 0.22 + Math.random() * 0.55,
      vx: (Math.random() - 0.5) * 0.2,
      size: 0.7 + Math.random() * 1.7,
      alpha: 0.15 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      drift: 0.4 + Math.random() * 1.2,
      color,
    };
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(32, now - this.last) / 16.666;
      this.last = now;
      this.step(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  step(dt) {
    if (document.hidden) return;
    const t = performance.now() / 1000;
    for (const ember of this.embers) {
      ember.y -= ember.vy * dt;
      ember.x += Math.sin(t * ember.drift + ember.phase) * 0.16;
      if (ember.y < -20) Object.assign(ember, this.makeEmber(false));
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const ring = this.rings[i];
      ring.radius += ring.speed * dt;
      ring.life -= dt;
      if (ring.life <= 0) this.rings.splice(i, 1);
    }
  }

  draw() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (document.hidden) return;
    ctx.globalCompositeOperation = 'lighter';

    for (const ember of this.embers) {
      const { r, g, b } = hexToRgb(ember.color);
      const flicker = 0.65 + Math.sin(performance.now() / 420 + ember.phase) * 0.35;
      const alpha = ember.alpha * flicker;
      const size = ember.size;
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha * 0.14})`;
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, size * 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, size, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of this.particles) {
      const { r, g, b } = hexToRgb(p.color);
      const alpha = Math.max(0, p.life / p.maxLife) * p.alpha;
      ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
      ctx.lineWidth = p.width;
      ctx.beginPath();
      ctx.moveTo(p.px ?? p.x, p.py ?? p.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha * 0.85})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const ring of this.rings) {
      const { r, g, b } = hexToRgb(ring.color);
      const alpha = Math.max(0, ring.life / ring.maxLife) * 0.5;
      ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
      ctx.lineWidth = ring.width;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  burst(x, y, color, { count = 22, power = 1 } = {}) {
    if (document.hidden) return;
    const sparks = count;
    for (let i = 0; i < sparks; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (1.2 + Math.random() * 4.2) * power;
      this.particles.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        gravity: 0.055,
        drag: 0.985,
        size: 0.8 + Math.random() * 2.2,
        width: 0.8 + Math.random() * 1.6,
        color,
        alpha: 0.75 + Math.random() * 0.25,
        life: 26 + Math.random() * 26,
        maxLife: 52,
      });
    }
    this.rings.push({
      x, y, radius: 4, speed: 2.4 * power, width: 2.2,
      color, life: 30, maxLife: 30,
    });
    if (this.particles.length > 220) {
      this.particles.splice(0, this.particles.length - 220);
    }
  }

  celebrate(x, y) {
    ['#ffd24a', '#ff7a3d', '#fff2c0'].forEach((color, index) => {
      this.burst(x, y, color, { count: 30 + index * 6, power: 1.4 });
    });
  }
}

export const fx = new FXEngine();
