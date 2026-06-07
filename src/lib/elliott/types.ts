export type Asset = "BTC" | "ETH" | "XAUUSD"

export type Timeframe = "1h" | "4h" | "1D" | "1W"

export interface Candle {
  time: number
  open: number
  high: number
  low: number
  close: number
}

export interface Pivot {
  index: number
  price: number
  type: "high" | "low"
}

export interface Wave {
  label: string
  degree: WaveDegree
  startIndex: number
  endIndex: number
  startPrice: number
  endPrice: number
  type: "impulse" | "corrective"
}

export type WaveDegree =
  | "Grand Supercycle"
  | "Supercycle"
  | "Cycle"
  | "Primary"
  | "Intermediate"
  | "Minor"
  | "Minute"
  | "Minuette"
  | "Subminuette"

export const WAVE_DEGREES: WaveDegree[] = [
  "Grand Supercycle",
  "Supercycle",
  "Cycle",
  "Primary",
  "Intermediate",
  "Minor",
  "Minute",
  "Minuette",
  "Subminuette",
]

export type CorrectivePattern =
  | "zigzag"
  | "flat"
  | "triangle"
  | "double_three"
  | "triple_three"
  | "unknown"

export interface FibLevel {
  level: number
  price: number
  label: string
  type: "retracement" | "extension"
}

export interface TurningZone {
  price: number
  label: string
  strength: "weak" | "moderate" | "strong"
}

export interface Invalidation {
  price: number
  description: string
  severity: "low" | "medium" | "high"
}

export interface RSIResult {
  values: number[]
  divergence: Divergence[]
}

export interface MACDResult {
  macd: number[]
  signal: number[]
  histogram: number[]
  divergence: Divergence[]
}

export interface Divergence {
  type: "bullish" | "bearish"
  index: number
  price: number
  description: string
}

export interface ConfidenceBreakdown {
  overall: number
  fibAlignment: number
  ruleAdherence: number
  divergenceConfirmation: number
  patternClarity: number
  details: string[]
}

export interface WaveOverride {
  enabled: boolean
  waves: Wave[]
}

export interface AlertConfig {
  push: boolean
  email: boolean
  emailAddress: string
  onPatternComplete: boolean
  onInvalidation: boolean
  onDivergence: boolean
  minConfidence: number
}

export interface BacktestTrade {
  entryIndex: number
  exitIndex: number
  entryPrice: number
  exitPrice: number
  direction: "long" | "short"
  patternType: "impulse" | "corrective"
  confidence: number
  pnl: number
  pnlPercent: number
  timestamp: number
}

export interface BacktestResult {
  trades: BacktestTrade[]
  totalTrades: number
  winRate: number
  avgPnlPercent: number
  totalPnlPercent: number
  maxDrawdown: number
  startDate: number
  endDate: number
}

export interface ElliottResult {
  countType: "impulse" | "corrective" | "unclear"
  correctivePattern: CorrectivePattern
  waves: Wave[]
  fibLevels: FibLevel[]
  turningZones: TurningZone[]
  invalidation: Invalidation | null
  confirmations: string[]
  confidence: ConfidenceBreakdown
  pivots: Pivot[]
  rsi: RSIResult | null
  macd: MACDResult | null
  manualOverride: WaveOverride
}

export interface ElliottSettings {
  depth: "low" | "medium" | "high"
  pivotSensitivity: number
  showFibs: boolean
  useRSI: boolean
  useMACD: boolean
  rsiPeriod: number
  macdFast: number
  macdSlow: number
  macdSignal: number
}

export interface AssetMeta {
  symbol: Asset
  name: string
  description: string
  color: string
  currentPrice: number
}
