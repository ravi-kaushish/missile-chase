import * as THREE from 'three';
import { GameConfig } from '../config/GameConfig';
import type { Killer } from './Killer';

export class Interceptor {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  speed: number;
  alive = true;
  id: number;

  // Proportional navigation state
  prevLosAzimuth = 0;
  prevLosElevation = 0;
  initialized = false;

  // Trail
  trailPositions: THREE.Vector3[] = [];
  trailLine: THREE.Line;
  trailGeometry: THREE.BufferGeometry;

  static nextId = 1;

  constructor(position: THREE.Vector3, scene: THREE.Scene) {
    this.id = Interceptor.nextId++;
    this.position = position.clone();
    this.speed = GameConfig.killerBaseSpeed * GameConfig.interceptorSpeedRatio;
    this.velocity = new THREE.Vector3();

    // Blue cone mesh (smaller than killer, but scaled for visibility)
    const geometry = new THREE.ConeGeometry(1.5, 4, 8);
    geometry.rotateX(Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color: 0x4488ff });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(this.position);
    scene.add(this.mesh);

    // Trail — always visible, never frustum-culled
    this.trailGeometry = new THREE.BufferGeometry();
    const trailMaterial = new THREE.LineBasicMaterial({
      color: 0x4488ff,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    this.trailLine = new THREE.Line(this.trailGeometry, trailMaterial);
    this.trailLine.frustumCulled = false;
    scene.add(this.trailLine);
  }

  update(dt: number, killer: Killer): void {
    if (!this.alive || !killer.alive) return;

    const N = GameConfig.interceptorNavConstant;

    // Line-of-Sight vector
    const los = new THREE.Vector3().subVectors(killer.position, this.position);
    const losDistance = los.length();
    if (losDistance < 0.01) return;

    const losNorm = los.clone().normalize();

    // LOS angles (azimuth + elevation)
    const losAzimuth = Math.atan2(losNorm.x, losNorm.z);
    const losElevation = Math.asin(THREE.MathUtils.clamp(losNorm.y, -1, 1));

    if (!this.initialized) {
      this.prevLosAzimuth = losAzimuth;
      this.prevLosElevation = losElevation;
      this.velocity.copy(losNorm).multiplyScalar(this.speed);
      this.initialized = true;
      return;
    }

    // LOS rates
    const losRateAz = (losAzimuth - this.prevLosAzimuth) / dt;
    const losRateEl = (losElevation - this.prevLosElevation) / dt;
    this.prevLosAzimuth = losAzimuth;
    this.prevLosElevation = losElevation;

    // Acceleration in azimuth plane (perpendicular to LOS, horizontal)
    const accelAz = N * this.speed * losRateAz;
    const perpAz = new THREE.Vector3(-Math.sin(losAzimuth + Math.PI / 2), 0, Math.cos(losAzimuth + Math.PI / 2));

    // Acceleration in elevation (vertical)
    const accelEl = N * this.speed * losRateEl;
    const perpEl = new THREE.Vector3(0, 1, 0);

    this.velocity.add(perpAz.multiplyScalar(accelAz * dt));
    this.velocity.add(perpEl.multiplyScalar(accelEl * dt));

    // Also pull toward target (pure pursuit bias for stability)
    const pursuitBias = losNorm.clone().multiplyScalar(this.speed * 0.3 * dt);
    this.velocity.add(pursuitBias);

    // Clamp to max speed
    this.velocity.clampLength(0, this.speed);

    // Update position
    this.position.addScaledVector(this.velocity, dt);

    // Update mesh
    this.mesh.position.copy(this.position);
    if (this.velocity.lengthSq() > 0.001) {
      this.mesh.lookAt(this.position.clone().add(this.velocity));
    }

    // Trail — unlimited persistent path
    this.trailPositions.push(this.position.clone());
    this.updateTrailGeometry();
  }

  updateTrailGeometry(): void {
    const positions = new Float32Array(this.trailPositions.length * 3);
    for (let i = 0; i < this.trailPositions.length; i++) {
      positions[i * 3] = this.trailPositions[i].x;
      positions[i * 3 + 1] = this.trailPositions[i].y;
      positions[i * 3 + 2] = this.trailPositions[i].z;
    }
    this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    scene.remove(this.trailLine);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.trailGeometry.dispose();
    (this.trailLine.material as THREE.Material).dispose();
    this.alive = false;
  }
}
