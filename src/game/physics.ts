import { Bodies, Body, Composite, Engine, Events } from 'matter-js';
import { PHYSICS, WORLD } from './physicsConfig';

export type Team = 'blue' | 'red';
export type PlayerDisc = { body: Body; team: Team; index: number; visualAngle: number; previousVisualAngle: number; impactPulse: number; goalParked: boolean };
export type BotShot = { player: PlayerDisc; dx: number; dy: number; speed: number };

export interface PoolWorld {
  engine: Engine;
  players: PlayerDisc[];
  ball: Body;
  ballVisualAngle: number;
  previousBallVisualAngle: number;
  ballImpactPulse: number;
  quietFrames: number;
}

const BLUE_FORMATION = [
  [300, 160], [100, 300], [240, 300], [360, 300], [500, 300],
] as const;
const RED_FORMATION = [
  [100, 700], [240, 700], [360, 700], [500, 700], [300, 850],
] as const;

const GOAL_LEFT = WORLD.width / 2 - WORLD.goalWidth / 2;
const GOAL_RIGHT = WORLD.width / 2 + WORLD.goalWidth / 2;

function addWall(engine: Engine, x: number, y: number, width: number, height: number, label: string) {
  const wall = Bodies.rectangle(x, y, width, height, {
    isStatic: true,
    label,
    restitution: PHYSICS.wallRestitution,
    friction: PHYSICS.wallFriction,
    frictionStatic: 0.035,
    slop: 0.025,
    chamfer: { radius: Math.max(1, Math.min(4, width * 0.2, height * 0.2)) },
  });
  Composite.add(engine.world, wall);
  return wall;
}


function createBoundaries(engine: Engine) {
  const { left, right, top, bottom } = WORLD.field;

  // Side rails.
  addWall(engine, left - 8, WORLD.height / 2, 16, WORLD.height + 100, 'side-wall-left');
  addWall(engine, right + 8, WORLD.height / 2, 16, WORLD.height + 100, 'side-wall-right');

  // End lines are split around the goal mouth, leaving a real opening.
  const leftSegmentWidth = GOAL_LEFT - left;
  const rightSegmentWidth = right - GOAL_RIGHT;
  addWall(engine, left + leftSegmentWidth / 2, top - 8, leftSegmentWidth, 16, 'top-wall-left');
  addWall(engine, GOAL_RIGHT + rightSegmentWidth / 2, top - 8, rightSegmentWidth, 16, 'top-wall-right');
  addWall(engine, left + leftSegmentWidth / 2, bottom + 8, leftSegmentWidth, 16, 'bottom-wall-left');
  addWall(engine, GOAL_RIGHT + rightSegmentWidth / 2, bottom + 8, rightSegmentWidth, 16, 'bottom-wall-right');

  // Goal tunnels. Their side rails and back stop contain the ball after it
  // passes through the goal mouth; the goal is detected before the back stop.
  const depth = WORLD.goalDepth;
  addWall(engine, GOAL_LEFT, top - depth / 2, 12, depth + 16, 'top-goal-left-rail');
  addWall(engine, GOAL_RIGHT, top - depth / 2, 12, depth + 16, 'top-goal-right-rail');
  addWall(engine, WORLD.width / 2, top - depth, WORLD.goalWidth, 12, 'top-goal-back');

  addWall(engine, GOAL_LEFT, bottom + depth / 2, 12, depth + 16, 'bottom-goal-left-rail');
  addWall(engine, GOAL_RIGHT, bottom + depth / 2, 12, depth + 16, 'bottom-goal-right-rail');
  addWall(engine, WORLD.width / 2, bottom + depth, WORLD.goalWidth, 12, 'bottom-goal-back');
}

function makePlayer(x: number, y: number, team: Team, index: number): PlayerDisc {
  const body = Bodies.circle(x, y, PHYSICS.playerRadius, {
    label: team,
    density: PHYSICS.playerDensity,
    restitution: PHYSICS.playerRestitution,
    friction: PHYSICS.playerFriction,
    frictionStatic: 0.08,
    frictionAir: PHYSICS.playerAirDrag,
    slop: 0.015,
    collisionFilter: { category: 0x0002, mask: 0xFFFFFFFF, group: 0 },
  });
  Body.setInertia(body, Infinity); // These are sliding pucks, not rolling wheels.
  return { body, team, index, visualAngle: 0, previousVisualAngle: 0, impactPulse: 0, goalParked: false };
}

