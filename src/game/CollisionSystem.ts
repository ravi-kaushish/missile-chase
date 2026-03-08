import * as THREE from 'three';
import { GameConfig } from '../config/GameConfig';
import type { Killer } from './Killer';
import type { Interceptor } from './Interceptor';

export interface CollisionResult {
  hit: boolean;
  interceptor: Interceptor | null;
}

export class CollisionSystem {
  explosions: { mesh: THREE.Mesh; age: number }[] = [];

  check(killer: Killer, interceptors: Interceptor[]): CollisionResult {
    if (!killer.alive) return { hit: false, interceptor: null };

    for (const interceptor of interceptors) {
      if (!interceptor.alive) continue;

      const dist = killer.position.distanceTo(interceptor.position);
      if (dist < GameConfig.hitRadius) {
        return { hit: true, interceptor };
      }
    }
    return { hit: false, interceptor: null };
  }

  createExplosion(position: THREE.Vector3, scene: THREE.Scene): void {
    const geometry = new THREE.SphereGeometry(1, 12, 12);
    const material = new THREE.MeshBasicMaterial({
      color: 0xff8800,
      wireframe: true,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    scene.add(mesh);
    this.explosions.push({ mesh, age: 0 });
  }

  updateExplosions(dt: number, scene: THREE.Scene): void {
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const exp = this.explosions[i];
      exp.age += dt;
      const scale = 1 + exp.age * 20;
      exp.mesh.scale.setScalar(scale);
      (exp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - exp.age * 2);

      if (exp.age > 1) {
        scene.remove(exp.mesh);
        exp.mesh.geometry.dispose();
        (exp.mesh.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      }
    }
  }
}
