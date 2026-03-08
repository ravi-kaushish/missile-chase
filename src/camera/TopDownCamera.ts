import * as THREE from 'three';

export class TopDownCamera {
  camera: THREE.OrthographicCamera;

  constructor(gridSize: number) {
    const half = gridSize / 2;
    this.camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, gridSize * 3);
    this.camera.position.set(gridSize / 2, gridSize * 1.5, gridSize / 2);
    this.camera.lookAt(gridSize / 2, 0, gridSize / 2);
  }

  update(_dt: number): void {
    // Static camera, no update needed
  }
}
