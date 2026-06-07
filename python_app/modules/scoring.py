from typing import List, Tuple
from .types import Wave, Candle, Pivot, CorrectivePattern, ConfidenceBreakdown


def score_impulse(
    waves: List[Wave],
    _candles: List[Candle],
    _pivots: List[Pivot],
) -> Tuple[List[Wave], ConfidenceBreakdown, CorrectivePattern]:
    details = []
    if len(waves) != 5:
        return waves, ConfidenceBreakdown(overall=0, details=["Not 5 waves"]), "unknown"

    w1, w2, w3, w4, w5 = waves
    r1 = abs(w1.end_price - w1.start_price)
    r3 = abs(w3.end_price - w3.start_price)
    r5 = abs(w5.end_price - w5.start_price)

    rule = 100.0
    fib = 50.0

    if r3 >= r1 and r3 >= r5:
        details.append("✓ Wave 3 not shortest")
    else:
        rule -= 40
        details.append("✗ Wave 3 is shortest")

    retrace2 = abs(w2.end_price - w2.start_price) / r1 if r1 else 0
    if retrace2 < 1.0:
        rule += 10
        if 0.5 <= retrace2 <= 0.786:
            fib += 25
            details.append(f"✓ Wave 2 retraced {retrace2*100:.0f}% (fib 50-78.6%)")
        else:
            details.append(f"~ Wave 2 retraced {retrace2*100:.0f}%")
    else:
        rule -= 50
        details.append("✗ Wave 2 > 100% retrace")

    is_bullish = w1.end_price > w1.start_price
    w1_end = w1.end_price
    w4_low = min(w4.start_price, w4.end_price)
    w4_high = max(w4.start_price, w4.end_price)

    if is_bullish and w4_low > w1_end:
        rule += 15
        details.append("✓ Wave 4 does not overlap wave 1")
    elif not is_bullish and w4_high < w1_end:
        rule += 15
        details.append("✓ Wave 4 does not overlap wave 1")
    else:
        rule -= 30
        details.append("✗ Wave 4 overlaps wave 1")

    w3_fib = r3 / r1 if r1 else 0
    if 1.618 <= w3_fib <= 2.618:
        fib += 30
        details.append(f"✓ Wave 3 = {w3_fib:.2f}x wave 1")
    elif w3_fib >= 1.0:
        fib += 10
    else:
        fib -= 10

    w5_fib = r5 / r1 if r1 else 0
    if 0.618 <= w5_fib <= 1.618:
        fib += 15

    rule = max(0, min(100, rule))
    fib = max(0, min(100, fib))
    overall = round((fib + rule + 50 + 70) / 4)

    return waves, ConfidenceBreakdown(
        overall=overall, rule_adherence=rule, fib_alignment=fib,
        divergence_confirmation=50, pattern_clarity=70, details=details,
    ), "unknown"


def score_corrective(
    waves: List[Wave],
    _candles: List[Candle],
    _pivots: List[Pivot],
) -> Tuple[List[Wave], ConfidenceBreakdown, CorrectivePattern]:
    details = []
    if len(waves) != 3:
        return waves, ConfidenceBreakdown(overall=0, details=["Not 3 waves"]), "unknown"

    wA, wB, wC = waves
    rA = abs(wA.end_price - wA.start_price)
    rB = abs(wB.end_price - wB.start_price)
    rC = abs(wC.end_price - wC.start_price)

    rule, fib = 70.0, 50.0
    pattern: CorrectivePattern = "zigzag"
    b_retrace = rB / rA if rA else 0

    if b_retrace < 0.382:
        pattern = "zigzag"
        rule += 10
        details.append(f"✓ Zigzag: B = {b_retrace*100:.0f}% of A")
    elif 0.382 <= b_retrace <= 0.618:
        pattern = "flat"
        details.append(f"~ Flat: B = {b_retrace*100:.0f}% of A")
    elif 0.618 < b_retrace < 1.0:
        pattern = "flat"
        details.append(f"~ Expanded flat: B = {b_retrace*100:.0f}% of A")
    else:
        pattern = "flat"
        rule -= 10
        details.append("~ Running flat: B > 100% of A")

    c_ratio = rC / rA if rA else 0
    if pattern == "zigzag" and 1.0 <= c_ratio <= 1.618:
        fib += 30
    elif pattern == "flat" and 0.618 <= c_ratio <= 1.0:
        fib += 20
    else:
        fib -= 10
    details.append(f"C = {c_ratio:.2f}x A")

    is_bullish = wA.end_price > wA.start_price
    if (is_bullish and wC.end_price < wA.start_price) or (
        not is_bullish and wC.end_price > wA.start_price
    ):
        fib += 10
        details.append("✓ C extended beyond A")

    rule = max(0, min(100, rule))
    fib = max(0, min(100, fib))
    overall = round((fib + rule + 50 + 60) / 4)

    return waves, ConfidenceBreakdown(
        overall=overall, rule_adherence=rule, fib_alignment=fib,
        divergence_confirmation=50, pattern_clarity=60, details=details,
    ), pattern
