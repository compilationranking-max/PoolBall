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
- Drag-back-and-release shooting with a clearer directional arrow and power readout.
- Glossy cartoon player pucks, a detailed football, and a bold outlined aiming arrow with power readout.
- Real pitch boundaries and goal tunnels; the ball can pass through goal mouths while player pucks are blocked at the line.
- Bot match with Easy, Medium, and Hard shot-strength settings.
- First-to-three scoring, pause, restart, and game-over screens.
- Cartoon arcade menu and gameplay interface.
- Desktop ROTATE and native browser fullscreen controls, with correctly transformed mouse/touch coordinates in landscape mode.

Physics lives in `src/game/physics.ts` and its settings in `src/game/physicsConfig.ts`. UI and canvas presentation live in `src/App.tsx` and `src/style.css`.

The styling and physics values are still a tuning pass; compare gameplay against the supplied reference and adjust further as needed.
