import type {
  Candle, Pivot, Wave, ElliottResult, FibLevel, ElliottSettings,
  CorrectivePattern, WaveDegree, RSIResult, MACDResult, Divergence,
} from "./types"
import { calcFibRetracement, calcFibExtension, FIB_RETRACEMENTS, FIB_EXTENSIONS } from "./fibonacci"
import { scoreImpulse, scoreCorrective } from "./scoring"
import { calcRSI, calcMACD, detectRSIDivergence } from "./indicators"
import { WAVE_DEGREES } from "./types"

function buildWave(label: string, start: Pivot, end: Pivot, degree: WaveDegree, type: "impulse" | "corrective"): Wave {
  return {
    label,
    degree,
    startIndex: start.index,
    endIndex: end.index,
    startPrice: start.price,
    endPrice: end.price,
    type,
  }
}

function assignDegree(candleCount: number): WaveDegree {
  if (candleCount > 2000) return "Cycle"
  if (candleCount > 1000) return "Primary"
  if (candleCount > 500) return "Intermediate"
  if (candleCount > 200) return "Minor"
  if (candleCount > 100) return "Minute"
  return "Minuette"
}

function tryImpulseCount(
  pivots: Pivot[],
  candles: Candle[],
  degree: WaveDegree,
): { waves: Wave[]; confidence: ReturnType<typeof scoreImpulse>["confidence"]; correctivePattern: CorrectivePattern } | null {
  if (pivots.length < 6) return null

  let best: { waves: Wave[]; confidence: ReturnType<typeof scoreImpulse>["confidence"]; correctivePattern: CorrectivePattern } | null = null

  for (let start = 0; start <= pivots.length - 6; start++) {
    const p = pivots.slice(start, start + 6)
    const types = p.map((p) => p.type)

    const validBull = types[0] === "low" && types[1] === "high" && types[2] === "low" &&
      types[3] === "high" && types[4] === "low" && types[5] === "high"
    const validBear = types[0] === "high" && types[1] === "low" && types[2] === "high" &&
      types[3] === "low" && types[4] === "high" && types[5] === "low"

    if (!validBull && !validBear) continue

    const waves = [
      buildWave("1", p[0], p[1], degree, "impulse"),
      buildWave("2", p[1], p[2], degree, "corrective"),
      buildWave("3", p[2], p[3], degree, "impulse"),
      buildWave("4", p[3], p[4], degree, "corrective"),
      buildWave("5", p[4], p[5], degree, "impulse"),
    ]

    const scored = scoreImpulse(waves, candles, pivots)
    if (!best || scored.confidence.overall > best.confidence.overall) {
      best = {
        waves: scored.waves,
        confidence: scored.confidence,
        correctivePattern: "unknown",
      }
    }
  }

  return best
}

function tryCorrectiveCount(
  pivots: Pivot[],
  candles: Candle[],
  degree: WaveDegree,
): { waves: Wave[]; confidence: ReturnType<typeof scoreCorrective>["confidence"]; correctivePattern: CorrectivePattern } | null {
  if (pivots.length < 4) return null

  let best: { waves: Wave[]; confidence: ReturnType<typeof scoreCorrective>["confidence"]; correctivePattern: CorrectivePattern } | null = null

  for (let start = 0; start <= pivots.length - 4; start++) {
    const p = pivots.slice(start, start + 4)
    const types = p.map((p) => p.type)

    const validBull = types[0] === "high" && types[1] === "low" && types[2] === "high" && types[3] === "low"
    const validBear = types[0] === "low" && types[1] === "high" && types[2] === "low" && types[3] === "high"

    if (!validBull && !validBear) continue

    const waves = [
      buildWave("A", p[0], p[1], degree, "corrective"),
      buildWave("B", p[1], p[2], degree, "corrective"),
      buildWave("C", p[2], p[3], degree, "corrective"),
    ]

    const scored = scoreCorrective(waves, candles, pivots)
    if (!best || scored.confidence.overall > best.confidence.overall) {
      best = {
        waves: scored.waves,
        confidence: scored.confidence,
        correctivePattern: scored.correctivePattern,
      }
    }
  }

  return best
}

