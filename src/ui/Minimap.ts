import type { Game } from '../game/Game';
import { getGridSizeSub } from '../config/GameConfig';

export class Minimap {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  size: number;

  constructor() {
    this.canvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.size = 150;
  }

  render(game: Game): void {
    const ctx = this.ctx;
    const s = this.size;
    const gridSize = getGridSizeSub();

    ctx.clearRect(0, 0, s, s);

    // Background
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, s, s);

    // Grid lines (macro blocks)
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 0.5;
    const step = s / (gridSize / 10); // macro blocks
    for (let i = 0; i <= gridSize / 10; i++) {
      const pos = i * step;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(s, pos);
      ctx.stroke();
    }

    // Helper: world to minimap
    const toMap = (x: number, z: number): [number, number] => {
      return [(x / gridSize) * s, (z / gridSize) * s];
    };

    // Target (green)
    const [tx, tz] = toMap(game.target.position.x, game.target.position.z);
    ctx.fillStyle = '#0f0';
    ctx.beginPath();
    ctx.arc(tx, tz, 4, 0, Math.PI * 2);
    ctx.fill();

    // Killer (red)
    if (game.killer.alive) {
      const [kx, kz] = toMap(game.killer.position.x, game.killer.position.z);
      ctx.fillStyle = '#f00';
      ctx.beginPath();
      ctx.arc(kx, kz, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Interceptors (blue)
    for (const interceptor of game.interceptors) {
      if (!interceptor.alive) continue;
      const [ix, iz] = toMap(interceptor.position.x, interceptor.position.z);
      ctx.fillStyle = '#48f';
      ctx.beginPath();
      ctx.arc(ix, iz, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
