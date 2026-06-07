import streamlit as st
import plotly.graph_objects as go
from plotly.subplots import make_subplots
import pandas as pd
from datetime import datetime
from typing import List

from modules.types import (
    Asset, Timeframe, ElliottSettings, Candle, TradingSignal, ASSET_META,
)
from modules.data_provider import fetch_historical, candles_to_df
from modules.pivots import detect_pivots
from modules.elliott_wave import analyze_elliott
from modules.signals import generate_signals, generate_signal_text
from modules.backtest import run_backtest, export_logs
from modules.indicators import calc_rsi, calc_macd

st.set_page_config(
    page_title="Elliott Wave Analyzer & Signals",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded",
)

ASSETS: List[Asset] = ["BTC/USDT", "ETH/USDT", "XAU/USD"]
TIMEFRAMES: List[Timeframe] = ["1h", "4h", "1d", "1w"]

st.markdown("""
<style>
    .signal-buy { color: #22c55e; font-weight: bold; }
    .signal-sell { color: #ef4444; font-weight: bold; }
    .metric-card { background: #1a1a2e; border-radius: 10px; padding: 15px; margin: 5px 0; }
    .stApp { background: #0a0a1a; }
</style>
""", unsafe_allow_html=True)

st.title("📊 Elliott Wave Analyzer & Trading Signals")
st.markdown("Análisis de ondas con señales de trading para BTC, ETH y Oro")

with st.sidebar:
    st.header("⚙️ Configuración")

    asset = st.selectbox("Activo", ASSETS, format_func=lambda x: f"{x} - {ASSET_META[x]['name']}")
    timeframe = st.selectbox("Timeframe", TIMEFRAMES)

    st.subheader("Elliott Settings")
    depth = st.select_slider("Profundidad", options=["low", "medium", "high"], value="medium")
    pivot_sens = st.slider("Sensibilidad pivotes", 0.5, 5.0, 2.0, 0.5)
    min_confidence = st.slider("Confianza mínima %", 0, 100, 70, 5)
    min_rr = st.slider("Riesgo/Recompensa mín", 1.0, 5.0, 2.0, 0.5)
    atr_mult = st.slider("Multiplicador ATR (SL)", 0.5, 3.0, 1.0, 0.5)
    use_rsi = st.checkbox("Usar RSI", True)
    use_macd = st.checkbox("Usar MACD", True)
    show_fibs = st.checkbox("Mostrar Fibs", True)

    st.subheader("Alertas")
    push_alerts = st.checkbox("Notificaciones push", True)
    email_alerts = st.checkbox("Alertas email", False)
    email_addr = st.text_input("Email", "") if email_alerts else ""

    run_analysis = st.button("🔍 Analizar", type="primary", use_container_width=True)

settings = ElliottSettings(
    depth=depth,
    pivot_sensitivity=pivot_sens,
    show_fibs=show_fibs,
    use_rsi=use_rsi,
    use_macd=use_macd,
    min_rr_ratio=min_rr,
    atr_multiplier_sl=atr_mult,
    min_confidence=min_confidence,
)

if run_analysis or "last_result" not in st.session_state:
    with st.spinner(f"Analizando {asset}..."):
        candles = fetch_historical(asset, timeframe)
        pivots = detect_pivots(candles, depth, pivot_sens)
        result = analyze_elliott(candles, pivots, settings)
        signals = generate_signals(asset, candles, result, settings)

        st.session_state["last_result"] = result
        st.session_state["last_signals"] = signals
        st.session_state["last_candles"] = candles
        st.session_state["last_pivots"] = pivots
        st.session_state["last_asset"] = asset
        st.session_state["last_timeframe"] = timeframe

result = st.session_state.get("last_result")
signals = st.session_state.get("last_signals", [])
candles = st.session_state.get("last_candles", [])
pivots = st.session_state.get("last_pivots", [])
current_asset = st.session_state.get("last_asset", asset)

