import type { Candle } from '../types/market';

export function nz(val: number, fallback?: number): number;
export function nz(val: number[], fallback?: number | number[]): number[];
export function nz(val: number | number[], fallback: number | number[] = 0): number | number[] {
  if (Array.isArray(val)) {
    return val.map((v, i) => {
      if (Number.isFinite(v)) return v;
      return Array.isArray(fallback) ? (Number.isFinite(fallback[i]) ? fallback[i] : 0) : fallback;
    });
  }
  const fb = Array.isArray(fallback) ? 0 : fallback;
  return Number.isFinite(val) ? val : fb;
}

export function shift(src: number[], offset = 1): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  if (offset === 0) return [...src];
  for (let i = 0; i < src.length; i++) {
    const idx = i - offset;
    if (idx >= 0 && idx < src.length) {
      out[i] = src[idx];
    }
  }
  return out;
}

export function change(src: number[], lag = 1): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = lag; i < src.length; i++) {
    if (Number.isFinite(src[i]) && Number.isFinite(src[i - lag])) {
      out[i] = src[i] - src[i - lag];
    }
  }
  return out;
}

export function roc(src: number[], len = 9): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  if (len <= 0) return out;
  for (let i = len; i < src.length; i++) {
    const prev = src[i - len];
    if (Number.isFinite(src[i]) && Number.isFinite(prev) && prev !== 0) {
      out[i] = ((src[i] - prev) / prev) * 100;
    }
  }
  return out;
}

export function sma(src: number[], len: number): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  let sum = 0;
  let validCount = 0;

  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (Number.isFinite(v)) {
      sum += v;
      validCount++;
    }
    if (i >= n) {
      const old = src[i - n];
      if (Number.isFinite(old)) {
        sum -= old;
        validCount--;
      }
    }
    if (i >= n - 1 && validCount === n) {
      out[i] = sum / n;
    }
  }
  return out;
}

export function ema(src: number[], len: number): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  const k = 2 / (n + 1);

  let startIdx = -1;
  let sum = 0;
  let count = 0;

  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (!Number.isFinite(v)) {
      sum = 0;
      count = 0;
      continue;
    }
    sum += v;
    count++;
    if (count === n) {
      startIdx = i;
      out[i] = sum / n;
      break;
    }
  }

  if (startIdx === -1) return out;

  for (let i = startIdx + 1; i < src.length; i++) {
    const v = src[i];
    const prev = out[i - 1];
    if (Number.isFinite(v) && Number.isFinite(prev)) {
      out[i] = v * k + prev * (1 - k);
    } else {
      out[i] = prev;
    }
  }
  return out;
}

export function wma(src: number[], len: number): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  const denom = (n * (n + 1)) / 2;

  for (let i = n - 1; i < src.length; i++) {
    let weightedSum = 0;
    let valid = true;
    for (let j = 0; j < n; j++) {
      const val = src[i - (n - 1 - j)];
      if (!Number.isFinite(val)) {
        valid = false;
        break;
      }
      weightedSum += val * (j + 1);
    }
    if (valid) out[i] = weightedSum / denom;
  }
  return out;
}

export function rma(src: number[], len: number): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  const alpha = 1 / n;

  let startIdx = -1;
  let sum = 0;
  let count = 0;

  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (!Number.isFinite(v)) {
      sum = 0;
      count = 0;
      continue;
    }
    sum += v;
    count++;
    if (count === n) {
      startIdx = i;
      out[i] = sum / n;
      break;
    }
  }

  if (startIdx === -1) return out;
  for (let i = startIdx + 1; i < src.length; i++) {
    const v = src[i];
    const prev = out[i - 1];
    if (Number.isFinite(v) && Number.isFinite(prev)) {
      out[i] = alpha * v + (1 - alpha) * prev;
    } else {
      out[i] = prev;
    }
  }
  return out;
}

