"use client"

import { useState, useCallback, useMemo } from "react"
import type { Asset, Timeframe, ElliottSettings, ElliottResult } from "@/lib/elliott/types"
import { detectPivots, getMockData, analyzeElliott, ASSETS } from "@/lib/elliott"
import { AssetSelector } from "@/components/AssetSelector"
import { TimeframeSelector } from "@/components/TimeframeSelector"
import { ElliottSettingsPanel } from "@/components/ElliottSettingsPanel"
import { ElliottResults } from "@/components/ElliottResults"
import { PriceChart } from "@/components/PriceChart"

export default function Home() {
  const [asset, setAsset] = useState<Asset>("BTC")
  const [timeframe, setTimeframe] = useState<Timeframe>("4h")
  const [settings, setSettings] = useState<ElliottSettings>({
    depth: "medium",
    pivotSensitivity: 2,
    showFibs: true,
    useRSI: true,
    useMACD: true,
    rsiPeriod: 14,
    macdFast: 12,
    macdSlow: 26,
    macdSignal: 9,
  })
  const [result, setResult] = useState<ElliottResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<{ asset: Asset; result: ElliottResult; time: number }[]>([])

  const candles = useMemo(() => getMockData(asset, timeframe), [asset, timeframe])
  const pivots = useMemo(
    () => detectPivots(candles, settings.depth, settings.pivotSensitivity),
    [candles, settings.depth, settings.pivotSensitivity]
  )
  const assetColor = useMemo(
    () => ASSETS.find((a) => a.symbol === asset)?.color ?? "#888",
    [asset]
  )

  const handleAnalyze = useCallback(() => {
    setLoading(true)
    const task = async () => {
      await new Promise((r) => setTimeout(r, 400))
      const res = analyzeElliott(candles, pivots, settings)
      setResult(res)
      setHistory((prev) => {
        const next = [{ asset, result: res, time: Date.now() }, ...prev]
        try { localStorage.setItem("ew-history", JSON.stringify(next.slice(0, 20))) } catch {}
        return next.slice(0, 20)
      })
      setLoading(false)
    }
    task()
  }, [candles, pivots, settings, asset])

  return (
    <div className="min-h-screen bg-background text-foreground p-4 md:p-6 max-w-7xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Elliott Wave Analyzer</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Análisis de Ondas de Elliott para BTC, ETH y Oro
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <AssetSelector value={asset} onChange={setAsset} />
        <TimeframeSelector value={timeframe} onChange={setTimeframe} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <PriceChart
            candles={candles}
            pivots={pivots}
            result={result}
            showFibs={settings.showFibs}
            assetColor={assetColor}
          />
        </div>

        <div className="space-y-4">
          <ElliottSettingsPanel
            settings={settings}
            onChange={setSettings}
            onAnalyze={handleAnalyze}
            loading={loading}
          />

          {result && (
            <div className="rounded-xl border border-border bg-card p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">Resultados</h3>
              <ElliottResults result={result} />
            </div>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-foreground mb-3 uppercase tracking-wider">
            Historial de análisis
          </h2>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {history.map((entry, i) => (
              <button
                key={entry.time}
                type="button"
                onClick={() => {
                  setAsset(entry.asset)
                  setResult(entry.result)
                }}
                className="shrink-0 px-3 py-2 bg-muted rounded-lg text-left hover:bg-muted/80 transition-colors"
              >
                <span className="text-xs font-semibold block">{entry.asset}</span>
                <span
                  className={`text-[10px] ${
                    entry.result.countType === "impulse"
                      ? "text-green-500"
                      : entry.result.countType === "corrective"
                      ? "text-red-500"
                      : "text-yellow-500"
                  }`}
                >
                  {entry.result.countType}
                </span>
                <span className="text-[10px] text-muted-foreground block">
                  {new Date(entry.time).toLocaleTimeString()}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