col1, col2, col3, col4 = st.columns(4)
with col1:
    meta = ASSET_META.get(current_asset, {})
    st.metric("Precio actual", f"${candles[-1].close:,.2f}" if candles else "-",
              delta=f"{((candles[-1].close - candles[-2].close) / candles[-2].close * 100):.2f}%" if candles and len(candles) > 1 else None)
with col2:
    if result:
        ct = result.count_type
        ct_label = {"impulse": "Impulso (1-2-3-4-5)", "corrective": "Corrección (A-B-C)", "unclear": "No claro"}
        ct_color = {"impulse": "green", "corrective": "red", "unclear": "orange"}
        st.markdown(f"**Conteo**<br><span style='color:{ct_color[ct]}'>{ct_label[ct]}</span>", unsafe_allow_html=True)
with col3:
    if result:
        st.metric("Confianza", f"{result.confidence.overall:.0f}%")
with col4:
    if signals:
        best = signals[0]
        dir_emoji = "🟢 COMPRA" if best.direction == "long" else "🔴 VENTA"
        st.markdown(f"**Señales activas**<br>{dir_emoji}", unsafe_allow_html=True)
    else:
        st.markdown("**Señales activas**<br>Ninguna", unsafe_allow_html=True)

tab1, tab2, tab3, tab4 = st.tabs(["📈 Gráfico", "🎯 Señales", "📊 Backtesting", "📋 Logs"])

with tab1:
    if not candles:
        st.warning("No hay datos de velas")
    else:
        fig = make_subplots(
            rows=2, cols=1,
            shared_xaxes=True,
            vertical_spacing=0.05,
            row_heights=[0.7, 0.3],
        )

        df = candles_to_df(candles)
        fig.add_trace(go.Candlestick(
            x=df["time"].apply(lambda t: datetime.fromtimestamp(t / 1000)),
            open=df["open"], high=df["high"], low=df["low"], close=df["close"],
            name="Precio",
            increasing_line_color="#22c55e", decreasing_line_color="#ef4444",
        ), row=1, col=1)

        for p in pivots:
            dt = datetime.fromtimestamp(candles[p.index].time / 1000)
            fig.add_trace(go.Scatter(
                x=[dt], y=[p.price],
                mode="markers+text",
                marker=dict(
                    symbol="triangle-down" if p.type == "high" else "triangle-up",
                    size=10, color="#ef4444" if p.type == "high" else "#22c55e",
                ),
                text=p.type.upper(),
                textposition="top center" if p.type == "high" else "bottom center",
                name="Pivot",
                showlegend=False,
            ), row=1, col=1)

        wave_colors = [
            "#60a5fa", "#f59e0b", "#22c55e", "#a78bfa",
            "#ef4444", "#14b8a6", "#f97316", "#ec4899",
        ]

        if result and result.waves:
            for i, w in enumerate(result.waves):
                c_start = datetime.fromtimestamp(candles[w.start_index].time / 1000)
                c_end = datetime.fromtimestamp(candles[w.end_index].time / 1000)
                color = wave_colors[i % len(wave_colors)]

                fig.add_trace(go.Scatter(
                    x=[c_start, c_end],
                    y=[w.start_price, w.end_price],
                    mode="lines+text",
                    line=dict(color=color, width=2, dash="dash"),
                    text=[f"<b>{w.label}</b>"] if i == 0 else [None, f"<b>{w.label}</b>"],
                    textposition="top center",
                    name=f"Onda {w.label}",
                    showlegend=False,
                ), row=1, col=1)

        if show_fibs and result and result.fib_levels:
            fib_colors = ["rgba(59,130,246,0.3)", "rgba(59,130,246,0.2)", "rgba(59,130,246,0.15)"]
            for i, f in enumerate(result.fib_levels[:5]):
                start_dt = datetime.fromtimestamp(candles[0].time / 1000)
                end_dt = datetime.fromtimestamp(candles[-1].time / 1000)
                fig.add_hline(
                    y=f.price, line_dash="dot",
                    line_color=fib_colors[i % len(fib_colors)],
                    annotation_text=f"{f.label}: {f.price:.2f}",
                    row=1, col=1,
                )

        if signals:
            s = signals[0]
            entry_dt = datetime.fromtimestamp(s.timestamp / 1000)
            sl_color = "#22c55e" if s.direction == "long" else "#ef4444"

            fig.add_hline(y=s.entry_price, line_color="yellow", line_width=1,
                          annotation_text=f"ENTRADA ${s.entry_price:,.2f}", row=1, col=1)
            fig.add_hline(y=s.sl.price, line_color=sl_color, line_width=1,
                          line_dash="dash",
                          annotation_text=f"SL ${s.sl.price:,.2f}", row=1, col=1)
            for tp in s.tp_levels:
                fig.add_hline(y=tp.price, line_color="#22c55e" if s.direction == "long" else "#ef4444",
                              line_width=1, line_dash="dot",
                              annotation_text=f"{tp.label}", row=1, col=1)

        if use_rsi and candles:
            rsi_vals = calc_rsi([c.close for c in candles], settings.rsi_period)
            rsi_time = [datetime.fromtimestamp(c.time / 1000) for c in candles]
            fig.add_trace(go.Scatter(
                x=rsi_time, y=rsi_vals,
                mode="lines", name="RSI",
                line=dict(color="#8b5cf6"),
            ), row=2, col=1)
            fig.add_hline(y=70, line_dash="dot", line_color="red", row=2, col=1)
            fig.add_hline(y=30, line_dash="dot", line_color="green", row=2, col=1)

        fig.update_layout(
            template="plotly_dark",
            xaxis_rangeslider_visible=False,
            height=700,
            hovermode="x unified",
            margin=dict(l=10, r=10, t=10, b=10),
        )
        fig.update_yaxes(title_text="Precio", row=1, col=1)
        fig.update_yaxes(title_text="RSI", row=2, col=1)

        st.plotly_chart(fig, use_container_width=True)

    if result and result.confidence.details:
        with st.expander("📝 Detalles del análisis"):
            for d in result.confidence.details:
                st.markdown(f"- {d}")
            if result.invalidation:
                st.error(f"⚠️ Invalidación: {result.invalidation.description} (${result.invalidation.price:,.2f})")
            if result.confirmations:
                for c in result.confirmations:
                    st.info(c)


