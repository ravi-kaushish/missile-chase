import * as THREE from 'three';

export class Target {
  mesh: THREE.Mesh;
  light: THREE.PointLight;
  position: THREE.Vector3;
  dropLine: THREE.Line; // vertical line to ground for height reference

  constructor(position: THREE.Vector3, scene: THREE.Scene) {
    this.position = position.clone();

    const geometry = new THREE.SphereGeometry(5, 16, 16);
    const material = new THREE.MeshBasicMaterial({
      color: 0x00ff00,
      wireframe: true,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(this.position);
    scene.add(this.mesh);

    this.light = new THREE.PointLight(0x00ff00, 3, 200);
    this.light.position.copy(this.position);
    scene.add(this.light);

    // Drop line: vertical line from entity down to Y=0
    const dropGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(this.position.x, this.position.y, this.position.z),
      new THREE.Vector3(this.position.x, 0, this.position.z),
    ]);
    this.dropLine = new THREE.Line(
      dropGeom,
      new THREE.LineDashedMaterial({ color: 0x00ff00, transparent: true, opacity: 0.25, dashSize: 3, gapSize: 2 })
    );
    this.dropLine.computeLineDistances();
    scene.add(this.dropLine);
  }

  update(_dt: number): void {
    const scale = 1 + Math.sin(Date.now() * 0.003) * 0.1;
    this.mesh.scale.setScalar(scale);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    scene.remove(this.light);
    scene.remove(this.dropLine);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.dropLine.geometry.dispose();
    (this.dropLine.material as THREE.Material).dispose();
  }
}
