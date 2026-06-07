"""FastAPI server for Elliott Wave Analysis + Trading Signals API"""
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

from modules.types import Asset, Timeframe, ElliottSettings, ASSET_META
from modules.data_provider import fetch_historical
from modules.pivots import detect_pivots
from modules.elliott_wave import analyze_elliott
from modules.signals import generate_signals, generate_signal_text
from modules.backtest import run_backtest, export_logs

app = FastAPI(
    title="Elliott Wave Analyzer API",
    description="API de análisis de Ondas de Elliott con señales de trading",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalysisRequest(BaseModel):
    asset: Asset = "BTC/USDT"
    timeframe: Timeframe = "4h"
    depth: str = "medium"
    pivot_sensitivity: float = 2.0
    use_rsi: bool = True
    use_macd: bool = True
    min_confidence: float = 70.0
    min_rr_ratio: float = 2.0
    atr_multiplier_sl: float = 1.0


class BacktestRequest(BaseModel):
    asset: Asset = "BTC/USDT"
    timeframe: Timeframe = "1d"
    depth: str = "medium"
    pivot_sensitivity: float = 2.0
    min_confidence: float = 70.0
    min_rr_ratio: float = 2.0


@app.get("/")
def root():
    return {
        "app": "Elliott Wave Analyzer API",
        "version": "2.0.0",
        "endpoints": {
            "GET /analyze": "Run Elliott wave analysis",
            "POST /analyze": "Run analysis with custom params",
            "POST /backtest": "Run backtest",
            "GET /assets": "List available assets",
            "GET /health": "Health check",
        },
    }


@app.get("/assets")
def list_assets():
    return [
        {
            "symbol": k,
            "name": v["name"],
            "current_price": v["current_price"],
            "color": v["color"],
        }
        for k, v in ASSET_META.items()
    ]


@app.get("/analyze")
def analyze_get(
    asset: Asset = Query("BTC/USDT"),
    timeframe: Timeframe = Query("4h"),
):
    return _run_analysis(asset, timeframe)


@app.post("/analyze")
def analyze_post(req: AnalysisRequest):
    settings = ElliottSettings(
        depth=req.depth,
        pivot_sensitivity=req.pivot_sensitivity,
        use_rsi=req.use_rsi,
        use_macd=req.use_macd,
        min_confidence=req.min_confidence,
        min_rr_ratio=req.min_rr_ratio,
        atr_multiplier_sl=req.atr_multiplier_sl,
    )
    return _run_analysis(req.asset, req.timeframe, settings)


@app.post("/backtest")
def backtest_endpoint(req: BacktestRequest):
    settings = ElliottSettings(
        depth=req.depth,
        pivot_sensitivity=req.pivot_sensitivity,
        min_confidence=req.min_confidence,
        min_rr_ratio=req.min_rr_ratio,
    )
    try:
        result = run_backtest(req.asset, req.timeframe, settings)
        return {
            "asset": req.asset,
            "timeframe": req.timeframe,
            "total_trades": result.total_trades,
            "win_rate": result.win_rate,
            "avg_pnl_percent": result.avg_pnl_percent,
            "total_pnl_percent": result.total_pnl_percent,
            "max_drawdown": result.max_drawdown,
            "profit_factor": result.profit_factor,
            "trades": [
                {
                    "timestamp": t.timestamp,
                    "entry_price": t.entry_price,
                    "exit_price": t.exit_price,
                    "direction": t.direction,
                    "pattern_type": t.pattern_type,
                    "confidence": t.confidence,
                    "pnl_percent": t.pnl_percent,
                    "tp_hit": t.tp_hit,
                    "sl_hit": t.sl_hit,
                }
                for t in result.trades
            ],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
def health():
    return {"status": "ok", "timestamp": datetime.now().isoformat()}


def _run_analysis(
    asset: Asset,
    timeframe: Timeframe,
    settings: Optional[ElliottSettings] = None,
):
    if settings is None:
        settings = ElliottSettings()

    try:
        candles = fetch_historical(asset, timeframe)
        pivots = detect_pivots(candles, settings.depth, settings.pivot_sensitivity)
        result = analyze_elliott(candles, pivots, settings)
        signals = generate_signals(asset, candles, result, settings)

        return {
            "asset": asset,
            "timeframe": timeframe,
            "count_type": result.count_type,
            "corrective_pattern": result.corrective_pattern,
            "confidence": {
                "overall": result.confidence.overall,
                "rule_adherence": result.confidence.rule_adherence,
                "fib_alignment": result.confidence.fib_alignment,
                "divergence_confirmation": result.confidence.divergence_confirmation,
                "pattern_clarity": result.confidence.pattern_clarity,
                "details": result.confidence.details,
            },
            "waves": [
                {
                    "label": w.label,
                    "start_price": w.start_price,
                    "end_price": w.end_price,
                    "wave_type": w.wave_type,
                }
                for w in result.waves
            ],
            "fib_levels": [
                {"label": f.label, "price": f.price} for f in result.fib_levels
            ],
            "invalidacion": {
                "price": result.invalidation.price,
                "description": result.invalidation.description,
            }
            if result.invalidation
            else None,
            "signals": [
                {
                    "direction": s.direction,
                    "entry_price": s.entry_price,
                    "sl": {"price": s.sl.price, "reason": s.sl.reason},
                    "tp_levels": [
                        {"level": t.level, "price": t.price, "label": t.label}
                        for t in s.tp_levels
                    ],
                    "confidence": s.confidence,
                    "description": s.pattern_description,
                    "text": generate_signal_text(s),
                }
                for s in signals
            ],
            "candle_count": len(candles),
            "pivot_count": len(pivots),
            "timestamp": datetime.now().isoformat(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
