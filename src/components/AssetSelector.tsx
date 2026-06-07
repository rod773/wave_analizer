"use client"

import type { Asset } from "@/lib/elliott/types"
import { ASSETS } from "@/lib/elliott/dataProvider"

interface Props {
  value: Asset
  onChange: (asset: Asset) => void
}

export function AssetSelector({ value, onChange }: Props) {
  return (
    <div className="flex gap-2">
      {ASSETS.map((asset) => (
        <button
          key={asset.symbol}
          type="button"
          onClick={() => onChange(asset.symbol)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
            value === asset.symbol
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card text-card-foreground border-border hover:border-primary/50"
          }`}
        >
          {asset.name}
        </button>
      ))}
    </div>
  )
}
