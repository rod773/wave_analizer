from typing import List, Optional, Tuple
from .types import (
    Candle, Pivot, Wave, ElliottResult, FibLevel, TurnZone,
    Invalidation, ConfidenceBreakdown, ElliottSettings, Divergence,
    CorrectivePattern,
)
from .scoring import score_impulse, score_corrective
from .fibonacci import calc_fib_extension, calc_fib_retracement, RETRACEMENTS, EXTENSIONS
from .indicators import calc_rsi, calc_macd, detect_divergence


def _build_wave(
    label: str, start: Pivot, end: Pivot, wave_type: str = "impulse"
) -> Wave:
    return Wave(
        label=label,
        start_index=start.index,
        end_index=end.index,
        start_price=start.price,
        end_price=end.price,
        wave_type=wave_type,
    )


def _try_impulse(
    pivots: List[Pivot], candles: List[Candle]
) -> Optional[Tuple[List[Wave], ConfidenceBreakdown, CorrectivePattern]]:
    if len(pivots) < 6:
        return None

    best = None
    for start in range(len(pivots) - 5):
        p = pivots[start : start + 6]
        types_ = [x.type for x in p]

        valid_bull = types_ == ["low", "high", "low", "high", "low", "high"]
        valid_bear = types_ == ["high", "low", "high", "low", "high", "low"]
        if not valid_bull and not valid_bear:
            continue

        waves = [
            _build_wave("1", p[0], p[1]),
            _build_wave("2", p[1], p[2], "corrective"),
            _build_wave("3", p[2], p[3]),
            _build_wave("4", p[3], p[4], "corrective"),
            _build_wave("5", p[4], p[5]),
        ]

        _, conf, _ = score_impulse(waves, candles, pivots)
        if not best or conf.overall > best[1].overall:
            best = (waves, conf, "unknown")

    return best


def _try_corrective(
    pivots: List[Pivot], candles: List[Candle]
) -> Optional[Tuple[List[Wave], ConfidenceBreakdown, CorrectivePattern]]:
    if len(pivots) < 4:
        return None

    best = None
    for start in range(len(pivots) - 3):
        p = pivots[start : start + 4]
        types_ = [x.type for x in p]

        valid_bull = types_ == ["high", "low", "high", "low"]
        valid_bear = types_ == ["low", "high", "low", "high"]
        if not valid_bull and not valid_bear:
            continue

        waves = [
            _build_wave("A", p[0], p[1], "corrective"),
            _build_wave("B", p[1], p[2], "corrective"),
            _build_wave("C", p[2], p[3], "corrective"),
        ]

        _, conf, pattern = score_corrective(waves, candles, pivots)
        if not best or conf.overall > best[1].overall:
            best = (waves, conf, pattern)

    return best


def _try_triangle(
    pivots: List[Pivot], _candles: List[Candle]
) -> Optional[Tuple[List[Wave], ConfidenceBreakdown, CorrectivePattern]]:
    if len(pivots) < 6:
        return None

    for start in range(len(pivots) - 5):
        p = pivots[start : start + 6]
        types_ = [x.type for x in p]
        valid_tri_bull = types_ == ["high", "low", "high", "low", "high", "low"]
        valid_tri_bear = types_ == ["low", "high", "low", "high", "low", "high"]
        if not valid_tri_bull and not valid_tri_bear:
            continue

        converging = all(
            abs(p[i + 1].price - p[i].price) < abs(p[i].price - p[i - 1].price)
            for i in range(1, 5)
        )
        if not converging:
            continue

        waves = [
            _build_wave("A", p[0], p[1], "corrective"),
            _build_wave("B", p[1], p[2], "corrective"),
            _build_wave("C", p[2], p[3], "corrective"),
            _build_wave("D", p[3], p[4], "corrective"),
            _build_wave("E", p[4], p[5], "corrective"),
        ]

        conf = ConfidenceBreakdown(
            overall=65, fib_alignment=50, rule_adherence=70,
            divergence_confirmation=50, pattern_clarity=80,
            details=["Contracting triangle detected"],
        )
        return (waves, conf, "triangle")

    return None


