/**
 * Reusable machinery systems for G1521 - Bonsai Tachometer:
 * - TachometerUnit: RPM/needle physics and zone classification
 * - GearNode: Rotating mechanical node with circle collider
 * - ParticlePool: Fixed-size object pool for low-GC ambient particles
 * - MachinerySystem: Coordinates updates, collisions, and HUD telemetry
 */

import { classifyNeedleZone, pointInCircle } from './collision.js';

export class TachometerUnit {
  constructor(spec) {
    this.configure(spec);
    this.ratio = spec.idleNeedleRatio;
    this.velocity = 0;
    this.zone = 'idle';
    this.heat = 0;
  }

  configure(spec) {
    this.spec = spec;
    this.maxRpm = spec.maxRpm;
    this.idleRatio = spec.idleNeedleRatio;
    this.damping = spec.needleDamping;
  }

  get rpm() {
    return Math.round(this.ratio * this.maxRpm);
  }

  update(dt, throttleActive, time) {
    const idleTarget = this.idleRatio + Math.sin(time * 1.1) * 0.02;
    const target = throttleActive ? 0.94 : idleTarget;
    const stiffness = throttleActive ? 2.4 : this.damping * 0.45;
    this.velocity += (target - this.ratio) * stiffness * dt;
    this.velocity *= Math.max(0, 1 - this.damping * 0.65 * dt);
    this.ratio = Math.max(0, Math.min(1, this.ratio + this.velocity * dt));

    this.zone = classifyNeedleZone(this.ratio, this.spec);
    if (this.zone === 'red') {
      this.heat = Math.min(1, this.heat + dt * 0.45);
    } else {
      this.heat = Math.max(0, this.heat - dt * 0.3);
    }
  }
}

export class GearNode {
  constructor({ id, x, y, r, teeth = 8, speed = 0.6 }) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.r = r;
    this.teeth = teeth;
    this.speed = speed;
    this.angle = 0;
    this.hovered = false;
  }

  update(dt, speedMultiplier = 1) {
    this.angle = (this.angle + this.speed * speedMultiplier * dt) % (Math.PI * 2);
  }

  hitTest(px, py) {
    this.hovered = pointInCircle(px, py, this);
    return this.hovered;
  }
}

export class ParticlePool {
  constructor(capacity = 48) {
    this.capacity = capacity;
    this.items = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      size: 4,
      speedX: 0.02,
      speedY: 0.02,
      phase: 0,
      tilt: 0,
    }));
    this.activeCount = 0;
  }

  seed(count) {
    const clamped = Math.min(this.capacity, Math.max(0, count));
    this.activeCount = clamped;
    for (let i = 0; i < this.capacity; i++) {
      const p = this.items[i];
      p.active = i < clamped;
      if (p.active) {
        p.x = ((i * 97) % 100) / 100;
        p.y = ((i * 53) % 100) / 100;
        p.size = 3.2 + (i % 4) * 1.4;
        p.speedX = 0.014 + (i % 5) * 0.004;
        p.speedY = 0.016 + (i % 3) * 0.006;
        p.phase = i * 1.15;
        p.tilt = (i % 6) * 0.5;
      }
    }
  }

  update(dt) {
    for (let i = 0; i < this.activeCount; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.x += p.speedX * dt;
      p.y += p.speedY * dt;
      p.phase += dt * 1.2;
      if (p.x > 1.08) p.x = -0.06;
      if (p.y > 1.08) p.y = -0.06;
    }
  }
}

export class MachinerySystem {
  constructor(initialLevel) {
    this.tachometer = new TachometerUnit(initialLevel.tachometer);
    this.particles = new ParticlePool(48);
    this.particles.seed(initialLevel.petals);

    // Reusable mechanical nodes positioned in logical 1280x720 coordinates
    this.gears = [
      new GearNode({ id: 'left-aux', x: 430, y: 468, r: 34, teeth: 8, speed: 0.75 }),
      new GearNode({ id: 'right-aux', x: 850, y: 468, r: 28, teeth: 7, speed: -0.95 }),
    ];

    this.activeGearHits = 0;
  }

  applyLevel(level) {
    this.tachometer.configure(level.tachometer);
    this.tachometer.ratio = level.tachometer.idleNeedleRatio;
    this.tachometer.velocity = 0;
    this.tachometer.heat = 0;
    this.particles.seed(level.petals);
  }

  update(dt, { throttleActive, time, pointerLogical }) {
    this.tachometer.update(dt, throttleActive, time);
    this.particles.update(dt);

    const speedMultiplier = 0.75 + this.tachometer.ratio * 2.1;
    let hits = 0;
    for (const gear of this.gears) {
      gear.update(dt, speedMultiplier);
      if (pointerLogical && gear.hitTest(pointerLogical.x, pointerLogical.y)) {
        hits += 1;
      }
    }
    this.activeGearHits = hits;
  }

  getTelemetry() {
    return {
      rpm: this.tachometer.rpm,
      zone: this.tachometer.zone,
      heat: this.tachometer.heat,
      gearHits: this.activeGearHits,
      particleCount: this.particles.activeCount,
    };
  }
}
