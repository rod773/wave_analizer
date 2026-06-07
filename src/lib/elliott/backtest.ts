import type { Candle, Asset, Timeframe, BacktestResult, BacktestTrade, ElliottSettings } from "./types"
import { getMockData } from "./dataProvider"
import { detectPivots } from "./pivots"
import { analyzeElliott } from "./countElliott"

export interface BacktestParams {
  asset: Asset
  timeframe: Timeframe
  settings: ElliottSettings
  years?: number
}

export async function runBacktest(params: BacktestParams): Promise<BacktestResult> {
  const { asset, timeframe, settings } = params
  const candles = getMockData(asset, timeframe)

  const trades: BacktestTrade[] = []
  const step = timeframe === "1h" ? 24 : timeframe === "4h" ? 6 : timeframe === "1D" ? 1 : 7

  for (let i = Math.floor(candles.length * 0.1); i < candles.length; i += step) {
    const slice = candles.slice(0, i)
    const pivots = detectPivots(slice, settings.depth, settings.pivotSensitivity)
    const result = analyzeElliott(slice, pivots, settings)

    if (result.countType === "unclear" || result.waves.length === 0) continue
    if (result.confidence.overall < 50) continue

    const lastWave = result.waves[result.waves.length - 1]
    const firstWave = result.waves[0]
    const exitIndex = Math.min(i + step * 5, candles.length - 1)

    const isBullish = lastWave.endPrice > lastWave.startPrice
    const pnl = candles[exitIndex].close - lastWave.endPrice
    const pnlPercent = (pnl / lastWave.endPrice) * 100

    trades.push({
      entryIndex: lastWave.endIndex,
      exitIndex,
      entryPrice: lastWave.endPrice,
      exitPrice: candles[exitIndex].close,
      direction: isBullish ? "long" : "short",
      patternType: result.countType,
      confidence: result.confidence.overall,
      pnl: isBullish ? pnl : -pnl,
      pnlPercent: isBullish ? pnlPercent : -pnlPercent,
      timestamp: candles[lastWave.endIndex].time,
    })
  }

  const totalTrades = trades.length
  if (totalTrades === 0) {
    return {
      trades: [],
      totalTrades: 0,
      winRate: 0,
      avgPnlPercent: 0,
      totalPnlPercent: 0,
      maxDrawdown: 0,
      startDate: candles[0]?.time || 0,
      endDate: candles[candles.length - 1]?.time || 0,
    }
  }

  const wins = trades.filter((t) => t.pnlPercent > 0)
  const winRate = (wins.length / totalTrades) * 100
  const avgPnlPercent = trades.reduce((s, t) => s + t.pnlPercent, 0) / totalTrades
  const totalPnlPercent = trades.reduce((s, t) => s + t.pnlPercent, 0)
  const maxDrawdown = trades.reduce((max, t) => Math.min(max, t.pnlPercent), 0)

  return {
    trades,
    totalTrades,
    winRate,
    avgPnlPercent,
    totalPnlPercent,
    maxDrawdown,
    startDate: candles[0]?.time || 0,
    endDate: candles[candles.length - 1]?.time || 0,
  }
}

export function exportWaveLogs(trades: BacktestTrade[]): string {
  const header = "timestamp,entryPrice,exitPrice,direction,patternType,confidence,pnlPercent"
  const rows = trades.map((t) =>
    `${t.timestamp},${t.entryPrice.toFixed(2)},${t.exitPrice.toFixed(2)},${t.direction},${t.patternType},${t.confidence},${t.pnlPercent.toFixed(2)}`
  )
  return [header, ...rows].join("\n")
}
