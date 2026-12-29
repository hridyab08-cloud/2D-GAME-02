/**
 * Global constants and theme configuration for G1521 - Bonsai Tachometer.
 */

export const GAME_STATES = Object.freeze({
  TITLE: 'TITLE',
  LEVEL_SELECT: 'LEVEL_SELECT',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
});

export const LOOP_CONFIG = Object.freeze({
  maxDeltaSeconds: 0.05,
  fixedTimeStep: 1 / 60,
});

export const DIAL_CONFIG = Object.freeze({
  startAngle: Math.PI * 0.78, // ~140 deg
  endAngle: Math.PI * 2.22,   // ~400 deg
  majorTicks: 9,
  minorTicksPerMajor: 4,
});

export const THEME = Object.freeze({
  washi: '#f5efe3',
  cedarDark: '#2c2018',
  cedarMid: '#5a3f2d',
  cedarLight: '#7b5840',
  stone: '#7d7a72',
  stoneDark: '#56534d',
  cinnabar: '#b94a3e',
  amber: '#c98a3b',
  moss: '#4d6b4a',
  ink: '#221d18',
});
