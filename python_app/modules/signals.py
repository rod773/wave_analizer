from typing import List, Optional, Tuple
from .types import (
    Candle, ElliottResult, TradingSignal, TPLevel, SLLevel,
    ElliottSettings, Asset, ASSET_META, Divergence, Wave,
)
from .indicators import calc_atr


def generate_signals(
    asset: Asset,
    candles: List[Candle],
    result: ElliottResult,
    settings: ElliottSettings,
) -> List[TradingSignal]:
    signals: List[TradingSignal] = []
    if result.count_type == "unclear" or not result.waves:
        return signals

    if result.confidence.overall < settings.min_confidence:
        return signals

    atr = calc_atr(candles, 14)
    current_atr = atr[-1] if atr else 0
    meta = ASSET_META.get(asset, {})
    vol_mult = meta.get("volatility_mult", 1.0)
    adjusted_atr = current_atr * settings.atr_multiplier_sl * vol_mult

    entry_price = candles[-1].close

    if result.count_type == "impulse":
        signal = _evaluate_impulse_signal(
            asset, result, entry_price, adjusted_atr, settings, candles,
        )
        if signal:
            signals.append(signal)
    else:
        signal = _evaluate_corrective_signal(
            asset, result, entry_price, adjusted_atr, settings, candles,
        )
        if signal:
            signals.append(signal)

    return signals


def _evaluate_impulse_signal(
    asset: Asset,
    result: ElliottResult,
    entry_price: float,
    atr: float,
    settings: ElliottSettings,
    candles: List[Candle],
) -> Optional[TradingSignal]:
    waves = result.waves
    last_wave = waves[-1]
    has_bearish_div = any(d.type == "bearish" for d in result.divergences)
    has_bullish_div = any(d.type == "bullish" for d in result.divergences)

    is_impulse_bullish = waves[0].end_price > waves[0].start_price

    # SELL: Termina onda impulsiva (3 o 5) en tendencia bajista mayor
    if not is_impulse_bullish and last_wave.label in ("3", "5"):
        tp1, tp2, tp3 = _calc_tp_impulse_bearish(waves, entry_price)
        sl = _calc_sl_short(waves, atr, entry_price)
        if not sl or _calc_rr_ratio(entry_price, sl.price, tp2) < settings.min_rr_ratio:
            return None

        desc = _build_description("SELL", result, waves, has_bearish_div)
        return TradingSignal(
            direction="short",
            asset=asset,
            entry_price=entry_price,
            sl=sl,
            tp_levels=[tp1, tp2, tp3],
            confidence=result.confidence.overall,
            pattern_description=desc,
            timestamp=candles[-1].time,
        )

    # BUY: Final de onda correctiva (2 o 4) dentro de impulso alcista
    if is_impulse_bullish and last_wave.label in ("2", "4"):
        tp1, tp2, tp3 = _calc_tp_corrective_bullish(waves, entry_price)
        sl = _calc_sl_long(waves, atr, entry_price)
        if not sl or _calc_rr_ratio(entry_price, sl.price, tp2) < settings.min_rr_ratio:
            return None

        desc = _build_description("BUY", result, waves, has_bullish_div)
        return TradingSignal(
            direction="long",
            asset=asset,
            entry_price=entry_price,
            sl=sl,
            tp_levels=[tp1, tp2, tp3],
            confidence=result.confidence.overall,
            pattern_description=desc,
            timestamp=candles[-1].time,
        )


def _evaluate_corrective_signal(
    asset: Asset,
    result: ElliottResult,
    entry_price: float,
    atr: float,
    settings: ElliottSettings,
    candles: List[Candle],
) -> Optional[TradingSignal]:
    waves = result.waves
    last_wave = waves[-1]
    has_bullish_div = any(d.type == "bullish" for d in result.divergences)

    # A bearish correction (A down, B up, C down) inside an uptrend = BUY signal
    is_correction_bearish = waves[0].end_price < waves[0].start_price

    # BUY: Final de onda correctiva (B o C) en corrección bearish (dentro de uptrend)
    if is_correction_bearish and last_wave.label in ("B", "C"):
        if has_bullish_div or result.corrective_pattern in ("zigzag", "flat", "triangle"):
            tp1, tp2, tp3 = _calc_tp_corrective_bullish(waves, entry_price)
            sl = _calc_sl_long(waves, atr, entry_price)
            if not sl or _calc_rr_ratio(entry_price, sl.price, tp2) < settings.min_rr_ratio:
                return None

            desc = _build_description("BUY", result, waves, has_bullish_div)
            return TradingSignal(
                direction="long",
                asset=asset,
                entry_price=entry_price,
                sl=sl,
                tp_levels=[tp1, tp2, tp3],
                confidence=result.confidence.overall,
                pattern_description=desc,
                timestamp=candles[-1].time,
            )

    # SELL: Final de onda correctiva en corrección alcista (dentro de downtrend)
    if not is_correction_bearish and last_wave.label in ("B", "C"):
        tp1, tp2, tp3 = _calc_tp_corrective_bearish(waves, entry_price)
        sl = _calc_sl_short(waves, atr, entry_price)
        if not sl or _calc_rr_ratio(entry_price, sl.price, tp2) < settings.min_rr_ratio:
            return None

        desc = _build_description("SELL", result, waves, has_bullish_div)
        return TradingSignal(
            direction="short",
            asset=asset,
            entry_price=entry_price,
            sl=sl,
            tp_levels=[tp1, tp2, tp3],
            confidence=result.confidence.overall,
            pattern_description=desc,
            timestamp=candles[-1].time,
        )

    return None


