import numpy as np
import pandas as pd
from typing import List, Tuple, Optional
from .types import Candle, Divergence

def calc_rsi(prices: List[float], period: int = 14) -> List[float]:
    arr = np.array(prices)
    deltas = np.diff(arr)
    seed = deltas[:period]
    up = seed[seed >= 0].sum() / period
    down = -seed[seed < 0].sum() / period
    if down == 0:
        rs = 100.0
    else:
        rs = up / down
    rsi = np.full(len(prices), 50.0)
    rsi[period] = 100 - 100 / (1 + rs)

    for i in range(period + 1, len(prices)):
        delta = deltas[i - 1]
        up = (up * (period - 1) + max(delta, 0)) / period
        down = (down * (period - 1) + max(-delta, 0)) / period
        rsi[i] = 100 - 100 / (1 + up / down) if down != 0 else 100

    return rsi.tolist()


def calc_macd(
    prices: List[float],
    fast: int = 12,
    slow: int = 26,
    signal: int = 9,
) -> Tuple[List[float], List[float], List[float]]:
    arr = np.array(prices)
    ema_fast = pd.Series(arr).ewm(span=fast).mean().values
    ema_slow = pd.Series(arr).ewm(span=slow).mean().values
    macd_line = ema_fast - ema_slow
    signal_line = pd.Series(macd_line).ewm(span=signal).mean().values
    histogram = macd_line - signal_line
    return macd_line.tolist(), signal_line.tolist(), histogram.tolist()


def calc_atr(candles: List[Candle], period: int = 14) -> List[float]:
    if len(candles) < 2:
        return [0.0] * len(candles)

    trs = []
    for i in range(1, len(candles)):
        high = candles[i].high
        low = candles[i].low
        prev_close = candles[i - 1].close
        tr = max(high - low, abs(high - prev_close), abs(low - prev_close))
        trs.append(tr)

    atr = [0.0] * len(candles)
    atr[period] = np.mean(trs[:period])

    for i in range(period + 1, len(candles)):
        atr[i] = (atr[i - 1] * (period - 1) + trs[i - 1]) / period

    return atr


def detect_divergence(
    candles: List[Candle],
    oscillator: List[float],
    lookback: int = 30,
) -> List[Divergence]:
    divergences: List[Divergence] = []
    if len(candles) < lookback:
        return divergences

    for i in range(lookback, len(candles)):
        price_slice = candles[i - lookback : i + 1]
        osc_slice = oscillator[i - lookback : i + 1]

        prices = np.array([c.close for c in price_slice])
        osc_arr = np.array(osc_slice)

        max_price_idx = np.argmax(prices)
        max_osc_idx = np.argmax(osc_arr)
        min_price_idx = np.argmin(prices)
        min_osc_idx = np.argmin(osc_arr)

        if (max_price_idx < len(prices) - 1
            and max_osc_idx < len(osc_arr) - 1
            and prices[max_price_idx] < prices[-1]
            and osc_arr[max_osc_idx] > osc_arr[-1]):
            divergences.append(Divergence(
                type="bearish",
                index=i,
                price=candles[i].close,
                description=f"Bearish divergence at index {i}",
            ))

        if (min_price_idx < len(prices) - 1
            and min_osc_idx < len(osc_arr) - 1
            and prices[min_price_idx] > prices[-1]
            and osc_arr[min_osc_idx] < osc_arr[-1]):
            divergences.append(Divergence(
                type="bullish",
                index=i,
                price=candles[i].close,
                description=f"Bullish divergence at index {i}",
            ))

    return divergences
