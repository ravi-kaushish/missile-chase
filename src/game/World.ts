import * as THREE from 'three';
import { GameConfig } from '../config/GameConfig';
import { macroToSub } from '../utils/units';

// Number of interior slice planes per axis (shown near camera)
const SLICES_PER_AXIS = 7;
// Size of each interior slice grid (sub-blocks)
const SLICE_SIZE = 300;
// How many sub-blocks per macro division on a slice
const SLICE_DIVISIONS = 30;

export class World {
  macroGrid: THREE.GridHelper;
  subGrid: THREE.GridHelper;
  axisHelper: THREE.AxesHelper;
  boundingBox: THREE.LineSegments;
  wallGridBack: THREE.GridHelper;
  wallGridSide: THREE.GridHelper;

  // Interior volumetric grids (slices that follow camera)
  slicesXZ: THREE.GridHelper[] = [];
  slicesXY: THREE.GridHelper[] = [];
  slicesYZ: THREE.GridHelper[] = [];

  scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const gs = macroToSub(GameConfig.gridSizeMacro);

    // --- Floor grid (XZ plane at Y=0) ---
    this.macroGrid = new THREE.GridHelper(gs, GameConfig.gridSizeMacro, 0x444444, 0x333333);
    this.macroGrid.position.set(gs / 2, 0, gs / 2);
    scene.add(this.macroGrid);

    // Sub-block grid: smaller, follows camera on floor
    this.subGrid = new THREE.GridHelper(200, 200, 0x222222, 0x222222);
    this.subGrid.position.set(gs / 2, 0.01, gs / 2);
    scene.add(this.subGrid);

    // --- Back wall grid (XY plane at Z=0) ---
    this.wallGridBack = new THREE.GridHelper(gs, GameConfig.gridSizeMacro, 0x222233, 0x181822);
    this.wallGridBack.rotation.x = Math.PI / 2;
    this.wallGridBack.position.set(gs / 2, gs / 2, 0);
    scene.add(this.wallGridBack);

    // --- Side wall grid (YZ plane at X=0) ---
    this.wallGridSide = new THREE.GridHelper(gs, GameConfig.gridSizeMacro, 0x223322, 0x182218);
    this.wallGridSide.rotation.z = Math.PI / 2;
    this.wallGridSide.position.set(0, gs / 2, gs / 2);
    scene.add(this.wallGridSide);