export function hma(src: number[], len: number): number[] {
  const n = Math.max(1, Math.floor(len));
  const half = Math.max(1, Math.floor(n / 2));
  const sqrtLen = Math.max(1, Math.round(Math.sqrt(n)));

  const wmaHalf = wma(src, half);
  const wmaFull = wma(src, n);
  const diff = src.map((_, i) =>
    Number.isFinite(wmaHalf[i]) && Number.isFinite(wmaFull[i])
      ? 2 * wmaHalf[i] - wmaFull[i]
      : NaN
  );
  return wma(diff, sqrtLen);
}

export function highest(src: number[], len: number): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = n - 1; i < src.length; i++) {
    let maxVal = -Infinity;
    for (let j = i - n + 1; j <= i; j++) {
      if (Number.isFinite(src[j]) && src[j] > maxVal) {
        maxVal = src[j];
      }
    }
    if (maxVal !== -Infinity) out[i] = maxVal;
  }
  return out;
}

export function lowest(src: number[], len: number): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = n - 1; i < src.length; i++) {
    let minVal = Infinity;
    for (let j = i - n + 1; j <= i; j++) {
      if (Number.isFinite(src[j]) && src[j] < minVal) {
        minVal = src[j];
      }
    }
    if (minVal !== Infinity) out[i] = minVal;
  }
  return out;
}

export function stdev(src: number[], len: number): number[] {
  const n = Math.max(1, Math.floor(len));
  const mean = sma(src, n);
  const out = new Array<number>(src.length).fill(NaN);

  for (let i = n - 1; i < src.length; i++) {
    const m = mean[i];
    if (!Number.isFinite(m)) continue;
    let sqSum = 0;
    let valid = true;
    for (let j = i - n + 1; j <= i; j++) {
      const v = src[j];
      if (!Number.isFinite(v)) {
        valid = false;
        break;
      }
      const d = v - m;
      sqSum += d * d;
    }
    if (valid) out[i] = Math.sqrt(sqSum / n);
  }
  return out;
}

export function rsi(src: number[], len = 14): number[] {
  const n = Math.max(1, Math.floor(len));
  const gains = new Array<number>(src.length).fill(NaN);
  const losses = new Array<number>(src.length).fill(NaN);

  for (let i = 1; i < src.length; i++) {
    if (Number.isFinite(src[i]) && Number.isFinite(src[i - 1])) {
      const diff = src[i] - src[i - 1];
      gains[i] = diff > 0 ? diff : 0;
      losses[i] = diff < 0 ? -diff : 0;
    }
  }

  const avgGain = rma(gains, n);
  const avgLoss = rma(losses, n);
  return src.map((_, i) => {
    const g = avgGain[i];
    const l = avgLoss[i];
    if (!Number.isFinite(g) || !Number.isFinite(l)) return NaN;
    if (l === 0) return 100;
    const rs = g / l;
    return 100 - 100 / (1 + rs);
  });
}

export function macd(
  src: number[],
  fastLen = 12,
  slowLen = 26,
  sigLen = 9
): { macd: number[]; signal: number[]; histogram: number[] } {
  const fast = ema(src, fastLen);
  const slow = ema(src, slowLen);
  const macdLine = src.map((_, i) =>
    Number.isFinite(fast[i]) && Number.isFinite(slow[i]) ? fast[i] - slow[i] : NaN
  );
  const signalLine = ema(macdLine, sigLen);
  const hist = src.map((_, i) =>
    Number.isFinite(macdLine[i]) && Number.isFinite(signalLine[i])
      ? macdLine[i] - signalLine[i]
      : NaN
  );
  return { macd: macdLine, signal: signalLine, histogram: hist };
}

export function bb(
  src: number[],
  len = 20,
  mult = 2
): { upper: number[]; middle: number[]; lower: number[] } {
  const middle = sma(src, len);
  const sd = stdev(src, len);
  const upper = middle.map((m, i) =>
    Number.isFinite(m) && Number.isFinite(sd[i]) ? m + mult * sd[i] : NaN
  );
  const lower = middle.map((m, i) =>
    Number.isFinite(m) && Number.isFinite(sd[i]) ? m - mult * sd[i] : NaN
  );
  return { upper, middle, lower };
}

export function trueRange(candles: Candle[]): number[] {
  return candles.map((c, i) => {
    if (i === 0) return c.high - c.low;
    const prevClose = candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
  });
}

