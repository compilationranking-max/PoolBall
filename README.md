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

- Matter.js disc-and-ball simulation with configurable mass, friction, restitution, and drag; rounded collision walls and 3 physics substeps per fixed frame reduce wall snagging and tunnelling.
- Low-friction, higher-restitution wall contacts help the football rebound and continue gliding instead of abruptly sticking.
- Fixed-step physics updates with interpolated canvas rendering.
- Visual football and puck spin that scales with each body's velocity and is interpolated between physics ticks; visual-only contact squash/pulse on collisions.
- Player and ball spin are rendered separately from Matter.js angular velocity, so the cosmetic animation does not change collision or sliding behaviour.
- Drag-back-and-release shooting with a bold directional arrow and power readout.
- Cartoon player pucks, detailed spinning football, and impact feedback.
- Real pitch boundaries and goal tunnels; both the football and player pucks can enter the goal tunnels.
- Bot match with Easy, Medium, and Hard shot-strength settings.
- Random blue/red opening starter selector; after each goal, the scoring team is announced and the conceding team takes the next kickoff.
- Pucks that enter a goal tunnel stay there for the rest of the current turn. At the next turn handoff, any goal-trapped pucks are moved to random unoccupied positions on the pitch.
- After a goal, the football resets for kickoff while the player positions are preserved; only goal-trapped pucks are released.
- First-to-three scoring, goal celebration, pause, restart, and game-over screens.
- Cartoon arcade menu and gameplay interface with animated button hover/press feedback, score pop, turn banner, and modal transitions.
- Desktop ROTATE and native browser fullscreen controls, with correctly transformed mouse/touch coordinates in landscape mode.

Physics lives in `src/game/physics.ts` and its settings in `src/game/physicsConfig.ts`. UI and canvas presentation live in `src/App.tsx` and `src/style.css`.

Cosmetic spin, impact pulses, and UI motion are visual effects only. They do not apply torque or forces to the Matter.js bodies.
