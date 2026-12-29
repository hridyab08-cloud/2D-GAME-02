/**
 * Lightweight DOM UI controller synchronized with GameState.
 * Supports menu, level_select, playing, paused, won, and lost states.
 */

import { GAME_STATES } from './config.js';
import { LEVELS } from './levels.js';

export class UIController {
  constructor(state) {
    this.state = state;

    this.hudLevel = document.getElementById('hud-level');
    this.hudRpm = document.getElementById('hud-rpm');
    this.hudFps = document.getElementById('hud-fps');
    this.hudState = document.getElementById('hud-state');
    this.hudBottom = document.getElementById('hud-bottom');

    this.overlayMenu = document.getElementById('overlay-menu');
    this.overlayLevels = document.getElementById('overlay-levels');
    this.overlayPause = document.getElementById('overlay-pause');
    this.overlayWon = document.getElementById('overlay-won');
    this.overlayLost = document.getElementById('overlay-lost');
    this.levelGrid = document.getElementById('level-grid');

    this.levelButtons = [];
    this._buildLevelGrid();
    this._bindButtons();
    this.sync(state);
  }

  _buildLevelGrid() {
    this.levelGrid.innerHTML = '';
    this.levelButtons = LEVELS.map((level, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-card';
      btn.setAttribute('role', 'listitem');
      btn.innerHTML = `
        <div class="level-top">
          <span>Level ${level.id} · ${level.difficulty}</span>
          <span class="level-swatch" style="background:${level.palette.accent}"></span>
        </div>
        <div class="level-name">${level.name}</div>
        <div class="level-meta">${level.description}</div>
        <div class="level-meta"><strong>${level.tachometer.maxRpm} RPM</strong> dial</div>
      `;
      btn.addEventListener('click', () => {
        this.state.setLevel(index);
        this.state.setMode(GAME_STATES.PLAYING);
      });
      this.levelGrid.appendChild(btn);
      return btn;
    });
  }

  _bindButtons() {
    document.getElementById('btn-play')?.addEventListener('click', () => {
      this.state.resetSession();
      this.state.setMode(GAME_STATES.PLAYING);
    });
    document.getElementById('btn-levels')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById('btn-back-menu')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.MENU);
    });
    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.PLAYING);
    });
    document.getElementById('btn-pause-menu')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.MENU);
    });
    document.getElementById('btn-won-replay')?.addEventListener('click', () => {
      this.state.resetSession();
      this.state.setMode(GAME_STATES.PLAYING);
    });
    document.getElementById('btn-won-menu')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.MENU);
    });
    document.getElementById('btn-lost-retry')?.addEventListener('click', () => {
      this.state.resetSession();
      this.state.setMode(GAME_STATES.PLAYING);
    });
    document.getElementById('btn-lost-menu')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.MENU);
    });
    document.getElementById('btn-open-levels')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById('btn-debug')?.addEventListener('click', () => {
      this.state.toggleDebug();
    });
    document.getElementById('btn-pause')?.addEventListener('click', () => {
      this.state.togglePause();
    });
  }

  updateTelemetry(telemetry) {
    if (this.hudRpm) {
      this.hudRpm.textContent = `${telemetry.rpm} RPM`;
    }
    if (this.hudFps) {
      this.hudFps.textContent = `${telemetry.fps} FPS`;
    }
  }

  sync(state) {
    const level = state.currentLevel;
    this.hudLevel.textContent = `Level ${level.id} · ${level.name}`;
    this.hudState.textContent = state.mode.toUpperCase();

    this.overlayMenu?.classList.toggle('overlay-active', state.mode === GAME_STATES.MENU);
    this.overlayLevels?.classList.toggle('overlay-active', state.mode === GAME_STATES.LEVEL_SELECT);
    this.overlayPause?.classList.toggle('overlay-active', state.mode === GAME_STATES.PAUSED);
    this.overlayWon?.classList.toggle('overlay-active', state.mode === GAME_STATES.WON);
    this.overlayLost?.classList.toggle('overlay-active', state.mode === GAME_STATES.LOST);

    this.hudBottom.classList.toggle('hidden', state.mode !== GAME_STATES.PLAYING);

    this.levelButtons.forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === state.levelIndex);
    });
  }
}
