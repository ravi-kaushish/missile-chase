import * as THREE from 'three';
import { GameConfig, getGridSizeSub } from '../config/GameConfig';
import { macroToSub } from '../utils/units';
import { clampToGrid } from '../utils/math';
import type { Killer } from '../game/Killer';
import type { Interceptor } from '../game/Interceptor';
import { Interceptor as InterceptorClass } from '../game/Interceptor';

export type PlacementPhase = 'idle' | 'pickXZ' | 'pickY';

export class PlacementSystem {
  phase: PlacementPhase = 'idle';
  pendingPosition: THREE.Vector3 | null = null;

  // Vertical guide line
  guideLine: THREE.Line | null = null;
  guideGeometry: THREE.BufferGeometry | null = null;
  guideMaterial: THREE.LineBasicMaterial;

  // Height marker sphere
  heightMarker: THREE.Mesh | null = null;

  // Preview sphere shown at cursor during idle placement
  previewSphere: THREE.Mesh | null = null;

  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();

  // Rejection feedback
  rejectCallback: (() => void) | null = null;
  rejectMsgCallback: ((msg: string) => void) | null = null;

  constructor() {
    this.guideMaterial = new THREE.LineBasicMaterial({
      color: 0x44aaff,
      transparent: true,
      opacity: 0.6,
    });
  }

  startPlacement(): void {
    this.phase = 'pickXZ';
  }

  cancel(scene: THREE.Scene): void {
    this.phase = 'idle';
    this.pendingPosition = null;
    this.removeGuide(scene);
  }

  /**
   * Depth-aware placement: cast a ray from the camera through the click point,
   * then place the interceptor along that ray at the current focus distance.
   *
   * - Zoom in  → interceptor placed closer to camera (shallower depth)
   * - Zoom out → interceptor placed farther from camera (deeper)
   * - Rotate   → changes the 3D angle
   *
   * This gives true 3D placement that feels like "click where you're looking."
   */
  handleClick(
    event: MouseEvent,
    camera: THREE.Camera,
    scene: THREE.Scene,
    killer: Killer,
    interceptors: Interceptor[],
    gameState: string,
    canvasWidth: number,
    canvasHeight: number,
    focusDistance?: number
  ): Interceptor | null {
    this.mouse.x = (event.clientX / canvasWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / canvasHeight) * 2 + 1;

    if (this.phase === 'idle') {
      return this.depthPlacement(camera, scene, killer, interceptors, gameState, focusDistance);
    }

    if (this.phase === 'pickXZ') {
      // Two-click mode step 1: pick X/Z at focus depth
      return this.twoClickStepXZ(camera, scene, killer, focusDistance);
    }

    if (this.phase === 'pickY') {
      // Two-click mode step 2: pick height
      return this.twoClickStepY(scene, killer, interceptors, gameState);
    }

    return null;
  }

  /**
   * Primary placement: place along camera ray at the orbit focus distance.
   * The interceptor appears exactly where you click in 3D space.
   */
  depthPlacement(
    camera: THREE.Camera,
    scene: THREE.Scene,
    killer: Killer,
    interceptors: Interceptor[],
    gameState: string,
    focusDistance?: number
  ): Interceptor | null {
    this.raycaster.setFromCamera(this.mouse, camera);

    // Use the focus distance (camera → orbit target) as the placement depth.
    // If not provided, fall back to distance from camera to killer.
    const depth = focusDistance ?? camera.position.distanceTo(killer.position);
    const pt = this.raycaster.ray.at(depth, new THREE.Vector3());

    // Clamp to grid
    const gridSize = getGridSizeSub();
    clampToGrid(pt, gridSize);

    // Validate during gameplay
    if (gameState === 'playing') {
      const minDist = macroToSub(GameConfig.minPlacementDistance);
      if (pt.distanceTo(killer.position) < minDist) {
        this.rejectCallback?.();
        this.rejectMsgCallback?.(`Too close! Min: ${GameConfig.minPlacementDistance} macro blocks (${minDist} sb)`);
        return null;
      }
    }

    const interceptor = new InterceptorClass(pt, scene);
    interceptors.push(interceptor);
    return interceptor;
  }

  twoClickStepXZ(
    camera: THREE.Camera,
    scene: THREE.Scene,
    killer: Killer,
    focusDistance?: number
  ): Interceptor | null {
    this.raycaster.setFromCamera(this.mouse, camera);
    const depth = focusDistance ?? camera.position.distanceTo(killer.position);
    const pt = this.raycaster.ray.at(depth, new THREE.Vector3());

    this.pendingPosition = pt.clone();
    this.showGuide(scene, this.pendingPosition);
    this.phase = 'pickY';
    return null;
  }

  twoClickStepY(
    scene: THREE.Scene,
    killer: Killer,
    interceptors: Interceptor[],
    gameState: string
  ): Interceptor | null {
    const gridSize = getGridSizeSub();
    // Map screen Y to world height
    const height = ((this.mouse.y + 1) / 2) * gridSize;
    const clampedHeight = THREE.MathUtils.clamp(height, 0, gridSize);

    const position = this.pendingPosition!.clone();
    position.y = clampedHeight;

    if (gameState === 'playing') {
      const minDist = macroToSub(GameConfig.minPlacementDistance);
      if (position.distanceTo(killer.position) < minDist) {
        this.rejectCallback?.();
        this.rejectMsgCallback?.(`Too close! Min: ${GameConfig.minPlacementDistance} macro blocks (${minDist} sb)`);
        return null;
      }
    }

    this.removeGuide(scene);
    this.phase = 'idle';
    this.pendingPosition = null;

    const interceptor = new InterceptorClass(position, scene);
    interceptors.push(interceptor);
    return interceptor;
  }

  showGuide(scene: THREE.Scene, pos: THREE.Vector3): void {
    this.removeGuide(scene);
    const gridSize = getGridSizeSub();
    const points = [
      new THREE.Vector3(pos.x, 0, pos.z),
      new THREE.Vector3(pos.x, gridSize, pos.z),
    ];
    this.guideGeometry = new THREE.BufferGeometry().setFromPoints(points);
    this.guideLine = new THREE.Line(this.guideGeometry, this.guideMaterial);
    this.guideLine.frustumCulled = false;
    scene.add(this.guideLine);

    const markerGeom = new THREE.SphereGeometry(2, 8, 8);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0x44aaff, wireframe: true });
    this.heightMarker = new THREE.Mesh(markerGeom, markerMat);
    this.heightMarker.position.copy(pos);
    scene.add(this.heightMarker);
  }

  removeGuide(scene: THREE.Scene): void {
    if (this.guideLine) {
      scene.remove(this.guideLine);
      this.guideGeometry?.dispose();
      this.guideLine = null;
      this.guideGeometry = null;
    }
    if (this.heightMarker) {
      scene.remove(this.heightMarker);
      this.heightMarker.geometry.dispose();
      (this.heightMarker.material as THREE.Material).dispose();
      this.heightMarker = null;
    }
  }
}
