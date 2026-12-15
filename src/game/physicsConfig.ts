export const WORLD = {
  width: 600,
  height: 1000,
  field: { left: 32, right: 568, top: 80, bottom: 920 },
  goalWidth: 192,
  goalDepth: 72,
} as const;

export const PHYSICS = {
  playerRadius: 26,
  ballRadius: 10.5,

  // Density controls mass. Players are deliberately heavier than the ball,
  // so a clean disc hit transfers noticeable momentum into the football.
  playerDensity: 0.0022,
  ballDensity: 0.0042,

  playerRestitution: 0.70,
  ballRestitution: 0.76,
  wallRestitution: 0.88,
  playerFriction: 0.035,
  ballFriction: 0.006,
  wallFriction: 0.003,
  playerAirDrag: 0.014,
  ballAirDrag: 0.009,

  minimumDrag: 8,
  maximumDrag: 165,
  minimumShotSpeed: 3.2,
  maximumShotSpeed: 14.5,
  maximumBodySpeed: 19.5,

  settleSpeed: 0.13,
  settleFrames: 18,
  fixedStepMs: 1000 / 60,
  collisionSubsteps: 3,
} as const;
