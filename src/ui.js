/**
 * Lightweight DOM UI controller synchronized with GameState.
 * Displays real-time tachometer, flywheel, shaft-speed, heat, and warning HUD updates.
 */

import { GAME_STATES } from './config.js';
import { LEVELS } from './levels.js';

export class UIController {
  constructor(state, actions = {}) {
    this.state = state;
    this.actions = actions;

    this.hudLevel = document.getElementById('hud-level');
    this.hudMoves = document.getElementById('hud-moves');
    this.hudGoal = document.getElementById('hud-goal');
    this.hudTarget = document.getElementById('hud-target');
    this.wonReason = document.getElementById('won-reason');
    this.lostReason = document.getElementById('lost-reason');
    this.btnWonNext = document.getElementById('btn-won-next');
    this.hudFeedback = document.getElementById('hud-feedback');
    this.hudRpm = document.getElementById('hud-rpm');
    this.hudFlywheel = document.getElementById('hud-flywheel');
    this.hudShaft = document.getElementById('hud-shaft');
    this.hudHeat = document.getElementById('hud-heat');
    this.hudWarning = document.getElementById('hud-warning');
    this.hudKnots = document.getElementById('hud-knots');
    this.hudFps = document.getElementById('hud-fps');
    this.hudState = document.getElementById('hud-state');
    this.hudBottom = document.getElementById('hud-bottom');

    this.btnShaftDown = document.getElementById('btn-shaft-down');
    this.btnShaftUp = document.getElementById('btn-shaft-up');
    this.btnPrune = document.getElementById('btn-prune');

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
        if (!this.state.isLevelUnlocked(index)) return;
        this.state.setLevel(index);
        this.state.resetSession();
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
    document.getElementById('btn-won-next')?.addEventListener('click', () => {
      this.state.nextLevel();
      this.state.setMode(GAME_STATES.PLAYING);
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

    // Audio mute & volume controls
    const muteBtn = document.getElementById('btn-mute');
    if (muteBtn) {
      muteBtn.style.pointerEvents = 'auto';
      muteBtn.addEventListener('click', () => {
        const isMuted = this.actions.onToggleMute?.();
        muteBtn.textContent = isMuted ? 'Muted' : 'SFX On';
      });
    }
    const volInput = document.getElementById('input-volume');
    if (volInput) {
      volInput.addEventListener('input', (e) => {
        this.actions.onVolumeChange?.(e.target.value);
      });
    }

    // Interactive shaft-speed trim and canopy pruning controls
    document.getElementById('btn-shaft-down')?.addEventListener('click', () => {
      this.actions.onShaftAdjust?.(-0.05);
    });
    document.getElementById('btn-shaft-up')?.addEventListener('click', () => {
      this.actions.onShaftAdjust?.(0.05);
    });

    const pruneBtn = document.getElementById('btn-prune');
    if (pruneBtn) {
      const startPrune = () => this.actions.onPruneChange?.(true);
      const stopPrune = () => {
        if (!this.state.pruneActive) return;
        this.actions.onPruneChange?.(false);
      };
      pruneBtn.addEventListener('pointerdown', startPrune);
      window.addEventListener('pointerup', stopPrune);
      window.addEventListener('pointercancel', stopPrune);
    }
  }

  updateTelemetry(telemetry) {
    if (this.hudMoves && telemetry.maxMoves !== undefined) {
      this.hudMoves.textContent = `Moves ${telemetry.remainingMoves}/${telemetry.maxMoves}`;
      this.hudMoves.classList.toggle('pill-empty', telemetry.remainingMoves === 0);
    }
    if (this.hudGoal && telemetry.targetYield !== undefined) {
      this.hudGoal.textContent = `Goal ${telemetry.pruneYield}/${telemetry.targetYield}`;
    }
    if (this.hudTarget && telemetry.targetRpm !== undefined) {
      this.hudTarget.textContent = `Target ${telemetry.targetRpm} RPM`;
    }

    const locked = telemetry.remainingMoves === 0;
    if (this.btnShaftDown) this.btnShaftDown.disabled = locked;
    if (this.btnShaftUp) this.btnShaftUp.disabled = locked;
    if (this.btnPrune) this.btnPrune.disabled = locked;

    if (this.hudFeedback) {
      const hasMsg = Boolean(telemetry.feedbackMessage);
      this.hudFeedback.classList.toggle('hidden', !hasMsg);
      if (hasMsg) {
        this.hudFeedback.textContent = telemetry.feedbackMessage;
        this.hudFeedback.classList.toggle('is-success', telemetry.feedbackType === 'success');
        this.hudFeedback.classList.toggle('is-failure', telemetry.feedbackType === 'failure');
      }
    }

    if (this.hudRpm) this.hudRpm.textContent = `${telemetry.rpm} RPM`;
    if (this.hudFlywheel) this.hudFlywheel.textContent = `FW ${telemetry.flywheelRpm}`;
    if (this.hudShaft) this.hudShaft.textContent = `Shaft ${telemetry.shaftTrimPct}%`;
    if (this.hudHeat) this.hudHeat.textContent = `Heat ${telemetry.heatPct}%`;
    if (this.hudKnots && telemetry.knotCount !== undefined) {
      const hits = telemetry.knotCollisions ?? 0;
      const warns = telemetry.knotWarnings ?? 0;
      this.hudKnots.textContent = hits > 0 ? `Knot Hit ×${hits}` : warns > 0 ? `Knot Warn ×${warns}` : `Knots ${telemetry.knotCount}`;
      this.hudKnots.style.background =
        hits > 0
          ? 'rgba(185, 74, 62, 0.92)'
          : warns > 0
            ? 'rgba(201, 138, 59, 0.92)'
            : 'rgba(245, 239, 227, 0.84)';
      this.hudKnots.style.color = hits > 0 || warns > 0 ? '#fff' : '#221d18';
    }
    if (this.hudFps) this.hudFps.textContent = `${telemetry.fps} FPS`;

    if (this.hudWarning) {
      const level = telemetry.warningLevel.toUpperCase();
      this.hudWarning.textContent = telemetry.pruneActive ? `${level} · PRUNING` : level;
      this.hudWarning.style.background =
        telemetry.warningLevel === 'redline'
          ? 'rgba(185, 74, 62, 0.92)'
          : telemetry.warningLevel === 'caution'
            ? 'rgba(201, 138, 59, 0.92)'
            : 'rgba(245, 239, 227, 0.84)';
      this.hudWarning.style.color =
        telemetry.warningLevel === 'nominal' ? '#221d18' : '#fff';
    }
  }

  sync(state) {
    const level = state.currentLevel;
    this.hudLevel.textContent = `Level ${level.id} · ${level.name}`;
    this.hudState.textContent = state.mode.toUpperCase();

    const brief = document.getElementById('hud-brief');
    if (brief) {
      brief.textContent = level.instructions
        ? `${level.objectiveText} — ${level.instructions}`
        : `Reach the green-zone pruning goal below redline. Exact ${level.tachometer.targetRpm} RPM refunds +1 move.`;
    }

    this.overlayMenu?.classList.toggle('overlay-active', state.mode === GAME_STATES.MENU);
    this.overlayLevels?.classList.toggle('overlay-active', state.mode === GAME_STATES.LEVEL_SELECT);
    this.overlayPause?.classList.toggle('overlay-active', state.mode === GAME_STATES.PAUSED);
    this.overlayWon?.classList.toggle('overlay-active', state.mode === GAME_STATES.WON);
    this.overlayLost?.classList.toggle('overlay-active', state.mode === GAME_STATES.LOST);

    if (this.wonReason && state.lastOutcomeReason) {
      this.wonReason.textContent = state.lastOutcomeReason;
    }
    if (this.lostReason && state.lastOutcomeReason) {
      this.lostReason.textContent = state.lastOutcomeReason;
    }
    if (this.btnWonNext) {
      this.btnWonNext.classList.toggle('hidden', !state.hasNextLevel());
    }

    this.hudBottom.classList.toggle('hidden', state.mode !== GAME_STATES.PLAYING);

    this.levelButtons.forEach((btn, idx) => {
      const unlocked = state.isLevelUnlocked(idx);
      const completed = state.completedLevels.has(idx);
      btn.classList.toggle('is-active', idx === state.levelIndex);
      btn.classList.toggle('is-locked', !unlocked);
      btn.disabled = !unlocked;
      const top = btn.querySelector('.level-top span');
      if (top) {
        const lvl = LEVELS[idx];
        const status = completed ? ' · ✓ Completed' : !unlocked ? ' · 🔒 Locked' : '';
        top.textContent = `Level ${lvl.id} · ${lvl.difficulty}${status}`;
      }
    });
  }
}
