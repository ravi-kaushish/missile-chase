import * as THREE from 'three';
import { WaypointList } from './WaypointList';
import { GameConfig, getGridSizeSub } from '../config/GameConfig';
import { macroToSub } from '../utils/units';
import { clampToGrid } from '../utils/math';
import type { Interceptor } from './Interceptor';

const EVASION_COOLDOWN = 3.0;
const MAX_EVASIONS_PER_THREAT = 3;
const ENTITY_SCALE = 5;

export class Killer {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  targetPosition: THREE.Vector3;
  currentSpeed: number;
  waypoints: WaypointList;
  alive = true;
  distanceTraveled = 0;
  evasionCount = 0;
  closestApproach = Infinity;

  // Trail — unlimited, persists for the entire game
  trailPositions: THREE.Vector3[] = [];
  trailLine: THREE.Line;
  trailGeometry: THREE.BufferGeometry;

  // Planned path line
  pathLine: THREE.Line;
  pathGeometry: THREE.BufferGeometry;

  // Drop line to ground
  dropLine: THREE.Line;
  dropGeometry: THREE.BufferGeometry;

  // Direction tracking
  direction = new THREE.Vector3();

  // Evasion state
  evasionCooldownTimer = 0;
  isEvading = false;
  currentThreatEvasions = 0;
  headingToEvasionWaypoint = false;

  // Trail recording throttle — record one point every N frames
  trailFrameCounter = 0;

