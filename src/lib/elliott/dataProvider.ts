import type { Candle, Asset, Timeframe } from "./types"
import { ASSET_ADJUSTMENTS } from "./assetConfig"

function mulberry32(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function generateTrend(seed: number, length: number): number[] {
  const rng = mulberry32(seed)
  const trend: number[] = []
  let value = 0
  for (let i = 0; i < length; i++) {
    value += (rng() - 0.48) * 0.3
    trend.push(value)
  }
  return trend
}

function generateHalvingCycles(months: number, length: number): number[] {
  if (months === 0) return new Array(length).fill(0)
  const cycle: number[] = []
  for (let i = 0; i < length; i++) {
    const phase = ((i / (months * 30)) * Math.PI * 2) % (Math.PI * 2)
    cycle.push(Math.sin(phase) * 0.15 + Math.sin(phase * 2) * 0.05)
  }
  return cycle
}

function generateGoldSeasonality(length: number): number[] {
  const season: number[] = []
  for (let i = 0; i < length; i++) {
    const month = new Date(Date.now() - (length - i) * 86400000).getMonth()
    const strongMonths = [1, 2, 8, 9, 11]
    season.push(strongMonths.includes(month) ? 0.03 : -0.01)
  }
  return season
}

function generateCandles(
  basePrice: number,
  asset: Asset,
  count: number,
  seed: number
): Candle[] {
  const rng = mulberry32(seed)
  const config = ASSET_ADJUSTMENTS[asset]
  const trend = generateTrend(seed + 100, count)
  const halving = generateHalvingCycles(config.halvingCycleMonths, count)
  const seasonality = asset === "XAUUSD" ? generateGoldSeasonality(count) : new Array(count).fill(0)

  const candles: Candle[] = []
  let price = basePrice
  const now = Date.now()
  const dayMs = 86400000

  for (let i = 0; i < count; i++) {
    const trendFactor = trend[i] * 0.005
    const halvingFactor = halving[i] || 0
    const seasonFactor = seasonality[i] || 0
    const noise = (rng() - 0.5) * config.volatilityMultiplier * 0.015
    const drift = trendFactor + halvingFactor + seasonFactor + noise
    const intraVol = price * config.volatilityMultiplier * 0.008

    const open = price
    const close = price * (1 + drift)
    const high = Math.max(open, close) + rng() * intraVol
    const low = Math.min(open, close) - rng() * intraVol

    candles.push({
      time: now - (count - i) * dayMs,
      open: Math.max(open, 1),
      high: Math.max(high, 1),
      low: Math.max(low, 1),
      close: Math.max(close, 1),
    })

    price = close
  }

  return candles
}

const ASSET_CONFIG: Record<Asset, { price: number; seed: number }> = {
  BTC: { price: 67500, seed: 42 },
  ETH: { price: 3450, seed: 123 },
  XAUUSD: { price: 2380, seed: 500 },
}

const TIMEFRAME_MULTIPLIER: Record<Timeframe, number> = {
  "1h": 1,
  "4h": 4,
  "1D": 24,
  "1W": 168,
}

export function getMockData(asset: Asset, timeframe: Timeframe): Candle[] {
  const config = ASSET_CONFIG[asset]
  const days = timeframe === "1W" ? 1825 : timeframe === "1D" ? 365 * 5 : 365
  const count = Math.max(100, Math.floor((days * 24) / TIMEFRAME_MULTIPLIER[timeframe]))
  return generateCandles(config.price, asset, Math.min(count, 5000), config.seed)
}

export interface RealDataConfig {
  baseUrl: string
  apiKey?: string
}

let realDataConfig: RealDataConfig | null = null

export function configureRealData(config: RealDataConfig) {
  realDataConfig = config
}

export async function fetchRealData(
  asset: Asset,
  timeframe: Timeframe,
  days: number = 365
): Promise<Candle[]> {
  if (!realDataConfig) {
    throw new Error("Real data not configured. Call configureRealData() first.")
  }

  const symbolMap: Record<Asset, string> = {
    BTC: "BTCUSDT",
    ETH: "ETHUSDT",
    XAUUSD: "XAUUSD",
  }

  const url = `${realDataConfig.baseUrl}/klines?symbol=${symbolMap[asset]}&interval=${timeframe}&limit=${days}`

  const headers: Record<string, string> = {}
  if (realDataConfig.apiKey) {
    headers["X-API-Key"] = realDataConfig.apiKey
  }

  const res = await fetch(url, { headers })
  if (!res.ok) throw new Error(`Failed to fetch data: ${res.statusText}`)

  const data = await res.json()
  return data.map((d: unknown[]) => ({
    time: Number(d[0]),
    open: Number(d[1]),
    high: Number(d[2]),
    low: Number(d[3]),
    close: Number(d[4]),
  }))
}

export const ASSETS: { symbol: Asset; name: string; description: string; color: string; currentPrice: number }[] = [
  { symbol: "BTC", name: "Bitcoin", description: "BTC/USD", color: "#f7931a", currentPrice: 67500 },
  { symbol: "ETH", name: "Ethereum", description: "ETH/USD", color: "#627eea", currentPrice: 3450 },
  { symbol: "XAUUSD", name: "Oro (XAU/USD)", description: "Oro spot", color: "#d4af37", currentPrice: 2380 },
]

export const TIMEFRAMES: Timeframe[] = ["1h", "4h", "1D", "1W"]