with tab2:
    st.header("🎯 Señales de Trading")

    if not signals:
        st.info("No hay señales válidas en este momento. Ajusta la configuración o la confianza mínima.")

    for i, s in enumerate(signals):
        with st.container():
            st.markdown(f"""
            <div style="background:#1a1a2e; border-radius:10px; padding:20px; margin:10px 0;
                        border-left: 4px solid {'#22c55e' if s.direction == 'long' else '#ef4444'}">
                <h3>{'🟢 COMPRA' if s.direction == 'long' else '🔴 VENTA'} {s.asset}</h3>
                <p><b>Entrada:</b> ${s.entry_price:,.2f}</p>
                <p><b>Stop Loss:</b> <span style="color:#ef4444">${s.sl.price:,.2f}</span> — {s.sl.reason}</p>
                <p><b>Take Profits:</b></p>
                <ul>
                    {''.join(f'<li>{t.label}: <b>${t.price:,.2f}</b></li>' for t in s.tp_levels)}
                </ul>
                <p><b>Confianza:</b> {s.confidence:.0f}%</p>
                <p><b>Contexto:</b> {s.pattern_description}</p>
                <p style="color:#888; font-size:0.9em">Generado: {datetime.fromtimestamp(s.timestamp / 1000).strftime('%Y-%m-%d %H:%M')}</p>
            </div>
            """, unsafe_allow_html=True)

            st.text_area(
                "Texto de señal (copiar/pegar)",
                generate_signal_text(s),
                height=150,
                key=f"signal_text_{i}",
            )


