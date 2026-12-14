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

- Matter.js disc-and-ball simulation with configurable physics.
- Fixed-step physics updates and interpolated rendering.
- Drag-back-and-release shooting with a power guide.
- Basic single-player bot with Easy, Medium, and Hard shot-strength settings.
- First-to-three scoring, goal feedback, pause, restart, and game-over screens.
- Bright cartoon arcade UI and a portrait striped pitch inspired by the supplied reference.

Physics lives in `src/game/physics.ts` and its shared settings in `src/game/physicsConfig.ts`. UI and canvas presentation live in `src/App.tsx` and `src/style.css`.

The UI pass preserves the current movement/shot tuning. Pitch boundaries and goal dimensions are configured centrally to match the reference game's portrait field proportions.
