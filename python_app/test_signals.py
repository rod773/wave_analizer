from modules.data_provider import generate_mock_data
from modules.signals import generate_signals
from modules.types import ElliottSettings
from modules.pivots import detect_pivots
from modules.elliott_wave import analyze_elliott

# Test signal generation with lower confidence threshold
for asset in ['BTC/USDT', 'ETH/USDT', 'XAU/USD']:
    candles = generate_mock_data(asset, '1D', 1000)
    settings = ElliottSettings(min_confidence=40, min_rr_ratio=1.0)
    
    pivots = detect_pivots(candles, 'medium', 1.5)
    result = analyze_elliott(candles, pivots, settings)
    
    signals = generate_signals(asset, candles, result, settings)
    
    print(f"\n{asset}:")
    print(f"  Count type: {result.count_type}, Last wave: {result.waves[-1].label if result.waves else 'none'}")
    print(f"  Signals: {len(signals)}")
    if signals:
        s = signals[0]
        print(f"  Direction: {s.direction}, Entry: {s.entry_price}, SL: {s.sl.price}")