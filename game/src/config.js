// Sky Harbor Run — shared tuning constants.
// One place for the numbers every other module reads: world size, flight
// envelope, scoring and the fixed timestep the simulation advances by.

export const STEP = 1 / 60;

export const WORLD = {
  length: 7200,          // metres from harbour start to the runway threshold
  halfWidth: 420,        // flyable corridor half width
  ceiling: 620,          // soft ceiling in metres
  groundBase: 0,
};

export const PLANE = {
  startZ: 0,
  startAlt: 150,
  startSpeed: 38,        // m/s when the run begins, already airborne
  minSpeed: 16,
  maxSpeed: 88,
  throttleAccel: 14,     // m/s gained per second at full throttle change
  drag: 0.12,
  pitchRate: 1.15,       // rad/s of pitch authority
  rollRate: 1.9,         // rad/s of roll authority
  turnRate: 0.55,        // heading change per radian of bank, per second
  liftLossPerBank: 0.55, // banking bleeds climb, so turns cost altitude
  stallSpeed: 21,        // below this the nose drops on its own
  radius: 14,            // ring capture tolerance uses this plus ring radius
};

export const RING = {
  count: 9,
  radius: 26,
  firstZ: 700,
  spacing: 620,
  score: 250,
  perfectScore: 400,
  perfectDist: 8,
};

export const RUNWAY = {
  zStart: 6600,
  zEnd: 7200,
  halfWidth: 34,
  landingMaxSpeed: 34,
  landingMaxSink: 7.5,
  landingScore: 600,
};

export const FUEL = {
  start: 100,
  burnBase: 0.55,        // per second at cruise throttle
  burnThrottle: 1.15,    // extra burn scaled by throttle
};

export const SCORE = {
  distancePerPoint: 0.02,
};

export const SKY = {
  top: '#2e6fb7',
  mid: '#7db6e8',
  horizon: '#dceefb',
  sunX: 0.78,
  sunY: 0.16,
};