export function atr(candles: Candle[], len = 14): number[] {
  return rma(trueRange(candles), len);
}

export function supertrend(
  candles: Candle[],
  factor = 3,
  period = 10
): { trend: number[]; direction: number[]; up: number[]; down: number[] } {
  const len = candles.length;
  const atrArr = atr(candles, period);
  const trend = new Array<number>(len).fill(NaN);
  const direction = new Array<number>(len).fill(0);
  const up = new Array<number>(len).fill(NaN);
  const down = new Array<number>(len).fill(NaN);

  const finalUpper = new Array<number>(len).fill(NaN);
  const finalLower = new Array<number>(len).fill(NaN);

  for (let i = 0; i < len; i++) {
    const a = atrArr[i];
    if (!Number.isFinite(a)) continue;

    const hl2 = (candles[i].high + candles[i].low) / 2;
    const basicUpper = hl2 + factor * a;
    const basicLower = hl2 - factor * a;

    if (i === 0 || !Number.isFinite(finalUpper[i - 1])) {
      finalUpper[i] = basicUpper;
      finalLower[i] = basicLower;
      direction[i] = 1;
      trend[i] = finalLower[i];
      up[i] = finalLower[i];
      continue;
    }

    const prevClose = candles[i - 1].close;
    finalUpper[i] =
      basicUpper < finalUpper[i - 1] || prevClose > finalUpper[i - 1]
        ? basicUpper
        : finalUpper[i - 1];
    finalLower[i] =
      basicLower > finalLower[i - 1] || prevClose < finalLower[i - 1]
        ? basicLower
        : finalLower[i - 1];

    const prevDir = direction[i - 1];
    let dir = prevDir;
    if (prevDir === -1 && candles[i].close > finalUpper[i]) {
      dir = 1;
    } else if (prevDir === 1 && candles[i].close < finalLower[i]) {
      dir = -1;
    }

    direction[i] = dir;
    if (dir === 1) {
      trend[i] = finalLower[i];
      up[i] = finalLower[i];
    } else {
      trend[i] = finalUpper[i];
      down[i] = finalUpper[i];
    }
  }

  return { trend, direction, up, down };
}

export function stoch(
  candles: Candle[],
  kLen = 14,
  kSmooth = 3,
  dLen = 3
): { k: number[]; d: number[] } {
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const hh = highest(highs, kLen);
  const ll = lowest(lows, kLen);

  const rawK = candles.map((c, i) => {
    if (!Number.isFinite(hh[i]) || !Number.isFinite(ll[i])) return NaN;
    const denom = hh[i] - ll[i];
    return denom === 0 ? 50 : ((c.close - ll[i]) / denom) * 100;
  });

  const k = sma(rawK, kSmooth);
  const d = sma(k, dLen);
  return { k, d };
}

export function cci(candles: Candle[], len = 20): number[] {
  const n = Math.max(1, Math.floor(len));
  const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
  const tpSma = sma(tp, n);
  const out = new Array<number>(candles.length).fill(NaN);

  for (let i = n - 1; i < candles.length; i++) {
    const m = tpSma[i];
    if (!Number.isFinite(m)) continue;
    let devSum = 0;
    for (let j = i - n + 1; j <= i; j++) {
      devSum += Math.abs(tp[j] - m);
    }
    const meanDev = devSum / n;
    out[i] = meanDev === 0 ? 0 : (tp[i] - m) / (0.015 * meanDev);
  }
  return out;
}

export function mfi(candles: Candle[], len = 14): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(candles.length).fill(NaN);
  const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
  const rawFlow = candles.map((c, i) => tp[i] * c.volume);

  for (let i = n; i < candles.length; i++) {
    let posFlow = 0;
    let negFlow = 0;
    for (let j = i - n + 1; j <= i; j++) {
      if (tp[j] > tp[j - 1]) posFlow += rawFlow[j];
      else if (tp[j] < tp[j - 1]) negFlow += rawFlow[j];
    }
    if (negFlow === 0) {
      out[i] = 100;
    } else {
      const ratio = posFlow / negFlow;
      out[i] = 100 - 100 / (1 + ratio);
    }
  }
  return out;
}

