import * as THREE from 'three';

export function clampToGrid(position: THREE.Vector3, gridSize: number): THREE.Vector3 {
  position.x = THREE.MathUtils.clamp(position.x, 0, gridSize);
  position.y = THREE.MathUtils.clamp(position.y, 0, gridSize);
  position.z = THREE.MathUtils.clamp(position.z, 0, gridSize);
  return position;
}

export function randomInGrid(gridSize: number): THREE.Vector3 {
  return new THREE.Vector3(
    Math.random() * gridSize,
    Math.random() * gridSize,
    Math.random() * gridSize
  );
}

export function randomPositionPair(gridSize: number, minDistanceFraction: number = 0.4): { start: THREE.Vector3; target: THREE.Vector3 } {
  const diagonal = Math.sqrt(3) * gridSize;
  const minDist = diagonal * minDistanceFraction;

  let start: THREE.Vector3;
  let target: THREE.Vector3;

  do {
    start = randomInGrid(gridSize);
    target = randomInGrid(gridSize);
  } while (start.distanceTo(target) < minDist);

  return { start, target };
}

export function getHeadingLabel(direction: THREE.Vector3): string {
  const angle = Math.atan2(direction.x, direction.z) * (180 / Math.PI);
  const normalized = ((angle % 360) + 360) % 360;

  if (normalized < 22.5 || normalized >= 337.5) return 'N';
  if (normalized < 67.5) return 'NE';
  if (normalized < 112.5) return 'E';
  if (normalized < 157.5) return 'SE';
  if (normalized < 202.5) return 'S';
  if (normalized < 247.5) return 'SW';
  if (normalized < 292.5) return 'W';
  return 'NW';
}
