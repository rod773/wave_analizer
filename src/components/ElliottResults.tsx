"use client"

import type { ElliottResult } from "@/lib/elliott/types"

interface Props {
  result: ElliottResult | null
}

export function ElliottResults({ result }: Props) {
  if (!result) return null

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground uppercase tracking-wider">Conteo</span>
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
            result.countType === "impulse"
              ? "bg-green-500/10 text-green-600 dark:text-green-400"
              : result.countType === "corrective"
              ? "bg-red-500/10 text-red-600 dark:text-red-400"
              : "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400"
          }`}
        >
          {result.countType === "impulse"
            ? "Impulso (1-2-3-4-5)"
            : result.countType === "corrective"
            ? "Corrección (A-B-C)"
            : "No claro"}
        </span>
      </div>

      {result.confidence.overall > 0 && (
        <div>
          <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
            Confianza: {result.confidence.overall}%
          </span>
          <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                result.confidence.overall > 70
                  ? "bg-green-500"
                  : result.confidence.overall > 50
                  ? "bg-yellow-500"
                  : "bg-red-500"
              }`}
              style={{ width: `${result.confidence.overall}%` }}
            />
          </div>
        </div>
      )}

      {result.correctivePattern && result.correctivePattern !== "unknown" && (
        <div className="text-xs text-foreground">
          Patrón correctivo: <span className="font-semibold capitalize">{result.correctivePattern}</span>
        </div>
      )}

      {result.waves.length > 0 && (
        <div className="grid grid-cols-5 gap-1.5">
          {result.waves.map((wave) => (
            <div
              key={wave.label}
              className="bg-muted rounded-lg p-2 text-center"
            >
              <span className="text-xs font-bold text-foreground block">
                Onda {wave.label}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {wave.startPrice.toFixed(2)} → {wave.endPrice.toFixed(2)}
              </span>
              <span className="text-[8px] text-muted-foreground block">{wave.degree}</span>
            </div>
          ))}
        </div>
      )}

      {result.fibLevels.length > 0 && (
        <div>
          <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
            Niveles Fibonacci
          </span>
          <div className="flex flex-wrap gap-1.5">
            {result.fibLevels.map((fib) => (
              <span
                key={fib.label}
                className="px-2 py-0.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded text-xs font-mono"
              >
                {fib.label}: {fib.price.toFixed(2)}
              </span>
            ))}
          </div>
        </div>
      )}

      {result.turningZones.length > 0 && (
        <div>
          <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
            Zonas probables de giro
          </span>
          <div className="space-y-1">
            {result.turningZones.map((z, i) => (
              <div key={i} className="text-xs text-foreground flex justify-between">
                <span>{z.label}</span>
                <span className="font-mono">{z.price.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.invalidation && (
        <div className={`rounded-lg p-2 ${
          result.invalidation.severity === "high"
            ? "bg-destructive/10"
            : "bg-yellow-500/10"
        }`}>
          <span className="text-xs font-semibold text-destructive block">
            Invalidación: {result.invalidation.price.toFixed(2)}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {result.invalidation.description}
          </span>
        </div>
      )}

      {result.rsi && result.rsi.values.length > 0 && (
        <div className="text-xs text-foreground">
          RSI: <span className="font-mono">{result.rsi.values[result.rsi.values.length - 1].toFixed(1)}</span>
          {result.rsi.divergence.length > 0 && (
            <span className="text-yellow-500 ml-1">
              ⚠ {result.rsi.divergence.length} divergencia(s)
            </span>
          )}
        </div>
      )}

      {result.macd && result.macd.macd.length > 0 && (
        <div className="text-xs text-foreground">
          MACD Hist: <span className="font-mono">{result.macd.histogram[result.macd.histogram.length - 1].toFixed(2)}</span>
        </div>
      )}

      {result.confirmations.length > 0 && (
        <div>
          <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
            Confirmaciones esperadas
          </span>
          <ul className="space-y-0.5">
            {result.confirmations.map((c, i) => (
              <li key={i} className="text-xs text-foreground flex items-start gap-1.5">
                <span className="text-green-500 mt-0.5">◆</span>
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.countType === "unclear" && result.confirmations.length > 0 && (
        <p className="text-sm text-muted-foreground italic">{result.confirmations[0]}</p>
      )}
    </div>
  )
}