export function vwap(candles: Candle[]): number[] {
  const out = new Array<number>(candles.length).fill(NaN);
  let cumPV = 0;
  let cumV = 0;
  let lastDay = '';

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const d = new Date(c.time * 1000).toISOString().slice(0, 10);
    if (d !== lastDay) {
      cumPV = 0;
      cumV = 0;
      lastDay = d;
    }
    const tp = (c.high + c.low + c.close) / 3;
    cumPV += tp * c.volume;
    cumV += c.volume;
    out[i] = cumV > 0 ? cumPV / cumV : tp;
  }
  return out;
}

export function donchian(
  candles: Candle[],
  len = 20
): { upper: number[]; middle: number[]; lower: number[] } {
  const upper = highest(
    candles.map((c) => c.high),
    len
  );
  const lower = lowest(
    candles.map((c) => c.low),
    len
  );
  const middle = upper.map((u, i) =>
    Number.isFinite(u) && Number.isFinite(lower[i]) ? (u + lower[i]) / 2 : NaN
  );
  return { upper, middle, lower };
}

export function keltner(
  candles: Candle[],
  len = 20,
  mult = 2,
  atrLen = 10
): { upper: number[]; middle: number[]; lower: number[] } {
  const closes = candles.map((c) => c.close);
  const middle = ema(closes, len);
  const a = atr(candles, atrLen);
  const upper = middle.map((m, i) =>
    Number.isFinite(m) && Number.isFinite(a[i]) ? m + mult * a[i] : NaN
  );
  const lower = middle.map((m, i) =>
    Number.isFinite(m) && Number.isFinite(a[i]) ? m - mult * a[i] : NaN
  );
  return { upper, middle, lower };
}

export function crossover(a: number[], b: number[] | number): boolean[] {
  const out = new Array<boolean>(a.length).fill(false);
  for (let i = 1; i < a.length; i++) {
    const bCurr = typeof b === 'number' ? b : b[i];
    const bPrev = typeof b === 'number' ? b : b[i - 1];
    if (
      Number.isFinite(a[i]) &&
      Number.isFinite(a[i - 1]) &&
      Number.isFinite(bCurr) &&
      Number.isFinite(bPrev)
    ) {
      out[i] = a[i - 1] <= bPrev && a[i] > bCurr;
    }
  }
  return out;
}

export function crossunder(a: number[], b: number[] | number): boolean[] {
  const out = new Array<boolean>(a.length).fill(false);
  for (let i = 1; i < a.length; i++) {
    const bCurr = typeof b === 'number' ? b : b[i];
    const bPrev = typeof b === 'number' ? b : b[i - 1];
    if (
      Number.isFinite(a[i]) &&
      Number.isFinite(a[i - 1]) &&
      Number.isFinite(bCurr) &&
      Number.isFinite(bPrev)
    ) {
      out[i] = a[i - 1] >= bPrev && a[i] < bCurr;
    }
  }
  return out;
}

export function cross(a: number[], b: number[] | number): boolean[] {
  const up = crossover(a, b);
  const dn = crossunder(a, b);
  return up.map((v, i) => v || dn[i]);
}

export function vwma(src: number[], volume: number[], len = 20): number[] {
  const n = Math.max(1, Math.floor(len));
  const pv = src.map((v, i) =>
    Number.isFinite(v) && Number.isFinite(volume[i]) ? v * volume[i] : NaN
  );
  const sPv = sma(pv, n);
  const sV = sma(volume, n);
  return src.map((_, i) =>
    Number.isFinite(sPv[i]) && Number.isFinite(sV[i]) && sV[i] !== 0 ? sPv[i] / sV[i] : NaN
  );
}

export function cum(src: number[]): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  let total = 0;
  for (let i = 0; i < src.length; i++) {
    if (Number.isFinite(src[i])) total += src[i];
    out[i] = total;
  }
  return out;
}

export function barssince(cond: unknown[]): number[] {
  const out = new Array<number>(cond.length).fill(NaN);
  let lastTrue = -1;
  for (let i = 0; i < cond.length; i++) {
    if (Boolean(cond[i])) {
      lastTrue = i;
      out[i] = 0;
    } else if (lastTrue !== -1) {
      out[i] = i - lastTrue;
    }
  }
  return out;
}

