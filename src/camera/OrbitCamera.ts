import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class OrbitCamera {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;

  constructor(aspect: number, far: number, domElement: HTMLElement) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, far);
    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.enabled = false;
  }

  setTarget(pos: THREE.Vector3): void {
    this.controls.target.copy(pos);
  }

  update(_dt: number): void {
    if (this.controls.enabled) {
      this.controls.update();
    }
  }
}
