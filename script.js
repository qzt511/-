const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d", { alpha: false });
const hint = document.getElementById("hint");
const overlay = document.querySelector(".overlay");

const DPR_LIMIT = 2;
const TRANSITION_MS = 3000;
const particles = [];
const stars = [];
const ripples = [];
const fireworks = [];

let width = 0;
let height = 0;
let dpr = 1;
let phase = "logo";
let targetPhase = "cake";
let transitionStart = 0;
let lastTime = performance.now();
let shimmer = 0;
let fireworkTimer = 0;

const palette = [
  "#fff7c8",
  "#ffffff",
  "#ffd36e",
  "#ff92cd",
  "#8ee7ff",
  "#a9ffdc",
  "#d7a7ff",
  "#ff8c7d",
];

const edgePalette = ["#ffffff", "#fffad1", "#fff28f", "#ffd95f"];
const blessingText = "\u795d\u5f90\u5fd7\u6db5\uff1a\u613f\u4f60\u7684\u6bcf\u4e00\u5c81\u90fd\u95ea\u95ea\u53d1\u5149";

class Particle {
  constructor(index) {
    this.index = index;
    this.x = Math.random() * width;
    this.y = Math.random() * height;
    this.vx = 0;
    this.vy = 0;
    this.baseSize = 1.25 + Math.random() * 1.9;
    this.alpha = 0.75 + Math.random() * 0.25;
    this.delay = Math.random() * 0.18;
    this.twinkle = Math.random() * Math.PI * 2;
    this.logo = pointAtCenter();
    this.cake = pointAtCenter();
    this.scatter = pointAtCenter();
    this.start = pointAtCenter();
    this.nextTarget = pointAtCenter();
  }

  setTargets(logo, cake) {
    this.logo = logo;
    this.cake = cake;
    this.x = logo.x + (Math.random() - 0.5) * 10;
    this.y = logo.y + (Math.random() - 0.5) * 10;
  }

  beginTransition(nextPhase, origin) {
    const currentTarget = phase === "logo" ? this.logo : this.cake;
    const nextTarget = nextPhase === "logo" ? this.logo : this.cake;
    const dx = this.x - origin.x;
    const dy = this.y - origin.y;
    const fromTap = Math.max(0.001, Math.hypot(dx, dy));
    const punch = Math.max(0.35, 1 - fromTap / Math.max(width, height));

    this.start = { x: this.x, y: this.y, color: currentTarget.color, edge: currentTarget.edge };
    this.scatter = {
      x: width * (0.04 + Math.random() * 0.92),
      y: height * (0.04 + Math.random() * 0.92),
      color: currentTarget.color,
      edge: currentTarget.edge,
    };
    this.delay = Math.min(0.18, fromTap / Math.max(width, height) * 0.22) + Math.random() * 0.08;
    this.vx = (this.scatter.x - this.x) * 0.04 * (0.8 + punch);
    this.vy = (this.scatter.y - this.y) * 0.04 * (0.8 + punch);
    this.nextTarget = nextTarget;
  }

  update(time, dt) {
    let target = phase === "cake" ? this.cake : this.logo;

    if (phase === "transition") {
      const elapsed = (time - transitionStart) / TRANSITION_MS;
      const local = Math.max(0, elapsed - this.delay);

      if (local < 0.22) {
        const t = easeOutCubic(local / 0.22);
        this.x = this.start.x + (this.scatter.x - this.start.x) * t;
        this.y = this.start.y + (this.scatter.y - this.start.y) * t;
      } else {
        const settle = easeInOutCubic(Math.min(1, (local - 0.22) / 0.72));
        this.x = this.scatter.x + (this.nextTarget.x - this.scatter.x) * settle;
        this.y = this.scatter.y + (this.nextTarget.y - this.scatter.y) * settle;
      }
    } else {
      this.vx = (this.vx + (target.x - this.x) * 0.055) * 0.82;
      this.vy = (this.vy + (target.y - this.y) * 0.055) * 0.82;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
    this.twinkle += 0.035 * dt;
  }

  draw() {
    const active = phase === "transition" ? targetPhase : phase;
    const target = active === "cake" ? this.cake : this.logo;
    const pulse = 0.78 + Math.sin(this.twinkle + shimmer) * 0.22;
    const edge = active === "cake" && target.edge;

    ctx.globalAlpha = this.alpha * pulse;
    ctx.fillStyle = target.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.baseSize * (edge ? 2.15 : 1.08) * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
}

class Firework {
  constructor(x, y, radius, count, hue) {
    this.age = 0;
    this.life = 1.2 + Math.random() * 0.7;
    this.sparks = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.28;
      const speed = radius * (0.55 + Math.random() * 0.7);
      return {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1 + Math.random() * 1.5,
        color: `hsl(${hue + Math.random() * 36}, 96%, ${62 + Math.random() * 18}%)`,
      };
    });
  }

