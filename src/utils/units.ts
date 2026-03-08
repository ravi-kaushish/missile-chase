export const UNITS = {
  SUB_BLOCKS_PER_MACRO: 10,
  METERS_PER_SUB_BLOCK: 100,
  METERS_PER_MACRO: 1000,
  KM_PER_MACRO: 1,
} as const;

export function macroToSub(macro: number): number {
  return macro * UNITS.SUB_BLOCKS_PER_MACRO;
}

export function subToMacro(sub: number): number {
  return sub / UNITS.SUB_BLOCKS_PER_MACRO;
}

export function subToKm(sub: number): number {
  return sub * (UNITS.METERS_PER_SUB_BLOCK / 1000);
}

export function kmToSub(km: number): number {
  return km / (UNITS.METERS_PER_SUB_BLOCK / 1000);
}

export function subToMeters(sub: number): number {
  return sub * UNITS.METERS_PER_SUB_BLOCK;
}

export function formatDistance(subBlocks: number): string {
  const km = subToKm(subBlocks);
  if (km >= 1) return `${km.toFixed(1)} km`;
  return `${subToMeters(subBlocks).toFixed(0)} m`;
}

export function formatSpeed(subBlocksPerSec: number): string {
  const kmPerSec = subToKm(subBlocksPerSec);
  return `${subBlocksPerSec.toFixed(1)} sb/s | ${kmPerSec.toFixed(1)} km/s`;
}