export function dmi(
  candles: Candle[],
  diLen = 14,
  adxSmooth = 14
): { plusDI: number[]; minusDI: number[]; adx: number[] } {
  const len = candles.length;
  const plusDM = new Array<number>(len).fill(0);
  const minusDM = new Array<number>(len).fill(0);

  for (let i = 1; i < len; i++) {
    const up = candles[i].high - candles[i - 1].high;
    const down = candles[i - 1].low - candles[i].low;
    plusDM[i] = up > down && up > 0 ? up : 0;
    minusDM[i] = down > up && down > 0 ? down : 0;
  }

  const tr = trueRange(candles);
  const smoothTR = rma(tr, diLen);
  const smoothPlusDM = rma(plusDM, diLen);
  const smoothMinusDM = rma(minusDM, diLen);

  const plusDI = new Array<number>(len).fill(NaN);
  const minusDI = new Array<number>(len).fill(NaN);
  const dx = new Array<number>(len).fill(NaN);

  for (let i = 0; i < len; i++) {
    const trVal = smoothTR[i];
    if (!Number.isFinite(trVal) || trVal === 0) continue;
    const p = (100 * smoothPlusDM[i]) / trVal;
    const m = (100 * smoothMinusDM[i]) / trVal;
    plusDI[i] = p;
    minusDI[i] = m;
    const sum = p + m;
    dx[i] = sum === 0 ? 0 : (100 * Math.abs(p - m)) / sum;
  }

  const adx = rma(dx, adxSmooth);
  return { plusDI, minusDI, adx };
}

export function sar(candles: Candle[], start = 0.02, inc = 0.02, max = 0.2): number[] {
  const len = candles.length;
  const out = new Array<number>(len).fill(NaN);
  if (len < 2) return out;

  let isUp = candles[1].close >= candles[0].close;
  let af = start;
  let ep = isUp ? candles[1].high : candles[1].low;
  let sarVal = isUp ? candles[0].low : candles[0].high;
  out[0] = sarVal;

  for (let i = 1; i < len; i++) {
    const c = candles[i];
    sarVal = sarVal + af * (ep - sarVal);

    if (isUp) {
      if (i >= 2) {
        sarVal = Math.min(sarVal, candles[i - 1].low, candles[i - 2].low);
      } else {
        sarVal = Math.min(sarVal, candles[i - 1].low);
      }
      if (c.low < sarVal) {
        isUp = false;
        sarVal = ep;
        ep = c.low;
        af = start;
      } else if (c.high > ep) {
        ep = c.high;
        af = Math.min(max, af + inc);
      }
    } else {
      if (i >= 2) {
        sarVal = Math.max(sarVal, candles[i - 1].high, candles[i - 2].high);
      } else {
        sarVal = Math.max(sarVal, candles[i - 1].high);
      }
      if (c.high > sarVal) {
        isUp = true;
        sarVal = ep;
        ep = c.high;
        af = start;
      } else if (c.low < ep) {
        ep = c.low;
        af = Math.min(max, af + inc);
      }
    }

    out[i] = sarVal;
  }
  return out;
}

export function wpr(candles: Candle[], len = 14): number[] {
  const hh = highest(
    candles.map((c) => c.high),
    len
  );
  const ll = lowest(
    candles.map((c) => c.low),
    len
  );
  return candles.map((c, i) => {
    if (!Number.isFinite(hh[i]) || !Number.isFinite(ll[i])) return NaN;
    const denom = hh[i] - ll[i];
    return denom === 0 ? 0 : ((hh[i] - c.close) / denom) * -100;
  });
}

export function obv(candles: Candle[]): number[] {
  const out = new Array<number>(candles.length).fill(NaN);
  if (candles.length === 0) return out;
  let acc = 0;
  out[0] = 0;
  for (let i = 1; i < candles.length; i++) {
    if (candles[i].close > candles[i - 1].close) acc += candles[i].volume;
    else if (candles[i].close < candles[i - 1].close) acc -= candles[i].volume;
    out[i] = acc;
  }
  return out;
}

