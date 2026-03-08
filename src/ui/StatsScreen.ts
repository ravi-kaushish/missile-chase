import type { Game } from '../game/Game';

export class StatsScreen {
  el: HTMLElement;
  resultEl: HTMLElement;
  statsEl: HTMLElement;

  constructor() {
    this.el = document.getElementById('end-screen')!;
    this.resultEl = document.getElementById('end-result')!;
    this.statsEl = document.getElementById('end-stats')!;
  }

  show(game: Game): void {
    const stats = game.getStats();
    this.resultEl.textContent = stats.result === 'intercepted' ? 'INTERCEPTED' : 'TARGET REACHED';
    this.resultEl.style.color = stats.result === 'intercepted' ? '#0f0' : '#f00';

    const pairs: [string, string][] = [
      ['Time', formatTime(stats.time)],
      ['Distance Traveled', `${stats.distanceTraveled.toFixed(0)} sub-blocks`],
      ['Direct Distance', `${stats.directDistance.toFixed(0)} sub-blocks`],
      ['Efficiency Ratio', stats.efficiencyRatio.toFixed(2)],
      ['Evasion Maneuvers', String(stats.evasionManeuvers)],
      ['Interceptors Deployed', String(stats.interceptorsDeployed)],
      ['Interceptors Active', String(stats.interceptorsActive)],
      ['Closest Approach', `${stats.closestApproach === Infinity ? 'N/A' : stats.closestApproach.toFixed(1)} sb`],
      ['Final Speed', `${stats.finalSpeed.toFixed(1)} sb/s`],
    ];

    this.statsEl.innerHTML = pairs
      .map(([label, value]) => `<div class="label">${label}</div><div class="value">${value}</div>`)
      .join('');

    this.el.style.display = 'flex';
  }

  hide(): void {
    this.el.style.display = 'none';
  }
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