  update(dt) {
    this.age += dt / 60;
    for (const spark of this.sparks) {
      spark.vy += 0.015 * dt;
      spark.x += spark.vx * 0.016 * dt;
      spark.y += spark.vy * 0.016 * dt;
      spark.vx *= 0.985;
      spark.vy *= 0.985;
    }
  }

  draw() {
    const fade = Math.max(0, 1 - this.age / this.life);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const spark of this.sparks) {
      ctx.globalAlpha = fade;
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, spark.size * (0.55 + fade), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function pointAtCenter() {
  return { x: width / 2, y: height / 2, color: "#fff", edge: false };
}

function mixPoint(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    color: b.color,
    edge: b.edge,
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_LIMIT);
  width = Math.floor(window.innerWidth);
  height = Math.floor(window.innerHeight);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildStars();
  buildParticles();
}

function buildStars() {
  stars.length = 0;
  const total = Math.floor(Math.min(380, Math.max(180, (width * height) / 5200)));
  for (let i = 0; i < total; i += 1) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.2 + 0.25,
      a: Math.random() * 0.76 + 0.16,
      s: Math.random() * 0.02 + 0.006,
    });
  }
}

function buildParticles() {
  const logoTargets = sampleLogoTargets();
  const cakeTargets = sampleCakeTargets();
  const total = Math.min(1950, Math.max(1200, Math.min(logoTargets.length, cakeTargets.length)));

  particles.length = 0;
  for (let i = 0; i < total; i += 1) {
    const p = new Particle(i);
    p.setTargets(
      logoTargets[Math.floor((i / total) * logoTargets.length)],
      cakeTargets[Math.floor((i / total) * cakeTargets.length)],
    );
    particles.push(p);
  }
}

function sampleLogoTargets() {
  return sampleCanvas((target) => {
    const big = Math.min(width * 0.35, height * 0.24, 235);
    const small = Math.max(22, Math.min(width * 0.052, height * 0.052, 40));
    target.clearRect(0, 0, width, height);
    target.textAlign = "center";
    target.textBaseline = "middle";
    target.lineJoin = "round";
    target.lineCap = "round";
    target.font = `900 ${small}px "Comic Sans MS", "Arial Rounded MT Bold", Arial, sans-serif`;
    target.lineWidth = Math.max(4, small * 0.13);
    target.strokeStyle = "#fff";
    target.fillStyle = "#fff";
    target.strokeText("Happy Birthday", width / 2, height * 0.34);
    target.fillText("Happy Birthday", width / 2, height * 0.34);
    target.font = `900 ${big}px "Arial Rounded MT Bold", "Comic Sans MS", Arial, sans-serif`;
    target.lineWidth = Math.max(8, big * 0.055);
    target.strokeText("XZH", width / 2, height * 0.55);
    target.fillText("XZH", width / 2, height * 0.55);
  }, 6, (x, y) => ({
    color: palette[(Math.floor(x / 17) + Math.floor(y / 13)) % palette.length],
    edge: false,
  }));
}

function sampleCakeTargets() {
  const fill = sampleCanvas(drawCakeFillMask, 4, (x, y) => ({
    color: palette[(Math.floor(x / 29) + Math.floor(y / 23) + Math.floor(Math.random() * palette.length)) % palette.length],
    edge: false,
  }));
  const edge = sampleCanvas(drawCakeEdgeMask, 2, (x, y) => ({
    color: edgePalette[(Math.floor(x / 11) + Math.floor(y / 9)) % edgePalette.length],
    edge: true,
  }));
  return shuffle(edge.concat(edge.slice(0, Math.floor(edge.length * 0.45)), fill));
}

function sampleCanvas(drawer, gap, decorate) {
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const offCtx = off.getContext("2d", { willReadFrequently: true });
  drawer(offCtx);

  const data = offCtx.getImageData(0, 0, width, height).data;
  const points = [];
  for (let y = 0; y < height; y += gap) {
    for (let x = 0; x < width; x += gap) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 60) {
        points.push({
          x: x + (Math.random() - 0.5) * gap,
          y: y + (Math.random() - 0.5) * gap,
          ...decorate(x, y),
        });
      }
    }
  }
  return shuffle(points);
}