with tab3:
    st.header("📊 Backtesting de Señales")

    bt_years = st.slider("Años de backtesting", 1, 5, 3, key="bt_years")

    if st.button("▶️ Ejecutar Backtest", type="primary", use_container_width=True):
        with st.spinner(f"Ejecutando backtest de {bt_years} años para {current_asset}..."):
            bt_result = run_backtest(
                current_asset, timeframe, settings, years=bt_years
            )
            st.session_state["bt_result"] = bt_result

    bt_result = st.session_state.get("bt_result")
    if bt_result and bt_result.total_trades > 0:
        bcol1, bcol2, bcol3, bcol4, bcol5 = st.columns(5)
        bcol1.metric("Total trades", bt_result.total_trades)
        bcol2.metric("Win Rate", f"{bt_result.win_rate:.1f}%")
        bcol3.metric("Profit Factor", f"{bt_result.profit_factor:.2f}")
        bcol4.metric("Avg P/L", f"{bt_result.avg_pnl_percent:.2f}%",
                     delta_color="normal" if bt_result.avg_pnl_percent > 0 else "inverse")
        bcol5.metric("Max Drawdown", f"{bt_result.max_drawdown:.2f}%")

        if bt_result.trades:
            trades_df = pd.DataFrame([
                {
                    "Fecha": datetime.fromtimestamp(t.timestamp / 1000).strftime("%Y-%m-%d"),
                    "Dirección": t.direction.upper(),
                    "Entrada": t.entry_price,
                    "Salida": t.exit_price,
                    "P/L %": t.pnl_percent,
                    "Confianza": t.confidence,
                    "TP hit": t.tp_hit or "-",
                    "SL hit": "✓" if t.sl_hit else "-",
                }
                for t in bt_result.trades[-50:]
            ])
            st.dataframe(trades_df, use_container_width=True, hide_index=True)

            csv = export_logs(bt_result.trades)
            st.download_button(
                "📥 Exportar CSV de trades",
                csv,
                f"backtest_{current_asset.replace('/', '_')}_{datetime.now().strftime('%Y%m%d')}.csv",
                "text/csv",
                use_container_width=True,
            )
    elif bt_result:
        st.warning("No se generaron trades en el backtest. Reduce la confianza mínima o ajusta settings.")


with tab4:
    st.header("📋 Logs de ondas detectadas")

    if result and result.waves:
        log_data = []
        for w in result.waves:
            log_data.append({
                "Onda": w.label,
                "Inicio": f"${w.start_price:,.2f}",
                "Fin": f"${w.end_price:,.2f}",
                "Tipo": w.wave_type,
                "Start idx": w.start_index,
                "End idx": w.end_index,
            })

        log_df = pd.DataFrame(log_data)
        st.dataframe(log_df, use_container_width=True, hide_index=True)

        st.subheader("Niveles Fibonacci")
        if result.fib_levels:
            fib_df = pd.DataFrame([
                {"Nivel": f.label, "Precio": f.price, "Tipo": f.type if hasattr(f, 'type') else "ext"}
                for f in result.fib_levels
            ])
            st.dataframe(fib_df, use_container_width=True, hide_index=True)

        if result.divergences:
            st.subheader("⚠️ Divergencias detectadas")
            for d in result.divergences:
                st.markdown(f"- {'🐂' if d.type == 'bullish' else '🐻'} **{d.type.upper()}**: {d.description}")

        st.download_button(
            "📥 Exportar ondas (JSON)",
            str({
                "asset": current_asset,
                "timeframe": timeframe,
                "count_type": result.count_type,
                "pattern": result.corrective_pattern,
                "confidence": result.confidence.overall,
                "waves": [
                    {"label": w.label, "start_price": w.start_price, "end_price": w.end_price}
                    for w in result.waves
                ],
                "fib_levels": [
                    {"label": f.label, "price": f.price} for f in result.fib_levels
                ],
                "divergences": [
                    {"type": d.type, "description": d.description} for d in result.divergences
                ],
                "timestamp": datetime.now().isoformat(),
            }, indent=2),
            f"waves_{current_asset.replace('/', '_')}_{datetime.now().strftime('%Y%m%d_%H%M')}.json",
            "application/json",
            use_container_width=True,
        )
    else:
        st.info("No hay ondas detectadas. Ejecuta el análisis primero.")

st.markdown("---")
st.caption("Elliott Wave Analyzer v2.0 | Datos via CCXT | Análisis en tiempo real")
