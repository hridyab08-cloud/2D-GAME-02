/**
 * Core game engine and fixed-timestep animation loop.
 * Coordinates canopy-pruning tachometer controls, shaft-speed trim,
 * coupled flywheel physics, redline warnings, and real-time HUD telemetry.
 */

import { GAME_STATES, LOOP_CONFIG } from './config.js';
import { GameState } from './state.js';
import { InputController } from './input.js';
import { BonsaiRenderer } from './renderer.js';
import { MachinerySystem } from './machinery.js';
import { UIController } from './ui.js';
import { AudioSystem } from './audio.js';

export class BonsaiTachometerApp {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = new GameState();
    this.renderer = new BonsaiRenderer(canvas);
    this.machinery = new MachinerySystem(this.state.currentLevel);
    this.audio = new AudioSystem();
    this.ui = new UIController(this.state, {
      onShaftAdjust: (delta) => {
        if (this.state.mode !== GAME_STATES.PLAYING) return;
        this.audio.unlock();
        const res = this.machinery.adjustShaftTrim(delta);
        if (res.allowed) this.audio.playControl();
        else this.audio.playWarning('redline');
        this._pushTelemetry();
      },
      onPruneChange: (active) => {
        if (this.state.mode !== GAME_STATES.PLAYING) return;
        this.audio.unlock();
        const allowed = this.machinery.setPruneActive(active);
        if (active && allowed) this.audio.playPrune();
        if (active && !allowed) this.audio.playWarning('redline');
        this.state.setPruneActive(allowed ? active : false);
        this._pushTelemetry();
      },
      onToggleMute: () => {
        this.audio.unlock();
        return this.audio.toggleMute();
      },
      onVolumeChange: (val) => {
        this.audio.unlock();
        this.audio.setVolume(val);
      },
      onButtonClick: () => {
        this.audio.unlock();
        this.audio.playButton();
      },
    });

    this.input = new InputController(canvas, {
      onThrottleChange: (active) => {
        this.state.setInputActive(active);
      },
      onPruneChange: (active) => {
        if (this.state.mode !== GAME_STATES.PLAYING) return;
        const allowed = this.machinery.setPruneActive(active);
        this.state.setPruneActive(allowed ? active : false);
        this._pushTelemetry();
      },
      onShaftAdjust: (delta) => {
        if (this.state.mode !== GAME_STATES.PLAYING) return;
        this.machinery.adjustShaftTrim(delta);
        this._pushTelemetry();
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
        if (!this.state.isLevelUnlocked(index)) return;
        this.state.setLevel(index);
        this.state.resetSession();
        this.machinery.applyLevel(this.state.currentLevel);
      },
    });

    this.input.setCoordinateMapper((cx, cy) => this.renderer.screenToLogical(cx, cy));

    this.rafId = null;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.hudSyncTimer = 0;

    this._onResize = this._onResize.bind(this);
    this._tick = this._tick.bind(this);
  }

  start() {
    this.state.subscribe((nextState) => {
      if (nextState.mode === GAME_STATES.MENU || nextState.elapsedTime === 0) {
        this.machinery.applyLevel(nextState.currentLevel);
      }
      this.ui.sync(nextState);
    });
    this.input.attach();
    window.addEventListener('resize', this._onResize);

    this._onResize();
    this._pushTelemetry();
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
      pruneActive: this.state.mode === GAME_STATES.PLAYING && this.state.pruneActive,
      time: this.state.elapsedTime,
      pointerLogical: {
        x: this.input.pointer.logicalX,
        y: this.input.pointer.logicalY,
      },
    });
    this.state.needleRatio = this.machinery.tachometer.ratio;

    // Win/Lose condition evaluation during active play
    if (this.state.mode === GAME_STATES.PLAYING) {
      const telemetry = this.machinery.getTelemetry();
      if (telemetry.warningLevel === 'caution' || telemetry.warningLevel === 'redline') {
        this.audio.playWarning(telemetry.warningLevel);
      }
      if (telemetry.feedbackType === 'success') {
        this.audio.playExactMatch();
      }
      if (telemetry.overheated) {
        this.audio.playFailure();
        this.state.setPruneActive(false);
        this.state.setInputActive(false);
        this.state.setOutcomeReason('Redline exceeded — flywheel overheated.');
        this.state.setMode(GAME_STATES.LOST);
      } else if (telemetry.objectiveComplete && telemetry.flywheelSafe) {
        this.audio.playVictory();
        this.state.setPruneActive(false);
        this.state.setInputActive(false);
        const isFinal = !this.state.hasNextLevel();
        this.state.setOutcomeReason(
          isFinal
            ? 'Grand Master of the Bonsai Terrace! All 5 terraces conquered.'
            : 'Objective complete with flywheel below redline.'
        );
        this.state.markLevelComplete(this.state.levelIndex);
        this.state.setMode(GAME_STATES.WON);
      } else if (
        telemetry.remainingMoves === 0 &&
        !this.state.pruneActive &&
        !telemetry.objectiveComplete
      ) {
        this.audio.playFailure();
        this.state.setPruneActive(false);
        this.state.setInputActive(false);
        this.state.setOutcomeReason('Move budget exhausted before completing objective.');
        this.state.setMode(GAME_STATES.LOST);
      }
    }
  }

  _pushTelemetry() {
    const mech = this.machinery.getTelemetry();
    Object.assign(this.state.telemetry, mech);
    this.ui.updateTelemetry(this.state.telemetry);
  }

  _samplePerformance(rawDelta) {
    this.frameCount += 1;
    this.fpsTimer += rawDelta;
    this.hudSyncTimer += rawDelta;

    if (this.fpsTimer >= 0.5) {
      this.state.telemetry.fps = Math.round(this.frameCount / this.fpsTimer);
      this.state.telemetry.frameMs = (this.fpsTimer / this.frameCount) * 1000;
      this.frameCount = 0;
      this.fpsTimer = 0;
    }

    if (this.hudSyncTimer >= 0.08) {
      this._pushTelemetry();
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