function getCake() {
  const unit = Math.min(width / 620, height / 700);
  return {
    cx: width / 2,
    baseY: height * 0.68,
    unit,
    w: 350 * unit,
    h: 168 * unit,
  };
}

function drawCakeFillMask(target) {
  const cake = getCake();
  const { cx, baseY, unit, w, h } = cake;
  target.clearRect(0, 0, width, height);
  target.fillStyle = "#fff";
  cakeLayer(target, cx, baseY - h * 0.48, w, h * 0.62, 26 * unit);
  target.fill();
  cakeLayer(target, cx, baseY - h * 1.04, w * 0.76, h * 0.44, 20 * unit);
  target.fill();
  drawIcing(target, cake);
  target.fill();
  for (let i = -1; i <= 1; i += 1) {
    roundRect(target, cx + i * w * 0.18 - 8 * unit, baseY - h * 1.55, 16 * unit, 75 * unit, 7 * unit);
    target.fill();
    target.beginPath();
    target.ellipse(cx + i * w * 0.18, baseY - h * 1.62, 12 * unit, 20 * unit, 0, 0, Math.PI * 2);
    target.fill();
  }
}

function drawCakeEdgeMask(target) {
  const cake = getCake();
  target.clearRect(0, 0, width, height);
  target.strokeStyle = "#fff";
  target.lineWidth = Math.max(5, cake.unit * 6);
  target.lineCap = "round";
  target.lineJoin = "round";
  strokeCakePath(target, cake);
}

function cakeLayer(target, cx, y, w, h, r) {
  roundRect(target, cx - w / 2, y, w, h, r);
  target.ellipse(cx, y, w * 0.5, h * 0.22, 0, 0, Math.PI * 2);
  target.ellipse(cx, y + h, w * 0.5, h * 0.2, 0, 0, Math.PI * 2);
}

function drawIcing(target, cake) {
  const { cx, baseY, w, h } = cake;
  target.beginPath();
  target.moveTo(cx - w * 0.43, baseY - h * 0.62);
  for (let i = 0; i < 9; i += 1) {
    const x = cx - w * 0.43 + (w * 0.86 * i) / 8;
    target.quadraticCurveTo(x + w * 0.04, baseY - h * 0.42, x + w * 0.085, baseY - h * 0.62);
  }
  target.lineTo(cx + w * 0.42, baseY - h * 0.32);
  target.lineTo(cx - w * 0.42, baseY - h * 0.32);
  target.closePath();
}

function strokeCakePath(target, cake) {
  const { cx, baseY, unit, w, h } = cake;
  target.beginPath();
  target.ellipse(cx, baseY - h * 0.48, w * 0.5, h * 0.22, 0, 0, Math.PI * 2);
  target.stroke();
  roundRect(target, cx - w * 0.5, baseY - h * 0.48, w, h * 0.62, 26 * unit);
  target.stroke();
  target.beginPath();
  target.ellipse(cx, baseY + h * 0.14, w * 0.5, h * 0.2, 0, 0, Math.PI * 2);
  target.stroke();
  target.beginPath();
  target.ellipse(cx, baseY - h * 1.04, w * 0.38, h * 0.18, 0, 0, Math.PI * 2);
  target.stroke();
  roundRect(target, cx - w * 0.38, baseY - h * 1.04, w * 0.76, h * 0.44, 20 * unit);
  target.stroke();
  target.beginPath();
  target.ellipse(cx, baseY - h * 0.6, w * 0.38, h * 0.16, 0, 0, Math.PI * 2);
  target.stroke();
}

