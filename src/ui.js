/**
 * Lightweight DOM UI controller synchronized with GameState.
 */

import { GAME_STATES } from './config.js';
import { LEVELS } from './levels.js';

export class UIController {
  constructor(state) {
    this.state = state;

    this.hudLevel = document.getElementById('hud-level');
    this.hudState = document.getElementById('hud-state');
    this.hudBottom = document.getElementById('hud-bottom');

    this.overlayTitle = document.getElementById('overlay-title');
    this.overlayLevels = document.getElementById('overlay-levels');
    this.overlayPause = document.getElementById('overlay-pause');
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
    document.getElementById('btn-levels')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById('btn-preview')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.PLAYING);
    });
    document.getElementById('btn-back-title')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.TITLE);
    });
    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.PLAYING);
    });
    document.getElementById('btn-pause-title')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.TITLE);
    });
    document.getElementById('btn-open-levels')?.addEventListener('click', () => {
      this.state.setMode(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById('btn-pause')?.addEventListener('click', () => {
      this.state.togglePause();
    });
  }

  sync(state) {
    const level = state.currentLevel;
    this.hudLevel.textContent = `Level ${level.id} · ${level.name}`;
    this.hudState.textContent = state.mode;

    this.overlayTitle.classList.toggle('overlay-active', state.mode === GAME_STATES.TITLE);
    this.overlayLevels.classList.toggle('overlay-active', state.mode === GAME_STATES.LEVEL_SELECT);
    this.overlayPause.classList.toggle('overlay-active', state.mode === GAME_STATES.PAUSED);

    this.hudBottom.classList.toggle('hidden', state.mode !== GAME_STATES.PLAYING);

    this.levelButtons.forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === state.levelIndex);
    });
  }
}
