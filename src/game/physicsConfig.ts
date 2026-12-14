export const WORLD = {
  width: 600,
  height: 1000,
  field: { left: 32, right: 568, top: 32, bottom: 968 },
  goalWidth: 160,
  goalDepth: 72,
} as const;

export const PHYSICS = {
  playerRadius: 26,
  ballRadius: 10.5,

  // Density controls mass. Players are deliberately heavier than the ball,
  // so a clean disc hit transfers noticeable momentum into the football.
  playerDensity: 0.0022,
  ballDensity: 0.0031,

  playerRestitution: 0.72,
  ballRestitution: 0.68,
  wallRestitution: 0.66,
  playerFriction: 0.045,
  ballFriction: 0.025,
  wallFriction: 0.08,
  playerAirDrag: 0.014,
  ballAirDrag: 0.012,

  minimumDrag: 8,
  maximumDrag: 165,
  minimumShotSpeed: 3.2,
  maximumShotSpeed: 14.5,
  maximumBodySpeed: 17.5,

  settleSpeed: 0.13,
  settleFrames: 18,
  fixedStepMs: 1000 / 60,
} as const;