export function alma(src: number[], len = 9, offset = 0.85, sigma = 6): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  const m = offset * (n - 1);
  const s = n / sigma;

  const weights = new Array<number>(n);
  let wSum = 0;
  for (let k = 0; k < n; k++) {
    const d = k - m;
    weights[k] = Math.exp(-(d * d) / (2 * s * s));
    wSum += weights[k];
  }

  for (let i = n - 1; i < src.length; i++) {
    let val = 0;
    let valid = true;
    for (let k = 0; k < n; k++) {
      const v = src[i - (n - 1 - k)];
      if (!Number.isFinite(v)) {
        valid = false;
        break;
      }
      val += v * weights[k];
    }
    if (valid && wSum > 0) out[i] = val / wSum;
  }
  return out;
}

export function swma(src: number[]): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = 3; i < src.length; i++) {
    const a = src[i - 3];
    const b = src[i - 2];
    const c = src[i - 1];
    const d = src[i];
    if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d)) {
      out[i] = (a + 2 * b + 2 * c + d) / 6;
    }
  }
  return out;
}

export function rising(src: number[], len = 1): boolean[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<boolean>(src.length).fill(false);
  for (let i = n; i < src.length; i++) {
    let ok = true;
    for (let k = 0; k < n; k++) {
      const cur = src[i - k];
      const prev = src[i - k - 1];
      if (!Number.isFinite(cur) || !Number.isFinite(prev) || cur <= prev) {
        ok = false;
        break;
      }
    }
    out[i] = ok;
  }
  return out;
}

export function falling(src: number[], len = 1): boolean[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<boolean>(src.length).fill(false);
  for (let i = n; i < src.length; i++) {
    let ok = true;
    for (let k = 0; k < n; k++) {
      const cur = src[i - k];
      const prev = src[i - k - 1];
      if (!Number.isFinite(cur) || !Number.isFinite(prev) || cur >= prev) {
        ok = false;
        break;
      }
    }
    out[i] = ok;
  }
  return out;
}

export function pivothigh(src: number[], left = 5, right = 5): number[] {
  const l = Math.max(1, Math.floor(left));
  const r = Math.max(1, Math.floor(right));
  const out = new Array<number>(src.length).fill(NaN);
  for (let p = l; p < src.length - r; p++) {
    const val = src[p];
    if (!Number.isFinite(val)) continue;
    let isPivot = true;
    for (let j = p - l; j <= p + r; j++) {
      if (j === p) continue;
      if (!Number.isFinite(src[j]) || src[j] >= val) {
        isPivot = false;
        break;
      }
    }
    if (isPivot) out[p + r] = val;
  }
  return out;
}

export function pivotlow(src: number[], left = 5, right = 5): number[] {
  const l = Math.max(1, Math.floor(left));
  const r = Math.max(1, Math.floor(right));
  const out = new Array<number>(src.length).fill(NaN);
  for (let p = l; p < src.length - r; p++) {
    const val = src[p];
    if (!Number.isFinite(val)) continue;
    let isPivot = true;
    for (let j = p - l; j <= p + r; j++) {
      if (j === p) continue;
      if (!Number.isFinite(src[j]) || src[j] <= val) {
        isPivot = false;
        break;
      }
    }
    if (isPivot) out[p + r] = val;
  }
  return out;
}

export function percentrank(src: number[], len = 20): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = n; i < src.length; i++) {
    const cur = src[i];
    if (!Number.isFinite(cur)) continue;
    let leCount = 0;
    let valid = true;
    for (let j = i - n + 1; j <= i; j++) {
      if (!Number.isFinite(src[j])) {
        valid = false;
        break;
      }
      if (src[j] <= cur) leCount++;
    }
    if (valid) out[i] = (leCount / n) * 100;
  }
  return out;
}

