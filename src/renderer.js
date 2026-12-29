/**
 * HTML5 Canvas 2D renderer featuring a polished Bonsai Terrace theme
 * and an ornamental analog tachometer dial preview (no gameplay logic).
 */

import { DIAL_CONFIG, THEME } from './config.js';

export class BonsaiRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.particles = [];
    this.activeLevelId = null;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _ensureParticles(level) {
    if (this.activeLevelId === level.id && this.particles.length === level.petals) {
      return;
    }
    this.activeLevelId = level.id;
    this.particles = Array.from({ length: level.petals }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      size: 3.2 + (i % 4) * 1.4,
      speedX: 0.014 + (i % 5) * 0.004,
      speedY: 0.016 + (i % 3) * 0.006,
      phase: i * 1.15,
      tilt: (i % 6) * 0.5,
    }));
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.speedX * dt;
      p.y += p.speedY * dt;
      p.phase += dt * 1.2;
      if (p.x > 1.08) p.x = -0.06;
      if (p.y > 1.08) p.y = -0.06;
    }
  }

  render(state) {
    const level = state.currentLevel;
    const { ctx, width, height } = this;
    const t = state.elapsedTime;

    this._ensureParticles(level);

    ctx.clearRect(0, 0, width, height);

    this._drawSky(ctx, width, height, level.palette);
    this._drawMountains(ctx, width, height, level.palette);
    this._drawTerrace(ctx, width, height, level.palette, t);
    this._drawBonsai(ctx, width, height, level.palette, t);
    this._drawLantern(ctx, width, height, level.palette, t);
    this._drawTachometer(ctx, width, height, level, state.needleRatio, state.inputActive);
    this._drawPetals(ctx, width, height, level.palette, t);
  }

  _drawSky(ctx, w, h, palette) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    sky.addColorStop(0, palette.skyTop);
    sky.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle sunlit halo
    const sunX = w * 0.72;
    const sunY = h * 0.24;
    const sunR = Math.min(w, h) * 0.22;
    const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.1, sunX, sunY, sunR);
    halo.addColorStop(0, 'rgba(255, 250, 232, 0.55)');
    halo.addColorStop(1, 'rgba(255, 250, 232, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawMountains(ctx, w, h, palette) {
    // Far ridge
    ctx.fillStyle = palette.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.quadraticCurveTo(w * 0.18, h * 0.44, w * 0.42, h * 0.56);
    ctx.quadraticCurveTo(w * 0.66, h * 0.66, w * 0.85, h * 0.46);
    ctx.quadraticCurveTo(w * 0.94, h * 0.39, w, h * 0.52);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Near ridge
    ctx.fillStyle = palette.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.quadraticCurveTo(w * 0.26, h * 0.54, w * 0.5, h * 0.65);
    ctx.quadraticCurveTo(w * 0.78, h * 0.76, w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }

  _drawTerrace(ctx, w, h) {
    const deckY = h * 0.72;

    // Cedar railing beam
    ctx.fillStyle = THEME.cedarDark;
    ctx.fillRect(0, deckY - 46, w, 10);
    ctx.fillStyle = THEME.cedarMid;
    ctx.fillRect(0, deckY - 12, w, 8);

    // Railing posts
    const postSpacing = Math.max(90, w / 9);
    for (let x = postSpacing * 0.5; x < w; x += postSpacing) {
      ctx.fillStyle = THEME.cedarDark;
      ctx.fillRect(x - 4, deckY - 46, 8, 46);
    }

    // Wooden terrace floor
    const wood = ctx.createLinearGradient(0, deckY, 0, h);
    wood.addColorStop(0, THEME.cedarLight);
    wood.addColorStop(0.55, THEME.cedarMid);
    wood.addColorStop(1, THEME.cedarDark);
    ctx.fillStyle = wood;
    ctx.fillRect(0, deckY, w, h - deckY);

    // Plank lines
    ctx.strokeStyle = 'rgba(30, 18, 10, 0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 4; i++) {
      const y = deckY + ((h - deckY) * i) / 5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  _drawBonsai(ctx, w, h, palette, t) {
    const baseX = w * 0.19;
    const baseY = h * 0.74;
    const scale = Math.min(w, h) / 680;
    const sway = Math.sin(t * 0.9) * 3 * scale;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(scale, scale);

    // Low ceramic pot
    ctx.fillStyle = '#3a3430';
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(64, 0);
    ctx.lineTo(52, 26);
    ctx.lineTo(-52, 26);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4e4640';
    ctx.fillRect(-68, -6, 136, 9);

    // Moss mound
    ctx.fillStyle = palette.foliageDark;
    ctx.beginPath();
    ctx.ellipse(0, -4, 52, 12, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Sculpted trunk
    ctx.strokeStyle = '#3c2a1e';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.bezierCurveTo(-18, -56, 36, -98, 10 + sway * 0.4, -150);
    ctx.stroke();

    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(8, -94);
    ctx.quadraticCurveTo(-48, -108, -74 + sway * 0.6, -124);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(16, -118);
    ctx.quadraticCurveTo(56, -128, 76 + sway * 0.6, -142);
    ctx.stroke();

    // Layered foliage pads
    const drawPad = (x, y, rx, ry) => {
      ctx.fillStyle = palette.foliageDark;
      ctx.beginPath();
      ctx.ellipse(x, y + 6, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.foliageLight;
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.08, y, rx * 0.9, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    drawPad(-76 + sway * 0.7, -130, 56, 22);
    drawPad(78 + sway * 0.7, -146, 52, 20);
    drawPad(6 + sway * 0.9, -172, 68, 26);
    drawPad(-22 + sway, -196, 44, 18);

    ctx.restore();
  }

  _drawLantern(ctx, w, h, palette, t) {
    const x = w * 0.83;
    const baseY = h * 0.74;
    const scale = Math.min(w, h) / 720;

    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);

    // Glow halo
    const pulse = 0.9 + Math.sin(t * 2.1) * 0.1;
    const glow = ctx.createRadialGradient(0, -102, 6, 0, -102, 86 * pulse);
    glow.addColorStop(0, palette.lanternGlow);
    glow.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -102, 86 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Stone pedestal
    ctx.fillStyle = THEME.stoneDark;
    ctx.fillRect(-26, -8, 52, 20);
    ctx.fillStyle = THEME.stone;
    ctx.fillRect(-10, -82, 20, 74);

    // Light box
    ctx.fillStyle = '#3b3833';
    ctx.fillRect(-20, -118, 40, 36);
    ctx.fillStyle = 'rgba(255, 232, 175, 0.92)';
    ctx.fillRect(-11, -110, 22, 20);

    // Curved roof
    ctx.fillStyle = THEME.stoneDark;
    ctx.beginPath();
    ctx.moveTo(-36, -118);
    ctx.quadraticCurveTo(0, -148, 36, -118);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawTachometer(ctx, w, h, level, needleRatio, inputActive) {
    const cx = w * 0.5;
    const cy = h * 0.54;
    const radius = Math.min(w, h) * 0.25;
    const { startAngle, endAngle, majorTicks, minorTicksPerMajor } = DIAL_CONFIG;
    const span = endAngle - startAngle;
    const tacho = level.tachometer;

    ctx.save();
    ctx.translate(cx, cy);

    // Drop shadow
    ctx.fillStyle = 'rgba(24, 16, 10, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 10, radius + 14, 0, Math.PI * 2);
    ctx.fill();

    // Outer cedar/brass bezel
    const bezel = ctx.createLinearGradient(-radius, -radius, radius, radius);
    bezel.addColorStop(0, '#6e523a');
    bezel.addColorStop(0.5, '#3b2a1d');
    bezel.addColorStop(1, '#58402d');
    ctx.fillStyle = bezel;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12, 0, Math.PI * 2);
    ctx.fill();

    // Washi dial face
    const face = ctx.createRadialGradient(0, -radius * 0.25, radius * 0.1, 0, 0, radius);
    face.addColorStop(0, '#faf5ea');
    face.addColorStop(1, '#e6dcc8');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Zone arcs
    const drawZone = (from, to, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(8, radius * 0.085);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.78, startAngle + span * from, startAngle + span * to);
      ctx.stroke();
    };

    drawZone(tacho.greenZone[0], tacho.greenZone[1], 'rgba(77, 107, 74, 0.78)');
    drawZone(tacho.amberZone[0], tacho.amberZone[1], 'rgba(201, 138, 59, 0.85)');
    drawZone(tacho.redZone[0], tacho.redZone[1], 'rgba(185, 74, 62, 0.9)');

    // Ticks
    const totalMinor = (majorTicks - 1) * minorTicksPerMajor;
    for (let i = 0; i <= totalMinor; i++) {
      const ratio = i / totalMinor;
      const angle = startAngle + span * ratio;
      const isMajor = i % minorTicksPerMajor === 0;
      const inner = isMajor ? radius * 0.67 : radius * 0.73;
      const outer = radius * 0.85;

      ctx.strokeStyle = isMajor ? THEME.ink : 'rgba(34, 29, 24, 0.45)';
      ctx.lineWidth = isMajor ? 2.5 : 1.25;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      ctx.stroke();
    }

    // Dial label
    ctx.fillStyle = THEME.ink;
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.max(11, Math.round(radius * 0.095))}px Georgia, serif`;
    ctx.fillText(level.name, 0, radius * 0.42);

    ctx.fillStyle = 'rgba(34, 29, 24, 0.6)';
    ctx.font = `600 ${Math.max(9, Math.round(radius * 0.07))}px system-ui, sans-serif`;
    ctx.fillText(`${Math.round(needleRatio * tacho.maxRpm)} RPM`, 0, radius * 0.56);

    // Subtle input indicator ring
    if (inputActive) {
      ctx.strokeStyle = level.palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Needle
    const clampedRatio = Math.max(0, Math.min(1, needleRatio));
    const needleAngle = startAngle + span * clampedRatio;
    ctx.save();
    ctx.rotate(needleAngle);
    ctx.strokeStyle = THEME.cinnabar;
    ctx.lineWidth = Math.max(3, radius * 0.032);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.14, 0);
    ctx.lineTo(radius * 0.72, 0);
    ctx.stroke();
    ctx.restore();

    // Center cap
    ctx.fillStyle = THEME.cedarDark;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = THEME.cinnabar;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.038, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawPetals(ctx, w, h, palette, t) {
    ctx.fillStyle = palette.petal;
    for (const p of this.particles) {
      const x = p.x * w + Math.sin(t + p.phase) * 14;
      const y = p.y * h;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.tilt + Math.sin(p.phase) * 0.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
