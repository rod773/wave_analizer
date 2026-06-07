import type { Candle, Wave, Pivot, CorrectivePattern, ConfidenceBreakdown } from "./types"

export interface ScoredCount {
  waves: Wave[]
  confidence: ConfidenceBreakdown
  correctivePattern: CorrectivePattern
  reasons: string[]
}

function makeConfidence(
  fibAlignment: number,
  ruleAdherence: number,
  divergenceConfirmation: number,
  patternClarity: number,
  details: string[]
): ConfidenceBreakdown {
  const overall = Math.round(
    (fibAlignment + ruleAdherence + divergenceConfirmation + patternClarity) / 4
  )
  return {
    overall,
    fibAlignment,
    ruleAdherence,
    divergenceConfirmation,
    patternClarity,
    details,
  }
}

export function scoreImpulse(
  waves: Wave[],
  _candles: Candle[],
  _pivots: Pivot[]
): ScoredCount {
  if (waves.length !== 5) {
    return {
      waves,
      confidence: makeConfidence(0, 0, 0, 0, ["No son 5 ondas"]),
      correctivePattern: "unknown",
      reasons: ["No son 5 ondas"],
    }
  }

  const details: string[] = []
  const w1 = waves[0], w2 = waves[1], w3 = waves[2], w4 = waves[3], w5 = waves[4]
  const r1 = Math.abs(w1.endPrice - w1.startPrice)
  const r3 = Math.abs(w3.endPrice - w3.startPrice)
  const r5 = Math.abs(w5.endPrice - w5.startPrice)
  const isBullish = w1.endPrice > w1.startPrice

  let ruleScore = 100
  let fibScore = 50

  if (r3 >= r1 && r3 >= r5) {
    ruleScore += 0
    details.push("✓ Onda 3 no es la más corta")
  } else {
    ruleScore -= 40
    details.push("✗ Onda 3 es la más corta (invalida conteo)")
  }

  const retrace2 = r1 > 0 ? Math.abs(w2.endPrice - w2.startPrice) / r1 : 0
  if (retrace2 < 1.0) {
    ruleScore += 10
    if (retrace2 >= 0.5 && retrace2 <= 0.786) {
      fibScore += 25
      details.push(`✓ Onda 2 retrocedió ${(retrace2 * 100).toFixed(0)}% (rango fib 50-78.6%)`)
    } else {
      details.push(`~ Onda 2 retrocedió ${(retrace2 * 100).toFixed(0)}%`)
    }
  } else {
    ruleScore -= 50
    details.push("✗ Onda 2 retrajo 100%+ de onda 1 (invalida conteo)")
  }

  const w1End = w1.endPrice
  if (isBullish) {
    const w4Low = Math.min(w4.startPrice, w4.endPrice)
    if (w4Low > w1End) {
      ruleScore += 15
      details.push("✓ Onda 4 no solapa onda 1")
    } else {
      ruleScore -= 30
      details.push("✗ Onda 4 solapa onda 1")
    }
  } else {
    const w4High = Math.max(w4.startPrice, w4.endPrice)
    if (w4High < w1End) {
      ruleScore += 15
      details.push("✓ Onda 4 no solapa onda 1")
    } else {
      ruleScore -= 30
      details.push("✗ Onda 4 solapa onda 1")
    }
  }

  const w3Fib = r1 > 0 ? r3 / r1 : 0
  if (w3Fib >= 1.618 && w3Fib <= 2.618) {
    fibScore += 30
    details.push(`✓ Onda 3 = ${w3Fib.toFixed(2)}x onda 1 (rango ideal 1.618-2.618)`)
  } else if (w3Fib >= 1.0) {
    fibScore += 10
    details.push(`~ Onda 3 = ${w3Fib.toFixed(2)}x onda 1`)
  } else {
    fibScore -= 10
    details.push(`✗ Onda 3 = ${w3Fib.toFixed(2)}x onda 1 (menor que onda 1)`)
  }

  const w5Fib = r1 > 0 ? r5 / r1 : 0
  if (w5Fib >= 0.618 && w5Fib <= 1.618) {
    fibScore += 15
    details.push(`✓ Onda 5 = ${w5Fib.toFixed(2)}x onda 1`)
  }

  ruleScore = Math.max(0, Math.min(100, ruleScore))
  fibScore = Math.max(0, Math.min(100, fibScore))

  return {
    waves,
    confidence: makeConfidence(fibScore, ruleScore, 50, 70, details),
    correctivePattern: "unknown",
    reasons: details,
  }
}

export function scoreCorrective(
  waves: Wave[],
  _candles: Candle[],
  _pivots: Pivot[]
): ScoredCount {
  if (waves.length !== 3) {
    return {
      waves,
      confidence: makeConfidence(0, 0, 0, 0, ["No son 3 ondas"]),
      correctivePattern: "unknown",
      reasons: ["No son 3 ondas"],
    }
  }

  const details: string[] = []
  const wA = waves[0], wB = waves[1], wC = waves[2]
  const rA = Math.abs(wA.endPrice - wA.startPrice)
  const rB = Math.abs(wB.endPrice - wB.startPrice)
  const rC = Math.abs(wC.endPrice - wC.startPrice)
  const isBullish = wA.endPrice > wA.startPrice

  let ruleScore = 70
  let fibScore = 50
  let pattern: CorrectivePattern = "zigzag"

  const bRetrace = rA > 0 ? rB / rA : 0

  if (bRetrace < 0.382) {
    pattern = "zigzag"
    ruleScore += 10
    details.push(`✓ Zigzag: B retrocedió ${(bRetrace * 100).toFixed(0)}% de A`)
  } else if (bRetrace >= 0.382 && bRetrace <= 0.618) {
    pattern = "flat"
    ruleScore += 5
    details.push(`~ Posible FLAT: B = ${(bRetrace * 100).toFixed(0)}% de A`)
  } else if (bRetrace > 0.618 && bRetrace < 1.0) {
    pattern = "flat"
    details.push(`~ FLAT expandida: B = ${(bRetrace * 100).toFixed(0)}% de A`)
  } else {
    pattern = "flat"
    ruleScore -= 10
    details.push(`~ B > 100% de A (FLAT running)`)
  }

  const cRatio = rA > 0 ? rC / rA : 0
  if (pattern === "zigzag" && cRatio >= 1.0 && cRatio <= 1.618) {
    fibScore += 30
    details.push(`✓ C = ${cRatio.toFixed(2)}x A (rango zigzag 1.0-1.618)`)
  } else if (pattern === "flat" && cRatio >= 0.618 && cRatio <= 1.0) {
    fibScore += 20
    details.push(`~ C = ${cRatio.toFixed(2)}x A (rango FLAT 0.618-1.0)`)
  } else {
    fibScore -= 10
    details.push(`~ C = ${cRatio.toFixed(2)}x A (fuera de rango típico)`)
  }

  const cExtended = isBullish
    ? wC.endPrice < wA.startPrice
    : wC.endPrice > wA.startPrice
  if (cExtended) {
    fibScore += 10
    details.push("✓ C extendió más allá de A")
  }

  ruleScore = Math.max(0, Math.min(100, ruleScore))
  fibScore = Math.max(0, Math.min(100, fibScore))

  return {
    waves,
    confidence: makeConfidence(fibScore, ruleScore, 50, 60, details),
    correctivePattern: pattern,
    reasons: details,
  }
}