export function createPoolWorld(): PoolWorld {
  const engine = Engine.create({ enableSleeping: false });
  engine.gravity.x = 0;
  engine.gravity.y = 0;
  engine.gravity.scale = 0;
  engine.positionIterations = 14;
  engine.velocityIterations = 12;
  engine.constraintIterations = 4;
  engine.timing.timeScale = 1;

  createBoundaries(engine);

  const players: PlayerDisc[] = [];
  BLUE_FORMATION.forEach(([x, y], index) => players.push(makePlayer(x, y, 'blue', index)));
  RED_FORMATION.forEach(([x, y], index) => players.push(makePlayer(x, y, 'red', index)));
  Composite.add(engine.world, players.map((player) => player.body));

  const ball = Bodies.circle(WORLD.width / 2, WORLD.height / 2, PHYSICS.ballRadius, {
    label: 'ball',
    density: PHYSICS.ballDensity,
    restitution: PHYSICS.ballRestitution,
    friction: PHYSICS.ballFriction,
    frictionStatic: 0.035,
    frictionAir: PHYSICS.ballAirDrag,
    slop: 0.01,
    collisionFilter: { category: 0x0004, mask: 0xFFFFFFFF, group: 0 },
  });
  Body.setInertia(ball, Infinity); // Keep the football's artwork upright while it slides.
  Composite.add(engine.world, ball);

  const world: PoolWorld = {
    engine,
    players,
    ball,
    ballVisualAngle: 0,
    previousBallVisualAngle: 0,
    ballImpactPulse: 0,
    quietFrames: 0,
  };

  // Contact flashes are visual-only: the Matter.js impulse remains untouched.
  Events.on(engine, 'collisionStart', (event) => {
    for (const pair of event.pairs) {
      const a = pair.bodyA;
      const b = pair.bodyB;
      const depth = pair.collision.depth;
      const pulse = Math.min(1, 0.28 + depth / 18);
      if (a === ball || b === ball) world.ballImpactPulse = Math.max(world.ballImpactPulse, pulse);
      for (const player of players) {
        if (player.body === a || player.body === b) {
          player.impactPulse = Math.max(player.impactPulse, pulse);
        }
      }
    }
  });

  return world;
}

function allDynamicBodies(world: PoolWorld): Body[] {
  return [...world.players.map((player) => player.body), world.ball];
}

export function stepPoolWorld(world: PoolWorld, deltaMs: number) {
  // Small physics substeps reduce tunnelling through thin rails at high speed.
  const substeps = PHYSICS.collisionSubsteps;
  const substepMs = deltaMs / substeps;
  for (let step = 0; step < substeps; step += 1) {
    Engine.update(world.engine, substepMs);

    // Once a puck fully crosses into the net tunnel, park it until the next
    // opponent turn. A sensor keeps it visible without trapping the football.
    for (const player of world.players) {
      if (player.goalParked) continue;
      const { x, y } = player.body.position;
      const inGoalMouth = x > GOAL_LEFT + PHYSICS.playerRadius * 0.55
        && x < GOAL_RIGHT - PHYSICS.playerRadius * 0.55;
      const inNetTunnel = inGoalMouth
        && (y < WORLD.field.top - PHYSICS.playerRadius * 0.2
          || y > WORLD.field.bottom + PHYSICS.playerRadius * 0.2);
      if (inNetTunnel) {
        Body.setVelocity(player.body, { x: 0, y: 0 });
        Body.setAngularVelocity(player.body, 0);
        Body.setStatic(player.body, true);
        player.body.isSensor = true;
        player.goalParked = true;
        player.impactPulse = 1;
      }
    }
  }

  // A safety cap prevents tunnelling and extreme collision energy after
  // unusually strong hits, while leaving ordinary shots untouched.
  for (const body of allDynamicBodies(world)) {
    const speed = Math.hypot(body.velocity.x, body.velocity.y);
    if (speed > PHYSICS.maximumBodySpeed) {
      const scale = PHYSICS.maximumBodySpeed / speed;
      Body.setVelocity(body, { x: body.velocity.x * scale, y: body.velocity.y * scale });
    }
  }

  // Cosmetic spin follows translational speed. It is deliberately separate
  // from Matter.js angular velocity so puck collisions and sliding stay exact.
  const frameScale = deltaMs / (1000 / 60);
  for (const player of world.players) {
    const speed = Math.hypot(player.body.velocity.x, player.body.velocity.y);
    const spinPerFrame = Math.min(0.58, speed * 0.036);
    player.previousVisualAngle = player.visualAngle;
    player.visualAngle += spinPerFrame * frameScale;
    player.impactPulse *= Math.pow(0.78, frameScale);
  }

  const ballSpeed = Math.hypot(world.ball.velocity.x, world.ball.velocity.y);
  const ballSpinPerFrame = Math.min(0.82, ballSpeed * 0.052);
  world.previousBallVisualAngle = world.ballVisualAngle;
  world.ballVisualAngle += ballSpinPerFrame * frameScale;
  world.ballImpactPulse *= Math.pow(0.76, frameScale);
}

