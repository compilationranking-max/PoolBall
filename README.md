# PoolBall

A mobile-first, single-player soccer-pool game built with React, TypeScript, Canvas, and Matter.js.

## Run locally

```bash
npm install
npm run dev
```

Build check:

```bash
npm run build
```

## Current V1

- Matter.js disc-and-ball simulation with configurable mass, friction, restitution, and drag.
- Fixed-step physics updates with interpolated canvas rendering.
- Visual football and puck spin that scales with each body's velocity and is interpolated between physics ticks; visual-only contact squash/pulse on collisions.
- Player and ball spin are rendered separately from Matter.js angular velocity, so the cosmetic animation does not change collision or sliding behaviour.
- Drag-back-and-release shooting with a bold directional arrow and power readout.
- Cartoon player pucks, detailed spinning football, and impact feedback.
- Real pitch boundaries and goal tunnels; the ball can pass through goal mouths while player pucks are blocked at the line.
- Bot match with Easy, Medium, and Hard shot-strength settings.
- Random blue/red opening starter selector; after each goal, the scoring team is announced and the conceding team takes the next kickoff.
- Pucks and the football can enter the goal tunnels; goal detection still scores only when the football crosses the goal line.
- First-to-three scoring, goal celebration, pause, restart, and game-over screens.
- Cartoon arcade menu and gameplay interface with animated button hover/press feedback, score pop, turn banner, and modal transitions.
- Desktop ROTATE and native browser fullscreen controls, with correctly transformed mouse/touch coordinates in landscape mode.

Physics lives in `src/game/physics.ts` and its settings in `src/game/physicsConfig.ts`. UI and canvas presentation live in `src/App.tsx` and `src/style.css`.

Cosmetic spin, impact pulses, and UI motion are visual effects only. They do not apply torque or forces to the Matter.js bodies.
