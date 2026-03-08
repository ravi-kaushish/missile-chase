import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FollowCamera } from './FollowCamera';
import { TopDownCamera } from './TopDownCamera';
import { SideCamera } from './SideCamera';

export type CameraMode = 'follow' | 'orbit' | 'topdown' | 'side';

const MODE_LABELS: Record<CameraMode, string> = {
  follow: 'Follow Cam',
  orbit: 'Free Orbit',
  topdown: 'Top Down',
  side: 'Side View',
};

export class CameraManager {
  // Single shared camera + orbit controls that always work
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;

  followCam: FollowCamera;
  topDownCam: TopDownCamera;
  sideCam: SideCamera;
  mode: CameraMode = 'orbit';

  constructor(aspect: number, far: number, gridSize: number, domElement: HTMLElement) {
    // One shared perspective camera with orbit controls always attached
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, far);
    this.camera.position.set(gridSize * 0.6, gridSize * 0.5, gridSize * 0.8);

    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.target.set(gridSize / 2, gridSize / 4, gridSize / 2);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2;
    this.controls.maxDistance = gridSize * 4;

    // Right-click is reserved for placement menu, so remap:
    // Left-click  = orbit (rotate)
    // Middle-click = pan (move target up/down/left/right)
    // Scroll       = zoom (dolly in/out)
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.PAN,  // fallback: right-drag still pans (menu only on clean right-click)
    };

    // Allow panning vertically in screen space (not locked to ground plane)
    this.controls.screenSpacePanning = true;

    // No polar angle restriction — can orbit fully above and below
    this.controls.minPolarAngle = 0;
    this.controls.maxPolarAngle = Math.PI;

    this.controls.enabled = true;
    this.controls.update();

    this.followCam = new FollowCamera(aspect, far);
    this.topDownCam = new TopDownCamera(gridSize);
    this.sideCam = new SideCamera(aspect, far, gridSize);
  }

  get activeCamera(): THREE.Camera {
    switch (this.mode) {
      case 'follow': return this.camera; // orbit controls still work
      case 'orbit': return this.camera;
      case 'topdown': return this.topDownCam.camera;
      case 'side': return this.sideCam.camera;
    }
  }

  get modeLabel(): string {
    return MODE_LABELS[this.mode];
  }

  setMode(mode: CameraMode): void {
    this.mode = mode;
    // Orbit controls always enabled on the shared camera (for orbit and follow modes)
    this.controls.enabled = (mode === 'orbit' || mode === 'follow');
  }

  // Call this during setup to frame the entities
  frameEntities(posA: THREE.Vector3, posB: THREE.Vector3): void {
    const mid = posA.clone().add(posB).multiplyScalar(0.5);
    const dist = posA.distanceTo(posB);

    this.controls.target.copy(mid);
    this.camera.position.set(
      mid.x + dist * 0.5,
      mid.y + dist * 0.6,
      mid.z + dist * 0.7
    );
    this.controls.update();
  }

  update(dt: number, targetPos?: THREE.Vector3, targetDir?: THREE.Vector3): void {
    switch (this.mode) {
      case 'follow':
        if (targetPos && targetDir) {
          // Smoothly pull the orbit target toward the killer
          this.controls.target.lerp(targetPos, 1 - Math.exp(-2 * dt));
        }
        this.controls.update();
        break;
      case 'orbit':
        this.controls.update();
        break;
      case 'topdown':
        this.topDownCam.update(dt);
        break;
      case 'side':
        this.sideCam.update(dt);
        break;
    }
  }

  // Distance from camera to the orbit focus point — used for depth-aware placement
  get focusDistance(): number {
    return this.camera.position.distanceTo(this.controls.target);
  }

  // The 3D point the camera is orbiting around
  get focusPoint(): THREE.Vector3 {
    return this.controls.target.clone();
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.followCam.camera.aspect = aspect;
    this.followCam.camera.updateProjectionMatrix();
    this.sideCam.camera.aspect = aspect;
    this.sideCam.camera.updateProjectionMatrix();
    // TopDown orthographic
    const gs = this.topDownCam.camera.right * 2;
    const half = gs / 2;
    this.topDownCam.camera.left = -half * aspect;
    this.topDownCam.camera.right = half * aspect;
    this.topDownCam.camera.top = half;
    this.topDownCam.camera.bottom = -half;
    this.topDownCam.camera.updateProjectionMatrix();
  }
}