export function isPoolWorldSettled(world: PoolWorld): boolean {
  const settled = allDynamicBodies(world).every((body) =>
    Math.hypot(body.velocity.x, body.velocity.y) <= PHYSICS.settleSpeed
      && Math.abs(body.angularVelocity) <= 0.002
  );

  world.quietFrames = settled ? world.quietFrames + 1 : 0;
  if (world.quietFrames < PHYSICS.settleFrames) return false;

  // Remove tiny residual velocities so turns never get stuck on physics dust.
  for (const body of allDynamicBodies(world)) {
    Body.setVelocity(body, { x: 0, y: 0 });
    Body.setAngularVelocity(body, 0);
  }
  return true;
}

export function resetBallForKickoff(world: PoolWorld) {
  // Preserve the spread of every puck after a goal; only the football returns
  // to the centre for the conceding team's kickoff.
  Body.setPosition(world.ball, { x: WORLD.width / 2, y: WORLD.height / 2 });
  Body.setVelocity(world.ball, { x: 0, y: 0 });
  Body.setAngularVelocity(world.ball, 0);
  world.ballVisualAngle = 0;
  world.previousBallVisualAngle = 0;
  world.ballImpactPulse = 0;
  world.quietFrames = 0;
}

export function releaseGoalPucks(world: PoolWorld, random: () => number = Math.random): number {
  const { left, right, top, bottom } = WORLD.field;
  const radius = PHYSICS.playerRadius;
  const minX = left + radius + 8;
  const maxX = right - radius - 8;
  const minY = top + radius + 8;
  const maxY = bottom - radius - 8;
  let released = 0;

  for (const player of world.players) {
    if (!player.goalParked) continue;

    let destination: { x: number; y: number } | null = null;

    // Pick a genuinely random pitch position, but reject occupied locations.
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const candidate = {
        x: minX + random() * (maxX - minX),
        y: minY + random() * (maxY - minY),
      };
      const overlapsPlayer = world.players.some((other) => {
        if (other === player) return false;
        return Math.hypot(
          other.body.position.x - candidate.x,
          other.body.position.y - candidate.y,
        ) < radius * 2 + 10;
      });
      const overlapsBall = Math.hypot(
        world.ball.position.x - candidate.x,
        world.ball.position.y - candidate.y,
      ) < radius + PHYSICS.ballRadius + 10;

      if (!overlapsPlayer && !overlapsBall) {
        destination = candidate;
        break;
      }
    }

    // Deterministic fallback if random attempts repeatedly hit occupied areas.
    if (!destination) {
      for (let row = 0; row < 10 && !destination; row += 1) {
        for (let col = 0; col < 6 && !destination; col += 1) {
          const candidate = {
            x: minX + (maxX - minX) * ((col + 0.5) / 6),
            y: minY + (maxY - minY) * ((row + 0.5) / 10),
          };
          const occupied = world.players.some((other) => other !== player
            && Math.hypot(other.body.position.x - candidate.x, other.body.position.y - candidate.y) < radius * 2 + 10)
            || Math.hypot(world.ball.position.x - candidate.x, world.ball.position.y - candidate.y) < radius + PHYSICS.ballRadius + 10;
          if (!occupied) destination = candidate;
        }
      }
    }

    if (!destination) continue;

    Body.setStatic(player.body, false);
    player.body.isSensor = false;
    Body.setPosition(player.body, destination);
    Body.setVelocity(player.body, { x: 0, y: 0 });
    Body.setAngle(player.body, 0);
    Body.setAngularVelocity(player.body, 0);
    player.visualAngle = 0;
    player.previousVisualAngle = 0;
    player.impactPulse = 0;
    player.goalParked = false;
    released += 1;
  }

  if (released > 0) world.quietFrames = 0;
  return released;
}

