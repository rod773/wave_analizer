from typing import List
from .types import FibLevel

RETRACEMENTS = [0.236, 0.382, 0.5, 0.618, 0.786]
EXTENSIONS = [1.272, 1.382, 1.5, 1.618, 2.0, 2.618, 3.618, 4.236]


def calc_fib_retracement(
    high: float,
    low: float,
    levels: List[float] = None,
) -> List[FibLevel]:
    if levels is None:
        levels = RETRACEMENTS
    diff = high - low
    return [
        FibLevel(level=l, price=high - diff * l, label=f"{l*100:.1f}%")
        for l in levels
    ]


def calc_fib_extension(
    start: float,
    end: float,
    levels: List[float] = None,
) -> List[FibLevel]:
    if levels is None:
        levels = EXTENSIONS
    diff = abs(end - start)
    bullish = end > start
    return [
        FibLevel(
            level=l,
            price=end + (bullish and 1 or -1) * diff * l,
            label=f"{l:.3f}x",
        )
        for l in levels
    ]


def calc_fib_projection(
    point_a: float,
    point_b: float,
    point_c: float,
    extension: float = 1.618,
) -> float:
    ab = abs(point_b - point_a)
    direction = 1 if point_b > point_a else -1
    return point_c + direction * ab * extension
