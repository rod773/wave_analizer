from dataclasses import dataclass, field
from typing import List, Optional, Literal
from enum import Enum

Asset = Literal["BTC/USDT", "ETH/USDT", "XAU/USD"]
Timeframe = Literal["1h", "4h", "1d", "1w"]
WaveTypeT = Literal["impulse", "corrective"]
SignalDirection = Literal["long", "short"]
CorrectivePattern = Literal["zigzag", "flat", "triangle", "double_three", "triple_three", "unknown"]

@dataclass
class Candle:
    time: int
    open: float
    high: float
    low: float
    close: float
    volume: float = 0.0

@dataclass
class Pivot:
    index: int
    price: float
    type: Literal["high", "low"]

@dataclass
class Wave:
    label: str
    start_index: int
    end_index: int
    start_price: float
    end_price: float
    wave_type: WaveTypeT = "impulse"

@dataclass
class FibLevel:
    level: float
    price: float
    label: str

@dataclass
class Divergence:
    type: Literal["bullish", "bearish"]
    index: int
    price: float
    description: str

@dataclass
class TurnZone:
    price: float
    label: str
    strength: Literal["weak", "moderate", "strong"] = "moderate"

@dataclass
class Invalidation:
    price: float
    description: str
    severity: Literal["low", "medium", "high"] = "medium"

@dataclass
class ConfidenceBreakdown:
    overall: float = 0.0
    rule_adherence: float = 0.0
    fib_alignment: float = 0.0
    divergence_confirmation: float = 0.0
    pattern_clarity: float = 0.0
    details: List[str] = field(default_factory=list)

@dataclass
class TPLevel:
    level: int
    price: float
    label: str

@dataclass
class SLLevel:
    price: float
    reason: str

@dataclass
class TradingSignal:
    direction: SignalDirection
    asset: Asset
    entry_price: float
    sl: SLLevel
    tp_levels: List[TPLevel]
    confidence: float
    pattern_description: str
    timestamp: int
    status: str = "pending"

@dataclass
class ElliottResult:
    count_type: Literal["impulse", "corrective", "unclear"]
    corrective_pattern: CorrectivePattern = "unknown"
    waves: List[Wave] = field(default_factory=list)
    fib_levels: List[FibLevel] = field(default_factory=list)
    turning_zones: List[TurnZone] = field(default_factory=list)
    invalidation: Optional[Invalidation] = None
    confirmations: List[str] = field(default_factory=list)
    confidence: ConfidenceBreakdown = field(default_factory=ConfidenceBreakdown)
    pivots: List[Pivot] = field(default_factory=list)
    divergences: List[Divergence] = field(default_factory=list)
    rsi: Optional[List[float]] = None
    macd: Optional[List[float]] = None

@dataclass
class BacktestTrade:
    timestamp: int
    entry_price: float
    exit_price: float
    direction: SignalDirection
    pattern_type: WaveTypeT
    confidence: float
    pnl_percent: float
    tp_hit: Optional[int] = None
    sl_hit: bool = False

@dataclass
class BacktestResult:
    trades: List[BacktestTrade] = field(default_factory=list)
    total_trades: int = 0
    win_rate: float = 0.0
    avg_pnl_percent: float = 0.0
    total_pnl_percent: float = 0.0
    max_drawdown: float = 0.0
    profit_factor: float = 0.0

@dataclass
class ElliottSettings:
    depth: Literal["low", "medium", "high"] = "medium"
    pivot_sensitivity: float = 2.0
    show_fibs: bool = True
    use_rsi: bool = True
    use_macd: bool = True
    rsi_period: int = 14
    macd_fast: int = 12
    macd_slow: int = 26
    macd_signal: int = 9
    min_rr_ratio: float = 2.0
    atr_multiplier_sl: float = 1.0
    min_confidence: float = 70.0

ASSET_META = {
    "BTC/USDT": {"name": "Bitcoin", "color": "#f7931a", "current_price": 67500, "volatility_mult": 1.3},
    "ETH/USDT": {"name": "Ethereum", "color": "#627eea", "current_price": 3450, "volatility_mult": 1.5},
    "XAU/USD": {"name": "Gold", "color": "#d4af37", "current_price": 2380, "volatility_mult": 0.6},
}
