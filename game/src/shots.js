// Deterministic screenshot scenes behind ?shot=start|ring|approach|end.
// Each scene poses the real flight model at a real moment of a run — the
// title over the valley, a banked pass at a golden ring, a lined-up
// runway approach, and the touchdown panel — so a screenshot is exactly
// what a player sees, and the same scene always renders the same frame.

import { RING, RUNWAY } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  const p = s.plane;

  if (name === 'ring') {
    const ring = s.rings[2];
    p.z = ring.z - 150;
    p.x = ring.x - 26;
    p.alt = ring.alt + 7;
    p.speed = 52;
    p.throttle = 0.72;
    p.roll = -0.38;
    p.pitch = 0.03;
    p.heading = 358;
    p.fuel = 78;
    s.rings[0].passed = true; s.rings[0].hit = true;
    s.rings[1].passed = true; s.rings[1].hit = true;
    s.ringsHit = 2;
    s.score = 842;
    s.message = '';
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'approach') {
    p.z = RUNWAY.zStart - 620;
    p.x = 9;
    p.alt = 66;
    p.speed = 30;
    p.throttle = 0.34;
    p.roll = 0.05;
    p.pitch = -0.1;
    p.heading = 1;
    p.fuel = 41;
    for (let i = 0; i < 6; i += 1) { s.rings[i].passed = true; s.rings[i].hit = i !== 4; }
    s.ringsHit = 5;
    s.score = 2140;
    s.message = '';
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'end') {
    p.z = RUNWAY.zStart + 260;
    p.x = 2;
    p.alt = 17;
    p.speed = 24;
    p.pitch = -0.05;
    p.throttle = 0.12;
    p.fuel = 36;
    for (let i = 0; i < RING.count; i += 1) { s.rings[i].passed = true; s.rings[i].hit = i !== 4; }
    s.ringsHit = 8;
    s.score = 3315;
    s.landed = true;
    s.over = true;
    return { screen: SCREEN_OVER, best: 3315 };
  }

  // Default: the title scene, hovering over the first stretch of valley.
  p.z = 260;
  p.x = -18;
  p.alt = 168;
  p.speed = 44;
  p.throttle = 0.6;
  p.roll = 0.14;
  p.pitch = 0.02;
  p.fuel = 96;
  return { screen: SCREEN_TITLE, best: 0 };
}
