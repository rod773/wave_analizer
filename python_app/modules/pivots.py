from typing import List
from .types import Candle, Pivot

DEPTH_MAP = {"low": 5, "medium": 3, "high": 2}


def detect_pivots(
    candles: List[Candle],
    depth: str = "medium",
    sensitivity: float = 2.0,
) -> List[Pivot]:
    window = DEPTH_MAP.get(depth, 3)
    pivots: List[Pivot] = []

    for i in range(window, len(candles) - window):
        left = candles[i - window : i]
        right = candles[i + 1 : i + window + 1]

        is_swing_high = all(c.high <= candles[i].high for c in left) and all(
            c.high < candles[i].high for c in right
        )
        is_swing_low = all(c.low >= candles[i].low for c in left) and all(
            c.low > candles[i].low for c in right
        )

        if is_swing_high:
            pivots.append(Pivot(index=i, price=candles[i].high, type="high"))
        if is_swing_low:
            pivots.append(Pivot(index=i, price=candles[i].low, type="low"))

    return _filter_minor(pivots, sensitivity)


def _filter_minor(pivots: List[Pivot], sensitivity: float) -> List[Pivot]:
    if len(pivots) < 2:
        return pivots

    threshold = sensitivity / 100
    filtered = [pivots[0]]

    for i in range(1, len(pivots) - 1):
        prev = filtered[-1]
        change = abs(pivots[i].price - prev.price) / prev.price
        if change >= threshold:
            filtered.append(pivots[i])

    filtered.append(pivots[-1])
    return filtered
