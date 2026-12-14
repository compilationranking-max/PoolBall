# PoolBall

A mobile-first, single-player soccer-pool prototype built with React, TypeScript, Canvas, and Matter.js.

## Run locally

```bash
npm install
npm run dev
```

Run the production typecheck/build with:

```bash
npm run build
```

## Physics foundation

The simulation is isolated in `src/game/physics.ts`; shared tuning values live in `src/game/physicsConfig.ts`.

- Fixed 60 Hz physics updates with interpolated canvas rendering.
- Matter.js circular bodies for every player disc and the football.
- Mass ratio, restitution, surface friction, and air drag configured independently.
- Real pitch, goal-mouth, goal-rail, and back-stop collision geometry.
- Drag distance maps through a curved power response to a capped launch speed.
- Turn changes wait for all dynamic bodies to remain below a settling threshold.
- Bot shots use the same player-body launch and collision simulation as human shots.

The numbers are a first tuning pass based on the reference gameplay, not a claim of exact recreation. Compare actual play against the reference and adjust the central physics configuration as needed.
