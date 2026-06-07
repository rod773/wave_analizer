from typing import List, Optional
import numpy as np
from .types import (
    Candle, Asset, Timeframe, BacktestResult, BacktestTrade,
    ElliottSettings,
)
from .data_provider import fetch_historical
from .pivots import detect_pivots
from .elliott_wave import analyze_elliott
from .signals import generate_signals


def run_backtest(
    asset: Asset,
    timeframe: Timeframe,
    settings: ElliottSettings,
    years: int = 5,
) -> BacktestResult:
    candles = fetch_historical(asset, timeframe, limit=5000)

    trades: List[BacktestTrade] = []
    step = {"1h": 24, "4h": 6, "1d": 1, "1w": 7}.get(timeframe, 1)
    start_idx = max(len(candles) // 10, 100)

    for i in range(start_idx, len(candles), step):
        slice_candles = candles[:i]
        pivots = detect_pivots(
            slice_candles, settings.depth, settings.pivot_sensitivity
        )
        result = analyze_elliott(slice_candles, pivots, settings)

        if result.count_type == "unclear" or not result.waves:
            continue

        signals = generate_signals(asset, slice_candles, result, settings)
        if not signals:
            continue

        signal = signals[0]
        exit_idx = min(i + step * 10, len(candles) - 1)
        exit_price = candles[exit_idx].close

        pnl_percent = (
            (exit_price - signal.entry_price) / signal.entry_price * 100
            if signal.direction == "long"
            else (signal.entry_price - exit_price) / signal.entry_price * 100
        )

        tp_hit = None
        sl_hit = False
        for j in range(i, exit_idx + 1):
            for tp in signal.tp_levels:
                if signal.direction == "long" and candles[j].high >= tp.price:
                    tp_hit = tp.level
                elif signal.direction == "short" and candles[j].low <= tp.price:
                    tp_hit = tp.level
            if signal.direction == "long" and candles[j].low <= signal.sl.price:
                sl_hit = True
                break
            elif signal.direction == "short" and candles[j].high >= signal.sl.price:
                sl_hit = True
                break

        trades.append(BacktestTrade(
            timestamp=candles[i].time,
            entry_price=signal.entry_price,
            exit_price=exit_price,
            direction=signal.direction,
            pattern_type=result.count_type,
            confidence=result.confidence.overall,
            pnl_percent=round(pnl_percent, 2),
            tp_hit=tp_hit,
            sl_hit=sl_hit,
        ))

    return _compute_results(trades, candles)


def _compute_results(
    trades: List[BacktestTrade], candles: List[Candle]
) -> BacktestResult:
    if not trades:
        return BacktestResult()

    wins = [t for t in trades if t.pnl_percent > 0]
    losses = [t for t in trades if t.pnl_percent <= 0]
    total = len(trades)

    win_rate = len(wins) / total * 100 if total else 0
    avg_pnl = np.mean([t.pnl_percent for t in trades])
    total_pnl = sum(t.pnl_percent for t in trades)

    gross_profit = sum(t.pnl_percent for t in wins)
    gross_loss = abs(sum(t.pnl_percent for t in losses))
    profit_factor = gross_profit / gross_loss if gross_loss else float("inf")

    cum_pnl = np.cumsum([t.pnl_percent for t in trades])
    running_max = np.maximum.accumulate(cum_pnl)
    drawdown = cum_pnl - running_max
    max_dd = abs(min(drawdown)) if len(drawdown) > 0 else 0

    return BacktestResult(
        trades=trades,
        total_trades=total,
        win_rate=round(win_rate, 2),
        avg_pnl_percent=round(avg_pnl, 2),
        total_pnl_percent=round(total_pnl, 2),
        max_drawdown=round(max_dd, 2),
        profit_factor=round(profit_factor, 2),
    )


def export_logs(trades: List[BacktestTrade]) -> str:
    lines = ["timestamp,entry_price,exit_price,direction,pattern,confidence,pnl%,tp_hit,sl_hit"]
    for t in trades:
        lines.append(
            f"{t.timestamp},{t.entry_price:.2f},{t.exit_price:.2f},"
            f"{t.direction},{t.pattern_type},{t.confidence:.0f},"
            f"{t.pnl_percent:.2f},{t.tp_hit or ''},{t.sl_hit}"
        )
    return "\n".join(lines)
