import * as THREE from 'three';

export class FollowCamera {
  camera: THREE.PerspectiveCamera;
  offset = new THREE.Vector3(0, 15, -30);
  lerpFactor = 3;

  constructor(aspect: number, far: number) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, far);
  }

  update(dt: number, targetPos: THREE.Vector3, targetDir: THREE.Vector3): void {
    // Desired position: behind and above the target
    const desired = targetPos.clone()
      .addScaledVector(targetDir, this.offset.z)
      .add(new THREE.Vector3(0, this.offset.y, 0));

    this.camera.position.lerp(desired, 1 - Math.exp(-this.lerpFactor * dt));
    this.camera.lookAt(targetPos);
  }
}
