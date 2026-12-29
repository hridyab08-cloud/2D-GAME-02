/**
 * Core game engine and fixed-timestep animation loop.
 * Coordinates state, input, logical scaling, collision detection,
 * reusable machinery systems, HUD telemetry, and performance sampling.
 */

import { GAME_STATES, LOOP_CONFIG } from './config.js';
import { GameState } from './state.js';
import { InputController } from './input.js';
import { BonsaiRenderer } from './renderer.js';
import { MachinerySystem } from './machinery.js';
import { UIController } from './ui.js';

export class BonsaiTachometerApp {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = new GameState();
    this.renderer = new BonsaiRenderer(canvas);
    this.machinery = new MachinerySystem(this.state.currentLevel);
    this.ui = new UIController(this.state);

    this.input = new InputController(canvas, {
      onThrottleChange: (active) => {
        this.state.setInputActive(active);
      },
      onTogglePause: () => {
        this.state.togglePause();
      },
      onConfirm: () => {
        if (
          this.state.mode === GAME_STATES.MENU ||
          this.state.mode === GAME_STATES.PAUSED
        ) {
          this.state.setMode(GAME_STATES.PLAYING);
        }
      },
      onOpenMenu: () => {
        this.state.setMode(GAME_STATES.MENU);
      },
      onOpenLevels: () => {
        this.state.setMode(GAME_STATES.LEVEL_SELECT);
      },
      onToggleDebug: () => {
        this.state.toggleDebug();
      },
      onSelectLevel: (index) => {
        this.state.setLevel(index);
        this.machinery.applyLevel(this.state.currentLevel);
      },
    });

    this.input.setCoordinateMapper((cx, cy) => this.renderer.screenToLogical(cx, cy));

    this.rafId = null;
    this.lastTimestamp = 0;
    this.accumulator = 0;

    // Performance sampling
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.hudSyncTimer = 0;

    this._onResize = this._onResize.bind(this);
    this._tick = this._tick.bind(this);
  }

  start() {
    this.state.subscribe((nextState) => {
      this.machinery.applyLevel(nextState.currentLevel);
      this.ui.sync(nextState);
    });
    this.input.attach();
    window.addEventListener('resize', this._onResize);

    this._onResize();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.detach();
    window.removeEventListener('resize', this._onResize);
  }

  _onResize() {
    this.renderer.resize();
    this.renderer.render(this.state, this.machinery);
  }

  _fixedUpdate(dt) {
    if (this.state.mode === GAME_STATES.PAUSED) return;

    this.state.elapsedTime += dt;
    this.machinery.update(dt, {
      throttleActive: this.state.mode === GAME_STATES.PLAYING && this.state.inputActive,
      time: this.state.elapsedTime,
      pointerLogical: {
        x: this.input.pointer.logicalX,
        y: this.input.pointer.logicalY,
      },
    });
    this.state.needleRatio = this.machinery.tachometer.ratio;
  }

  _samplePerformance(rawDelta) {
    this.frameCount += 1;
    this.fpsTimer += rawDelta;
    this.hudSyncTimer += rawDelta;

    if (this.fpsTimer >= 0.5) {
      const fps = Math.round(this.frameCount / this.fpsTimer);
      const frameMs = (this.fpsTimer / this.frameCount) * 1000;
      this.state.telemetry.fps = fps;
      this.state.telemetry.frameMs = frameMs;
      this.frameCount = 0;
      this.fpsTimer = 0;
    }

    if (this.hudSyncTimer >= 0.1) {
      const mech = this.machinery.getTelemetry();
      this.state.telemetry.rpm = mech.rpm;
      this.state.telemetry.zone = mech.zone;
      this.state.telemetry.heat = mech.heat;
      this.state.telemetry.gearHits = mech.gearHits;
      this.state.telemetry.particleCount = mech.particleCount;
      this.ui.updateTelemetry(this.state.telemetry);
      this.hudSyncTimer = 0;
    }
  }

  _tick(timestamp) {
    const rawDelta = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    const clampedDelta = Math.min(rawDelta, LOOP_CONFIG.maxDeltaSeconds);

    this.accumulator += clampedDelta;
    let steps = 0;
    while (
      this.accumulator >= LOOP_CONFIG.fixedTimeStep &&
      steps < LOOP_CONFIG.maxSubSteps
    ) {
      this._fixedUpdate(LOOP_CONFIG.fixedTimeStep);
      this.accumulator -= LOOP_CONFIG.fixedTimeStep;
      steps += 1;
    }

    this._samplePerformance(rawDelta || LOOP_CONFIG.fixedTimeStep);
    this.renderer.render(this.state, this.machinery);

    this.rafId = requestAnimationFrame(this._tick);
  }
}
