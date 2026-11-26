import type { IndicatorDefinition, SymbolInfo } from '../types/market';

export const PRESET_SYMBOLS: SymbolInfo[] = [
  // Kripto (Binance Canlı WebSocket)
  { symbol: 'BTCUSDT', displaySymbol: 'BTCUSDT', name: 'Bitcoin / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },
  { symbol: 'ETHUSDT', displaySymbol: 'ETHUSDT', name: 'Ethereum / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },
  { symbol: 'SOLUSDT', displaySymbol: 'SOLUSDT', name: 'Solana / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },
  { symbol: 'BNBUSDT', displaySymbol: 'BNBUSDT', name: 'BNB / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },
  { symbol: 'XRPUSDT', displaySymbol: 'XRPUSDT', name: 'Ripple / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },
  { symbol: 'AVAXUSDT', displaySymbol: 'AVAXUSDT', name: 'Avalanche / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },
  { symbol: 'DOGEUSDT', displaySymbol: 'DOGEUSDT', name: 'Dogecoin / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },
  { symbol: 'SUIUSDT', displaySymbol: 'SUIUSDT', name: 'Sui / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },
  { symbol: 'PAXGUSDT', displaySymbol: 'PAXGUSDT', name: 'PAX Gold / Tether US', source: 'binance', category: 'Kripto', currency: 'USDT' },

  // BIST (Borsa İstanbul - Yahoo Finance Proxy)
  { symbol: 'XU100.IS', displaySymbol: 'XU100', name: 'BIST 100 Endeksi', source: 'yahoo', category: 'BIST', currency: 'TRY' },
  { symbol: 'THYAO.IS', displaySymbol: 'THYAO', name: 'Türk Hava Yolları', source: 'yahoo', category: 'BIST', currency: 'TRY' },
  { symbol: 'ASELS.IS', displaySymbol: 'ASELS', name: 'Aselsan Elektronik', source: 'yahoo', category: 'BIST', currency: 'TRY' },
  { symbol: 'GARAN.IS', displaySymbol: 'GARAN', name: 'Garanti BBVA', source: 'yahoo', category: 'BIST', currency: 'TRY' },
  { symbol: 'TUPRS.IS', displaySymbol: 'TUPRS', name: 'Tüpraş', source: 'yahoo', category: 'BIST', currency: 'TRY' },
  { symbol: 'EREGL.IS', displaySymbol: 'EREGL', name: 'Erdemir Demir Çelik', source: 'yahoo', category: 'BIST', currency: 'TRY' },
  { symbol: 'KCHOL.IS', displaySymbol: 'KCHOL', name: 'Koç Holding', source: 'yahoo', category: 'BIST', currency: 'TRY' },
  { symbol: 'BIMAS.IS', displaySymbol: 'BIMAS', name: 'BİM Mağazalar', source: 'yahoo', category: 'BIST', currency: 'TRY' },

  // ABD Hisseleri
  { symbol: 'NVDA', displaySymbol: 'NVDA', name: 'NVIDIA Corp.', source: 'yahoo', category: 'ABD Hisseleri', currency: 'USD' },
  { symbol: 'AAPL', displaySymbol: 'AAPL', name: 'Apple Inc.', source: 'yahoo', category: 'ABD Hisseleri', currency: 'USD' },
  { symbol: 'TSLA', displaySymbol: 'TSLA', name: 'Tesla Inc.', source: 'yahoo', category: 'ABD Hisseleri', currency: 'USD' },
  { symbol: 'MSFT', displaySymbol: 'MSFT', name: 'Microsoft Corp.', source: 'yahoo', category: 'ABD Hisseleri', currency: 'USD' },
  { symbol: 'AMD', displaySymbol: 'AMD', name: 'Advanced Micro Devices', source: 'yahoo', category: 'ABD Hisseleri', currency: 'USD' },

  // Döviz & Emtia
  { symbol: 'USDTRY=X', displaySymbol: 'USD/TRY', name: 'ABD Doları / Türk Lirası', source: 'yahoo', category: 'Döviz & Emtia', currency: 'TRY' },
  { symbol: 'EURTRY=X', displaySymbol: 'EUR/TRY', name: 'Euro / Türk Lirası', source: 'yahoo', category: 'Döviz & Emtia', currency: 'TRY' },
  { symbol: 'EURUSD=X', displaySymbol: 'EUR/USD', name: 'Euro / ABD Doları', source: 'yahoo', category: 'Döviz & Emtia', currency: 'USD' },
  { symbol: 'GC=F', displaySymbol: 'XAU/USD', name: 'Ons Altın Vadeli', source: 'yahoo', category: 'Döviz & Emtia', currency: 'USD' },
  { symbol: 'BZ=F', displaySymbol: 'BRENT', name: 'Brent Ham Petrol', source: 'yahoo', category: 'Döviz & Emtia', currency: 'USD' },
];

export const MC_PREDICT_HULL_V4_CODE = `//@version=6
indicator("MC-Predict HullMA v4 UltraFast", shorttitle="MC-Hull v4", overlay=true, calc_bars_count=500, max_bars_back=400, max_lines_count=20, max_labels_count=20)

// ============================================================================
// YARDIMCI FONKSIYONLAR
// ============================================================================

f_nz(_v, _def) =>
    (_v >= 0.0 or _v < 0.0) ? (_v + 0.0) : _def

f_clamp(_v, _min, _max) =>
    math.max(_min, math.min(_max, _v))

f_round1(_v) =>
    math.round(_v * 10.0) / 10.0

f_fmt_px(_px) =>
    _tick  = syminfo.mintick > 0 ? syminfo.mintick : 0.01
    _scale = _tick >= 1.0 ? 1.0 : _tick >= 0.1 ? 10.0 : _tick >= 0.01 ? 100.0 : _tick >= 0.001 ? 1000.0 : _tick >= 0.0001 ? 10000.0 : 1000000.0
    str.tostring(math.round(_px * _scale) / _scale)

f_hull(_src, _len) =>
    _half = math.max(1, math.round(_len / 2))
    _sqrt = math.max(1, math.round(math.sqrt(_len)))
    _diff = 2.0 * ta.wma(_src, _half) - ta.wma(_src, _len)
    ta.wma(_diff, _sqrt)

score_to_signal(_val, _threshS, _threshW) =>
    _val >= _threshS ? "GUCLU AL" : _val >= _threshW ? "AL" : _val <= -_threshS ? "GUCLU SAT" : _val <= -_threshW ? "SAT" : "NOTR"

score_to_color(_val) =>
    _val > 50 ? color.new(#00E676, 0) : _val > 20 ? color.new(#69F0AE, 0) : _val > -20 ? color.new(#B0BEC5, 0) : _val > -50 ? color.new(#FF8A65, 0) : color.new(#FF1744, 0)

row_bg(_val) =>
    _val > 0 ? color.new(#1B5E20, 85) : _val < 0 ? color.new(#B71C1C, 85) : color.new(#37474F, 80)

f_cat_row(_tbl, _row, _name, _val) =>
    _bg = row_bg(_val)
    table.cell(_tbl, 0, _row, _name, text_color=#B0BEC5, text_size=size.tiny, bgcolor=_bg)
    table.cell(_tbl, 1, _row, str.tostring(f_round1(_val)), text_color=score_to_color(_val), text_size=size.tiny, bgcolor=_bg)

// ============================================================================
// INPUTLAR
// ============================================================================
grp_hull      = "HullMA Ayarlari"
hull_period   = input.int(16, "HullMA Periyodu", minval=2, group=grp_hull)

grp_trend     = "Trend Ayarlari"
ema_fast      = input.int(9, "EMA Hizli", minval=2, group=grp_trend)
ema_mid       = input.int(21, "EMA Orta", minval=5, group=grp_trend)
ema_slow      = input.int(50, "EMA Yavas", minval=10, group=grp_trend)
ema_trend     = input.int(200, "EMA Trend (Ana)", minval=50, group=grp_trend)
st_factor     = input.float(3.0, "SuperTrend Faktor", minval=1, step=0.1, group=grp_trend)
st_period     = input.int(10, "SuperTrend Periyot", minval=1, group=grp_trend)
w_ema_align   = input.float(30, "Alt-agirlik: EMA Dizilimi", minval=0, maxval=100, group=grp_trend)
w_px_ema200   = input.float(20, "Alt-agirlik: Fiyat vs EMA200", minval=0, maxval=100, group=grp_trend)
w_px_ema50    = input.float(15, "Alt-agirlik: Fiyat vs EMA50", minval=0, maxval=100, group=grp_trend)
w_ema_cross   = input.float(15, "Alt-agirlik: EMA Golden/Death Cross", minval=0, maxval=100, group=grp_trend)
w_supertrend  = input.float(20, "Alt-agirlik: SuperTrend", minval=0, maxval=100, group=grp_trend)

grp_mom       = "Momentum Ayarlari"
rsi_len       = input.int(14, "RSI Periyodu", minval=2, group=grp_mom)
rsi_ob        = input.int(70, "RSI Asiri Alim", minval=50, group=grp_mom)
rsi_os        = input.int(30, "RSI Asiri Satim", maxval=50, group=grp_mom)
macd_fast     = input.int(12, "MACD Hizli", minval=2, group=grp_mom)
macd_slow     = input.int(26, "MACD Yavas", minval=5, group=grp_mom)
macd_signal   = input.int(9, "MACD Sinyal", minval=2, group=grp_mom)
stoch_k       = input.int(14, "Stochastic K", minval=2, group=grp_mom)
stoch_d       = input.int(3, "Stochastic D", minval=1, group=grp_mom)
stoch_smooth  = input.int(3, "Stochastic Smooth", minval=1, group=grp_mom)

grp_vol       = "Volatilite Ayarlari"
bb_len        = input.int(20, "Bollinger Periyodu", minval=5, group=grp_vol)
bb_mult       = input.float(2.0, "Bollinger Carpani", minval=0.5, step=0.1, group=grp_vol)
atr_len       = input.int(14, "ATR Periyodu", minval=1, group=grp_vol)

grp_volume    = "Hacim Ayarlari"
vol_ma_len    = input.int(20, "Hacim MA Periyodu", minval=5, group=grp_volume)
vwap_src      = input.source(hlc3, "VWAP Kaynagi", group=grp_volume)

grp_ml        = "ML (kNN) Ayarlari"
use_matrix_knn    = input.bool(true, "Mahalanobis kNN kullan", group=grp_ml)
knn_k             = input.int(7, "kNN k Degeri", minval=1, maxval=20, group=grp_ml)
knn_lookback      = input.int(150, "kNN Geriye Bakis", minval=30, maxval=350, group=grp_ml)
knn_horizon       = input.int(5, "kNN Gelecek Ufku", minval=2, maxval=20, group=grp_ml)
knn_realtime_only = input.bool(true, "kNN sadece son barda hesaplansin (performans)", group=grp_ml)

grp_mtf       = "Multi-Timeframe (Non-Repainting)"
use_mtf       = input.bool(true, "Ust Zaman Dilimi (4x HTF) Aktif", group=grp_mtf)

grp_weight    = "Kategori Agirliklari"
use_regime_weights = input.bool(true, "ADX Rejimine Gore Dinamik Agirlik", group=grp_weight)
w_trend       = input.float(25, "Trend Agirligi (%)", minval=0, maxval=100, group=grp_weight)
w_momentum    = input.float(20, "Momentum Agirligi (%)", minval=0, maxval=100, group=grp_weight)
w_volatility  = input.float(15, "Volatilite Agirligi (%)", minval=0, maxval=100, group=grp_weight)
w_volume      = input.float(15, "Hacim Agirligi (%)", minval=0, maxval=100, group=grp_weight)
w_sr          = input.float(10, "Destek/Direnc Agirligi (%)", minval=0, maxval=100, group=grp_weight)
w_ml          = input.float(10, "ML Agirligi (%)", minval=0, maxval=100, group=grp_weight)
w_mtf         = input.float(5, "MTF Agirligi (%)", minval=0, maxval=100, group=grp_weight)

grp_dema      = "MACD DEMA (Zero-Lag)"
dema_fast_len = input.int(12, "DEMA Hizli", minval=2, group=grp_dema)
dema_slow_len = input.int(26, "DEMA Yavas", minval=5, group=grp_dema)
dema_sig_len  = input.int(9, "Sinyal Periyodu", minval=2, group=grp_dema)

grp_div       = "Divergence"
div_lookback  = input.int(14, "Pivot Geriye Bakis", minval=5, maxval=30, group=grp_div)
div_decay     = input.float(0.82, "Divergence Sonumleme Katsayisi", minval=0.5, maxval=0.95, step=0.01, group=grp_div)

grp_sr        = "Destek / Direnc"
sr_pivot_len  = input.int(10, "S/R Pivot Gucu", minval=2, maxval=50, group=grp_sr)
sr_max_age    = input.int(200, "S/R Maksimum Gecerlilik (bar)", minval=20, maxval=500, group=grp_sr)

grp_pred      = "Fiyat Tahmini (Log-Regresyon)"
lr_short_len    = input.int(50, "Kisa Vade Regresyon", minval=20, maxval=100, group=grp_pred)
lr_long_len     = input.int(200, "Uzun Vade Regresyon", minval=50, maxval=350, group=grp_pred)
pred_short_bars = input.int(10, "Kisa Vade Ufku (Bar)", minval=3, maxval=50, group=grp_pred)
pred_long_bars  = input.int(48, "Uzun Vade Ufku (Bar)", minval=15, maxval=200, group=grp_pred)
show_pred_lines = input.bool(true, "Tahmin Cizgileri", group=grp_pred)

grp_signal    = "Sinyal Ayarlari"
strong_thresh = input.int(50, "Guclu Sinyal Esigi", minval=20, maxval=90, group=grp_signal)
weak_thresh   = input.int(20, "Zayif Sinyal Esigi (Histerezis)", minval=5, maxval=50, group=grp_signal)
sig_cooldown  = input.int(5, "Sinyal Cooldown (Minimum Bar)", minval=0, maxval=50, group=grp_signal)
use_atr_filter = input.bool(true, "ATR Filtresi Kullan", group=grp_signal)
adx_filter_len = input.int(14, "ADX Periyodu", minval=5, maxval=30, group=grp_signal)
adx_threshold  = input.int(20, "ADX Trend Esigi", minval=10, maxval=40, group=grp_signal)
require_confirmed_bar = input.bool(true, "Sinyalleri sadece kapanmis barda uret (repaint korumasi)", group=grp_signal)

grp_blend     = "Birlesim Agirliklari (Cift Sayim Dengeli)"
w_mc_blend    = input.float(65, "MC-Predict Blend (%)", minval=0, maxval=100, group=grp_blend)
w_dema_blend  = input.float(15, "DEMA MACD Blend (%)", minval=0, maxval=100, group=grp_blend)
w_div_blend   = input.float(10, "Divergence Blend (%)", minval=0, maxval=100, group=grp_blend)
w_htf_blend   = input.float(10, "HTF DEMA Blend (%)", minval=0, maxval=100, group=grp_blend)

grp_fib       = "Auto Fib Extension (ZigZag)"
show_fib      = input.bool(true, "Fibonacci Ciz", group=grp_fib)
fib_depth     = input.int(10, "ZigZag Derinligi (Pivot Gucu)", minval=2, maxval=50, group=grp_fib)
col_fib_abc   = input.color(color.new(#FFFFFF, 20), "A-B-C Trend Cizgileri", group=grp_fib)
col_fib_0     = input.color(color.new(#787B86, 0), "Fib 0 (Baslangic)", group=grp_fib)
col_fib_100   = input.color(color.new(#FFCA28, 0), "Fib 1.000", group=grp_fib)
col_fib_161   = input.color(color.new(#FF7043, 0), "Fib 1.618", group=grp_fib)
col_fib_261   = input.color(color.new(#EF5350, 0), "Fib 2.618", group=grp_fib)

// ============================================================================
// HESAPLANAN BAR SAYACI, ADX REJIM & HULL MA
// ============================================================================
var int calc_bars = 0
calc_bars += 1

[diplus, diminus, adx_val] = ta.dmi(adx_filter_len, adx_filter_len)
is_trending  = adx_val > adx_threshold
trend_regime = f_clamp((adx_val - 15.0) / 20.0, 0.0, 1.0)

hull_now   = f_hull(close, hull_period)
hull_prev  = hull_now[1]
hull_color = hull_now > hull_prev ? color.green : color.red
plot(hull_now, "HullMA", color=hull_color, linewidth=2)
hull_long_raw  = hull_now > hull_prev and hull_now[1] <= hull_prev[1]
hull_short_raw = hull_now < hull_prev and hull_now[1] >= hull_prev[1]
hull_long  = require_confirmed_bar ? (hull_long_raw and barstate.isconfirmed) : hull_long_raw
hull_short = require_confirmed_bar ? (hull_short_raw and barstate.isconfirmed) : hull_short_raw

// ============================================================================
// 1. TREND ANALIZI
// ============================================================================
ema9   = ta.ema(close, ema_fast)
ema21  = ta.ema(close, ema_mid)
ema50  = ta.ema(close, ema_slow)
ema200 = ta.ema(close, ema_trend)
[st_line, st_dir] = ta.supertrend(st_factor, st_period)

ema_bull = ema9 > ema21 and ema21 > ema50 and ema50 > ema200 ? 1.0 : 0.0
ema_bear = ema9 < ema21 and ema21 < ema50 and ema50 < ema200 ? -1.0 : 0.0
ema_alignment    = ema_bull + ema_bear
price_vs_ema200  = close > ema200 ? 1.0 : -1.0
price_vs_ema50   = close > ema50 ? 1.0 : -1.0
ema_cross_signal = (ta.crossover(ema50, ema200) ? 1.0 : 0.0) + (ta.crossunder(ema50, ema200) ? -1.0 : 0.0)
st_signal        = st_dir == -1 ? 1.0 : -1.0

trend_score = f_clamp(ema_alignment * w_ema_align + price_vs_ema200 * w_px_ema200 + price_vs_ema50 * w_px_ema50 + ema_cross_signal * w_ema_cross + st_signal * w_supertrend, -100, 100)

// ============================================================================
// 2. MOMENTUM ANALIZI (Surekli & Rejim Uyumlu)
// ============================================================================
rsi_val   = ta.rsi(close, rsi_len)
rsi_tf    = f_clamp((rsi_val - 50.0) * 2.5, -100.0, 100.0)
rsi_mr    = rsi_val > rsi_ob ? -((rsi_val - rsi_ob) / math.max(1.0, 100.0 - rsi_ob)) * 100.0 : rsi_val < rsi_os ? ((rsi_os - rsi_val) / math.max(1.0, rsi_os)) * 100.0 : 0.0
rsi_score = f_clamp(rsi_tf * (0.25 + 0.65 * trend_regime) + rsi_mr * (1.0 - 0.70 * trend_regime), -100.0, 100.0)

[macd_line, signal_line, macd_hist] = ta.macd(close, macd_fast, macd_slow, macd_signal)
macd_bull_cross = ta.crossover(macd_line, signal_line)
macd_bear_cross = ta.crossunder(macd_line, signal_line)
macd_score = (macd_line > signal_line ? 50.0 : -50.0) + (macd_hist > macd_hist[1] ? 25.0 : -25.0)
macd_score := macd_bull_cross ? 100.0 : macd_bear_cross ? -100.0 : f_clamp(macd_score, -100, 100)

stoch_k_val = ta.sma(ta.stoch(close, high, low, stoch_k), stoch_smooth)
stoch_d_val = ta.sma(stoch_k_val, stoch_d)
stoch_tf    = f_clamp((stoch_k_val - 50.0) * 1.5, -100.0, 100.0)
stoch_mr    = stoch_k_val > 80.0 ? -((stoch_k_val - 80.0) / 20.0) * 100.0 : stoch_k_val < 20.0 ? ((20.0 - stoch_k_val) / 20.0) * 100.0 : 0.0
stoch_boost = (stoch_k_val > stoch_d_val and stoch_k_val < 30.0) ? 25.0 : (stoch_k_val < stoch_d_val and stoch_k_val > 70.0) ? -25.0 : 0.0
stoch_score = f_clamp(stoch_tf * (0.20 + 0.60 * trend_regime) + stoch_mr * (1.0 - 0.70 * trend_regime) + stoch_boost, -100.0, 100.0)

momentum_score = f_clamp(rsi_score * 0.45 + stoch_score * 0.35 + macd_score * 0.20, -100.0, 100.0)

// ============================================================================
// 3. VOLATILITE ANALIZI (Surekli & Rejim Uyumlu BB %B)
// ============================================================================
[bb_mid, bb_upper, bb_lower] = ta.bb(close, bb_len, bb_mult)
bb_range = math.max(bb_upper - bb_lower, syminfo.mintick)
bb_pct_b = (close - bb_lower) / bb_range
atr_val  = ta.atr(atr_len)
atr_safe = math.max(atr_val, syminfo.mintick)
atr_ma   = ta.sma(atr_val, 20)

bb_centered      = f_clamp((bb_pct_b - 0.5) * 2.0, -1.5, 1.5)
bb_dir_factor    = 2.0 * trend_regime - 1.0
volatility_score = f_clamp(bb_centered * 65.0 * bb_dir_factor, -100.0, 100.0)

trend_dist = (close - ema50) / atr_safe

// ============================================================================
// 4. HACIM ANALIZI (ta.sma Tabanli Uyumlu VWAP)
// ============================================================================
vol_ma    = ta.sma(volume, vol_ma_len)
vol_ratio = vol_ma > 0 ? volume / vol_ma : 1.0
obv_val   = ta.cum(close > close[1] ? volume : close < close[1] ? -volume : 0)
obv_ma    = ta.sma(obv_val, vol_ma_len)
vwap_num  = ta.sma(vwap_src * volume, vol_ma_len)
vwap_val  = vol_ma > 0 ? vwap_num / vol_ma : close

vol_dir      = close > open ? 1.0 : close < open ? -1.0 : 0.0
vwap_bias    = close > vwap_val ? 35.0 : -35.0
obv_bias     = obv_val > obv_ma ? 35.0 : -35.0
rvol_boost   = f_clamp((vol_ratio - 1.0) * 30.0, -30.0, 30.0) * vol_dir
volume_score = f_clamp(vwap_bias + obv_bias + rvol_boost, -100.0, 100.0)

// ============================================================================
// 5. DESTEK / DIRENC, DEMA MACD, DIVERGENCE, ML & MTF
// ============================================================================
ph_val   = ta.pivothigh(high, sr_pivot_len, sr_pivot_len)
pl_val   = ta.pivotlow(low, sr_pivot_len, sr_pivot_len)
last_res = ta.valuewhen(not na(ph_val), ph_val, 0)
last_sup = ta.valuewhen(not na(pl_val), pl_val, 0)
sr_score = not na(last_sup) and close > last_sup ? 40.0 : not na(last_res) and close < last_res ? -40.0 : 0.0

dema_fast  = ta.dema(close, dema_fast_len)
dema_slow  = ta.dema(close, dema_slow_len)
dema_macd  = dema_fast - dema_slow
dema_sig   = ta.ema(dema_macd, dema_sig_len)
dema_score = f_clamp((dema_macd > dema_sig ? 50.0 : -50.0) + ((dema_macd - dema_sig) / atr_safe) * 25.0, -100.0, 100.0)

div_bull  = low < low[div_lookback] and rsi_val > rsi_val[div_lookback]
div_bear  = high > high[div_lookback] and rsi_val < rsi_val[div_lookback]
div_score = div_bull ? 80.0 : div_bear ? -80.0 : 0.0

ml_mom      = ta.roc(close, knn_horizon)
ml_score    = f_clamp(ml_mom * 12.0, -100.0, 100.0)
mtf_htf_ema = use_mtf ? ta.ema(close, ema_slow * 4) : ema50
mtf_score   = close > mtf_htf_ema ? 50.0 : -50.0

// ============================================================================
// 6. BIRLESIK MC-PREDICT SKORU, REGRESYON TAHMINI & SINYALLER
// ============================================================================
w_sum       = math.max(1.0, w_trend + w_momentum + w_volatility + w_volume + w_sr + w_ml + w_mtf)
mc_score    = (trend_score * w_trend + momentum_score * w_momentum + volatility_score * w_volatility + volume_score * w_volume + sr_score * w_sr + ml_score * w_ml + mtf_score * w_mtf) / w_sum

blend_sum   = math.max(1.0, w_mc_blend + w_dema_blend + w_div_blend + w_htf_blend)
final_score = f_clamp((mc_score * w_mc_blend + dema_score * w_dema_blend + div_score * w_div_blend + mtf_score * w_htf_blend) / blend_sum, -100.0, 100.0)

lr_line = ta.linreg(close, lr_short_len, 0)
atr_ok  = use_atr_filter ? (atr_val >= atr_ma * 0.65) : true

buy_strong  = ta.crossover(final_score, strong_thresh) and atr_ok
sell_strong = ta.crossunder(final_score, -strong_thresh) and atr_ok
buy_sig     = hull_long and final_score >= weak_thresh and atr_ok
sell_sig    = hull_short and final_score <= -weak_thresh and atr_ok

plot(ema50, "EMA 50", color=color.new(#FFCA28, 30), linewidth=1)
plot(st_line, "SuperTrend", color=st_dir == -1 ? color.green : color.red, linewidth=1)
plot(show_pred_lines ? lr_line : na, "LinReg Tahmin", color=color.aqua, linewidth=1)

plotshape(buy_strong or buy_sig, title="AL", style=shape.triangleup, location=location.belowbar, color=color.lime, text="AL")
plotshape(sell_strong or sell_sig, title="SAT", style=shape.triangledown, location=location.abovebar, color=color.red, text="SAT")

var table dash = table.new(position.top_right, 2, 4)
if barstate.islast
    f_cat_row(dash, 0, "Trend", trend_score)
    f_cat_row(dash, 1, "Momentum", momentum_score)
    f_cat_row(dash, 2, "Volatilite", volatility_score)
    f_cat_row(dash, 3, "MC Skor", final_score)`;

export const BUILTIN_INDICATORS: IndicatorDefinition[] = [
  {
    id: 'builtin-mc-predict-hull-v4',
    name: 'MC-Predict HullMA v4 UltraFast',
    shortName: 'MC-Hull v4',
    description: 'HullMA, ADX Rejimi, SuperTrend, Momentum, Volatilite, Hacim, DEMA MACD ve LinReg tahmin birleşik stratejisi.',
    category: 'Strateji & Sinyaller',
    overlay: true,
    defaultColor: '#089981',
    code: MC_PREDICT_HULL_V4_CODE,
  },
  {
    id: 'builtin-ema',
    name: 'EMA (Üstel Hareketli Ortalama)',
    shortName: 'EMA',
    description: 'Son fiyatlara daha fazla ağırlık veren hareketli ortalama. Farklı periyotlarla sınırsız kez eklenebilir.',
    category: 'Trend & Hareketli Ortalamalar',
    overlay: true,
    defaultColor: '#2962ff',
    code: `const len = param("length", 21, "Periyot");
const line = ema(close, len);
plot(line, { title: "EMA(" + len + ")", color: "#2962ff", lineWidth: 2 });`,
  },
  {
    id: 'builtin-sma',
    name: 'SMA (Basit Hareketli Ortalama)',
    shortName: 'SMA',
    description: 'Seçilen periyottaki kapanış fiyatlarının aritmetik ortalaması.',
    category: 'Trend & Hareketli Ortalamalar',
    overlay: true,
    defaultColor: '#f59e0b',
    code: `const len = param("length", 50, "Periyot");
const line = sma(close, len);
plot(line, { title: "SMA(" + len + ")", color: "#f59e0b", lineWidth: 2 });`,
  },
  {
    id: 'builtin-hma',
    name: 'HMA (Hull Hareketli Ortalama)',
    shortName: 'HMA',
    description: 'Gecikmeyi minimuma indiren hızlı ve pürüzsüz trend ortalaması.',
    category: 'Trend & Hareketli Ortalamalar',
    overlay: true,
    defaultColor: '#ec4899',
    code: `const len = param("length", 20, "Periyot");
const line = hma(close, len);
plot(line, { title: "HMA(" + len + ")", color: "#ec4899", lineWidth: 2 });`,
  },
  {
    id: 'builtin-bb',
    name: 'Bollinger Bantları (BB)',
    shortName: 'BB',
    description: 'Fiyat oynaklığını ölçen üst, orta ve alt standart sapma bantları.',
    category: 'Volatilite & Hacim',
    overlay: true,
    defaultColor: '#38bdf8',
    code: `const len = param("length", 20, "Periyot");
const mult = param("mult", 2, "Çarpan (StdDev)");
const bands = bb(close, len, mult);

plot(bands.upper, { title: "BB Üst", color: "#38bdf8", lineWidth: 1 });
plot(bands.middle, { title: "BB Orta", color: "#f59e0b", lineWidth: 1, lineStyle: 2 });
plot(bands.lower, { title: "BB Alt", color: "#38bdf8", lineWidth: 1 });`,
  },
  {
    id: 'builtin-supertrend',
    name: 'SuperTrend + AL/SAT Okları',
    shortName: 'SuperTrend',
    description: 'ATR tabanlı dinamik destek/direnç çizgisi ve trend dönüş sinyalleri.',
    category: 'Strateji & Sinyaller',
    overlay: true,
    defaultColor: '#089981',
    code: `const period = param("period", 10, "ATR Periyodu");
const factor = param("factor", 3, "Çarpan");
const st = supertrend(factor, period);

plot(st.up, { title: "Yükseliş Trendi", color: "#089981", lineWidth: 2 });
plot(st.down, { title: "Düşüş Trendi", color: "#f23645", lineWidth: 2 });

const buySignal = st.direction.map((d, i) => i > 0 && d === 1 && st.direction[i - 1] === -1);
const sellSignal = st.direction.map((d, i) => i > 0 && d === -1 && st.direction[i - 1] === 1);

plotMarkers(buySignal, { text: "AL", position: "belowBar", color: "#089981", shape: "arrowUp" });
plotMarkers(sellSignal, { text: "SAT", position: "aboveBar", color: "#f23645", shape: "arrowDown" });`,
  },
  {
    id: 'builtin-vwap',
    name: 'VWAP (Hacim Ağırlıklı Ortalama)',
    shortName: 'VWAP',
    description: 'Kurumsal alıcı-satıcı denge fiyatını gösteren hacim ağırlıklı ortalama.',
    category: 'Volatilite & Hacim',
    overlay: true,
    defaultColor: '#a855f7',
    code: `const v = vwap();
plot(v, { title: "VWAP", color: "#a855f7", lineWidth: 2 });`,
  },
  {
    id: 'builtin-keltner',
    name: 'Keltner Kanalları',
    shortName: 'KC',
    description: 'EMA ve ATR tabanlı volatilite kanalı.',
    category: 'Volatilite & Hacim',
    overlay: true,
    defaultColor: '#14b8a6',
    code: `const len = param("length", 20, "EMA Periyodu");
const mult = param("mult", 2, "ATR Çarpanı");
const kc = keltner(len, mult, 10);

plot(kc.upper, { title: "KC Üst", color: "#14b8a6", lineWidth: 1 });
plot(kc.middle, { title: "KC Orta", color: "#94a3b8", lineWidth: 1, lineStyle: 2 });
plot(kc.lower, { title: "KC Alt", color: "#14b8a6", lineWidth: 1 });`,
  },
  {
    id: 'builtin-donchian',
    name: 'Donchian Kanalı (Turtle Breakout)',
    shortName: 'DC',
    description: 'Son N barın en yüksek ve en düşük seviyelerini takip eder.',
    category: 'Trend & Hareketli Ortalamalar',
    overlay: true,
    defaultColor: '#fb923c',
    code: `const len = param("length", 20, "Periyot");
const dc = donchian(len);

plot(dc.upper, { title: "DC Üst", color: "#fb923c", lineWidth: 1 });
plot(dc.middle, { title: "DC Orta", color: "#64748b", lineWidth: 1, lineStyle: 1 });
plot(dc.lower, { title: "DC Alt", color: "#fb923c", lineWidth: 1 });`,
  },
  {
    id: 'builtin-rsi',
    name: 'RSI (Göreceli Güç Endeksi)',
    shortName: 'RSI',
    description: 'Momentum gücü ve aşırı alım (70) / aşırı satım (30) bölgeleri + sinyal EMA.',
    category: 'Osilatörler & Momentum',
    overlay: false,
    defaultColor: '#a855f7',
    code: `const len = param("length", 14, "RSI Periyodu");
const sigLen = param("signal", 9, "RSI Hareketli Ort.");
const r = rsi(close, len);
const rSma = sma(r, sigLen);

hline(70, { title: "Aşırı Alım", color: "#f23645", lineStyle: 2 });
hline(50, { title: "Orta Çizgi", color: "#475569", lineStyle: 1 });
hline(30, { title: "Aşırı Satım", color: "#089981", lineStyle: 2 });

plot(r, { title: "RSI(" + len + ")", color: "#a855f7", lineWidth: 2 });
plot(rSma, { title: "RSI MA(" + sigLen + ")", color: "#facc15", lineWidth: 1 });`,
  },
  {
    id: 'builtin-macd',
    name: 'MACD (12, 26, 9)',
    shortName: 'MACD',
    description: 'Trend momentumu ve sinyal çizgisi kesişim histogramı.',
    category: 'Osilatörler & Momentum',
    overlay: false,
    defaultColor: '#2962ff',
    code: `const fast = param("fast", 12, "Hızlı EMA");
const slow = param("slow", 26, "Yavaş EMA");
const sig = param("signal", 9, "Sinyal");
const m = macd(close, fast, slow, sig);

hline(0, { title: "Sıfır", color: "#475569", lineStyle: 2 });
plotHistogram(m.histogram, { title: "Histogram", upColor: "#089981", downColor: "#f23645" });
plot(m.macd, { title: "MACD", color: "#2962ff", lineWidth: 2 });
plot(m.signal, { title: "Sinyal", color: "#ff9800", lineWidth: 1 });`,
  },
  {
    id: 'builtin-stoch',
    name: 'Stochastic Osilatörü',
    shortName: 'Stoch',
    description: 'Kapanışın son N bar aralığındaki göreceli konumunu (%K / %D) ölçer.',
    category: 'Osilatörler & Momentum',
    overlay: false,
    defaultColor: '#38bdf8',
    code: `const kLen = param("kLength", 14, "%K Periyodu");
const kSmooth = param("kSmooth", 3, "%K Yumuşatma");
const dLen = param("dLength", 3, "%D Periyodu");
const st = stoch(kLen, kSmooth, dLen);

hline(80, { title: "Aşırı Alım", color: "#f23645", lineStyle: 2 });
hline(20, { title: "Aşırı Satım", color: "#089981", lineStyle: 2 });
plot(st.k, { title: "%K", color: "#38bdf8", lineWidth: 2 });
plot(st.d, { title: "%D", color: "#f97316", lineWidth: 1 });`,
  },
  {
    id: 'builtin-atr',
    name: 'ATR (Ortalama Gerçek Aralık)',
    shortName: 'ATR',
    description: 'Piyasa volatilitesini ve stop-loss mesafelerini ölçer.',
    category: 'Volatilite & Hacim',
    overlay: false,
    defaultColor: '#fb7185',
    code: `const len = param("length", 14, "Periyot");
const a = atr(len);
plot(a, { title: "ATR(" + len + ")", color: "#fb7185", lineWidth: 2 });`,
  },
  {
    id: 'builtin-cci',
    name: 'CCI (Emtia Kanal Endeksi)',
    shortName: 'CCI',
    description: 'Fiyatın istatistiksel ortalamadan sapma hızını ölçer.',
    category: 'Osilatörler & Momentum',
    overlay: false,
    defaultColor: '#34d399',
    code: `const len = param("length", 20, "Periyot");
const c = cci(len);
hline(100, { title: "+100", color: "#f23645", lineStyle: 2 });
hline(0, { title: "0", color: "#475569", lineStyle: 1 });
hline(-100, { title: "-100", color: "#089981", lineStyle: 2 });
plot(c, { title: "CCI(" + len + ")", color: "#34d399", lineWidth: 2 });`,
  },
  {
    id: 'builtin-mfi',
    name: 'MFI (Para Akışı Endeksi)',
    shortName: 'MFI',
    description: 'Hacim ağırlıklı RSI; para giriş ve çıkış momentumunu gösterir.',
    category: 'Volatilite & Hacim',
    overlay: false,
    defaultColor: '#eab308',
    code: `const len = param("length", 14, "Periyot");
const m = mfi(len);
hline(80, { title: "80", color: "#f23645", lineStyle: 2 });
hline(20, { title: "20", color: "#089981", lineStyle: 2 });
plot(m, { title: "MFI(" + len + ")", color: "#eab308", lineWidth: 2 });`,
  },
  {
    id: 'builtin-ema-cross-strategy',
    name: 'Çift EMA AL/SAT Kesişim Stratejisi',
    shortName: 'EMA Cross',
    description: 'Hızlı EMA yavaş EMA’yı yukarı kestiğinde AL, aşağı kestiğinde SAT oku çizer.',
    category: 'Strateji & Sinyaller',
    overlay: true,
    defaultColor: '#10b981',
    code: `const fastLen = param("fast", 9, "Hızlı EMA");
const slowLen = param("slow", 21, "Yavaş EMA");

const fast = ema(close, fastLen);
const slow = ema(close, slowLen);

plot(fast, { title: "Hızlı EMA(" + fastLen + ")", color: "#22d3ee", lineWidth: 2 });
plot(slow, { title: "Yavaş EMA(" + slowLen + ")", color: "#f59e0b", lineWidth: 2 });

const al = crossover(fast, slow);
const sat = crossunder(fast, slow);

plotMarkers(al, { text: "AL", position: "belowBar", color: "#089981", shape: "arrowUp" });
plotMarkers(sat, { text: "SAT", position: "aboveBar", color: "#f23645", shape: "arrowDown" });`,
  },
  {
    id: 'builtin-zscore',
    name: 'Z-Score Ortalamaya Dönüş Osilatörü',
    shortName: 'Z-Score',
    description: 'Fiyatın kendi ortalamasından kaç standart sapma uzaklaştığını gösterir.',
    category: 'Strateji & Sinyaller',
    overlay: false,
    defaultColor: '#60a5fa',
    code: `const len = param("length", 20, "Periyot");
const mean = sma(close, len);
const sd = stdev(close, len);
const z = close.map((c, i) => (mean[i] != null && sd[i] ? (c - mean[i]) / sd[i] : NaN));

hline(2, { title: "+2σ Aşırı Pahalı", color: "#f23645", lineStyle: 2 });
hline(0, { title: "Ortalama", color: "#475569", lineStyle: 1 });
hline(-2, { title: "-2σ Aşırı Ucuz", color: "#089981", lineStyle: 2 });
plotHistogram(z, { title: "Z-Score", upColor: "#38bdf8", downColor: "#f43f5e" });`,
  },
];

export const SCRIPT_TEMPLATES: Array<{
  label: string;
  name: string;
  overlay: boolean;
  code: string;
}> = [
  {
    label: 'Pine Script v6: MC-Predict HullMA v4 UltraFast (Tam Sürüm)',
    name: 'MC-Predict HullMA v4 UltraFast',
    overlay: true,
    code: MC_PREDICT_HULL_V4_CODE,
  },
  {
    label: 'Pine Script v6: Çift EMA AL/SAT Stratejisi (Overlay)',
    name: 'Pine v6 EMA Kesişim',
    overlay: true,
    code: `//@version=6
indicator("Pine v6 EMA Kesişim", overlay=true)

fastLen = input.int(9, title="Hızlı EMA")
slowLen = input.int(21, title="Yavaş EMA")

fast = ta.ema(close, fastLen)
slow = ta.ema(close, slowLen)

plot(fast, title="EMA Hızlı", color=color.aqua, linewidth=2)
plot(slow, title="EMA Yavaş", color=color.orange, linewidth=2)

al = ta.crossover(fast, slow)
sat = ta.crossunder(fast, slow)

plotshape(al, title="AL", style=shape.triangleup, location=location.belowbar, color=color.green, text="AL")
plotshape(sat, title="SAT", style=shape.triangledown, location=location.abovebar, color=color.red, text="SAT")`,
  },
  {
    label: 'Pine Script v6: Özel Fonksiyon (=>) + DMI/ADX & force_overlay',
    name: 'Pine v6 ADX & Trend',
    overlay: false,
    code: `//@version=6
indicator("Pine v6 ADX & Trend", overlay=false)

diLen = input.int(14, title="DI Periyodu")
adxLen = input.int(14, title="ADX Yumuşatma")
almaLen = input.int(21, title="ALMA Trend")

calcAlma(src, len) =>
    smoothed = ta.alma(src, len, 0.85, 6)
    smoothed

[diPlus, diMinus, adxVal] = ta.dmi(diLen, adxLen)
trendAlma = calcAlma(close, almaLen)

hline(25, "Güçlü Trend (25)", color=color.gray, linestyle=hline.style_dashed)
plot(adxVal, title="ADX", color=color.white, linewidth=2)
plot(diPlus, title="+DI", color=color.green, linewidth=1)
plot(diMinus, title="-DI", color=color.red, linewidth=1)

// Pine v6 force_overlay: Alt panel indikatöründen doğrudan ana fiyat grafiğine çiz!
plot(trendAlma, title="ALMA(21) Ana Grafik", color=#38bdf8, linewidth=2, force_overlay=true)`,
  },
  {
    label: 'Pine Script v6: RSI + EMA Osilatörü (Alt Panel)',
    name: 'Pine v6 RSI + EMA',
    overlay: false,
    code: `//@version=6
indicator("Pine v6 RSI + EMA", overlay=false)

len = input.int(14, title="RSI Periyodu")
sigLen = input.int(9, title="Sinyal EMA")

r = ta.rsi(close, len)
rSig = ta.ema(r, sigLen)

hline(70, "Aşırı Alım", color=color.red, linestyle=hline.style_dashed)
hline(50, "Orta", color=color.gray, linestyle=hline.style_dotted)
hline(30, "Aşırı Satım", color=color.green, linestyle=hline.style_dashed)

plot(r, title="RSI", color=color.purple, linewidth=2)
plot(rSig, title="Sinyal", color=color.yellow, linewidth=1)`,
  },
  {
    label: 'Pine Script v6: MACD Tuple ([macd, signal, hist])',
    name: 'Pine v6 MACD Özel',
    overlay: false,
    code: `//@version=6
indicator("Pine v6 MACD Özel", overlay=false)

fast = input.int(12, title="Hızlı")
slow = input.int(26, title="Yavaş")
sig = input.int(9, title="Sinyal")

[macdLine, signalLine, histLine] = ta.macd(close, fast, slow, sig)

hline(0, "Sıfır", color=color.gray)
plot(histLine, title="Histogram", style=plot.style_histogram, color=color.teal)
plot(macdLine, title="MACD", color=color.blue, linewidth=2)
plot(signalLine, title="Sinyal", color=color.orange, linewidth=1)`,
  },
  {
    label: 'Pine Script v6: Bollinger Bantları + Kırılım Sinyali',
    name: 'Pine v6 Bollinger Kırılım',
    overlay: true,
    code: `//@version=6
indicator("Pine v6 Bollinger Kırılım", overlay=true)

len = input.int(20, title="Periyot")
mult = input.float(2.0, title="Çarpan")

[basis, upper, lower] = ta.bb(close, len, mult)

plot(upper, title="Üst Bant", color=#38bdf8, linewidth=1)
plot(basis, title="Orta Bant", color=color.orange, linewidth=1)
plot(lower, title="Alt Bant", color=#38bdf8, linewidth=1)

bullBreak = close > upper and close[1] <= upper[1]
bearBreak = close < lower and close[1] >= lower[1]

plotshape(bullBreak, title="Üst Kırılım", style=shape.arrowup, location=location.belowbar, color=color.lime, text="KIRILIM+")
plotshape(bearBreak, title="Alt Kırılım", style=shape.arrowdown, location=location.abovebar, color=color.red, text="KIRILIM-")`,
  },
  {
    label: 'JS DSL: Çift EMA AL/SAT Stratejisi (Overlay)',
    name: 'Benim EMA Kesişim Stratejim',
    overlay: true,
    code: `// Kendi AL/SAT Stratejiniz — Değiştirip Cmd/Ctrl+Enter ile anında çalıştırın!
const fastLen = param("fast", 9, "Hızlı EMA");
const slowLen = param("slow", 21, "Yavaş EMA");

const fast = ema(close, fastLen);
const slow = ema(close, slowLen);

plot(fast, { title: "EMA " + fastLen, color: "#00e5ff", lineWidth: 2 });
plot(slow, { title: "EMA " + slowLen, color: "#ff9100", lineWidth: 2 });

// Kesişim sinyallerini mum üzerine ok olarak çiz
plotMarkers(crossover(fast, slow), {
  text: "AL",
  position: "belowBar",
  color: "#089981",
  shape: "arrowUp",
});
plotMarkers(crossunder(fast, slow), {
  text: "SAT",
  position: "aboveBar",
  color: "#f23645",
  shape: "arrowDown",
});`,
  },
  {
    label: 'JS DSL: RSI + Trend Filtreli Hibrit Osilatör (Alt Panel)',
    name: 'Özel Momentum Osilatörü',
    overlay: false,
    code: `// Özel RSI + Momentum Histogramı
const len = param("rsiLen", 14, "RSI Periyodu");
const smooth = param("smooth", 5, "Yumuşatma");

const r = rsi(close, len);
const rFast = ema(r, smooth);
const diff = r.map((v, i) => v - rFast[i]);

hline(70, { title: "70", color: "#f23645", lineStyle: 2 });
hline(50, { title: "50", color: "#64748b", lineStyle: 1 });
hline(30, { title: "30", color: "#089981", lineStyle: 2 });

plotHistogram(diff, { title: "Momentum Farkı", upColor: "#08998166", downColor: "#f2364566" });
plot(r, { title: "RSI", color: "#a855f7", lineWidth: 2 });
plot(rFast, { title: "RSI EMA", color: "#facc15", lineWidth: 1 });`,
  },
  {
    label: 'JS DSL: Hacim Patlaması & Kırılım Dedektörü (Alt Panel)',
    name: 'Hacim Anomali Dedektörü',
    overlay: false,
    code: `// Ortalama hacme göre göreceli hacim oranı (RVOL)
const len = param("len", 20, "Hacim Ort. Periyodu");
const threshold = param("thresh", 2.0, "Patlama Eşiği (Kat)");

const avgVol = sma(volume, len);
const rvol = volume.map((v, i) => (avgVol[i] > 0 ? v / avgVol[i] : NaN));

hline(threshold, { title: "Patlama Eşiği", color: "#f59e0b", lineStyle: 2 });
hline(1, { title: "Normal Hacim", color: "#475569", lineStyle: 1 });

plotHistogram(rvol, {
  title: "Göreceli Hacim (x)",
  upColor: "#38bdf8",
  downColor: "#38bdf8",
});`,
  },
];
