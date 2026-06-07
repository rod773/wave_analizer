"use client"

import type { Timeframe } from "@/lib/elliott/types"
import { TIMEFRAMES } from "@/lib/elliott/dataProvider"

interface Props {
  value: Timeframe
  onChange: (tf: Timeframe) => void
}

export function TimeframeSelector({ value, onChange }: Props) {
  return (
    <div className="flex gap-1 bg-muted rounded-lg p-1">
      {TIMEFRAMES.map((tf) => (
        <button
          key={tf}
          type="button"
          onClick={() => onChange(tf)}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
            value === tf
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {tf}
        </button>
      ))}
    </div>
  )
}
