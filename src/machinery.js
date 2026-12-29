/**
 * Reusable machinery systems for G1521 - Bonsai Tachometer:
 * - TachometerUnit: Main shaft RPM/needle physics, redline limits, and warnings
 * - FlywheelUnit: Coupled flywheel inertia, angular momentum, and slip calculation
 * - GearNode: Rotating mechanical node with circle collider
 * - ParticlePool: Fixed-size object pool for low-GC ambient particles
 * - MachinerySystem: Coordinates shaft-speed trim, canopy pruning load, flywheel
 *   coupling, redline heat limits, and real-time telemetry
 */

import { circleIntersects, classifyNeedleZone, pointInCircle } from './collision.js';

export class FlywheelUnit {
  constructor({ inertia = 1.6, coupling = 0.88, drag = 0.14 } = {}) {
    this.inertia = inertia;
    this.coupling = coupling;
    this.drag = drag;
    this.ratio = 0; // normalized angular speed [0..1]
    this.angle = 0;
    this.slip = 0;
    this.energy = 0;
  }

  reset(initialRatio = 0) {
    this.ratio = initialRatio;
    this.slip = 0;
    this.energy = initialRatio * initialRatio;
  }

  update(dt, shaftRatio, maxRpm) {
    // Coupled torque proportional to speed difference between main shaft and flywheel
    const target = shaftRatio * this.coupling;
    const diff = target - this.ratio;
    const accel = (diff * 2.2) / this.inertia - this.ratio * this.drag * 0.25;

    this.ratio = Math.max(0, Math.min(1.05, this.ratio + accel * dt));
    this.slip = Math.abs(shaftRatio - this.ratio);
    this.energy = Math.min(1, this.ratio * this.ratio);

    const visualRadPerSec = 1.2 + this.ratio * (maxRpm / 1000) * 1.45;
    this.angle = (this.angle + visualRadPerSec * dt) % (Math.PI * 2);
  }

  /**
   * Momentum assist returned to the main shaft when flywheel spins faster than the shaft.
   */
  getAssistTorque(shaftRatio) {
    return (this.ratio - shaftRatio) * 0.68;
  }
}