export function correlation(src1: number[], src2: number[], len = 20): number[] {
  const n = Math.max(2, Math.floor(len));
  const out = new Array<number>(src1.length).fill(NaN);
  for (let i = n - 1; i < src1.length; i++) {
    let sx = 0,
      sy = 0,
      sxx = 0,
      syy = 0,
      sxy = 0;
    let valid = true;
    for (let j = i - n + 1; j <= i; j++) {
      const x = src1[j];
      const y = src2[j];
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        valid = false;
        break;
      }
      sx += x;
      sy += y;
      sxx += x * x;
      syy += y * y;
      sxy += x * y;
    }
    if (!valid) continue;
    const denom = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
    out[i] = denom === 0 ? 0 : (n * sxy - sx * sy) / denom;
  }
  return out;
}

export function median(src: number[], len = 14): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = n - 1; i < src.length; i++) {
    const win: number[] = [];
    let valid = true;
    for (let j = i - n + 1; j <= i; j++) {
      if (!Number.isFinite(src[j])) {
        valid = false;
        break;
      }
      win.push(src[j]);
    }
    if (!valid) continue;
    win.sort((a, b) => a - b);
    const mid = Math.floor(win.length / 2);
    out[i] = win.length % 2 === 0 ? (win[mid - 1] + win[mid]) / 2 : win[mid];
  }
  return out;
}

export function range(src: number[], len = 14): number[] {
  const hh = highest(src, len);
  const ll = lowest(src, len);
  return src.map((_, i) =>
    Number.isFinite(hh[i]) && Number.isFinite(ll[i]) ? hh[i] - ll[i] : NaN
  );
}

export function linreg(src: number[], len = 14, offset = 0): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  if (n === 1) return [...src];

  const sumX = (n * (n - 1)) / 2;
  const sumX2 = ((n - 1) * n * (2 * n - 1)) / 6;
  const denom = n * sumX2 - sumX * sumX;

  for (let i = n - 1; i < src.length; i++) {
    let sumY = 0;
    let sumXY = 0;
    let valid = true;
    for (let k = 0; k < n; k++) {
      const y = src[i - (n - 1 - k)];
      if (!Number.isFinite(y)) {
        valid = false;
        break;
      }
      sumY += y;
      sumXY += k * y;
    }
    if (!valid) continue;
    const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    out[i] = intercept + slope * (n - 1 - offset);
  }
  return out;
}

export function dema(src: number[], len = 14): number[] {
  const e1 = ema(src, len);
  const e2 = ema(e1, len);
  return src.map((_, i) =>
    Number.isFinite(e1[i]) && Number.isFinite(e2[i]) ? 2 * e1[i] - e2[i] : NaN
  );
}

export function tema(src: number[], len = 14): number[] {
  const e1 = ema(src, len);
  const e2 = ema(e1, len);
  const e3 = ema(e2, len);
  return src.map((_, i) =>
    Number.isFinite(e1[i]) && Number.isFinite(e2[i]) && Number.isFinite(e3[i])
      ? 3 * (e1[i] - e2[i]) + e3[i]
      : NaN
  );
}

export function cmo(src: number[], len = 14): number[] {
  const n = Math.max(1, Math.floor(len));
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = n; i < src.length; i++) {
    let sumUp = 0;
    let sumDn = 0;
    let valid = true;
    for (let j = i - n + 1; j <= i; j++) {
      const diff = src[j] - src[j - 1];
      if (!Number.isFinite(diff)) {
        valid = false;
        break;
      }
      if (diff > 0) sumUp += diff;
      else if (diff < 0) sumDn += -diff;
    }
    if (!valid) continue;
    const total = sumUp + sumDn;
    out[i] = total === 0 ? 0 : ((sumUp - sumDn) / total) * 100;
  }
  return out;
}

export function dev(src: number[], len = 14): number[] {
  const n = Math.max(1, Math.floor(len));
  const mean = sma(src, n);
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = n - 1; i < src.length; i++) {
    const m = mean[i];
    if (!Number.isFinite(m)) continue;
    let acc = 0;
    let valid = true;
    for (let j = i - n + 1; j <= i; j++) {
      if (!Number.isFinite(src[j])) {
        valid = false;
        break;
      }
      acc += Math.abs(src[j] - m);
    }
    if (valid) out[i] = acc / n;
  }
  return out;
}

export function variance(src: number[], len = 20): number[] {
  return stdev(src, len).map((s) => (Number.isFinite(s) ? s * s : NaN));
}
