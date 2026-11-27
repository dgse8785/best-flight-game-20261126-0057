// The world of Sky Harbor Run: a coastal valley the player flies down,
// ring gates hung over it, and a runway on the harbour flat at the end.
// This module owns the terrain shape, the ring layout and the flight
// simulation itself; rendering and input live elsewhere.

import { FUEL, PLANE, RING, RUNWAY, SCORE, WORLD } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_RING_PERFECT = 2;
export const EVENT_LANDED = 4;
export const EVENT_CRASHED = 8;
export const EVENT_FINISHED = 16;

/** Smooth deterministic hill height at a point, in metres. */
export function terrainHeight(x, z) {
  const valley = Math.max(0, (Math.abs(x) - 120) / 300);
  const hills = Math.sin(z * 0.004 + x * 0.002) * 14
    + Math.sin(z * 0.0013 - x * 0.0035) * 22
    + Math.sin((z + x) * 0.0007) * 10;
  let h = valley * valley * 150 + Math.max(0, hills) * (0.25 + valley);
  // The harbour flat near the runway is levelled to sea level.
  const flat = smoothstep(RUNWAY.zStart - 700, RUNWAY.zStart - 100, z);
  h *= 1 - flat;
  // The start stretch is a gentle coastal plain.
  h *= smoothstep(-50, 500, z) * 0.7 + 0.3;
  return h;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Water level on either side of the coast, and the river line. */
export function riverX(z) {
  return Math.sin(z * 0.0016) * 90 - 40;
}

function buildRings() {
  const rings = [];
  for (let i = 0; i < RING.count; i += 1) {
    const z = RING.firstZ + i * RING.spacing;
    const x = Math.sin(i * 1.7) * 150 + Math.sin(i * 0.6) * 60;
    const alt = 120 + Math.sin(i * 2.3) * 55 + (i % 3) * 22;
    rings.push({ index: i, x, z, alt, radius: RING.radius, passed: false, hit: false });
  }
  return rings;
}

export function createWorld() {
  const state = {
    plane: null,
    rings: [],
    score: 0,
    ringsHit: 0,
    time: 0,
    message: '',
    messageTime: 0,
    over: false,
    landed: false,
    crashReason: '',
  };

  function reset() {
    state.plane = {
      x: 0,
      z: PLANE.startZ,
      alt: PLANE.startAlt,
      speed: PLANE.startSpeed,
      throttle: 0.55,
      pitch: 0,
      roll: 0,
      heading: 0, // degrees, 0 = straight down the valley
      sink: 0,
      fuel: FUEL.start,
    };
    state.rings = buildRings();
    state.score = 0;
    state.ringsHit = 0;
    state.time = 0;
    state.message = '';
    state.messageTime = 0;
    state.over = false;
    state.landed = false;
    state.crashReason = '';
  }

  function crash(reason) {
    state.over = true;
    state.crashReason = reason;
    return EVENT_CRASHED | EVENT_FINISHED;
  }

  /** Advance the flight by dt seconds under the given control axes. */
  function step(dt, axes) {
    if (state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    const p = state.plane;
    state.time += dt;
    if (state.messageTime > 0) state.messageTime -= dt;

    p.throttle = clamp(p.throttle + axes.throttleDelta * dt * 0.55, 0, 1);
    p.pitch = approach(p.pitch, axes.pitch * 0.5, PLANE.pitchRate * dt);
    p.roll = approach(p.roll, axes.roll * 0.85, PLANE.rollRate * dt);

    // Heading follows bank; banking also bleeds lift.
    p.heading += Math.sin(p.roll) * PLANE.turnRate * 57.3 * dt;
    p.heading = ((p.heading % 360) + 360) % 360;
    const headingRad = (p.heading * Math.PI) / 180;

    // Speed: throttle pushes, drag and climbing pull back.
    const climbPush = Math.sin(p.pitch) * 9.5;
    p.speed += (p.throttle * PLANE.throttleAccel - PLANE.drag * p.speed * 0.22 - climbPush * 0.55) * dt;
    // Stall: too slow and the nose drops whether the pilot likes it or not.
    let effectivePitch = p.pitch;
    if (p.speed < PLANE.stallSpeed) {
      effectivePitch -= (PLANE.stallSpeed - p.speed) * 0.03;
    }
    p.speed = clamp(p.speed, PLANE.minSpeed * 0.6, PLANE.maxSpeed);

    const climb = Math.sin(effectivePitch) * p.speed * 0.62
      - Math.abs(Math.sin(p.roll)) * PLANE.liftLossPerBank * 6
      - 1.1;
    p.sink = -climb;
    p.alt += climb * dt;
    if (p.alt > WORLD.ceiling) p.alt = WORLD.ceiling;

    const forward = Math.cos(headingRad) * p.speed;
    const lateral = Math.sin(headingRad) * p.speed;
    p.z += forward * dt;
    p.x += lateral * dt;
    p.x = clamp(p.x, -WORLD.halfWidth, WORLD.halfWidth);

    p.fuel = Math.max(0, p.fuel - (FUEL.burnBase + p.throttle * FUEL.burnThrottle) * dt);
    if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.8);

    state.score += forward * dt * SCORE.distancePerPoint;

    // Rings: crossing a ring's plane scores by how central the pass was.
    for (const ring of state.rings) {
      if (ring.passed || p.z < ring.z) continue;
      ring.passed = true;
      const dist = Math.hypot(p.x - ring.x, p.alt - ring.alt);
      if (dist <= ring.radius) {
        ring.hit = true;
        state.ringsHit += 1;
        const perfect = dist <= RING.perfectDist + PLANE.radius * 0.4;
        state.score += perfect ? RING.perfectScore : RING.score;
        state.message = perfect ? 'Perfect ring! +400' : 'Ring! +250';
        state.messageTime = 1.6;
        events |= perfect ? EVENT_RING_PERFECT : EVENT_RING;
      } else {
        state.message = 'Ring missed';
        state.messageTime = 1.1;
      }
    }

    const ground = terrainHeight(p.x, p.z);
    const onRunway = p.z >= RUNWAY.zStart && Math.abs(p.x) <= RUNWAY.halfWidth;
    if (p.alt <= ground + 2 || (onRunway && p.alt <= 2.5)) {
      if (onRunway && p.alt <= 3) {
        if (p.speed <= RUNWAY.landingMaxSpeed && p.sink <= RUNWAY.landingMaxSink) {
          state.landed = true;
          state.over = true;
          state.score += RUNWAY.landingScore;
          state.message = 'Touchdown! +600';
          return events | EVENT_LANDED | EVENT_FINISHED;
        }
        return crash(p.speed > RUNWAY.landingMaxSpeed
          ? 'Too fast on the runway — the gear folded.'
          : 'Came down too hard on the runway.');
      }
      return crash('Into the terrain. Watch the hills at the valley edges.');
    }
    if (p.z >= WORLD.length + 260) {
      return crash('Flew past the harbour and ran out of sky.');
    }
    return events;
  }

  reset();
  return { state, reset, step };
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

function approach(value, target, maxDelta) {
  if (value < target) return Math.min(target, value + maxDelta);
  return Math.max(target, value - maxDelta);
}