export class TachometerUnit {
  constructor(spec) {
    this.configure(spec);
    this.ratio = spec.idleNeedleRatio;
    this.velocity = 0;
    this.zone = 'idle';
    this.heat = 0;
    this.warningLevel = 'nominal';
    this.redlineTime = 0;
    this.overheated = false;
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

  update(dt, { throttleActive, pruneActive, shaftTrim, flywheelAssist, time }) {
    const idleTarget = (this.idleRatio + Math.sin(time * 1.1) * 0.015) * shaftTrim;
    const throttleTarget = throttleActive ? Math.min(1.0, 0.96 * shaftTrim) : idleTarget;
    const pruningLoad = pruneActive ? (this.ratio < 0.35 ? 0.38 : 0.22) : 0;

    const stiffness = throttleActive ? 2.65 : this.damping * 0.42;
    const netAccel =
      (throttleTarget - this.ratio) * stiffness +
      flywheelAssist -
      pruningLoad * (1.15 - Math.min(0.85, flywheelAssist * 0.8));

    this.velocity += netAccel * dt;
    this.velocity *= Math.max(0, 1 - this.damping * 0.58 * dt);
    this.ratio = Math.max(0, Math.min(1.02, this.ratio + this.velocity * dt));

    this.zone = classifyNeedleZone(Math.min(1, this.ratio), this.spec);

    // Redline limits and warning escalation
    if (this.zone === 'red') {
      const loadFactor = pruneActive ? 1.45 : 1.0;
      this.heat = Math.min(1, this.heat + dt * 0.32 * loadFactor);
      this.redlineTime += dt;
    } else if (this.zone === 'amber') {
      const coolOrWarm = pruneActive ? 0.08 : -0.06;
      this.heat = Math.max(0, Math.min(1, this.heat + dt * coolOrWarm));
      this.redlineTime = Math.max(0, this.redlineTime - dt * 0.6);
    } else {
      this.heat = Math.max(0, this.heat - dt * 0.28);
      this.redlineTime = Math.max(0, this.redlineTime - dt * 1.2);
    }

    if (this.heat >= 1) {
      this.overheated = true;
      this.warningLevel = 'redline';
    } else if (this.zone === 'red' || this.heat >= 0.72) {
      this.warningLevel = 'redline';
    } else if (this.zone === 'amber' || this.heat >= 0.42) {
      this.warningLevel = 'caution';
    } else {
      this.warningLevel = 'nominal';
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

export class MoveBudgetSystem {
  constructor(spec = {}) {
    this.configure(spec);
    this.feedback = { type: 'idle', message: '', timer: 0 };
  }

  configure(spec = {}) {
    this.maxMoves = spec.moveBudget ?? 10;
    this.remainingMoves = this.maxMoves;
    this.targetRpm = spec.targetRpm ?? Math.round((spec.maxRpm ?? 6000) * 0.55);
    this.movesUsed = 0;
    this.refunds = 0;
    this.exactMatchArmed = true;
    this.feedback = { type: 'idle', message: '', timer: 0 };
  }

  canAct() {
    return this.remainingMoves > 0;
  }

  consume(label = 'Adjustment') {
    if (!this.canAct()) {
      this._setFeedback('failure', `No moves left — ${label} blocked`);
      return false;
    }
    this.remainingMoves -= 1;
    this.movesUsed += 1;
    this.exactMatchArmed = true;
    this._setFeedback(
      this.remainingMoves === 0 ? 'failure' : 'neutral',
      this.remainingMoves === 0
        ? `${label}: 0 moves remaining`
        : `${label}: −1 move (${this.remainingMoves} left)`
    );
    return true;
  }

  checkExactMatch(rpm) {
    if (rpm === this.targetRpm) {
      if (this.exactMatchArmed) {
        this.exactMatchArmed = false;
        this.refunds += 1;
        this.remainingMoves = Math.min(this.maxMoves, this.remainingMoves + 1);
        this._setFeedback('success', `Exact match (${rpm} RPM)! +1 move refunded`);
        return true;
      }
      return false;
    }

    // Re-arm once needle drifts away from the exact target RPM
    if (Math.abs(rpm - this.targetRpm) >= 40) {
      this.exactMatchArmed = true;
    }
    return false;
  }

  tick(dt) {
    if (this.feedback.timer > 0) {
      this.feedback.timer = Math.max(0, this.feedback.timer - dt);
      if (this.feedback.timer === 0) {
        this.feedback = { type: 'idle', message: '', timer: 0 };
      }
    }
  }

  _setFeedback(type, message) {
    this.feedback = { type, message, timer: type === 'idle' ? 0 : 2.2 };
  }

  getSnapshot() {
    return {
      remainingMoves: this.remainingMoves,
      maxMoves: this.maxMoves,
      movesUsed: this.movesUsed,
      refunds: this.refunds,
      targetRpm: this.targetRpm,
      feedbackType: this.feedback.type,
      feedbackMessage: this.feedback.message,
    };
  }
}

export class BranchKnot {
  constructor({ id, baseX, baseY, orbitR, angle, baseR = 14, maxR = 30, growRate = 0.08, speed = 0.25 }) {
    this.id = id;
    this.baseX = baseX;
    this.baseY = baseY;
    this.orbitR = orbitR;
    this.angle = angle;
    this.baseR = baseR;
    this.maxR = maxR;
    this.r = baseR;
    this.growRate = growRate;
    this.speed = speed;
    this.x = baseX;
    this.y = baseY;
    this.growth = 0; // [0..1]
    this.warning = false;
    this.collidingGear = false;
    this.hovered = false;
    this._syncPosition();
  }

  _syncPosition() {
    this.x = this.baseX + Math.cos(this.angle) * this.orbitR;
    this.y = this.baseY + Math.sin(this.angle) * (this.orbitR * 0.58);
    this.r = this.baseR + (this.maxR - this.baseR) * this.growth;
  }

  update(dt, pruneActive) {
    this.angle = (this.angle + this.speed * dt) % (Math.PI * 2);
    // Prune slowly trims back encroaching knots
    const rate = pruneActive ? -this.growRate * 2.2 : this.growRate;
    this.growth = Math.max(0, Math.min(1, this.growth + rate * dt));
    this._syncPosition();
    this.warning = this.growth >= 0.6;
  }
}

export class BranchKnotSystem {
  constructor(levelId = 1) {
    this.knots = [];
    this.activeCollisions = 0;
    this.warningCount = 0;
    this.hoveredCount = 0;
    this.configure(levelId);
  }

  configure(levelId = 1) {
    const count = Math.min(6, 1 + levelId); // Progressive: 2..6 knots
    const growRate = 0.055 + levelId * 0.022;
    const speed = 0.14 + levelId * 0.05;

    this.knots = Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count;
      return new BranchKnot({
        id: `knot-${i + 1}`,
        baseX: 640,
        baseY: 400,
        orbitR: i % 2 === 0 ? 225 : 195,
        angle,
        baseR: 13,
        maxR: 28 + Math.min(8, levelId * 1.5),
        growRate,
        speed: i % 2 === 0 ? speed : -speed * 0.85,
      });
    });

    this.activeCollisions = 0;
    this.warningCount = 0;
    this.hoveredCount = 0;
  }

  update(dt, { gears, pointerLogical, pruneActive }) {
    let collisions = 0;
    let warnings = 0;
    let hovered = 0;

    for (const knot of this.knots) {
      knot.update(dt, pruneActive);
      knot.collidingGear = false;

      for (const gear of gears) {
        if (circleIntersects(knot, gear)) {
          knot.collidingGear = true;
          knot.warning = true;
          collisions += 1;
          break;
        }
      }

      if (pointerLogical && pointInCircle(pointerLogical.x, pointerLogical.y, knot)) {
        knot.hovered = true;
        hovered += 1;
      } else {
        knot.hovered = false;
      }

      if (knot.warning) warnings += 1;
    }

    this.activeCollisions = collisions;
    this.warningCount = warnings;
    this.hoveredCount = hovered;
  }

  getDragFactor() {
    return this.activeCollisions * 0.08;
  }
}

export class MachinerySystem {
  constructor(initialLevel) {
    this.tachometer = new TachometerUnit(initialLevel.tachometer);
    this.flywheel = new FlywheelUnit({ inertia: 1.55, coupling: 0.9, drag: 0.12 });
    this.flywheel.reset(initialLevel.tachometer.idleNeedleRatio);
    this.moveBudget = new MoveBudgetSystem(initialLevel.tachometer);
    this.branchKnots = new BranchKnotSystem(initialLevel.id);

    this.particles = new ParticlePool(48);
    this.particles.seed(initialLevel.petals);

    this.shaftTrim = 1.0; // [0.6 .. 1.35]
    this.pruneYield = 0;
    this.targetYield = 20 + initialLevel.id * 10; // Progressive objective: 30..70
    this.pruneActive = false;

    this.gears = [
      new GearNode({ id: 'left-aux', x: 420, y: 472, r: 34, teeth: 8, speed: 0.75 }),
      new GearNode({ id: 'right-aux', x: 860, y: 472, r: 28, teeth: 7, speed: -0.95 }),
    ];

    this.activeGearHits = 0;
  }

  adjustShaftTrim(delta) {
    if (!this.moveBudget.consume('Shaft trim')) {
      return { allowed: false, shaftTrim: this.shaftTrim };
    }
    this.shaftTrim = Math.max(0.6, Math.min(1.35, Number((this.shaftTrim + delta).toFixed(2))));
    return { allowed: true, shaftTrim: this.shaftTrim };
  }

  setPruneActive(active) {
    if (active && !this.pruneActive) {
      if (!this.moveBudget.consume('Prune')) {
        return false;
      }
    }
    this.pruneActive = Boolean(active);
    return true;
  }

  applyLevel(level) {
    this.tachometer.configure(level.tachometer);
    this.tachometer.ratio = level.tachometer.idleNeedleRatio;
    this.tachometer.velocity = 0;
    this.tachometer.heat = 0;
    this.tachometer.redlineTime = 0;
    this.tachometer.overheated = false;
    this.tachometer.warningLevel = 'nominal';
    this.flywheel.inertia = 1.45 + level.id * 0.14;
    this.flywheel.reset(level.tachometer.idleNeedleRatio);
    this.moveBudget.configure(level.tachometer);
    this.branchKnots.configure(level.id);

    // Progressive interconnected gear/flywheel network
    this.gears = [
      new GearNode({ id: 'left-aux', x: 420, y: 472, r: 34, teeth: 8, speed: 0.75 }),
      new GearNode({ id: 'right-aux', x: 860, y: 472, r: 28, teeth: 7, speed: -0.95 }),
    ];
    if (level.id >= 3) {
      this.gears.push(
        new GearNode({ id: 'lower-idler', x: 640, y: 618, r: 24, teeth: 6, speed: 1.15 })
      );
    }
    if (level.id >= 4) {
      this.gears.push(
        new GearNode({ id: 'west-idler', x: 432, y: 274, r: 22, teeth: 6, speed: -1.1 }),
        new GearNode({ id: 'east-idler', x: 848, y: 274, r: 22, teeth: 6, speed: 1.1 })
      );
    }
    if (level.id >= 5) {
      this.gears.push(
        new GearNode({ id: 'upper-crown', x: 640, y: 162, r: 22, teeth: 6, speed: -1.3 })
      );
    }

    this.shaftTrim = 1.0;
    this.pruneYield = 0;
    this.targetYield = 20 + level.id * 10;
    this.pruneActive = false;
    this.activeGearHits = 0;
    this.particles.seed(level.petals);
  }

  update(dt, { throttleActive, pruneActive, time, pointerLogical }) {
    this.pruneActive = Boolean(pruneActive);
    const assist = this.flywheel.getAssistTorque(this.tachometer.ratio);

    this.tachometer.update(dt, {
      throttleActive,
      pruneActive: this.pruneActive,
      shaftTrim: this.shaftTrim,
      flywheelAssist: assist,
      time,
    });

    this.flywheel.update(dt, this.tachometer.ratio, this.tachometer.maxRpm);
    this.moveBudget.checkExactMatch(this.tachometer.rpm);
    this.moveBudget.tick(dt);
    this.particles.update(dt);

    this.branchKnots.update(dt, {
      gears: this.gears,
      pointerLogical,
      pruneActive: this.pruneActive,
    });

    // Interference drag when an overgrowing branch knot collides with a gear
    if (this.branchKnots.activeCollisions > 0) {
      const drag = this.branchKnots.getDragFactor();
      this.tachometer.velocity -= drag * dt * 2.2;
      this.tachometer.heat = Math.min(1, this.tachometer.heat + drag * dt * 0.4);
    }

    // Track clean canopy pruning yield when in sweet-spot green zone
    if (this.pruneActive && this.tachometer.zone === 'green') {
      this.pruneYield += dt * 12;
    }

    const speedMultiplier = 0.65 + this.flywheel.ratio * 2.25;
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
      flywheelRpm: Math.round(this.flywheel.ratio * this.tachometer.maxRpm),
      shaftTrimPct: Math.round(this.shaftTrim * 100),
      flywheelEnergyPct: Math.round(this.flywheel.energy * 100),
      slipPct: Math.round(this.flywheel.slip * 100),
      heatPct: Math.round(this.tachometer.heat * 100),
      zone: this.tachometer.zone,
      warningLevel: this.tachometer.warningLevel,
      pruneActive: this.pruneActive,
      pruneYield: Math.round(this.pruneYield),
      targetYield: this.targetYield,
      objectiveComplete: this.pruneYield >= this.targetYield,
      flywheelSafe: this.flywheel.ratio < this.tachometer.spec.redZone[0],
      overheated: this.tachometer.overheated,
      gearHits: this.activeGearHits,
      particleCount: this.particles.activeCount,
      knotCount: this.branchKnots.knots.length,
      knotWarnings: this.branchKnots.warningCount,
      knotCollisions: this.branchKnots.activeCollisions,
      ...this.moveBudget.getSnapshot(),
    };
  }
}
