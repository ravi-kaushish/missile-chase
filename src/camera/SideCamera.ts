import * as THREE from 'three';

export class SideCamera {
  camera: THREE.PerspectiveCamera;

  constructor(aspect: number, far: number, gridSize: number) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, far);
    this.camera.position.set(-gridSize * 0.1, gridSize / 2, gridSize / 2);
    this.camera.lookAt(gridSize / 2, gridSize / 2, gridSize / 2);
  }

  update(_dt: number): void {
    // Static camera
  }
}
