import type { AlertConfig, ElliottResult, Asset, Wave } from "./types"

export interface AlertEvent {
  type: "pattern_complete" | "invalidation" | "divergence" | "confidence_change"
  asset: Asset
  timestamp: number
  message: string
  result: ElliottResult
}

type AlertCallback = (event: AlertEvent) => void

const subscribers: AlertCallback[] = []

export function subscribeToAlerts(callback: AlertCallback) {
  subscribers.push(callback)
  return () => {
    const idx = subscribers.indexOf(callback)
    if (idx >= 0) subscribers.splice(idx, 1)
  }
}

function notify(event: AlertEvent) {
  subscribers.forEach((cb) => cb(event))
}

export function evaluateAlerts(
  asset: Asset,
  result: ElliottResult,
  config: AlertConfig,
  prevResult: ElliottResult | null,
) {
  const now = Date.now()

  if (config.onPatternComplete && result.countType !== "unclear") {
    if (!prevResult || prevResult.countType === "unclear") {
      notify({
        type: "pattern_complete",
        asset,
        timestamp: now,
        message: `Patrón ${result.countType} detectado en ${asset} con confianza ${result.confidence.overall}%`,
        result,
      })

      if (config.email && config.emailAddress) {
        sendEmailAlert(
          config.emailAddress,
          `Patrón Elliott detectado: ${asset}`,
          `Se detectó un patrón de tipo ${result.countType} en ${asset}.\nConfianza: ${result.confidence.overall}%\nOndas: ${result.waves.map((w) => w.label).join(", ")}`,
        )
      }
    }
  }

  if (config.onInvalidation && result.invalidation) {
    notify({
      type: "invalidation",
      asset,
      timestamp: now,
      message: `Conteo invalidado en ${asset}: ${result.invalidation.description}`,
      result,
    })
  }

  if (config.onDivergence) {
    const divergences = [
      ...(result.rsi?.divergence || []),
      ...(result.macd?.divergence || []),
    ]
    divergences.forEach((d) => {
      notify({
        type: "divergence",
        asset,
        timestamp: now,
        message: `${d.type === "bullish" ? "Bullish" : "Bearish"} divergence en ${asset}: ${d.description}`,
        result,
      })
    })
  }
}

export function createDefaultAlertConfig(): AlertConfig {
  return {
    push: true,
    email: false,
    emailAddress: "",
    onPatternComplete: true,
    onInvalidation: true,
    onDivergence: true,
    minConfidence: 60,
  }
}

export function sendEmailAlert(to: string, subject: string, body: string) {
  const mailto = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  try {
    window.open(mailto)
  } catch {
    console.warn("Email alert failed. Would send:", { to, subject, body })
  }
}
