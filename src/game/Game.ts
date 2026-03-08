import * as THREE from 'three';
import { Killer } from './Killer';
import { Target } from './Target';
import { Interceptor } from './Interceptor';
import { CollisionSystem } from './CollisionSystem';
import { getGridSizeSub } from '../config/GameConfig';
import { randomPositionPair } from '../utils/math';

export type GameState = 'setup' | 'playing' | 'ended';
export type GameResult = 'intercepted' | 'target_reached' | null;

export class Game {
  state: GameState = 'setup';
  result: GameResult = null;
  scene: THREE.Scene;

  killer!: Killer;
  target!: Target;
  interceptors: Interceptor[] = [];
  collisionSystem = new CollisionSystem();

  // Stats
  elapsedTime = 0;
  startTime = 0;

  // Callbacks
  onStateChange: ((state: GameState) => void) | null = null;
  onEvent: ((msg: string) => void) | null = null;
  onInterceptorDeployed: ((i: Interceptor) => void) | null = null;
  onExplosion: (() => void) | null = null;
  onImpact: (() => void) | null = null;
  onEvasion: (() => void) | null = null;
  onAlert: (() => void) | null = null;

  // Evasion tracking for alert sounds
  lastEvasionCount = 0;
  lastThreatsInRange = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.initEntities();
  }

  initEntities(): void {
    const gridSize = getGridSizeSub();
    const { start, target: targetPos } = randomPositionPair(gridSize);

    this.target = new Target(targetPos, this.scene);
    this.killer = new Killer(start, targetPos, this.scene);
  }

  launch(): void {
    if (this.state !== 'setup') return;
    this.state = 'playing';
    this.startTime = performance.now();
    this.onStateChange?.('playing');
    this.onEvent?.('Killer launched!');
  }

  update(dt: number): void {
    if (this.state !== 'playing') {
      this.target?.update(dt);
      return;
    }

    this.elapsedTime += dt;
    this.target.update(dt);

    // Update killer with evasion
    const reachedTarget = this.killer.update(dt, this.interceptors);

    // Track evasion events
    if (this.killer.evasionCount > this.lastEvasionCount) {
      this.lastEvasionCount = this.killer.evasionCount;
      this.onEvasion?.();
      this.onEvent?.(`Killer evading! (maneuver #${this.killer.evasionCount})`);
    }

    // Track alert events
    const threats = this.killer.getThreatsInRange(this.interceptors);
    if (threats > 0 && this.lastThreatsInRange === 0) {
      this.onAlert?.();
      this.onEvent?.(`Alert: ${threats} interceptor(s) in detection range!`);
    }
    this.lastThreatsInRange = threats;

    // Update interceptors
    for (const interceptor of this.interceptors) {
      interceptor.update(dt, this.killer);
    }

    // Collision check
    const result = this.collisionSystem.check(this.killer, this.interceptors);
    if (result.hit && result.interceptor) {
      this.collisionSystem.createExplosion(this.killer.position.clone(), this.scene);
      this.killer.dispose(this.scene);
      result.interceptor.dispose(this.scene);
      this.endGame('intercepted');
      this.onExplosion?.();
      this.onEvent?.(`Interceptor #${result.interceptor.id} destroyed the killer!`);
      return;
    }

    if (reachedTarget) {
      this.collisionSystem.createExplosion(this.target.position.clone(), this.scene);
      this.endGame('target_reached');
      this.onImpact?.();
      this.onEvent?.('Killer reached the target!');
      return;
    }

    // Update explosions
    this.collisionSystem.updateExplosions(dt, this.scene);
  }

  endGame(result: GameResult): void {
    this.state = 'ended';
    this.result = result;
    this.onStateChange?.('ended');
  }

  getStats() {
    const directDist = this.killer.position.distanceTo(this.target.position);
    const activeInterceptors = this.interceptors.filter(i => i.alive).length;

    return {
      result: this.result,
      time: this.elapsedTime,
      distanceTraveled: this.killer.distanceTraveled,
      directDistance: directDist,
      efficiencyRatio: directDist > 0 ? directDist / Math.max(this.killer.distanceTraveled, 1) : 1,
      evasionManeuvers: this.killer.evasionCount,
      interceptorsDeployed: this.interceptors.length,
      interceptorsActive: activeInterceptors,
      closestApproach: this.killer.closestApproach,
      finalSpeed: this.killer.currentSpeed,
    };
  }

  reset(newPositions: boolean): void {
    // Save positions before dispose
    const prevKillerStart = this.killer.position.clone();
    const prevTargetPos = this.target.position.clone();

    // Clean up old entities
    this.killer.dispose(this.scene);
    this.target.dispose(this.scene);
    for (const i of this.interceptors) {
      i.dispose(this.scene);
    }
    this.interceptors = [];
    this.collisionSystem.explosions.forEach(e => {
      this.scene.remove(e.mesh);
      e.mesh.geometry.dispose();
      (e.mesh.material as THREE.Material).dispose();
    });
    this.collisionSystem.explosions = [];

    // Reset state
    this.state = 'setup';
    this.result = null;
    this.elapsedTime = 0;
    this.lastEvasionCount = 0;
    this.lastThreatsInRange = 0;

    if (newPositions) {
      this.initEntities();
    } else {
      this.target = new Target(prevTargetPos, this.scene);
      this.killer = new Killer(prevKillerStart, prevTargetPos, this.scene);
    }

    this.onStateChange?.('setup');
  }
}
