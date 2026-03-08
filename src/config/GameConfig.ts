export interface GameConfigParams {
  gridSizeMacro: number;
  killerBaseSpeed: number;
  killerSpeedVariance: number;
  killerDetectionRadius: number;
  interceptorSpeedRatio: number;
  interceptorNavConstant: number;
  minPlacementDistance: number;
  hitRadius: number;
  evasionMinDodge: number;
  evasionMaxDodge: number;
  tickRate: number;
  showSubGrid: boolean;
}

export const GameConfig: GameConfigParams = {
  gridSizeMacro: 100,
  killerBaseSpeed: 10,
  killerSpeedVariance: 0.2,
  killerDetectionRadius: 3,
  interceptorSpeedRatio: 1.0,
  interceptorNavConstant: 4,
  minPlacementDistance: 15,
  hitRadius: 1.0,
  evasionMinDodge: 50,
  evasionMaxDodge: 180,
  tickRate: 60,
  showSubGrid: true,
};

export function getGridSizeSub(): number {
  return GameConfig.gridSizeMacro * 10;
}