function tryTriangleCount(
  pivots: Pivot[],
  candles: Candle[],
  degree: WaveDegree,
): { waves: Wave[]; confidence: ReturnType<typeof scoreImpulse>["confidence"]; correctivePattern: CorrectivePattern } | null {
  if (pivots.length < 6) return null

  for (let start = 0; start <= pivots.length - 6; start++) {
    const p = pivots.slice(start, start + 6)
    const types = p.map((p) => p.type)

    const validTriBull = types[0] === "high" && types[1] === "low" && types[2] === "high" &&
      types[3] === "low" && types[4] === "high" && types[5] === "low"
    const validTriBear = types[0] === "low" && types[1] === "high" && types[2] === "low" &&
      types[3] === "high" && types[4] === "low" && types[5] === "high"

    if (!validTriBull && !validTriBear) continue

    let converging = true
    for (let i = 1; i < 5; i++) {
      const prevRange = Math.abs(p[i].price - p[i - 1].price)
      const currRange = Math.abs(p[i + 1].price - p[i].price)
      if (currRange > prevRange) { converging = false; break }
    }

    if (!converging) continue

    const waves = [
      buildWave("A", p[0], p[1], degree, "corrective"),
      buildWave("B", p[1], p[2], degree, "corrective"),
      buildWave("C", p[2], p[3], degree, "corrective"),
      buildWave("D", p[3], p[4], degree, "corrective"),
      buildWave("E", p[4], p[5], degree, "corrective"),
    ]

    return {
      waves,
      confidence: {
        overall: 65,
        fibAlignment: 50,
        ruleAdherence: 70,
        divergenceConfirmation: 50,
        patternClarity: 80,
        details: ["Patrón de triángulo detectado: ondas convergentes A-B-C-D-E"],
      },
      correctivePattern: "triangle",
    }
  }

  return null
}

export function analyzeElliott(
  candles: Candle[],
  pivots: Pivot[],
  settings: ElliottSettings,
): ElliottResult {
  const degree = assignDegree(candles.length)

  const impulse = tryImpulseCount(pivots, candles, degree)
  const corrective = tryCorrectiveCount(pivots, candles, degree)
  const triangle = tryTriangleCount(pivots, candles, degree)

  const rsi: RSIResult | null = settings.useRSI
    ? { values: calcRSI(candles, settings.rsiPeriod), divergence: detectRSIDivergence(candles, calcRSI(candles, settings.rsiPeriod)) }
    : null

  const macd: MACDResult | null = settings.useMACD
    ? calcMACD(candles, settings.macdFast, settings.macdSlow, settings.macdSignal)
    : null

  const allDivergences: Divergence[] = [
    ...(rsi?.divergence || []),
    ...(macd?.divergence || []),
  ]

  const candidates: Array<{
    type: "impulse" | "corrective"
    waves: Wave[]
    confidence: ReturnType<typeof scoreImpulse>["confidence"]
    correctivePattern: CorrectivePattern
  }> = []

  if (impulse) candidates.push({ type: "impulse", ...impulse, correctivePattern: impulse.correctivePattern })
  if (corrective) candidates.push({ type: "corrective", ...corrective, correctivePattern: corrective.correctivePattern })
  if (triangle) candidates.push({ type: "corrective", ...triangle, correctivePattern: triangle.correctivePattern })

  candidates.sort((a, b) => b.confidence.overall - a.confidence.overall)

  const CONFIDENCE_THRESHOLD = 40

  if (candidates.length > 0 && candidates[0].confidence.overall >= CONFIDENCE_THRESHOLD) {
    const best = candidates[0]
    const fibLevels = calcFinalFibs(best.waves, best.type)
    const rsiBoost = allDivergences.length > 0 ? 10 : 0
    const confidence = {
      ...best.confidence,
      divergenceConfirmation: Math.min(100, best.confidence.divergenceConfirmation + rsiBoost),
      overall: Math.min(100, best.confidence.overall + (allDivergences.length > 0 ? 5 : 0)),
    }

    return buildFinalResult(best.type, best.correctivePattern, best.waves, fibLevels, pivots, confidence, allDivergences, rsi, macd)
  }

  if (impulse && impulse.confidence.overall >= CONFIDENCE_THRESHOLD) {
    const fibLevels = calcFinalFibs(impulse.waves, "impulse")
    const confidence = {
      ...impulse.confidence,
      divergenceConfirmation: allDivergences.length > 0 ? 60 : 50,
    }
    return buildFinalResult("impulse", "unknown", impulse.waves, fibLevels, pivots, confidence, allDivergences, rsi, macd)
  }

  if (corrective && corrective.confidence.overall >= CONFIDENCE_THRESHOLD) {
    const fibLevels = calcFinalFibs(corrective.waves, "corrective")
    return buildFinalResult("corrective", corrective.correctivePattern, corrective.waves, fibLevels, pivots, corrective.confidence, allDivergences, rsi, macd)
  }

  return {
    countType: "unclear",
    correctivePattern: "unknown",
    waves: [],
    fibLevels: [],
    turningZones: pivots.slice(-4).map((p) => ({
      price: p.price,
      label: p.type === "high" ? "Resistencia" : "Soporte",
      strength: "moderate" as const,
    })),
    invalidation: null,
    confirmations: ["No hay suficiente claridad para conteo"],
    confidence: {
      overall: 0,
      fibAlignment: 0,
      ruleAdherence: 0,
      divergenceConfirmation: allDivergences.length > 0 ? 30 : 0,
      patternClarity: 0,
      details: ["No hay suficiente claridad para conteo"],
    },
    pivots,
    rsi,
    macd,
    manualOverride: { enabled: false, waves: [] },
  }
}

