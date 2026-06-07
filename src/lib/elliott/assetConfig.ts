import type { Asset } from "./types"

export interface AssetAdjustments {
  volatilityMultiplier: number
  trendBias: number
  fibExtensionPref: number[]
  fibRetracePref: number[]
  halvingCycleMonths: number
  seasonalityMonths: number[]
}

const BTC: AssetAdjustments = {
  volatilityMultiplier: 1.3,
  trendBias: 0.6,
  fibExtensionPref: [1.618, 2.0, 2.618, 3.618],
  fibRetracePref: [0.382, 0.5, 0.618, 0.786],
  halvingCycleMonths: 48,
  seasonalityMonths: [1, 4, 7, 10],
}

const ETH: AssetAdjustments = {
  volatilityMultiplier: 1.5,
  trendBias: 0.55,
  fibExtensionPref: [1.618, 2.618, 3.618, 4.236],
  fibRetracePref: [0.5, 0.618, 0.786, 0.886],
  halvingCycleMonths: 0,
  seasonalityMonths: [],
}

const XAUUSD: AssetAdjustments = {
  volatilityMultiplier: 0.6,
  trendBias: 0.5,
  fibExtensionPref: [1.272, 1.382, 1.5, 1.618],
  fibRetracePref: [0.236, 0.382, 0.5, 0.618],
  halvingCycleMonths: 0,
  seasonalityMonths: [1, 2, 8, 9, 11],
}

export const ASSET_ADJUSTMENTS: Record<Asset, AssetAdjustments> = {
  BTC,
  ETH,
  XAUUSD,
}

export function getAssetAdjustment(asset: Asset): AssetAdjustments {
  return ASSET_ADJUSTMENTS[asset]
}
