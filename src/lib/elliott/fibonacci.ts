import type { FibLevel } from "./types"

export const FIB_RETRACEMENTS = [0.236, 0.382, 0.5, 0.618, 0.786] as const
export const FIB_EXTENSIONS = [1.272, 1.382, 1.5, 1.618, 2.0, 2.618] as const

export function calcFibRetracement(
  high: number,
  low: number,
  levels: readonly number[] = FIB_RETRACEMENTS
): FibLevel[] {
  const range = high - low
  return levels.map((level) => ({
    level,
    price: high - range * level,
    label: `${(level * 100).toFixed(1)}%`,
    type: "retracement" as const,
  }))
}

export function calcFibExtension(
  wave1Start: number,
  wave1End: number,
  levels: readonly number[] = FIB_EXTENSIONS
): FibLevel[] {
  const wave1Range = Math.abs(wave1End - wave1Start)
  const bullish = wave1End > wave1Start
  return levels.map((level) => ({
    level,
    price: wave1End + (bullish ? 1 : -1) * wave1Range * level,
    label: `${level.toFixed(3)}x`,
    type: "extension" as const,
  }))
}

export function calcFibProjection(
  pointA: number,
  pointB: number,
  pointC: number,
  extension: number = 1.618
): number {
  const ab = Math.abs(pointB - pointA)
  const direction = Math.sign(pointB - pointA)
  return pointC + direction * ab * extension
}