    // --- Bounding box wireframe ---
    const boxGeom = new THREE.BoxGeometry(gs, gs, gs);
    const edges = new THREE.EdgesGeometry(boxGeom);
    this.boundingBox = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.5 })
    );
    this.boundingBox.position.set(gs / 2, gs / 2, gs / 2);
    scene.add(this.boundingBox);
    boxGeom.dispose();

    // --- Axis helpers ---
    this.axisHelper = new THREE.AxesHelper(gs * 0.15);
    scene.add(this.axisHelper);

    // --- Interior volumetric slices ---
    const createSlice = (rotX: number, rotZ: number): THREE.GridHelper => {
      const grid = new THREE.GridHelper(SLICE_SIZE, SLICE_DIVISIONS, 0x334455, 0x1a2233);
      if (rotX) grid.rotation.x = rotX;
      if (rotZ) grid.rotation.z = rotZ;
      (grid.material as THREE.Material).transparent = true;
      (grid.material as THREE.Material).opacity = 0;
      (grid.material as THREE.Material).depthWrite = false;
      grid.visible = false;
      scene.add(grid);
      return grid;
    };

    for (let i = 0; i < SLICES_PER_AXIS; i++) {
      this.slicesXZ.push(createSlice(0, 0));
      this.slicesXY.push(createSlice(Math.PI / 2, 0));
      this.slicesYZ.push(createSlice(0, Math.PI / 2));
    }
  }

  update(cameraPosition: THREE.Vector3, focusDistance?: number): void {
    const gs = macroToSub(GameConfig.gridSizeMacro);
    const macroSize = macroToSub(1);
    const zoomDist = focusDistance ?? gs;
    const subGridEnabled = GameConfig.showSubGrid;

    // --- Floor sub-grid follows camera ---
    if (!subGridEnabled) {
      this.subGrid.visible = false;
    } else {
      const snapX = Math.round(cameraPosition.x);
      const snapZ = Math.round(cameraPosition.z);
      this.subGrid.position.set(
        THREE.MathUtils.clamp(snapX, 0, gs),
        0.01,
        THREE.MathUtils.clamp(snapZ, 0, gs)
      );

      if (zoomDist > 500) {
        this.subGrid.visible = false;
      } else if (zoomDist > 200) {
        this.subGrid.visible = true;
        (this.subGrid.material as THREE.Material).opacity = 1 - (zoomDist - 200) / 300;
        (this.subGrid.material as THREE.Material).transparent = true;
      } else {
        this.subGrid.visible = true;
        (this.subGrid.material as THREE.Material).opacity = 1;
        (this.subGrid.material as THREE.Material).transparent = false;
      }
    }

    // --- Interior volumetric slices ---
    let sliceOpacity = 0;
    if (subGridEnabled) {
      const sliceFadeStart = gs * 0.3;
      const sliceMaxDist = gs * 0.8;
      if (zoomDist < sliceFadeStart) {
        sliceOpacity = 0.25;
      } else if (zoomDist < sliceMaxDist) {
        sliceOpacity = 0.25 * (1 - (zoomDist - sliceFadeStart) / (sliceMaxDist - sliceFadeStart));
      }
    }
    const showSlices = sliceOpacity > 0.005;

    const camMacroX = Math.round(cameraPosition.x / macroSize) * macroSize;
    const camMacroY = Math.round(cameraPosition.y / macroSize) * macroSize;
    const camMacroZ = Math.round(cameraPosition.z / macroSize) * macroSize;
    const halfSpan = Math.floor(SLICES_PER_AXIS / 2);

    for (let i = 0; i < SLICES_PER_AXIS; i++) {
      const grid = this.slicesXZ[i];
      if (!showSlices) { grid.visible = false; continue; }
      const y = camMacroY + (i - halfSpan) * macroSize;
      if (y <= 0 || y >= gs) { grid.visible = false; continue; }
      grid.visible = true;
      grid.position.set(
        THREE.MathUtils.clamp(cameraPosition.x, 0, gs), y,
        THREE.MathUtils.clamp(cameraPosition.z, 0, gs)
      );
      (grid.material as THREE.Material).opacity = sliceOpacity;
    }

    for (let i = 0; i < SLICES_PER_AXIS; i++) {
      const grid = this.slicesXY[i];
      if (!showSlices) { grid.visible = false; continue; }
      const z = camMacroZ + (i - halfSpan) * macroSize;
      if (z <= 0 || z >= gs) { grid.visible = false; continue; }
      grid.visible = true;
      grid.position.set(
        THREE.MathUtils.clamp(cameraPosition.x, 0, gs),
        THREE.MathUtils.clamp(cameraPosition.y, 0, gs), z
      );
      (grid.material as THREE.Material).opacity = sliceOpacity;
    }

    for (let i = 0; i < SLICES_PER_AXIS; i++) {
      const grid = this.slicesYZ[i];
      if (!showSlices) { grid.visible = false; continue; }
      const x = camMacroX + (i - halfSpan) * macroSize;
      if (x <= 0 || x >= gs) { grid.visible = false; continue; }
      grid.visible = true;
      grid.position.set(
        x, THREE.MathUtils.clamp(cameraPosition.y, 0, gs),
        THREE.MathUtils.clamp(cameraPosition.z, 0, gs)
      );
      (grid.material as THREE.Material).opacity = sliceOpacity;
    }
  }
}
