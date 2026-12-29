/**
 * Centralized game state manager with simple pub/sub notifications.
 * Supports core states: menu, playing, paused, won, lost (plus level_select).
 */

import { GAME_STATES } from './config.js';
import { LEVELS, getLevelByIndex } from './levels.js';

export class GameState {
  constructor() {
    this.mode = GAME_STATES.MENU;
    this.levelIndex = 0;
    this.elapsedTime = 0;
    this.score = 0;
    this.integrity = 100;
    this.needleRatio = getLevelByIndex(0).tachometer.idleNeedleRatio;
    this.inputActive = false;
    this.showDebug = false;
    this.telemetry = {
      rpm: 0,
      zone: 'idle',
      heat: 0,
      gearHits: 0,
      particleCount: 0,
      fps: 60,
      frameMs: 16.7,
    };
    this.listeners = new Set();
  }

  get currentLevel() {
    return getLevelByIndex(this.levelIndex);
  }

  get totalLevels() {
    return LEVELS.length;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of this.listeners) {
      listener(this);
    }
  }

  setMode(nextMode) {
    if (this.mode === nextMode) return;
    this.mode = nextMode;
    this.emit();
  }

  setLevel(index) {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, index));
    this.levelIndex = clamped;
    this.needleRatio = this.currentLevel.tachometer.idleNeedleRatio;
    this.integrity = 100;
    this.emit();
  }

  resetSession() {
    this.score = 0;
    this.integrity = 100;
    this.elapsedTime = 0;
    this.needleRatio = this.currentLevel.tachometer.idleNeedleRatio;
    this.emit();
  }

  togglePause() {
    if (this.mode === GAME_STATES.PLAYING) {
      this.setMode(GAME_STATES.PAUSED);
    } else if (this.mode === GAME_STATES.PAUSED) {
      this.setMode(GAME_STATES.PLAYING);
    }
  }

  toggleDebug() {
    this.showDebug = !this.showDebug;
    this.emit();
  }

  setInputActive(active) {
    this.inputActive = active;
  }
}
