"use client"

import type { ElliottSettings } from "@/lib/elliott/types"

interface Props {
  settings: ElliottSettings
  onChange: (settings: ElliottSettings) => void
  onAnalyze: () => void
  loading: boolean
}

export function ElliottSettingsPanel({ settings, onChange, onAnalyze, loading }: Props) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Elliott Settings</h3>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-muted-foreground block mb-1">Profundidad</label>
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            {(["low", "medium", "high"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChange({ ...settings, depth: d })}
                className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-md transition-all capitalize ${
                  settings.depth === d
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {d === "low" ? "Bajo" : d === "medium" ? "Medio" : "Alto"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs text-muted-foreground block mb-1">
            Sensibilidad de pivotes: {settings.pivotSensitivity}%
          </label>
          <input
            type="range"
            min={0.5}
            max={5}
            step={0.5}
            value={settings.pivotSensitivity}
            onChange={(e) =>
              onChange({ ...settings, pivotSensitivity: Number(e.target.value) })
            }
            className="w-full accent-primary"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={settings.showFibs}
            onChange={(e) =>
              onChange({ ...settings, showFibs: e.target.checked })
            }
            className="rounded border-border accent-primary"
          />
          Mostrar Fibs
        </label>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={settings.useRSI}
            onChange={(e) =>
              onChange({ ...settings, useRSI: e.target.checked })
            }
            className="rounded border-border accent-primary"
          />
          Usar RSI
        </label>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={settings.useMACD}
            onChange={(e) =>
              onChange({ ...settings, useMACD: e.target.checked })
            }
            className="rounded border-border accent-primary"
          />
          Usar MACD
        </label>
      </div>

      <button
        type="button"
        onClick={onAnalyze}
        disabled={loading}
        className="w-full h-9 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
      >
        {loading ? "Analizando..." : "Analizar ondas"}
      </button>
    </div>
  )
}