  constructor(startPosition: THREE.Vector3, targetPosition: THREE.Vector3, scene: THREE.Scene) {
    this.position = startPosition.clone();
    this.targetPosition = targetPosition.clone();
    this.currentSpeed = GameConfig.killerBaseSpeed;
    this.waypoints = new WaypointList(targetPosition);

    // Red cone mesh
    const geometry = new THREE.ConeGeometry(0.3 * ENTITY_SCALE, 1.0 * ENTITY_SCALE, 8);
    geometry.rotateX(Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(this.position);
    scene.add(this.mesh);

    // Trail line — always visible, never culled, full opacity
    this.trailGeometry = new THREE.BufferGeometry();
    const trailMaterial = new THREE.LineBasicMaterial({
      color: 0xff4444,
      transparent: true,
      opacity: 0.8,
      depthWrite: false, // prevent z-fighting
    });
    this.trailLine = new THREE.Line(this.trailGeometry, trailMaterial);
    this.trailLine.frustumCulled = false; // NEVER hide when partially off-screen
    scene.add(this.trailLine);

    // Planned path line (yellow dashed)
    this.pathGeometry = new THREE.BufferGeometry();
    const pathMaterial = new THREE.LineDashedMaterial({
      color: 0xffff00,
      transparent: true,
      opacity: 0.7,
      dashSize: 5,
      gapSize: 3,
      depthWrite: false,
    });
    this.pathLine = new THREE.Line(this.pathGeometry, pathMaterial);
    this.pathLine.frustumCulled = false;
    scene.add(this.pathLine);

    // Drop line to ground
    this.dropGeometry = new THREE.BufferGeometry();
    const dropMaterial = new THREE.LineDashedMaterial({
      color: 0xff4444,
      transparent: true,
      opacity: 0.3,
      dashSize: 3,
      gapSize: 2,
    });
    this.dropLine = new THREE.Line(this.dropGeometry, dropMaterial);
    this.dropLine.frustumCulled = false;
    scene.add(this.dropLine);

    // Record starting position in trail
    this.trailPositions.push(this.position.clone());
  }

  update(dt: number, interceptors?: Interceptor[]): boolean {
    if (!this.alive) return false;

    if (this.evasionCooldownTimer > 0) {
      this.evasionCooldownTimer -= dt;
    }

    if (interceptors && interceptors.length > 0) {
      this.detectAndEvade(interceptors);
    }

    // Speed control
    if (this.isEvading) {
      this.currentSpeed = GameConfig.killerBaseSpeed * (1 + GameConfig.killerSpeedVariance);
    } else {
      this.currentSpeed = THREE.MathUtils.lerp(
        this.currentSpeed,
        GameConfig.killerBaseSpeed,
        dt * 2
      );
    }

    const wp = this.waypoints.current;
    if (!wp) return false;

    this.direction.copy(wp).sub(this.position).normalize();

    const moveDistance = this.currentSpeed * dt;
    const distToWp = this.position.distanceTo(wp);

    if (distToWp < 0.5) {
      this.headingToEvasionWaypoint = false;
      this.waypoints.popCurrent();
      if (this.waypoints.isComplete) {
        return true;
      }
    }

    const actualMove = Math.min(moveDistance, distToWp);
    this.position.addScaledVector(this.direction, actualMove);
    this.distanceTraveled += actualMove;

    // Update mesh
    this.mesh.position.copy(this.position);
    this.mesh.lookAt(this.position.clone().add(this.direction));

    // Record trail — every 3rd frame to keep buffer size manageable
    this.trailFrameCounter++;
    if (this.trailFrameCounter >= 3) {
      this.trailPositions.push(this.position.clone());
      this.trailFrameCounter = 0;
    }
    this.updateTrailGeometry();
    this.updatePathGeometry();
    this.updateDropLine();

    return false;
  }

  detectAndEvade(interceptors: Interceptor[]): void {
    if (this.evasionCooldownTimer > 0 || this.headingToEvasionWaypoint) return;

    const detectionRadius = macroToSub(GameConfig.killerDetectionRadius);
    let nearestDist = Infinity;
    let nearestInterceptor: Interceptor | null = null;

    for (const interceptor of interceptors) {
      if (!interceptor.alive) continue;
      const dist = this.position.distanceTo(interceptor.position);

      if (dist < this.closestApproach) {
        this.closestApproach = dist;
      }

      if (dist < detectionRadius && dist < nearestDist) {
        nearestDist = dist;
        nearestInterceptor = interceptor;
      }
    }

    if (!nearestInterceptor) {
      this.isEvading = false;
      this.currentThreatEvasions = 0;
      return;
    }

    this.isEvading = true;

    if (this.currentThreatEvasions >= MAX_EVASIONS_PER_THREAT) {
      return;
    }

    // --- 3D Evasion waypoint generation ---
    const threatDir = new THREE.Vector3()
      .subVectors(nearestInterceptor.position, this.position)
      .normalize();

    const toTarget = new THREE.Vector3()
      .subVectors(this.targetPosition, this.position)
      .normalize();

    // Primary perpendicular: cross product of threat and target directions
    const perpDir = new THREE.Vector3().crossVectors(threatDir, toTarget);

    if (perpDir.lengthSq() < 0.01) {
      perpDir.crossVectors(threatDir, new THREE.Vector3(0, 1, 0));
      if (perpDir.lengthSq() < 0.01) {
        perpDir.crossVectors(threatDir, new THREE.Vector3(1, 0, 0));
      }
    }
    perpDir.normalize();

    // Randomly flip the perpendicular direction
    if (Math.random() > 0.5) {
      perpDir.negate();
    }

    // Add explicit random vertical (Y) component for true 3D evasion
    // This ensures the killer doesn't just dodge sideways
    const verticalDodge = (Math.random() - 0.5) * 2; // -1 to +1
    perpDir.y += verticalDodge * 0.7; // blend in a strong vertical component
    perpDir.normalize();

    // Dodge distance: variable per hop — base inversely proportional to threat, then wide random range
    let baseDodge: number;
    if (nearestDist < 15) {
      baseDodge = THREE.MathUtils.lerp(GameConfig.evasionMaxDodge, GameConfig.evasionMinDodge + 70, nearestDist / 15);
    } else if (nearestDist < 25) {
      baseDodge = THREE.MathUtils.lerp(GameConfig.evasionMinDodge + 30, GameConfig.evasionMinDodge, (nearestDist - 15) / 10);
    } else {
      baseDodge = GameConfig.evasionMinDodge;
    }

    // High variance: each hop is 40%-160% of the base, so hops have very different lengths
    const variance = 0.4 + Math.random() * 1.2;
    const dodgeDist = baseDodge * variance;

    const evasionPoint = this.position.clone().addScaledVector(perpDir, dodgeDist);

    // Clamp to grid bounds
    const gridSize = getGridSizeSub();
    clampToGrid(evasionPoint, gridSize);

    this.waypoints.insertBeforeCurrent(evasionPoint);
    this.headingToEvasionWaypoint = true;

    this.evasionCount++;
    this.currentThreatEvasions++;
    this.evasionCooldownTimer = EVASION_COOLDOWN;
  }

  getThreatsInRange(interceptors: Interceptor[]): number {
    const detectionRadius = macroToSub(GameConfig.killerDetectionRadius);
    let count = 0;
    for (const interceptor of interceptors) {
      if (!interceptor.alive) continue;
      if (this.position.distanceTo(interceptor.position) < detectionRadius) {
        count++;
      }
    }
    return count;
  }

  updateTrailGeometry(): void {
    const len = this.trailPositions.length;
    const positions = new Float32Array(len * 3);
    for (let i = 0; i < len; i++) {
      positions[i * 3] = this.trailPositions[i].x;
      positions[i * 3 + 1] = this.trailPositions[i].y;
      positions[i * 3 + 2] = this.trailPositions[i].z;
    }
    this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  }

  updatePathGeometry(): void {
    const points: THREE.Vector3[] = [this.position.clone()];
    const allWaypoints = this.waypoints.getAll();
    for (const wp of allWaypoints) {
      points.push(wp.clone());
    }

    const positions = new Float32Array(points.length * 3);
    for (let i = 0; i < points.length; i++) {
      positions[i * 3] = points[i].x;
      positions[i * 3 + 1] = points[i].y;
      positions[i * 3 + 2] = points[i].z;
    }
    this.pathGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.pathLine.computeLineDistances();
  }

  updateDropLine(): void {
    const positions = new Float32Array(6);
    positions[0] = this.position.x;
    positions[1] = this.position.y;
    positions[2] = this.position.z;
    positions[3] = this.position.x;
    positions[4] = 0;
    positions[5] = this.position.z;
    this.dropGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dropLine.computeLineDistances();
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    scene.remove(this.trailLine);
    scene.remove(this.pathLine);
    scene.remove(this.dropLine);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.trailGeometry.dispose();
    (this.trailLine.material as THREE.Material).dispose();
    this.pathGeometry.dispose();
    (this.pathLine.material as THREE.Material).dispose();
    this.dropGeometry.dispose();
    (this.dropLine.material as THREE.Material).dispose();
    this.alive = false;
  }
}
