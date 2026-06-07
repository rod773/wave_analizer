import type { Candle, RSIResult, MACDResult, Divergence } from "./types"

export function calcRSI(candles: Candle[], period: number = 14): number[] {
  const changes: number[] = []
  for (let i = 1; i < candles.length; i++) {
    changes.push(candles[i].close - candles[i - 1].close)
  }

  const rsi: number[] = new Array(candles.length).fill(50)
  let avgGain = 0
  let avgLoss = 0

  for (let i = 0; i < period && i < changes.length; i++) {
    if (changes[i] > 0) avgGain += changes[i]
    else avgLoss += Math.abs(changes[i])
  }
  avgGain /= period
  avgLoss /= period

  rsi[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss)

  for (let i = period + 1; i < candles.length; i++) {
    const change = changes[i - 1]
    avgGain = (avgGain * (period - 1) + (change > 0 ? change : 0)) / period
    avgLoss = (avgLoss * (period - 1) + (change < 0 ? Math.abs(change) : 0)) / period
    rsi[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss)
  }

  return rsi
}

export function calcMACD(
  candles: Candle[],
  fast: number = 12,
  slow: number = 26,
  signal: number = 9
): MACDResult {
  const closes = candles.map((c) => c.close)
  const emaFast = calcEMA(closes, fast)
  const emaSlow = calcEMA(closes, slow)

  const macdLine: number[] = []
  for (let i = 0; i < closes.length; i++) {
    macdLine.push(emaFast[i] - emaSlow[i])
  }

  const signalLine = calcEMA(macdLine, signal)
  const histogram: number[] = []
  for (let i = 0; i < macdLine.length; i++) {
    histogram.push(macdLine[i] - signalLine[i])
  }

  const divergence = detectDivergence(candles, macdLine)

  return { macd: macdLine, signal: signalLine, histogram, divergence }
}

function calcEMA(data: number[], period: number): number[] {
  const result: number[] = new Array(data.length).fill(0)
  const k = 2 / (period + 1)
  let sum = 0

  for (let i = 0; i < period && i < data.length; i++) {
    sum += data[i]
  }
  result[period - 1] = sum / period

  for (let i = period; i < data.length; i++) {
    result[i] = (data[i] - result[i - 1]) * k + result[i - 1]
  }

  return result
}

export function detectRSIDivergence(
  candles: Candle[],
  rsi: number[],
  lookback: number = 30
): Divergence[] {
  const divergences: Divergence[] = []

  for (let i = lookback; i < candles.length; i++) {
    const slice = candles.slice(i - lookback, i + 1)
    const rsiSlice = rsi.slice(i - lookback, i + 1)
    const highIdx = slice.reduce((max, c, idx) => (c.high > slice[max].high ? idx : max), 0)
    const lowIdx = slice.reduce((min, c, idx) => (c.low < slice[min].low ? idx : min), 0)

    if (i - lookback + highIdx < i && rsiSlice[highIdx] > rsiSlice[rsiSlice.length - 1] &&
        slice[highIdx].high < slice[slice.length - 1].high) {
      divergences.push({
        type: "bearish",
        index: i,
        price: candles[i].high,
        description: `Bearish RSI divergence at index ${i}`,
      })
    }

    if (i - lookback + lowIdx < i && rsiSlice[lowIdx] < rsiSlice[rsiSlice.length - 1] &&
        slice[lowIdx].low > slice[slice.length - 1].low) {
      divergences.push({
        type: "bullish",
        index: i,
        price: candles[i].low,
        description: `Bullish RSI divergence at index ${i}`,
      })
    }
  }

  return divergences
}

function detectDivergence(candles: Candle[], macdLine: number[]): Divergence[] {
  const divergences: Divergence[] = []
  const lookback = 20

  for (let i = lookback; i < candles.length; i++) {
    const priceSlice = candles.slice(i - lookback, i + 1)
    const macdSlice = macdLine.slice(i - lookback, i + 1)

    const priceHighIdx = priceSlice.reduce((max, c, idx) => (c.high > priceSlice[max].high ? idx : max), 0)
    const macdHighIdx = macdSlice.reduce((max, v, idx) => (v > macdSlice[max] ? idx : max), 0)

    if (priceHighIdx < priceSlice.length - 1 && macdHighIdx < macdSlice.length - 1 &&
        priceSlice[priceHighIdx].high < priceSlice[priceSlice.length - 1].high &&
        macdSlice[macdHighIdx] > macdSlice[macdSlice.length - 1]) {
      divergences.push({
        type: "bearish",
        index: i,
        price: candles[i].high,
        description: "Bearish MACD divergence",
      })
    }
  }

  return divergences
}