def _calc_fibs(waves: List[Wave], count_type: str) -> List[FibLevel]:
    fibs = []
    if count_type == "impulse" and len(waves) >= 3:
        w1_low = min(waves[0].start_price, waves[0].end_price)
        w1_high = max(waves[0].start_price, waves[0].end_price)
        fibs.extend(calc_fib_extension(w1_low, w1_high, EXTENSIONS))
        if len(waves) >= 4:
            w3_low = min(waves[2].start_price, waves[2].end_price)
            w3_high = max(waves[2].start_price, waves[2].end_price)
            fibs.extend(calc_fib_retracement(w3_high, w3_low, [0.236, 0.382]))
    elif count_type == "corrective" and len(waves) >= 2:
        a_high = max(waves[0].start_price, waves[0].end_price)
        a_low = min(waves[0].start_price, waves[0].end_price)
        fibs.extend(calc_fib_retracement(a_high, a_low, RETRACEMENTS))
    return fibs


def analyze_elliott(
    candles: List[Candle],
    pivots: List[Pivot],
    settings: ElliottSettings,
) -> ElliottResult:
    impulse = _try_impulse(pivots, candles)
    corrective = _try_corrective(pivots, candles)
    triangle = _try_triangle(pivots, candles)

    rsi_vals = calc_rsi([c.close for c in candles], settings.rsi_period) if settings.use_rsi else None
    macd_line, sig_line, _ = calc_macd(
        [c.close for c in candles], settings.macd_fast, settings.macd_slow, settings.macd_signal
    ) if settings.use_macd else (None, None, None)

    divergences: List[Divergence] = []
    if rsi_vals:
        divergences.extend(detect_divergence(candles, rsi_vals))
    if macd_line:
        divergences.extend(detect_divergence(candles, macd_line))

    candidates = []
    if impulse:
        candidates.append(("impulse", *impulse))
    if corrective:
        candidates.append(("corrective", *corrective))
    if triangle:
        candidates.append(("corrective", *triangle))

    candidates.sort(key=lambda x: x[2].overall, reverse=True)

    THRESHOLD = 40
    if candidates and candidates[0][2].overall >= THRESHOLD:
        ct, waves, conf, pattern = candidates[0]
        fibs = _calc_fibs(waves, ct)
        div_conf = min(100, conf.divergence_confirmation + (10 if divergences else 0))
        conf.divergence_confirmation = div_conf
        conf.overall = min(100, conf.overall + (5 if divergences else 0))
        return _build_result(ct, pattern, waves, fibs, pivots, conf, divergences, rsi_vals, macd_line)

    return ElliottResult(
        count_type="unclear",
        turning_zones=[
            TurnZone(price=p.price, label="Resistencia" if p.type == "high" else "Soporte")
            for p in pivots[-4:]
        ],
        confirmations=["No hay suficiente claridad para conteo"],
        pivots=pivots,
        divergences=divergences,
        rsi=rsi_vals,
        macd=macd_line,
    )


def _build_result(
    count_type: str,
    pattern: CorrectivePattern,
    waves: List[Wave],
    fibs: List[FibLevel],
    pivots: List[Pivot],
    confidence: ConfidenceBreakdown,
    divergences: List[Divergence],
    rsi: Optional[List[float]],
    macd: Optional[List[float]],
) -> ElliottResult:
    last_wave = waves[-1]
    zones = [
        TurnZone(
            price=last_wave.end_price,
            label="Posible fin de onda 5" if count_type == "impulse" else "Posible fin de C",
            strength="strong" if confidence.overall > 70 else "moderate" if confidence.overall > 50 else "weak",
        )
    ]

    invalidation = None
    if count_type == "impulse" and len(waves) >= 4:
        invalidation = Invalidation(
            price=min(waves[1].start_price, waves[1].end_price),
            description="Precio bajo inicio de onda 1 invalida conteo",
        )
    elif count_type == "corrective" and len(waves) >= 1:
        invalidation = Invalidation(
            price=waves[0].start_price,
            description="Retorno a inicio de A invalida conteo",
        )

    confirms = ["Buscar corrección A-B-C" if count_type == "impulse" else "Buscar nuevo impulso"]
    if fibs:
        confirms.append(f"Proyección fib {fibs[0].label}: {fibs[0].price:.2f}")
    for d in divergences:
        confirms.append(f"⚠ {d.description}")

    return ElliottResult(
        count_type=count_type,
        corrective_pattern=pattern,
        waves=waves,
        fib_levels=fibs,
        turning_zones=zones,
        invalidation=invalidation,
        confirmations=confirms,
        confidence=confidence,
        pivots=pivots,
        divergences=divergences,
        rsi=rsi,
        macd=macd,
    )
