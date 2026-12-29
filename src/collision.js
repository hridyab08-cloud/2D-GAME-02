/**
 * Reusable 2D collision detection utilities.
 * Pure functions with zero allocations for hot-path game loop usage.
 */

export function rectIntersects(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function pointInRect(px, py, rect) {
  return (
    px >= rect.x &&
    px <= rect.x + rect.w &&
    py >= rect.y &&
    py <= rect.y + rect.h
  );
}

export function pointInCircle(px, py, circle) {
  const dx = px - circle.x;
  const dy = py - circle.y;
  return dx * dx + dy * dy <= circle.r * circle.r;
}

export function circleIntersects(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const sumR = a.r + b.r;
  return dx * dx + dy * dy <= sumR * sumR;
}

export function circleIntersectsRect(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return dx * dx + dy * dy <= circle.r * circle.r;
}

/**
 * Checks whether a normalized needle ratio [0..1] sits inside a zone [min, max].
 */
export function needleInZone(ratio, zone) {
  return ratio >= zone[0] && ratio <= zone[1];
}

/**
 * Returns the active zone key ('idle' | 'green' | 'amber' | 'red') for a tachometer spec.
 */
export function classifyNeedleZone(ratio, tachometer) {
  if (needleInZone(ratio, tachometer.redZone)) return 'red';
  if (needleInZone(ratio, tachometer.amberZone)) return 'amber';
  if (needleInZone(ratio, tachometer.greenZone)) return 'green';
  return 'idle';
}
