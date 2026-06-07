import ccxt
import pandas as pd
import numpy as np
from typing import List, Optional
from datetime import datetime, timedelta
from .types import Candle, Asset, Timeframe, ASSET_META

def fetch_historical(
    asset: Asset,
    timeframe: Timeframe,
    limit: int = 500,
    exchange_id: str = "binance"
) -> List[Candle]:
    try:
        exchange_class = getattr(ccxt, exchange_id)
        exchange = exchange_class({
            "enableRateLimit": True,
            "options": {"defaultType": "spot"},
        })

        if asset == "XAU/USD":
            return _generate_mock_gold(limit)

        ohlcv = exchange.fetch_ohlcv(asset, timeframe, limit=limit)
        return [
            Candle(
                time=int(row[0]),
                open=float(row[1]),
                high=float(row[2]),
                low=float(row[3]),
                close=float(row[4]),
                volume=float(row[5]),
            )
            for row in ohlcv
        ]
    except Exception as e:
        print(f"CCXT fetch failed ({asset}): {e}. Using mock data.")
        return generate_mock_data(asset, timeframe, limit)


def _generate_mock_gold(limit: int) -> List[Candle]:
    np.random.seed(500)
    candles = []
    price = 2380.0
    now = int(datetime.now().timestamp() * 1000)

    for i in range(limit):
        drift = np.random.randn() * 0.003 + 0.0001
        intra = np.random.rand() * 0.004
        open_p = price
        close = price * (1 + drift)
        high = max(open_p, close) * (1 + intra)
        low = min(open_p, close) * (1 - intra)

        candles.append(Candle(
            time=now - (limit - i) * 3600000,
            open=round(open_p, 2),
            high=round(high, 2),
            low=round(low, 2),
            close=round(close, 2),
            volume=round(np.random.rand() * 1000, 2),
        ))
        price = close
    return candles


def generate_mock_data(asset: Asset, _timeframe: Timeframe, limit: int = 500) -> List[Candle]:
    np.random.seed(hash(asset) % 2**31)
    meta = ASSET_META.get(asset, {})
    base_price = meta.get("current_price", 1000)
    vol_mult = meta.get("volatility_mult", 1.0)

    candles = []
    price = float(base_price)
    now = int(datetime.now().timestamp() * 1000)

    for i in range(limit):
        trend = np.sin(i / 30) * 0.002
        noise = (np.random.rand() - 0.5) * vol_mult * 0.015
        drift = trend + noise
        intra = np.random.rand() * vol_mult * 0.006

        open_p = price
        close = price * (1 + drift)
        high = max(open_p, close) * (1 + intra)
        low = min(open_p, close) * (1 - intra)

        candles.append(Candle(
            time=now - (limit - i) * 3600000,
            open=round(open_p, 2),
            high=round(high, 2),
            low=round(low, 2),
            close=round(close, 2),
            volume=round(np.random.rand() * 1000, 2),
        ))
        price = close

    return candles


def candles_to_df(candles: List[Candle]) -> pd.DataFrame:
    return pd.DataFrame([
        {
            "time": c.time,
            "open": c.open,
            "high": c.high,
            "low": c.low,
            "close": c.close,
            "volume": c.volume,
        }
        for c in candles
    ])
