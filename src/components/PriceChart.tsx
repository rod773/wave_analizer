"use client"

import { useMemo, useRef, useEffect } from "react"
import type { Candle, Pivot, ElliottResult, FibLevel } from "@/lib/elliott/types"

interface Props {
  candles: Candle[]
  pivots: Pivot[]
  result: ElliottResult | null
  showFibs: boolean
  assetColor: string
}

const PADDING = { top: 30, right: 30, bottom: 40, left: 60 }
const WIDTH = 800
const HEIGHT = 400

export function PriceChart({ candles, pivots, result, showFibs, assetColor }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const { scaleX, scaleY, domain } = useMemo(() => {
    if (candles.length === 0) return { scaleX: () => 0, scaleY: () => 0, domain: { min: 0, max: 100 } }

    const min = Math.min(...candles.map((c) => c.low))
    const max = Math.max(...candles.map((c) => c.high))
    const range = max - min || 1
    const paddedMax = max + range * 0.1
    const paddedMin = min - range * 0.1

    const plotW = WIDTH - PADDING.left - PADDING.right
    const plotH = HEIGHT - PADDING.top - PADDING.bottom

    return {
      scaleX: (i: number) => PADDING.left + (i / (candles.length - 1)) * plotW,
      scaleY: (v: number) => PADDING.top + plotH - ((v - paddedMin) / (paddedMax - paddedMin)) * plotH,
      domain: { min: paddedMin, max: paddedMax },
    }
  }, [candles])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || candles.length === 0) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    canvas.width = WIDTH * dpr
    canvas.height = HEIGHT * dpr
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, WIDTH, HEIGHT)

    ctx.fillStyle = "oklch(0.145 0 0)"
    ctx.fillRect(0, 0, WIDTH, HEIGHT)

    const plotW = WIDTH - PADDING.left - PADDING.right
    const plotH = HEIGHT - PADDING.top - PADDING.bottom

    drawGrid(ctx, domain, plotW, plotH)
    drawCandlesticks(ctx, candles, scaleX, scaleY)
    drawPivots(ctx, pivots, scaleX, scaleY)
    if (result) drawWaves(ctx, result.waves, pivots, scaleX, scaleY, candles)
    if (showFibs && result) drawFibs(ctx, result.fibLevels, scaleX, scaleY, plotW)
  }, [candles, pivots, result, showFibs, scaleX, scaleY, domain])

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <canvas
        ref={canvasRef}
        style={{ width: "100%", height: "auto", aspectRatio: `${WIDTH}/${HEIGHT}` }}
        className="block"
      />
    </div>
  )
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  domain: { min: number; max: number },
  plotW: number,
  plotH: number
) {
  ctx.strokeStyle = "oklch(1 0 0 / 0.06)"
  ctx.lineWidth = 1

  const steps = 5
  for (let i = 0; i <= steps; i++) {
    const y = PADDING.top + (i / steps) * plotH
    ctx.beginPath()
    ctx.moveTo(PADDING.left, y)
    ctx.lineTo(PADDING.left + plotW, y)
    ctx.stroke()

    const price = domain.max - ((domain.max - domain.min) * i) / steps
    ctx.fillStyle = "oklch(1 0 0 / 0.4)"
    ctx.font = "10px monospace"
    ctx.textAlign = "right"
    ctx.fillText(price.toFixed(2), PADDING.left - 8, y + 4)
  }
}

function drawCandlesticks(
  ctx: CanvasRenderingContext2D,
  candles: Candle[],
  scaleX: (i: number) => number,
  scaleY: (v: number) => number
) {
  const candleWidth = Math.max(1, (scaleX(1) - scaleX(0)) * 0.6)

  candles.forEach((c, i) => {
    const x = scaleX(i) - candleWidth / 2
    const isUp = c.close >= c.open

    ctx.strokeStyle = isUp ? "#22c55e" : "#ef4444"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(scaleX(i), scaleY(c.high))
    ctx.lineTo(scaleX(i), scaleY(c.low))
    ctx.stroke()

    ctx.fillStyle = isUp ? "#22c55e" : "#ef4444"
    const y = scaleY(Math.max(c.open, c.close))
    const h = Math.max(1, scaleY(Math.min(c.open, c.close)) - y)
    ctx.fillRect(x, y, candleWidth, h)
  })
}

function drawPivots(
  ctx: CanvasRenderingContext2D,
  pivots: Pivot[],
  scaleX: (i: number) => number,
  scaleY: (v: number) => number
) {
  pivots.forEach((p) => {
    const x = scaleX(p.index)
    const y = scaleY(p.price)
    const isHigh = p.type === "high"

    ctx.beginPath()
    if (isHigh) {
      ctx.moveTo(x, y - 6)
      ctx.lineTo(x - 4, y + 2)
      ctx.lineTo(x + 4, y + 2)
      ctx.closePath()
      ctx.fillStyle = "#ef4444"
    } else {
      ctx.moveTo(x, y + 6)
      ctx.lineTo(x - 4, y - 2)
      ctx.lineTo(x + 4, y - 2)
      ctx.closePath()
      ctx.fillStyle = "#22c55e"
    }
    ctx.fill()
  })
}

function drawWaves(
  ctx: CanvasRenderingContext2D,
  waves: ElliottResult["waves"],
  pivots: Pivot[],
  scaleX: (i: number) => number,
  scaleY: (v: number) => number,
  candles: Candle[]
) {
  const colors = ["#60a5fa", "#f59e0b", "#22c55e", "#a78bfa", "#ef4444", "#14b8a6", "#f97316", "#ec4899"]

  waves.forEach((wave, i) => {
    const sx = scaleX(wave.startIndex)
    const sy = scaleY(wave.startPrice)
    const ex = scaleX(wave.endIndex)
    const ey = scaleY(wave.endPrice)

    ctx.strokeStyle = colors[i % colors.length]
    ctx.lineWidth = 2
    ctx.setLineDash([6, 4])
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(ex, ey)
    ctx.stroke()
    ctx.setLineDash([])

    const midX = (sx + ex) / 2
    const midY = (sy + ey) / 2
    ctx.fillStyle = colors[i % colors.length]
    ctx.font = "bold 12px monospace"
    ctx.textAlign = "center"
    ctx.fillText(wave.label, midX, midY - 8)

    ctx.fillStyle = "oklch(0.205 0 0)"
    const labelMetrics = ctx.measureText(wave.label)
    const labelW = labelMetrics.width + 8
    const labelH = 16
    ctx.globalAlpha = 0.85
    ctx.fillRect(midX - labelW / 2, midY - 8 - labelH, labelW, labelH)
    ctx.globalAlpha = 1
    ctx.fillStyle = colors[i % colors.length]
    ctx.fillText(wave.label, midX, midY - 8)
  })
}

function drawFibs(
  ctx: CanvasRenderingContext2D,
  fibLevels: FibLevel[],
  scaleX: (i: number) => number,
  scaleY: (v: number) => number,
  plotW: number
) {
  fibLevels.forEach((fib) => {
    const y = scaleY(fib.price)

    ctx.strokeStyle = "rgba(59, 130, 246, 0.3)"
    ctx.lineWidth = 1
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(PADDING.left, y)
    ctx.lineTo(PADDING.left + plotW, y)
    ctx.stroke()
    ctx.setLineDash([])

    ctx.fillStyle = "rgba(59, 130, 246, 0.8)"
    ctx.font = "10px monospace"
    ctx.textAlign = "left"
    ctx.fillText(fib.label, PADDING.left + 4, y - 4)
  })
}
