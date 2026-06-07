import type { Candle, Pivot } from "./types"

const DEPTH_MAP = { low: 5, medium: 3, high: 2 } as const

export function detectPivots(
  candles: Candle[],
  depth: "low" | "medium" | "high",
  sensitivity: number
): Pivot[] {
  const window = DEPTH_MAP[depth]
  const pivots: Pivot[] = []

  for (let i = window; i < candles.length - window; i++) {
    const left = candles.slice(i - window, i)
    const right = candles.slice(i + 1, i + window + 1)

    const isSwingHigh = left.every((c) => c.high <= candles[i].high) &&
      right.every((c) => c.high < candles[i].high)

    const isSwingLow = left.every((c) => c.low >= candles[i].low) &&
      right.every((c) => c.low > candles[i].low)

    if (isSwingHigh) {
      pivots.push({ index: i, price: candles[i].high, type: "high" })
    }
    if (isSwingLow) {
      pivots.push({ index: i, price: candles[i].low, type: "low" })
    }
  }

  return filterMinorPivots(pivots, sensitivity)
}

function filterMinorPivots(pivots: Pivot[], sensitivity: number): Pivot[] {
  if (pivots.length < 2) return pivots

  const threshold = sensitivity / 100
  const filtered: Pivot[] = [pivots[0]]

  for (let i = 1; i < pivots.length - 1; i++) {
    const prev = filtered[filtered.length - 1]
    const change = Math.abs(pivots[i].price - prev.price) / prev.price
    if (change >= threshold) {
      filtered.push(pivots[i])
    }
  }

  filtered.push(pivots[pivots.length - 1])
  return filtered
}