function calcFinalFibs(waves: Wave[], type: "impulse" | "corrective"): FibLevel[] {
  const fibs: FibLevel[] = []

  if (type === "impulse" && waves.length >= 3) {
    const w1Start = Math.min(waves[0].startPrice, waves[0].endPrice)
    const w1End = Math.max(waves[0].startPrice, waves[0].endPrice)
    fibs.push(...calcFibExtension(w1Start, w1End, FIB_EXTENSIONS))

    if (waves.length >= 4) {
      const w3Start = Math.min(waves[2].startPrice, waves[2].endPrice)
      const w3End = Math.max(waves[2].startPrice, waves[2].endPrice)
      fibs.push(...calcFibRetracement(w3End, w3Start, [0.236, 0.382]))
    }
  }

  if (type === "corrective" && waves.length >= 2) {
    const aHigh = Math.max(waves[0].startPrice, waves[0].endPrice)
    const aLow = Math.min(waves[0].startPrice, waves[0].endPrice)
    fibs.push(...calcFibRetracement(aHigh, aLow, FIB_RETRACEMENTS))
  }

  return fibs
}

function buildFinalResult(
  countType: "impulse" | "corrective",
  correctivePattern: CorrectivePattern,
  waves: Wave[],
  fibLevels: FibLevel[],
  pivots: Pivot[],
  confidence: ElliottResult["confidence"],
  divergences: Divergence[],
  rsi: RSIResult | null,
  macd: MACDResult | null,
): ElliottResult {
  const lastWave = waves[waves.length - 1]
  const turningZones: ElliottResult["turningZones"] = [
    {
      price: lastWave.endPrice,
      label: countType === "impulse" ? "Posible fin de onda 5" : "Posible fin de C",
      strength: confidence.overall > 70 ? "strong" : confidence.overall > 50 ? "moderate" : "weak",
    },
  ]

  const invalidation: ElliottResult["invalidation"] = countType === "impulse" && waves.length >= 4
    ? {
        price: Math.min(waves[1].startPrice, waves[1].endPrice),
        description: "Precio bajo inicio de onda 1 invalida conteo impulse",
        severity: "high",
      }
    : countType === "corrective" && waves.length >= 1
    ? {
        price: waves[0].startPrice,
        description: "Retorno a inicio de A invalida conteo correctivo",
        severity: "medium",
      }
    : null

  const confirmations = buildConfirmations(countType, correctivePattern, fibLevels, divergences)

  return {
    countType,
    correctivePattern,
    waves,
    fibLevels,
    turningZones,
    invalidation,
    confirmations,
    confidence,
    pivots,
    rsi,
    macd,
    manualOverride: { enabled: false, waves: [] },
  }
}

function buildConfirmations(
  type: string,
  _pattern: CorrectivePattern,
  fibLevels: FibLevel[],
  divergences: Divergence[],
): string[] {
  const msgs: string[] = []

  if (type === "impulse") {
    msgs.push("Buscar corrección A-B-C después de onda 5")
    if (fibLevels.length > 0) {
      msgs.push(`Proyección fib en ${fibLevels[0].label}: ${fibLevels[0].price.toFixed(2)}`)
    }
  } else {
    msgs.push("Buscar nuevo impulso después de corrección")
  }

  divergences.forEach((d) => msgs.push(`⚠ ${d.description}`))

  return msgs
}
