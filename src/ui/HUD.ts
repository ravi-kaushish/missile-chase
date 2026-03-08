import type { Game } from '../game/Game';
import type { CameraManager } from '../camera/CameraManager';
import { getHeadingLabel } from '../utils/math';

export class HUD {
  timerEl: HTMLElement;
  interceptorCountEl: HTMLElement;
  cameraModeEl: HTMLElement;
  statsEl: HTMLElement;

  constructor() {
    this.timerEl = document.getElementById('hud-timer')!;
    this.interceptorCountEl = document.getElementById('hud-interceptor-count')!;
    this.cameraModeEl = document.getElementById('hud-camera-mode')!;
    this.statsEl = document.getElementById('hud-stats')!;
  }

  update(game: Game, cameraManager: CameraManager): void {
    if (game.state !== 'playing') return;

    this.timerEl.textContent = formatTime(game.elapsedTime);
    this.interceptorCountEl.textContent = `Interceptors: ${game.interceptors.filter(i => i.alive).length}`;
    this.cameraModeEl.textContent = cameraManager.modeLabel;

    const k = game.killer;
    const speed = k.currentSpeed;
    const dist = k.position.distanceTo(game.target.position);
    const threats = k.getThreatsInRange(game.interceptors);
    const heading = getHeadingLabel(k.direction);

    this.statsEl.innerHTML = [
      `Speed: ${speed.toFixed(1)} sb/s | ${(speed * 0.1).toFixed(1)} km/s`,
      `Heading: ${heading}`,
      `Dist to Target: ${dist.toFixed(0)} sb | ${(dist * 0.1).toFixed(1)} km`,
      `Threats: ${threats}`,
    ].join('<br>');
  }

  show(): void {
    document.getElementById('hud')!.style.display = 'block';
  }

  hide(): void {
    document.getElementById('hud')!.style.display = 'none';
  }
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
