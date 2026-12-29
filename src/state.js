/**
 * Centralized game state manager with simple pub/sub notifications.
 */

import { GAME_STATES } from './config.js';
import { LEVELS, getLevelByIndex } from './levels.js';

export class GameState {
  constructor() {
    this.mode = GAME_STATES.TITLE;
    this.levelIndex = 0;
    this.elapsedTime = 0;
    this.score = 0;
    this.streak = 0;
    this.needleRatio = getLevelByIndex(0).tachometer.idleNeedleRatio;
    this.inputActive = false;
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
    if (this.levelIndex === clamped) {
      this.emit();
      return;
    }
    this.levelIndex = clamped;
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

  setInputActive(active) {
    if (this.inputActive === active) return;
    this.inputActive = active;
  }
}
