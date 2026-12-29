/**
 * Application entry point for G1521 - Bonsai Tachometer.
 */

import { BonsaiTachometerApp } from './game.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Canvas element #game-canvas not found.');
  }
  const app = new BonsaiTachometerApp(canvas);
  app.start();
  window.__BONSAI_TACHOMETER__ = app;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
