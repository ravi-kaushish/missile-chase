# CatchMe - 3D Missile Intercept Simulator

A browser-based 3D missile evasion game built with TypeScript and Three.js. An AI-controlled killer missile navigates toward a target while you deploy interceptors to stop it.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## How to Play

### Setup Phase
- **Orbit camera**: left-click drag to rotate, middle-click drag to pan, scroll to zoom
- **Deploy interceptor**: right-click anywhere in the 3D space, then click "Deploy Interceptor"
- **Two-click placement** (precise height): press `I`, click to set X/Z position, click again to set height
- **Launch**: press `Enter` when ready

### Playing Phase
- The red cone (killer) flies toward the green sphere (target), evading threats in 3D
- Blue cones (interceptors) use proportional navigation to chase the killer
- You can deploy more interceptors during gameplay
- **Pause/Resume**: `Space`

### Camera Controls
- `1` - Follow Cam (tracks the killer)
- `2` - Free Orbit
- `3` - Top Down
- `4` - Side View
- Left-click drag to rotate, middle-click drag to pan, scroll to zoom

### Win/Lose
- **Win**: an interceptor collides with the killer
- **Lose**: the killer reaches the target

After the game ends, press `R` for a new game or use the on-screen buttons.

## Configuration

Click the **CatchMe Config** panel (top-right) to tune parameters in real-time:

| Parameter | Description |
|-----------|-------------|
| Grid Size | Arena size in macro blocks |
| Killer Speed | Base speed in sub-blocks/sec |
| Speed Variance | Speed boost during evasion |
| Detection Radius | How far the killer detects threats |
| Interceptor Speed Ratio | Interceptor speed relative to killer |
| Nav Constant | Proportional navigation aggressiveness |
| Min Placement Distance | Minimum distance from killer to deploy |
| Hit Radius | Collision detection radius |
| Min/Max Dodge | Evasion hop distance range |
| Sub-Grid Lines | Toggle interior volumetric grid |

## Tech Stack

- **TypeScript** + **Vite**
- **Three.js** - 3D rendering, OrbitControls
- **lil-gui** - runtime config panel
- **stats.js** - FPS counter
- **Web Audio API** - synthesized sound effects (no audio files)

## Build for Production

```bash
npm run build
npm run preview
```
