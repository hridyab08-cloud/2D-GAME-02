/**
 * Main game architecture and animation loop.
 * Coordinates state, input, responsive resizing, and rendering.
 * Gameplay mechanics are intentionally omitted for this project setup.
 */

import { GAME_STATES, LOOP_CONFIG } from './config.js';
import { GameState } from './state.js';
import { InputController } from './input.js';
import { BonsaiRenderer } from './renderer.js';
import { UIController } from './ui.js';

export class BonsaiTachometerApp {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = new GameState();
    this.renderer = new BonsaiRenderer(canvas);
    this.ui = new UIController(this.state);

    this.input = new InputController(canvas, {
      onThrottleChange: (active) => {
        this.state.setInputActive(active);
      },
      onTogglePause: () => {
        this.state.togglePause();
      },
      onConfirm: () => {
        if (this.state.mode === GAME_STATES.TITLE || this.state.mode === GAME_STATES.PAUSED) {
          this.state.setMode(GAME_STATES.PLAYING);
        }
      },
      onOpenLevels: () => {
        this.state.setMode(GAME_STATES.LEVEL_SELECT);
      },
      onSelectLevel: (index) => {
        this.state.setLevel(index);
      },
    });

    this.rafId = null;
    this.lastTimestamp = 0;

    this._onResize = this._onResize.bind(this);
    this._tick = this._tick.bind(this);
  }

  start() {
    this.state.subscribe((nextState) => this.ui.sync(nextState));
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
    this.renderer.render(this.state);
  }

  _update(dt) {
    if (this.state.mode === GAME_STATES.PAUSED) return;

    this.state.elapsedTime += dt;
    this.renderer.updateParticles(dt);

    // Gentle idle needle breathing only (no gameplay logic)
    const tacho = this.state.currentLevel.tachometer;
    const baseRatio = tacho.idleNeedleRatio + Math.sin(this.state.elapsedTime * 1.1) * 0.025;
    this.state.needleRatio += (baseRatio - this.state.needleRatio) * Math.min(1, dt * tacho.needleDamping);
  }

  _tick(timestamp) {
    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDelta, 0), LOOP_CONFIG.maxDeltaSeconds);

    this._update(dt);
    this.renderer.render(this.state);

    this.rafId = requestAnimationFrame(this._tick);
  }
}
