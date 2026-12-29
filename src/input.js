/**
 * Unified input handler supporting keyboard, mouse/pointer, and touch.
 * Emits clean action callbacks without coupling to gameplay rules.
 */

export class InputController {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.isThrottleHeld = false;
    this.pointer = { x: 0, y: 0, isDown: false };

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);

    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
  }

  _emitThrottle(active) {
    if (this.isThrottleHeld === active) return;
    this.isThrottleHeld = active;
    this.callbacks.onThrottleChange?.(active);
  }

  _onKeyDown(event) {
    const key = event.key;

    if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
      event.preventDefault();
      this._emitThrottle(true);
      return;
    }

    if (event.repeat) return;

    if (key === 'Escape' || key === 'p' || key === 'P') {
      this.callbacks.onTogglePause?.();
    } else if (key === 'Enter') {
      this.callbacks.onConfirm?.();
    } else if (key === 'l' || key === 'L') {
      this.callbacks.onOpenLevels?.();
    } else if (key >= '1' && key <= '5') {
      this.callbacks.onSelectLevel?.(Number(key) - 1);
    }
  }

  _onKeyUp(event) {
    const key = event.key;
    if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
      this._emitThrottle(false);
    }
  }

  _onPointerDown(event) {
    this.pointer.isDown = true;
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    this._emitThrottle(true);
  }

  _onPointerMove(event) {
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
  }

  _onPointerUp() {
    this.pointer.isDown = false;
    this._emitThrottle(false);
  }

  _onBlur() {
    this.pointer.isDown = false;
    this._emitThrottle(false);
  }
}