def _calc_tp_impulse_bullish(
    waves: List[Wave], entry_price: float
) -> Tuple[TPLevel, TPLevel, TPLevel]:
    wave1_range = abs(waves[0].end_price - waves[0].start_price)
    wave3_range = abs(waves[2].end_price - waves[2].start_price)

    tp1_price = entry_price + wave1_range
    tp2_price = entry_price + wave1_range * 1.618
    tp3_price = entry_price + max(wave1_range * 2.618, wave3_range * 1.618)

    return (
        TPLevel(level=1, price=round(tp1_price, 2), label="TP1: 100% de onda correctiva previa"),
        TPLevel(level=2, price=round(tp2_price, 2), label=f"TP2: 1.618x onda1 ({round(tp2_price, 2)})"),
        TPLevel(level=3, price=round(tp3_price, 2), label=f"TP3: Extendido ({round(tp3_price, 2)})"),
    )


def _calc_tp_impulse_bearish(
    waves: List[Wave], entry_price: float
) -> Tuple[TPLevel, TPLevel, TPLevel]:
    wave1_range = abs(waves[0].end_price - waves[0].start_price)

    tp1_price = entry_price - wave1_range * 0.618
    tp2_price = entry_price - wave1_range
    tp3_price = entry_price - wave1_range * 1.618

    return (
        TPLevel(level=1, price=round(tp1_price, 2), label=f"TP1: 0.618x ({round(tp1_price, 2)})"),
        TPLevel(level=2, price=round(tp2_price, 2), label=f"TP2: 1.0x ({round(tp2_price, 2)})"),
        TPLevel(level=3, price=round(tp3_price, 2), label=f"TP3: 1.618x ({round(tp3_price, 2)})"),
    )


def _calc_tp_corrective_bullish(
    waves: List[Wave], entry_price: float
) -> Tuple[TPLevel, TPLevel, TPLevel]:
    wave_a = abs(waves[0].end_price - waves[0].start_price)

    tp1_price = entry_price + wave_a
    tp2_price = entry_price + wave_a * 1.618
    tp3_price = entry_price + wave_a * 2.618

    return (
        TPLevel(level=1, price=round(tp1_price, 2), label=f"TP1: 100% de A ({round(tp1_price, 2)})"),
        TPLevel(level=2, price=round(tp2_price, 2), label=f"TP2: 1.618x A ({round(tp2_price, 2)})"),
        TPLevel(level=3, price=round(tp3_price, 2), label=f"TP3: 2.618x A ({round(tp3_price, 2)})"),
    )


def _calc_tp_corrective_bearish(
    waves: List[Wave], entry_price: float
) -> Tuple[TPLevel, TPLevel, TPLevel]:
    wave_a = abs(waves[0].end_price - waves[0].start_price)

    tp1_price = entry_price - wave_a * 0.618
    tp2_price = entry_price - wave_a
    tp3_price = entry_price - wave_a * 1.618

    return (
        TPLevel(level=1, price=round(tp1_price, 2), label=f"TP1: 0.618x ({round(tp1_price, 2)})"),
        TPLevel(level=2, price=round(tp2_price, 2), label=f"TP2: 1.0x ({round(tp2_price, 2)})"),
        TPLevel(level=3, price=round(tp3_price, 2), label=f"TP3: 1.618x ({round(tp3_price, 2)})"),
    )


def _calc_sl_long(
    waves: List[Wave], atr: float, entry_price: float
) -> Optional[SLLevel]:
    if len(waves) > 0:
        wave_start = min(waves[0].start_price, waves[0].end_price)
        sl_price = min(wave_start, entry_price - atr)
        return SLLevel(
            price=round(sl_price, 2),
            reason=f"SL bajo inicio de onda A ({round(wave_start, 2)}) - ATR {round(atr, 2)}",
        )
    return SLLevel(price=round(entry_price - atr * 1.5), reason=f"SL por ATR ({round(atr, 2)})")


def _calc_sl_short(
    waves: List[Wave], atr: float, entry_price: float
) -> Optional[SLLevel]:
    if len(waves) > 0:
        wave_high = max(waves[0].start_price, waves[0].end_price)
        sl_price = max(wave_high, entry_price + atr)
        return SLLevel(
            price=round(sl_price, 2),
            reason=f"SL sobre inicio de onda A ({round(wave_high, 2)}) + ATR {round(atr, 2)}",
        )
    return SLLevel(price=round(entry_price + atr * 1.5), reason=f"SL por ATR ({round(atr, 2)})")


def _calc_rr_ratio(entry: float, sl: float, tp: TPLevel) -> float:
    risk = abs(entry - sl)
    reward = abs(tp.price - entry)
    return reward / risk if risk else 0


def _build_description(
    direction: str,
    result: ElliottResult,
    waves: List[Wave],
    has_divergence: bool,
) -> str:
    pattern = result.corrective_pattern if result.count_type == "corrective" else result.count_type
    labels = [w.label for w in waves]
    div_text = " + divergencia confirmada" if has_divergence else ""

    return (
        f"SEÑAL: {direction} | Patrón: {pattern} | "
        f"Ondas: {'-'.join(labels)} | Confianza: {result.confidence.overall}%{div_text}"
    )


def generate_signal_text(signal: TradingSignal) -> str:
    tp_text = " | ".join([t.label for t in signal.tp_levels])
    return (
        f"🚦 SEÑAL: {'🔵 COMPRA' if signal.direction == 'long' else '🔴 VENTA'} en {signal.asset}\n"
        f"💰 Entrada: ${signal.entry_price:,.2f}\n"
        f"🛑 SL: ${signal.sl.price:,.2f} ({signal.sl.reason})\n"
        f"🎯 {tp_text}\n"
        f"📊 Confianza: {signal.confidence:.0f}%\n"
        f"📝 {signal.pattern_description}"
    )