export function resetPoolWorld(world: PoolWorld) {
  world.players.forEach((player) => {
    const formation = player.team === 'blue' ? BLUE_FORMATION : RED_FORMATION;
    const [x, y] = formation[player.index];
    Body.setStatic(player.body, false);
    player.body.isSensor = false;
    player.goalParked = false;
    Body.setPosition(player.body, { x, y });
    Body.setAngle(player.body, 0);
    Body.setVelocity(player.body, { x: 0, y: 0 });
    Body.setAngularVelocity(player.body, 0);
  });

  Body.setPosition(world.ball, { x: WORLD.width / 2, y: WORLD.height / 2 });
  Body.setVelocity(world.ball, { x: 0, y: 0 });
  Body.setAngularVelocity(world.ball, 0);
  world.players.forEach((player) => { player.visualAngle = 0; player.previousVisualAngle = 0; player.impactPulse = 0; });
  world.ballVisualAngle = 0;
  world.previousBallVisualAngle = 0;
  world.ballImpactPulse = 0;
  world.quietFrames = 0;
}

export function launchPlayerInDirection(body: Body, directionX: number, directionY: number, speed: number) {
  const length = Math.hypot(directionX, directionY) || 1;
  Body.setVelocity(body, { x: (directionX / length) * speed, y: (directionY / length) * speed });
  Body.setAngularVelocity(body, 0);
}

export function shootPlayer(body: Body, dragX: number, dragY: number) {
  const dragLength = Math.hypot(dragX, dragY);
  if (dragLength < PHYSICS.minimumDrag) return 0;

  // dragX/dragY point from the release point back to the starting point;
  // launch in the opposite direction of the user's pull.
  const directionX = dragX / dragLength;
  const directionY = dragY / dragLength;
  const strength = Math.min(1, dragLength / PHYSICS.maximumDrag);
  const curvedStrength = Math.pow(strength, 1.22);
  const speed = PHYSICS.minimumShotSpeed
    + curvedStrength * (PHYSICS.maximumShotSpeed - PHYSICS.minimumShotSpeed);

  launchPlayerInDirection(body, directionX, directionY, speed);
  return strength;
}

export function getGoalScorer(world: PoolWorld): Team | null {
  const { x, y } = world.ball.position;
  const radius = PHYSICS.ballRadius;
  const insideMouth = x > GOAL_LEFT + radius * 0.8 && x < GOAL_RIGHT - radius * 0.8;
  if (!insideMouth) return null;

  // Blue attacks the bottom goal; Red attacks the top goal.
  // Award only after the whole ball has crossed the end line.
  if (y + radius < WORLD.field.top) return 'red';
  if (y - radius > WORLD.field.bottom) return 'blue';
  return null;
}

export function createBotShot(world: PoolWorld): BotShot {
  const ball = world.ball.position;
  const target = { x: WORLD.width / 2, y: WORLD.field.top - WORLD.goalDepth };
  const targetLength = Math.hypot(target.x - ball.x, target.y - ball.y) || 1;
  const goalX = (target.x - ball.x) / targetLength;
  const goalY = (target.y - ball.y) / targetLength;

  // Prefer a red disc already behind the ball on a line towards the bottom
  // goal. The bot still has to hit the ball through the same physics bodies.
  const candidates = world.players.filter((player) => player.team === 'red');
  const best = candidates.reduce((currentBest, candidate) => {
    const px = candidate.body.position.x;
    const py = candidate.body.position.y;
    const vx = ball.x - px;
    const vy = ball.y - py;
    const length = Math.hypot(vx, vy) || 1;
    const alignment = (vx / length) * goalX + (vy / length) * goalY;
    const idealX = ball.x - goalX * (PHYSICS.playerRadius + PHYSICS.ballRadius + 3);
    const idealY = ball.y - goalY * (PHYSICS.playerRadius + PHYSICS.ballRadius + 3);
    const distance = Math.hypot(px - idealX, py - idealY);
    const cost = distance + (1 - alignment) * 190 + (alignment < 0 ? 240 : 0);
    return cost < currentBest.cost ? { player: candidate, cost } : currentBest;
  }, { player: candidates[0], cost: Number.POSITIVE_INFINITY });

  const dx = ball.x - best.player.body.position.x;
  const dy = ball.y - best.player.body.position.y;
  const length = Math.hypot(dx, dy) || 1;
  return { player: best.player, dx: dx / length, dy: dy / length, speed: 11.2 };
}
