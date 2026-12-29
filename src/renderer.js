/**
 * HTML5 Canvas 2D renderer with logical 1280x720 scaling, DPR awareness,
 * Bonsai Terrace atmosphere, reusable machinery rendering, and optional debug overlay.
 */

import { DIAL_CONFIG, THEME, VIEWPORT_CONFIG } from './config.js';

export class BonsaiRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    const { logicalWidth, logicalHeight } = VIEWPORT_CONFIG;
    this.scale = Math.min(this.width / logicalWidth, this.height / logicalHeight);
    this.offsetX = (this.width - logicalWidth * this.scale) * 0.5;
    this.offsetY = (this.height - logicalHeight * this.scale) * 0.5;
  }

  screenToLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale,
    };
  }

  render(state, machinery) {
    const level = state.currentLevel;
    const { ctx, width, height } = this;
    const { logicalWidth, logicalHeight } = VIEWPORT_CONFIG;
    const t = state.elapsedTime;

    // Full-bleed sky & terrace backdrop in physical CSS pixels
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    this._drawSky(ctx, width, height, level.palette);
    this._drawMountains(ctx, width, height, level.palette);
    this._drawTerrace(ctx, width, height);

    // Logical scaled stage for consistent machinery & collision coordinates
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    this._drawBonsai(ctx, logicalWidth, logicalHeight, level.palette, t, state.pruneActive);
    this._drawLantern(ctx, logicalWidth, logicalHeight, level.palette, t);
    this._drawFlywheel(ctx, logicalWidth * 0.5, logicalHeight * 0.54, machinery.flywheel, machinery.tachometer.warningLevel);
    this._drawGears(ctx, machinery.gears, level.palette);
    this._drawBranchKnots(ctx, machinery.branchKnots.knots, level.palette, t);
    this._drawTachometer(ctx, logicalWidth, logicalHeight, level, machinery.tachometer, state.inputActive);
    this._drawPetals(ctx, logicalWidth, logicalHeight, level.palette, machinery.particles, t);

    if (state.showDebug) {
      this._drawDebugOverlay(ctx, machinery, state.telemetry);
    }

    ctx.restore();
  }

  _drawSky(ctx, w, h, palette) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    sky.addColorStop(0, palette.skyTop);
    sky.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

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

    ctx.fillStyle = THEME.cedarDark;
    ctx.fillRect(0, deckY - 46, w, 10);
    ctx.fillStyle = THEME.cedarMid;
    ctx.fillRect(0, deckY - 12, w, 8);

    const postSpacing = Math.max(90, w / 9);
    for (let x = postSpacing * 0.5; x < w; x += postSpacing) {
      ctx.fillStyle = THEME.cedarDark;
      ctx.fillRect(x - 4, deckY - 46, 8, 46);
    }

    const wood = ctx.createLinearGradient(0, deckY, 0, h);
    wood.addColorStop(0, THEME.cedarLight);
    wood.addColorStop(0.55, THEME.cedarMid);
    wood.addColorStop(1, THEME.cedarDark);
    ctx.fillStyle = wood;
    ctx.fillRect(0, deckY, w, h - deckY);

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

  _drawBonsai(ctx, w, h, palette, t, pruneActive = false) {
    const baseX = w * 0.17;
    const baseY = h * 0.75;
    const sway = Math.sin(t * (pruneActive ? 4.5 : 0.9)) * (pruneActive ? 5.5 : 3);

    ctx.save();
    ctx.translate(baseX, baseY);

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

    ctx.fillStyle = palette.foliageDark;
    ctx.beginPath();
    ctx.ellipse(0, -4, 52, 12, 0, Math.PI, Math.PI * 2);
    ctx.fill();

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
    const x = w * 0.85;
    const baseY = h * 0.75;

    ctx.save();
    ctx.translate(x, baseY);

    const pulse = 0.9 + Math.sin(t * 2.1) * 0.1;
    const glow = ctx.createRadialGradient(0, -102, 6, 0, -102, 86 * pulse);
    glow.addColorStop(0, palette.lanternGlow);
    glow.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -102, 86 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = THEME.stoneDark;
    ctx.fillRect(-26, -8, 52, 20);
    ctx.fillStyle = THEME.stone;
    ctx.fillRect(-10, -82, 20, 74);

    ctx.fillStyle = '#3b3833';
    ctx.fillRect(-20, -118, 40, 36);
    ctx.fillStyle = 'rgba(255, 232, 175, 0.92)';
    ctx.fillRect(-11, -110, 22, 20);

    ctx.fillStyle = THEME.stoneDark;
    ctx.beginPath();
    ctx.moveTo(-36, -118);
    ctx.quadraticCurveTo(0, -148, 36, -118);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawFlywheel(ctx, cx, cy, flywheel, warningLevel) {
    const r = 212;
    ctx.save();
    ctx.translate(cx, cy);

    // Outer warning halo on caution / redline
    if (warningLevel !== 'nominal') {
      ctx.strokeStyle =
        warningLevel === 'redline'
          ? 'rgba(185, 74, 62, 0.55)'
          : 'rgba(201, 138, 59, 0.45)';
      ctx.lineWidth = warningLevel === 'redline' ? 12 : 7;
      ctx.beginPath();
      ctx.arc(0, 0, r + 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rotating coupled flywheel spokes
    ctx.rotate(flywheel.angle);
    ctx.strokeStyle = 'rgba(74, 53, 39, 0.55)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 8;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawGears(ctx, gears, palette) {
    for (const gear of gears) {
      ctx.save();
      ctx.translate(gear.x, gear.y);
      ctx.rotate(gear.angle);

      const outerR = gear.r + 6;
      ctx.fillStyle = gear.hovered ? palette.accent : '#5a4635';
      for (let i = 0; i < gear.teeth; i++) {
        const a = (Math.PI * 2 * i) / gear.teeth;
        ctx.save();
        ctx.rotate(a);
        ctx.fillRect(-5, -outerR, 10, 10);
        ctx.restore();
      }

      ctx.beginPath();
      ctx.arc(0, 0, gear.r, 0, Math.PI * 2);
      ctx.fillStyle = gear.hovered ? '#d9a45c' : '#7b5e44';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, gear.r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = THEME.cedarDark;
      ctx.fill();

      ctx.restore();
    }
  }

  _drawBranchKnots(ctx, knots, palette, t) {
    for (const knot of knots) {
      ctx.save();
      ctx.translate(knot.x, knot.y);

      // Pulsing hazard warning ring
      if (knot.warning || knot.collidingGear) {
        const pulse = 1 + Math.sin(t * 7) * 0.12;
        ctx.strokeStyle = knot.collidingGear
          ? 'rgba(185, 74, 62, 0.92)'
          : 'rgba(201, 138, 59, 0.8)';
        ctx.lineWidth = knot.collidingGear ? 3.5 : 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, (knot.r + 7) * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Woody knot core
      ctx.fillStyle = knot.collidingGear ? '#7a2f2a' : '#4a3527';
      ctx.beginPath();
      ctx.arc(0, 0, knot.r, 0, Math.PI * 2);
      ctx.fill();

      // Growth ring highlight
      ctx.strokeStyle = knot.hovered ? palette.accent : 'rgba(245, 239, 227, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, knot.r * 0.62, 0, Math.PI * 2);
      ctx.stroke();

      // Small moss/bark cap
      ctx.fillStyle = palette.foliageDark;
      ctx.beginPath();
      ctx.ellipse(-knot.r * 0.25, -knot.r * 0.35, knot.r * 0.45, knot.r * 0.26, -0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawTachometer(ctx, w, h, level, tachoUnit, inputActive) {
    const cx = w * 0.5;
    const cy = h * 0.54;
    const radius = 178;
    const { startAngle, endAngle, majorTicks, minorTicksPerMajor } = DIAL_CONFIG;
    const span = endAngle - startAngle;
    const tacho = level.tachometer;
    const needleRatio = tachoUnit.ratio;

    ctx.save();
    ctx.translate(cx, cy);

    ctx.fillStyle = 'rgba(24, 16, 10, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 10, radius + 14, 0, Math.PI * 2);
    ctx.fill();

    const bezel = ctx.createLinearGradient(-radius, -radius, radius, radius);
    bezel.addColorStop(0, '#6e523a');
    bezel.addColorStop(0.5, '#3b2a1d');
    bezel.addColorStop(1, '#58402d');
    ctx.fillStyle = bezel;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12, 0, Math.PI * 2);
    ctx.fill();

    const face = ctx.createRadialGradient(0, -radius * 0.25, radius * 0.1, 0, 0, radius);
    face.addColorStop(0, '#faf5ea');
    face.addColorStop(1, '#e6dcc8');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    const drawZone = (from, to, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 15;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.78, startAngle + span * from, startAngle + span * to);
      ctx.stroke();
    };

    drawZone(tacho.greenZone[0], tacho.greenZone[1], 'rgba(77, 107, 74, 0.78)');
    drawZone(tacho.amberZone[0], tacho.amberZone[1], 'rgba(201, 138, 59, 0.85)');
    drawZone(tacho.redZone[0], tacho.redZone[1], 'rgba(185, 74, 62, 0.9)');

    // Exact target RPM marker diamond on dial
    if (tacho.targetRpm) {
      const targetRatio = Math.max(0, Math.min(1, tacho.targetRpm / tacho.maxRpm));
      const targetAngle = startAngle + span * targetRatio;
      const mx = Math.cos(targetAngle) * (radius * 0.78);
      const my = Math.sin(targetAngle) * (radius * 0.78);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(targetAngle);
      ctx.fillStyle = '#fffaf0';
      ctx.strokeStyle = THEME.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(0, -6);
      ctx.lineTo(-8, 0);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Subtle heat progress arc inside dial
    if (tachoUnit.heat > 0.01) {
      ctx.strokeStyle =
        tachoUnit.heat >= 0.72
          ? 'rgba(185, 74, 62, 0.85)'
          : 'rgba(201, 138, 59, 0.75)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        radius * 0.61,
        startAngle,
        startAngle + span * Math.min(1, tachoUnit.heat)
      );
      ctx.stroke();
    }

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

    ctx.fillStyle = THEME.ink;
    ctx.textAlign = 'center';
    ctx.font = '600 17px Georgia, serif';
    ctx.fillText(level.name, 0, radius * 0.42);

    ctx.fillStyle = tachoUnit.zone === 'red' ? THEME.cinnabar : 'rgba(34, 29, 24, 0.65)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`${tachoUnit.rpm} RPM`, 0, radius * 0.56);

    if (inputActive) {
      ctx.strokeStyle = level.palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    const clampedRatio = Math.max(0, Math.min(1, needleRatio));
    const needleAngle = startAngle + span * clampedRatio;
    ctx.save();
    ctx.rotate(needleAngle);
    ctx.strokeStyle = THEME.cinnabar;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.14, 0);
    ctx.lineTo(radius * 0.72, 0);
    ctx.stroke();
    ctx.restore();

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

  _drawPetals(ctx, w, h, palette, pool, t) {
    ctx.fillStyle = palette.petal;
    for (let i = 0; i < pool.activeCount; i++) {
      const p = pool.items[i];
      if (!p.active) continue;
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

  _drawDebugOverlay(ctx, machinery, telemetry) {
    ctx.save();
    // Draw gear and branch knot colliders
    for (const gear of machinery.gears) {
      ctx.strokeStyle = gear.hovered ? '#2ecc71' : 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(gear.x, gear.y, gear.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const knot of machinery.branchKnots.knots) {
      ctx.strokeStyle = knot.collidingGear ? '#ff5e57' : '#f5cd79';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(knot.x, knot.y, knot.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Telemetry box
    ctx.fillStyle = 'rgba(20, 16, 12, 0.78)';
    ctx.fillRect(16, 78, 224, 112);
    ctx.fillStyle = '#f5efe3';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.fillText(`FPS: ${telemetry.fps} (${telemetry.frameMs.toFixed(1)} ms)`, 28, 100);
    ctx.fillText(`RPM: ${telemetry.rpm} [${telemetry.zone}]`, 28, 120);
    ctx.fillText(`Particles: ${telemetry.particleCount}`, 28, 140);
    ctx.fillText(`Gear Collisions: ${telemetry.gearHits}`, 28, 160);
    ctx.fillText(`Knots: ${telemetry.knotCollisions ?? 0} hit / ${telemetry.knotWarnings ?? 0} warn`, 28, 180);
    ctx.restore();
  }
}