function roundRect(target, x, y, w, h, r) {
  target.beginPath();
  target.moveTo(x + r, y);
  target.arcTo(x + w, y, x + w, y + h, r);
  target.arcTo(x + w, y + h, x, y + h, r);
  target.arcTo(x, y + h, x, y, r);
  target.arcTo(x, y, x + w, y, r);
  target.closePath();
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function drawBackground(time) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width / 2, height * 0.48, 0, width / 2, height * 0.48, Math.max(width, height) * 0.8);
  glow.addColorStop(0, "rgba(18, 24, 54, 0.48)");
  glow.addColorStop(0.5, "rgba(8, 6, 24, 0.3)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  for (const star of stars) {
    ctx.globalAlpha = Math.max(0.08, star.a + Math.sin(time * star.s + star.x) * 0.22);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawParticles() {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const p of particles) p.draw();
  ctx.restore();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawLogoText(time) {
  const activeLogo = phase === "logo" || (phase === "transition" && targetPhase === "logo");
  if (!activeLogo) return;
  const elapsed = phase === "logo" ? 1 : Math.max(0, (time - transitionStart) / TRANSITION_MS - 0.58) / 0.32;
  const alpha = Math.min(1, elapsed);
  if (alpha <= 0) return;

  const big = Math.min(width * 0.35, height * 0.24, 235);
  const small = Math.max(22, Math.min(width * 0.052, height * 0.052, 40));
  ctx.save();
  ctx.globalAlpha = alpha * 0.82;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalCompositeOperation = "lighter";
  ctx.shadowColor = "rgba(255, 236, 154, 0.62)";
  ctx.shadowBlur = 20;
  ctx.fillStyle = "rgba(255, 248, 204, 0.82)";
  ctx.font = `900 ${small}px "Comic Sans MS", "Arial Rounded MT Bold", Arial, sans-serif`;
  ctx.fillText("Happy Birthday", width / 2, height * 0.34);
  ctx.font = `900 ${big}px "Arial Rounded MT Bold", "Comic Sans MS", Arial, sans-serif`;
  ctx.fillText("XZH", width / 2, height * 0.55);
  ctx.restore();
}

function drawCakeText(time) {
  const activeCake = phase === "cake" || (phase === "transition" && targetPhase === "cake");
  if (!activeCake) return;
  const cake = getCake();
  const { cx, baseY, unit, h } = cake;
  const elapsed = phase === "cake" ? 1 : Math.max(0, (time - transitionStart) / TRANSITION_MS - 0.55) / 0.35;
  const alpha = Math.min(1, elapsed);
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalCompositeOperation = "lighter";
  ctx.shadowColor = "rgba(255, 230, 132, 0.78)";
  ctx.shadowBlur = 22 * unit;
  ctx.fillStyle = "#fff6bc";
  ctx.font = `900 ${Math.max(24, 34 * unit)}px "Comic Sans MS", "Arial Rounded MT Bold", Arial, sans-serif`;
  ctx.fillText("Happy Birthday", cx, baseY - h * 2.3);
  ctx.font = `900 ${Math.max(28, 46 * unit)}px "Comic Sans MS", "Arial Rounded MT Bold", Arial, sans-serif`;
  ctx.fillText("4\u67084", cx, baseY - h * 1.94);
  ctx.font = `900 ${Math.max(16, 24 * unit)}px "Comic Sans MS", "Arial Rounded MT Bold", Arial, sans-serif`;
  ctx.fillText(blessingText, cx, baseY + h * 0.68);
  ctx.restore();
}

function drawCakeDepth(time) {
  const activeCake = phase === "cake" || (phase === "transition" && targetPhase === "cake");
  if (!activeCake) return;
  const cake = getCake();
  const { cx, baseY, unit, w, h } = cake;
  const elapsed = phase === "cake" ? 1 : Math.max(0, (time - transitionStart) / TRANSITION_MS - 0.55) / 0.35;
  const alpha = Math.min(1, elapsed);
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha * 0.2;
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.14, baseY - h * 0.48, w * 0.22, h * 0.045, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + w * 0.12, baseY - h * 1.02, w * 0.18, h * 0.04, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCandles(time) {
  const activeCake = phase === "cake" || (phase === "transition" && targetPhase === "cake");
  if (!activeCake) return;
  const cake = getCake();
  const { cx, baseY, unit, w, h } = cake;
  const elapsed = phase === "cake" ? 1 : Math.max(0, (time - transitionStart) / TRANSITION_MS - 0.55) / 0.35;
  const alpha = Math.min(1, elapsed);
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "lighter";
  for (let i = -1; i <= 1; i += 1) {
    const x = cx + i * w * 0.18;
    const y = baseY - h * 1.43;
    const candleW = 8 * unit;
    const candleH = 56 * unit;
    ctx.shadowColor = "rgba(255, 232, 166, 0.34)";
    ctx.shadowBlur = 7 * unit;
    ctx.fillStyle = "rgba(255, 248, 216, 0.72)";
    roundRect(ctx, x - candleW / 2, y, candleW, candleH, 6 * unit);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = i === 0 ? "rgba(255, 143, 198, 0.58)" : "rgba(121, 225, 255, 0.52)";
    roundRect(ctx, x - candleW / 2, y + candleH * 0.22, candleW, 3.5 * unit, 2 * unit);
    ctx.fill();
    roundRect(ctx, x - candleW / 2, y + candleH * 0.52, candleW, 3.5 * unit, 2 * unit);
    ctx.fill();
  }
  ctx.restore();
}

function drawCandleFlames(time) {
  const activeCake = phase === "cake" || (phase === "transition" && targetPhase === "cake");
  if (!activeCake) return;
  const cake = getCake();
  const { cx, baseY, unit, w, h } = cake;
  const elapsed = phase === "cake" ? 1 : Math.max(0, (time - transitionStart) / TRANSITION_MS - 0.58) / 0.32;
  const alpha = Math.min(1, elapsed);
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "lighter";
  for (let i = -1; i <= 1; i += 1) {
    const x = cx + i * w * 0.18;
    const y = baseY - h * 1.53;
    const flicker = 1 + Math.sin(time * 0.012 + i * 1.9) * 0.16;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 32 * unit);
    glow.addColorStop(0, "rgba(255, 252, 187, 0.95)");
    glow.addColorStop(0.34, "rgba(255, 160, 67, 0.5)");
    glow.addColorStop(1, "rgba(255, 80, 86, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 32 * unit * flicker, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff6aa";
    ctx.beginPath();
    ctx.ellipse(x, y - 2 * unit, 5.5 * unit * flicker, 14 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRipples(dt) {
  for (let i = ripples.length - 1; i >= 0; i -= 1) {
    const ripple = ripples[i];
    ripple.age += dt / 60;
    const alpha = Math.max(0, 1 - ripple.age / 0.75);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "rgba(255, 246, 194, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, 24 + ripple.age * 135, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (ripple.age > 0.75) ripples.splice(i, 1);
  }
}

function drawFireworks(dt) {
  if (phase === "cake") {
    fireworkTimer -= dt;
    if (fireworkTimer <= 0) {
      const marginX = Math.max(40, width * 0.08);
      const bursts = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < bursts; i += 1) {
        const x = marginX + Math.random() * (width - marginX * 2);
        const y = height * (0.1 + Math.random() * 0.42);
        fireworks.push(new Firework(x, y, 44 + Math.random() * 54, 30 + Math.floor(Math.random() * 24), Math.random() * 360));
      }
      fireworkTimer = 10 + Math.random() * 10;
    }
  }

  for (let i = fireworks.length - 1; i >= 0; i -= 1) {
    fireworks[i].update(dt);
    fireworks[i].draw();
    if (fireworks[i].age > fireworks[i].life) fireworks.splice(i, 1);
  }
}

function animate(time) {
  const dt = Math.min(2, (time - lastTime) / 16.67);
  lastTime = time;
  shimmer += 0.018 * dt;

  drawBackground(time);
  for (const p of particles) p.update(time, dt);
  finishTransition(time);
  drawParticles();
  drawLogoText(time);
  drawCakeDepth(time);
  drawCakeText(time);
  drawCandles(time);
  drawCandleFlames(time);
  drawFireworks(dt);
  drawRipples(dt);
  requestAnimationFrame(animate);
}

function finishTransition(time) {
  if (phase !== "transition") return;
  if (time - transitionStart < TRANSITION_MS) return;
  phase = targetPhase;
  hint.classList.remove("hide");
}

function startCelebration(event) {
  if (phase === "transition") return;
  const point = event.touches?.[0] || event;
  const origin = { x: point.clientX || width / 2, y: point.clientY || height / 2 };
  targetPhase = phase === "logo" ? "cake" : "logo";
  transitionStart = performance.now();
  ripples.push({ x: origin.x, y: origin.y, age: 0 });
  hint.classList.add("hide");
  if (targetPhase === "logo") fireworks.length = 0;
  for (const p of particles) p.beginTransition(targetPhase, origin);
  phase = "transition";
}

window.addEventListener("resize", resize);
window.addEventListener("pointerdown", startCelebration, { passive: true });
window.addEventListener("touchstart", startCelebration, { passive: true });
overlay.classList.remove("show");
resize();
requestAnimationFrame(animate);
