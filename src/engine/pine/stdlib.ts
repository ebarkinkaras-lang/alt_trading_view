import type {
  Candle,
  IndicatorParamDef,
  PineLabelOutput,
  PineLineFillOutput,
  PineLineOutput,
  TableCellOutput,
  TableOutput,
} from '../../types/market';

export type PineValue =
  | number
  | string
  | boolean
  | null
  | PineValue[]
  | PineTable
  | PineDrawingObj
  | PineMatrix
  | PineMap
  | PineUDT;

export interface PineTable {
  __type: 'table';
  id: string;
  position: string;
  columns: number;
  rows: number;
  bgcolor?: string;
  borderColor?: string;
  frameColor?: string;
  deleted: boolean;
  cells: Map<string, TableCellOutput>;
}

export interface PineDrawingObj {
  __type: 'line' | 'label' | 'box' | 'linefill' | 'chart.point';
  id: string;
  props: Record<string, PineValue>;
  deleted?: boolean;
}

export interface PineMatrix {
  __type: 'matrix';
  rows: number;
  cols: number;
  data: PineValue[][];
}

export interface PineMap {
  __type: 'map';
  entries: Map<string, { key: PineValue; value: PineValue }>;
}

export interface PineUDT {
  __type: 'udt';
  typeName: string;
  fields: Record<string, PineValue>;
}

export function isNaValue(v: PineValue): boolean {
  return v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));
}

export function toPineBool(v: PineValue): boolean {
  if (v === null || v === undefined || v === false) return false;
  if (typeof v === 'number') return !Number.isNaN(v) && v !== 0;
  if (typeof v === 'string') return v.length > 0;
  return true;
}

export function toPineNum(v: PineValue): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : NaN;
  }
  return NaN;
}

export function toPineInt(v: PineValue, fallback = 0): number {
  const n = toPineNum(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.trunc(n);
}

export const NAMED_COLORS: Record<string, string> = {
  aqua: '#00bcd4',
  black: '#000000',
  blue: '#2962ff',
  fuchsia: '#e040fb',
  gray: '#787b86',
  green: '#089981',
  lime: '#00e676',
  maroon: '#880e4f',
  navy: '#311b92',
  olive: '#808000',
  orange: '#ff9800',
  purple: '#9c27b0',
  red: '#f23645',
  silver: '#b2b5be',
  teal: '#00897b',
  white: '#ffffff',
  yellow: '#ffeb3b',
};

export function resolveColorString(v: PineValue, fallback = '#2962ff'): string {
  if (typeof v === 'string' && v.length > 0) return v;
  return fallback;
}

export function colorWithTransparency(hex: string, transp: number): string {
  const clean = hex.trim();
  const clamped = Math.min(100, Math.max(0, Number.isFinite(transp) ? transp : 0));
  const alpha = Math.round(((100 - clamped) / 100) * 255)
    .toString(16)
    .padStart(2, '0');
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) {
    return `${clean}${alpha}`;
  }
  if (/^#[0-9a-fA-F]{8}$/.test(clean)) {
    return `${clean.slice(0, 7)}${alpha}`;
  }
  return clean;
}

export interface BarContext {
  barIndex: number;
  candles: Candle[];
  candle: Candle;
  mintick: number;
  isFirst: boolean;
  isLast: boolean;
  isConfirmed: boolean;
  avgBarSec: number;
  ticker?: string;
  symbolType?: string;
  timeframePeriod?: string;
}

export interface CallArgsBag {
  positional: PineValue[];
  named: Record<string, PineValue>;
  typeArgs?: string[];
}

export function pickArg(
  bag: CallArgsBag,
  posIndex: number,
  names: string | string[],
  defaultVal: PineValue = NaN
): PineValue {
  const nameList = Array.isArray(names) ? names : [names];
  for (const n of nameList) {
    if (Object.prototype.hasOwnProperty.call(bag.named, n)) {
      return bag.named[n];
    }
  }
  if (posIndex >= 0 && posIndex < bag.positional.length) {
    return bag.positional[posIndex];
  }
  return defaultVal;
}

/**
 * Maintains per-call-site bar-by-bar state for stateful TA functions, series histories,
 * cross detection, pivots, tables, drawings, etc.
 */
export class CallStateStore {
  private states = new Map<string, Record<string, unknown>>();
  readonly tables = new Map<string, PineTable>();
  readonly lines = new Map<string, PineDrawingObj>();
  readonly labels = new Map<string, PineDrawingObj>();
  readonly boxes = new Map<string, PineDrawingObj>();
  readonly linefills = new Map<string, PineDrawingObj>();
  readonly registeredParams = new Map<string, IndicatorParamDef>();
  private objCounter = 0;

  getState<T extends Record<string, unknown>>(key: string, init: () => T): T {
    let st = this.states.get(key) as T | undefined;
    if (!st) {
      st = init();
      this.states.set(key, st);
    }
    return st;
  }

  nextId(prefix: string): string {
    return `${prefix}-${++this.objCounter}`;
  }
}

function pushBarSeriesValue(arr: number[], barIndex: number, val: number) {
  if (arr.length <= barIndex) {
    while (arr.length < barIndex) arr.push(NaN);
    arr.push(val);
  } else {
    arr[barIndex] = val;
  }
}

function pushBarBoolValue(arr: boolean[], barIndex: number, val: boolean) {
  if (arr.length <= barIndex) {
    while (arr.length < barIndex) arr.push(false);
    arr.push(val);
  } else {
    arr[barIndex] = val;
  }
}

// ============================================================================
// Incremental / Bar-by-Bar TA implementations
// ============================================================================

function stepSma(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const n = Math.max(1, Math.trunc(len));
  const st = store.getState(key, () => ({ vals: [] as number[], lastBar: -1, sum: 0, nanCount: 0 }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < n - 1) return NaN;
  let sum = 0;
  for (let i = bar - n + 1; i <= bar; i++) {
    const v = vals[i];
    if (!Number.isFinite(v)) return NaN;
    sum += v;
  }
  return sum / n;
}

function stepEma(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const n = Math.max(1, Math.trunc(len));
  const k = 2 / (n + 1);
  const st = store.getState(key, () => ({ vals: [] as number[], emas: [] as number[] }));
  const vals = st.vals as number[];
  const emas = st.emas as number[];
  pushBarSeriesValue(vals, bar, src);

  if (bar < n - 1) {
    pushBarSeriesValue(emas, bar, NaN);
    return NaN;
  }
  const prev = bar > 0 ? emas[bar - 1] : NaN;
  if (!Number.isFinite(prev)) {
    let sum = 0;
    let count = 0;
    for (let i = bar - n + 1; i <= bar; i++) {
      if (Number.isFinite(vals[i])) {
        sum += vals[i];
        count++;
      }
    }
    const seed = count === n ? sum / n : Number.isFinite(src) ? src : NaN;
    pushBarSeriesValue(emas, bar, seed);
    return seed;
  }
  if (!Number.isFinite(src)) {
    pushBarSeriesValue(emas, bar, prev);
    return prev;
  }
  const next = src * k + prev * (1 - k);
  pushBarSeriesValue(emas, bar, next);
  return next;
}

function stepRma(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const n = Math.max(1, Math.trunc(len));
  const alpha = 1 / n;
  const st = store.getState(key, () => ({ vals: [] as number[], rmas: [] as number[] }));
  const vals = st.vals as number[];
  const rmas = st.rmas as number[];
  pushBarSeriesValue(vals, bar, src);

  if (bar < n - 1) {
    pushBarSeriesValue(rmas, bar, NaN);
    return NaN;
  }
  const prev = bar > 0 ? rmas[bar - 1] : NaN;
  if (!Number.isFinite(prev)) {
    let sum = 0;
    for (let i = bar - n + 1; i <= bar; i++) {
      if (!Number.isFinite(vals[i])) {
        pushBarSeriesValue(rmas, bar, NaN);
        return NaN;
      }
      sum += vals[i];
    }
    const seed = sum / n;
    pushBarSeriesValue(rmas, bar, seed);
    return seed;
  }
  if (!Number.isFinite(src)) {
    pushBarSeriesValue(rmas, bar, prev);
    return prev;
  }
  const next = alpha * src + (1 - alpha) * prev;
  pushBarSeriesValue(rmas, bar, next);
  return next;
}

function stepWma(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const n = Math.max(1, Math.trunc(len));
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < n - 1) return NaN;
  const denom = (n * (n + 1)) / 2;
  let weighted = 0;
  for (let w = 1; w <= n; w++) {
    const v = vals[bar - n + w];
    if (!Number.isFinite(v)) return NaN;
    weighted += v * w;
  }
  return weighted / denom;
}

function stepHma(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const n = Math.max(1, Math.trunc(len));
  const half = Math.max(1, Math.round(n / 2));
  const sqrtLen = Math.max(1, Math.round(Math.sqrt(n)));
  const w1 = stepWma(store, `${key}:w1`, bar, src, half);
  const w2 = stepWma(store, `${key}:w2`, bar, src, n);
  const diff = Number.isFinite(w1) && Number.isFinite(w2) ? 2 * w1 - w2 : NaN;
  return stepWma(store, `${key}:w3`, bar, diff, sqrtLen);
}

function stepDema(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const e1 = stepEma(store, `${key}:e1`, bar, src, len);
  const e2 = stepEma(store, `${key}:e2`, bar, e1, len);
  return Number.isFinite(e1) && Number.isFinite(e2) ? 2 * e1 - e2 : NaN;
}

function stepTema(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const e1 = stepEma(store, `${key}:e1`, bar, src, len);
  const e2 = stepEma(store, `${key}:e2`, bar, e1, len);
  const e3 = stepEma(store, `${key}:e3`, bar, e2, len);
  return Number.isFinite(e1) && Number.isFinite(e2) && Number.isFinite(e3)
    ? 3 * (e1 - e2) + e3
    : NaN;
}

function stepAlma(
  store: CallStateStore,
  key: string,
  bar: number,
  src: number,
  len: number,
  offset: number,
  sigma: number
): number {
  const n = Math.max(1, Math.trunc(len));
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < n - 1) return NaN;
  const m = offset * (n - 1);
  const s = n / Math.max(0.0001, sigma);
  let norm = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = vals[bar - n + 1 + i];
    if (!Number.isFinite(v)) return NaN;
    const w = Math.exp(-((i - m) * (i - m)) / (2 * s * s));
    norm += w;
    sum += v * w;
  }
  return norm > 0 ? sum / norm : NaN;
}

function stepSwma(store: CallStateStore, key: string, bar: number, src: number): number {
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < 3) return NaN;
  const a = vals[bar - 3];
  const b = vals[bar - 2];
  const c = vals[bar - 1];
  const d = vals[bar];
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || !Number.isFinite(d)) {
    return NaN;
  }
  return a / 6 + b / 3 + c / 3 + d / 6;
}

function stepVwma(
  store: CallStateStore,
  key: string,
  bar: number,
  src: number,
  vol: number,
  len: number
): number {
  const pv = stepSma(store, `${key}:pv`, bar, src * vol, len);
  const v = stepSma(store, `${key}:v`, bar, vol, len);
  return Number.isFinite(pv) && Number.isFinite(v) && v > 0 ? pv / v : NaN;
}

function stepTrueRange(ctx: BarContext, handleNa = false): number {
  const { barIndex, candles, candle } = ctx;
  if (barIndex === 0) {
    return handleNa ? candle.high - candle.low : NaN;
  }
  const prevClose = candles[barIndex - 1].close;
  return Math.max(
    candle.high - candle.low,
    Math.abs(candle.high - prevClose),
    Math.abs(candle.low - prevClose)
  );
}

function stepRsi(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  const prev = bar > 0 ? vals[bar - 1] : NaN;
  const diff = Number.isFinite(src) && Number.isFinite(prev) ? src - prev : NaN;
  const gain = Number.isFinite(diff) ? Math.max(0, diff) : NaN;
  const loss = Number.isFinite(diff) ? Math.max(0, -diff) : NaN;
  const avgGain = stepRma(store, `${key}:g`, bar, gain, len);
  const avgLoss = stepRma(store, `${key}:l`, bar, loss, len);
  if (!Number.isFinite(avgGain) || !Number.isFinite(avgLoss)) return NaN;
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function stepStdev(
  store: CallStateStore,
  key: string,
  bar: number,
  src: number,
  len: number,
  biased = true
): number {
  const n = Math.max(1, Math.trunc(len));
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < n - 1) return NaN;
  let sum = 0;
  for (let i = bar - n + 1; i <= bar; i++) {
    if (!Number.isFinite(vals[i])) return NaN;
    sum += vals[i];
  }
  const mean = sum / n;
  let sq = 0;
  for (let i = bar - n + 1; i <= bar; i++) {
    const d = vals[i] - mean;
    sq += d * d;
  }
  const denom = biased ? n : Math.max(1, n - 1);
  return Math.sqrt(sq / denom);
}

function stepDev(store: CallStateStore, key: string, bar: number, src: number, len: number): number {
  const n = Math.max(1, Math.trunc(len));
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < n - 1) return NaN;
  let sum = 0;
  for (let i = bar - n + 1; i <= bar; i++) {
    if (!Number.isFinite(vals[i])) return NaN;
    sum += vals[i];
  }
  const mean = sum / n;
  let devSum = 0;
  for (let i = bar - n + 1; i <= bar; i++) {
    devSum += Math.abs(vals[i] - mean);
  }
  return devSum / n;
}

function stepHighest(
  store: CallStateStore,
  key: string,
  bar: number,
  src: number,
  len: number
): { val: number; offset: number } {
  const n = Math.max(1, Math.trunc(len));
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < n - 1) return { val: NaN, offset: NaN };
  let best = -Infinity;
  let bestIdx = bar;
  for (let i = bar - n + 1; i <= bar; i++) {
    const v = vals[i];
    if (!Number.isFinite(v)) return { val: NaN, offset: NaN };
    if (v >= best) {
      best = v;
      bestIdx = i;
    }
  }
  return { val: best, offset: -(bar - bestIdx) };
}

function stepLowest(
  store: CallStateStore,
  key: string,
  bar: number,
  src: number,
  len: number
): { val: number; offset: number } {
  const n = Math.max(1, Math.trunc(len));
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < n - 1) return { val: NaN, offset: NaN };
  let best = Infinity;
  let bestIdx = bar;
  for (let i = bar - n + 1; i <= bar; i++) {
    const v = vals[i];
    if (!Number.isFinite(v)) return { val: NaN, offset: NaN };
    if (v <= best) {
      best = v;
      bestIdx = i;
    }
  }
  return { val: best, offset: -(bar - bestIdx) };
}

function stepSupertrend(
  store: CallStateStore,
  key: string,
  ctx: BarContext,
  factor: number,
  atrLen: number
): [number, number] {
  const bar = ctx.barIndex;
  const atrVal = stepRma(store, `${key}:atr`, bar, stepTrueRange(ctx, true), atrLen);
  const st = store.getState(key, () => ({
    upper: [] as number[],
    lower: [] as number[],
    trend: [] as number[],
    dir: [] as number[],
  }));

  if (!Number.isFinite(atrVal)) {
    pushBarSeriesValue(st.upper as number[], bar, NaN);
    pushBarSeriesValue(st.lower as number[], bar, NaN);
    pushBarSeriesValue(st.trend as number[], bar, NaN);
    pushBarSeriesValue(st.dir as number[], bar, 1);
    return [NaN, 1];
  }

  const hl2 = (ctx.candle.high + ctx.candle.low) / 2;
  const basicUpper = hl2 + factor * atrVal;
  const basicLower = hl2 - factor * atrVal;

  const upperArr = st.upper as number[];
  const lowerArr = st.lower as number[];
  const dirArr = st.dir as number[];

  const prevUpper = bar > 0 && Number.isFinite(upperArr[bar - 1]) ? upperArr[bar - 1] : basicUpper;
  const prevLower = bar > 0 && Number.isFinite(lowerArr[bar - 1]) ? lowerArr[bar - 1] : basicLower;
  const prevClose = bar > 0 ? ctx.candles[bar - 1].close : ctx.candle.close;
  const prevDir = bar > 0 ? dirArr[bar - 1] : 1;

  const finalUpper = basicUpper < prevUpper || prevClose > prevUpper ? basicUpper : prevUpper;
  const finalLower = basicLower > prevLower || prevClose < prevLower ? basicLower : prevLower;

  let direction = prevDir;
  // Pine Script convention: -1 = uptrend, +1 = downtrend
  if (direction === 1 && ctx.candle.close > finalUpper) direction = -1;
  else if (direction === -1 && ctx.candle.close < finalLower) direction = 1;
  else if (bar === 0 || !Number.isFinite(upperArr[bar - 1])) {
    direction = ctx.candle.close >= hl2 ? -1 : 1;
  }

  const line = direction === -1 ? finalLower : finalUpper;
  pushBarSeriesValue(upperArr, bar, finalUpper);
  pushBarSeriesValue(lowerArr, bar, finalLower);
  pushBarSeriesValue(st.trend as number[], bar, line);
  pushBarSeriesValue(dirArr, bar, direction);
  return [line, direction];
}

function stepDmi(
  store: CallStateStore,
  key: string,
  ctx: BarContext,
  diLen: number,
  adxSmooth: number
): [number, number, number] {
  const bar = ctx.barIndex;
  const { high, low } = ctx.candle;
  const prevHigh = bar > 0 ? ctx.candles[bar - 1].high : high;
  const prevLow = bar > 0 ? ctx.candles[bar - 1].low : low;
  const upMove = bar > 0 ? high - prevHigh : 0;
  const downMove = bar > 0 ? prevLow - low : 0;
  const plusDM = upMove > downMove && upMove > 0 ? upMove : 0;
  const minusDM = downMove > upMove && downMove > 0 ? downMove : 0;
  const tr = stepTrueRange(ctx, true);

  const smoothTr = stepRma(store, `${key}:tr`, bar, tr, diLen);
  const smoothPlus = stepRma(store, `${key}:pdm`, bar, plusDM, diLen);
  const smoothMinus = stepRma(store, `${key}:mdm`, bar, minusDM, diLen);

  let diPlus = NaN;
  let diMinus = NaN;
  let dx = NaN;
  if (Number.isFinite(smoothTr) && smoothTr > 0) {
    diPlus = (100 * smoothPlus) / smoothTr;
    diMinus = (100 * smoothMinus) / smoothTr;
    const sum = diPlus + diMinus;
    dx = sum > 0 ? (100 * Math.abs(diPlus - diMinus)) / sum : 0;
  }
  const adx = stepRma(store, `${key}:adx`, bar, dx, adxSmooth);
  return [diPlus, diMinus, adx];
}

function stepLinreg(
  store: CallStateStore,
  key: string,
  bar: number,
  src: number,
  len: number,
  offset: number
): number {
  const n = Math.max(1, Math.trunc(len));
  const st = store.getState(key, () => ({ vals: [] as number[] }));
  const vals = st.vals as number[];
  pushBarSeriesValue(vals, bar, src);
  if (bar < n - 1) return NaN;
  if (n === 1) return vals[bar];
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;
  for (let i = 0; i < n; i++) {
    const y = vals[bar - n + 1 + i];
    if (!Number.isFinite(y)) return NaN;
    sumX += i;
    sumY += y;
    sumXY += i * y;
    sumX2 += i * i;
  }
  const denom = n * sumX2 - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;
  return intercept + slope * (n - 1 - offset);
}

// ============================================================================
// Matrix linear algebra helpers
// ============================================================================

function matrixInvert(m: PineMatrix): PineMatrix {
  const n = m.rows;
  if (n === 0 || m.cols !== n) {
    return { __type: 'matrix', rows: m.rows, cols: m.cols, data: m.data.map((r) => r.slice()) };
  }
  const a: number[][] = m.data.map((row, r) => [
    ...row.map((v) => toPineNum(v) || 0),
    ...Array.from({ length: n }, (_, c) => (r === c ? 1 : 0)),
  ]);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(a[r][i]) > Math.abs(a[pivot][i])) pivot = r;
    }
    if (Math.abs(a[pivot][i]) < 1e-12) {
      // Singular matrix -> return identity/fallback cleanly
      return {
        __type: 'matrix',
        rows: n,
        cols: n,
        data: Array.from({ length: n }, () => new Array(n).fill(NaN)),
      };
    }
    [a[i], a[pivot]] = [a[pivot], a[i]];
    const div = a[i][i];
    for (let c = 0; c < 2 * n; c++) a[i][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = a[r][i];
      for (let c = 0; c < 2 * n; c++) {
        a[r][c] -= factor * a[i][c];
      }
    }
  }
  return {
    __type: 'matrix',
    rows: n,
    cols: n,
    data: a.map((row) => row.slice(n)),
  };
}

function matrixMult(a: PineMatrix, b: PineMatrix): PineMatrix {
  const r1 = a.rows;
  const c1 = a.cols;
  const c2 = b.cols;
  if (c1 !== b.rows) {
    return { __type: 'matrix', rows: r1, cols: c2, data: Array.from({ length: r1 }, () => new Array(c2).fill(NaN)) };
  }
  const data = Array.from({ length: r1 }, (_, r) =>
    Array.from({ length: c2 }, (_, c) => {
      let s = 0;
      for (let k = 0; k < c1; k++) {
        s += toPineNum(a.data[r][k]) * toPineNum(b.data[k][c]);
      }
      return s;
    })
  );
  return { __type: 'matrix', rows: r1, cols: c2, data };
}

function arrayNumbers(arr: PineValue[]): number[] {
  return arr.map((v) => toPineNum(v)).filter((v) => Number.isFinite(v));
}

function resolveArrIdx(arr: PineValue[], rawIdx: number): number {
  const idx = Math.trunc(rawIdx);
  return idx < 0 ? arr.length + idx : idx;
}

// ============================================================================
// Stdlib Function & Namespace Dispatcher
// ============================================================================

export function getNamespaceConstant(ns: string, prop: string, ctx: BarContext): PineValue | undefined {
  switch (ns) {
    case 'color':
      if (NAMED_COLORS[prop]) return NAMED_COLORS[prop];
      return undefined;
    case 'math':
      if (prop === 'pi') return Math.PI;
      if (prop === 'e') return Math.E;
      if (prop === 'phi') return 1.618033988749895;
      if (prop === 'rphi') return 0.6180339887498949;
      return undefined;
    case 'syminfo':
      switch (prop) {
        case 'mintick':
          return ctx.mintick;
        case 'pointvalue':
          return 1;
        case 'ticker':
          return ctx.ticker || 'CHART';
        case 'tickerid':
          return ctx.ticker ? `OPENTV:${ctx.ticker}` : 'OPENTV:CHART';
        case 'currency':
          return 'USD';
        case 'basecurrency':
          return 'BASE';
        case 'type':
          return ctx.symbolType || 'crypto';
        case 'prefix':
          return 'OPENTV';
        case 'description':
          return 'OpenTradingView';
        case 'session':
          return '24x7';
        case 'timezone':
          return 'UTC';
        case 'volumetype':
          return 'base';
      }
      return undefined;
    case 'barstate':
      switch (prop) {
        case 'isfirst':
          return ctx.isFirst;
        case 'islast':
          return ctx.isLast;
        case 'isrealtime':
          return ctx.isLast;
        case 'ishistory':
          return !ctx.isLast;
        case 'isconfirmed':
          return ctx.isConfirmed;
        case 'isnew':
          return true;
        case 'islastconfirmedhistory':
          return ctx.isLast;
      }
      return undefined;
    case 'timeframe': {
      const mins = Math.max(1, Math.round(ctx.avgBarSec / 60));
      switch (prop) {
        case 'period':
          return ctx.timeframePeriod || (ctx.avgBarSec >= 604800 ? 'W' : ctx.avgBarSec >= 86400 ? 'D' : String(mins));
        case 'main_period':
          return ctx.timeframePeriod || String(mins);
        case 'isintraday':
          return ctx.avgBarSec < 86400;
        case 'isdaily':
          return ctx.avgBarSec >= 86400 && ctx.avgBarSec < 604800;
        case 'isweekly':
          return ctx.avgBarSec >= 604800 && ctx.avgBarSec < 2592000;
        case 'ismonthly':
          return ctx.avgBarSec >= 2592000;
        case 'isdwm':
          return ctx.avgBarSec >= 86400;
        case 'isseconds':
          return ctx.avgBarSec < 60;
        case 'isminutes':
          return ctx.avgBarSec >= 60 && ctx.avgBarSec < 86400;
        case 'multiplier':
          return mins;
      }
      return undefined;
    }
    case 'barmerge':
      return prop;
    case 'text':
      if (prop === 'align_left') return 'left';
      if (prop === 'align_center') return 'center';
      if (prop === 'align_right') return 'right';
      return prop;
    case 'location':
      if (prop === 'belowbar' || prop === 'bottom') return 'belowBar';
      if (prop === 'abovebar' || prop === 'top') return 'aboveBar';
      if (prop === 'absolute') return 'inBar';
      return prop;
    case 'yloc':
      if (prop === 'belowbar') return 'belowBar';
      if (prop === 'abovebar') return 'aboveBar';
      if (prop === 'price') return 'inBar';
      return prop;
    case 'shape':
      if (prop === 'arrowup') return 'arrowUp';
      if (prop === 'arrowdown') return 'arrowDown';
      return prop;
    case 'hline':
      if (prop === 'style_dotted') return 1;
      if (prop === 'style_dashed') return 2;
      return 0;
    case 'plot':
      return prop;
    case 'position':
    case 'size':
    case 'display':
    case 'format':
    case 'xloc':
    case 'extend':
    case 'font':
    case 'order':
    case 'line':
    case 'label':
    case 'alert':
    case 'currency':
    case 'scale':
      return prop;
    case 'strategy':
      if (prop === 'long') return 1;
      if (prop === 'short') return -1;
      return prop;
    case 'dayofweek':
      return prop;
    case 'chart':
      if (prop === 'bg_color') return '#0b0e14';
      if (prop === 'fg_color') return '#d1d4dc';
      return true;
  }
  return undefined;
}

export function callBuiltinFunction(
  ns: string | null,
  fnName: string,
  args: CallArgsBag,
  callKey: string,
  store: CallStateStore,
  ctx: BarContext,
  hooks: {
    userParams: Record<string, number>;
    onIndicatorMeta: (title?: string, overlay?: boolean) => void;
    onPlot: (callKey: string, bag: CallArgsBag) => PineValue;
    onPlotShape: (callKey: string, bag: CallArgsBag, isArrow?: boolean) => void;
    onHLine: (callKey: string, bag: CallArgsBag) => PineValue;
    onLog: (msg: string) => void;
  }
): { handled: boolean; value: PineValue } {
  const bar = ctx.barIndex;
  const full = ns ? `${ns}.${fnName}` : fnName;

  // -------------------------------------------------------------------------
  // Top-level & Chart Outputs / Metadata
  // -------------------------------------------------------------------------
  if (full === 'indicator' || full === 'study' || full === 'strategy' || full === 'library') {
    if (bar === 0) {
      const title = pickArg(args, 0, ['title', 'shorttitle'], undefined);
      const ov = pickArg(args, -1, 'overlay', undefined);
      hooks.onIndicatorMeta(
        typeof title === 'string' ? title : undefined,
        typeof ov === 'boolean' ? ov : undefined
      );
    }
    return { handled: true, value: null };
  }

  if (full === 'plot') {
    return { handled: true, value: hooks.onPlot(callKey, args) };
  }
  if (full === 'plotshape' || full === 'plotchar') {
    hooks.onPlotShape(callKey, args, false);
    return { handled: true, value: null };
  }
  if (full === 'plotarrow') {
    hooks.onPlotShape(callKey, args, true);
    return { handled: true, value: null };
  }
  if (full === 'hline') {
    return { handled: true, value: hooks.onHLine(callKey, args) };
  }
  if (
    full === 'fill' ||
    full === 'bgcolor' ||
    full === 'barcolor' ||
    full === 'alertcondition' ||
    full === 'alert' ||
    full === 'max_bars_back' ||
    full === 'plotbar' ||
    full === 'plotcandle'
  ) {
    return { handled: true, value: null };
  }
  if (full === 'log.info' || full === 'log.warning' || full === 'log.error' || full === 'print') {
    if (ctx.isLast) {
      const txt = args.positional.map((v) => String(v)).join(' ');
      hooks.onLog(txt);
    }
    return { handled: true, value: null };
  }

  // -------------------------------------------------------------------------
  // Inputs
  // -------------------------------------------------------------------------
  if (
    full === 'input' ||
    full === 'input.int' ||
    full === 'input.float' ||
    full === 'input.bool' ||
    full === 'input.string' ||
    full === 'input.source' ||
    full === 'input.color' ||
    full === 'input.timeframe' ||
    full === 'input.symbol' ||
    full === 'input.session' ||
    full === 'input.time' ||
    full === 'input.price'
  ) {
    const defval = pickArg(args, 0, 'defval', NaN);
    const titleRaw = pickArg(args, 1, 'title', '');
    const title = typeof titleRaw === 'string' ? titleRaw : '';
    const minRaw = pickArg(args, -1, 'minval', undefined);
    const maxRaw = pickArg(args, -1, 'maxval', undefined);
    const stepRaw = pickArg(args, -1, 'step', undefined);

    if (
      (full === 'input.int' || full === 'input.float' || (full === 'input' && typeof defval === 'number')) &&
      typeof defval === 'number' &&
      Number.isFinite(defval)
    ) {
      const paramKey = (title || callKey).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || callKey;
      if (bar === 0 && !store.registeredParams.has(paramKey)) {
        store.registeredParams.set(paramKey, {
          key: paramKey,
          label: title || paramKey,
          defaultValue: defval,
          min: typeof minRaw === 'number' ? minRaw : undefined,
          max: typeof maxRaw === 'number' ? maxRaw : undefined,
          step: typeof stepRaw === 'number' ? stepRaw : full === 'input.int' ? 1 : 0.1,
        });
      }
      const override = hooks.userParams[paramKey] ?? hooks.userParams[title];
      const finalVal = typeof override === 'number' && Number.isFinite(override) ? override : defval;
      return { handled: true, value: full === 'input.int' ? Math.round(finalVal) : finalVal };
    }
    return { handled: true, value: defval };
  }

  // -------------------------------------------------------------------------
  // Core helpers (na, nz, fixnan, casts)
  // -------------------------------------------------------------------------
  if (full === 'na') {
    return { handled: true, value: isNaValue(args.positional[0] ?? null) };
  }
  if (full === 'nz') {
    const val = args.positional[0] ?? NaN;
    const repl = args.positional.length > 1 ? args.positional[1] : 0;
    return { handled: true, value: isNaValue(val) ? repl : val };
  }
  if (full === 'fixnan') {
    const val = toPineNum(args.positional[0]);
    const st = store.getState(callKey, () => ({ lastValid: NaN }));
    if (Number.isFinite(val)) {
      st.lastValid = val;
      return { handled: true, value: val };
    }
    return { handled: true, value: st.lastValid as number };
  }
  if (full === 'int') {
    const n = toPineNum(args.positional[0]);
    return { handled: true, value: Number.isFinite(n) ? Math.trunc(n) : NaN };
  }
  if (full === 'float') {
    return { handled: true, value: toPineNum(args.positional[0]) };
  }
  if (full === 'bool') {
    return { handled: true, value: toPineBool(args.positional[0] ?? false) };
  }
  if (full === 'string') {
    return { handled: true, value: String(args.positional[0] ?? '') };
  }
  if (full === 'color') {
    return { handled: true, value: resolveColorString(args.positional[0]) };
  }

  // -------------------------------------------------------------------------
  // ta.* (also support bare v4 names like ema(), rsi(), sma(), atr()...)
  // -------------------------------------------------------------------------
  if (ns === 'ta' || (ns === null && [
    'sma', 'ema', 'wma', 'rma', 'hma', 'dema', 'tema', 'vwma', 'alma', 'swma',
    'rsi', 'macd', 'bb', 'bbw', 'atr', 'tr', 'supertrend', 'dmi', 'stoch',
    'cci', 'mfi', 'vwap', 'cmo', 'wpr', 'obv', 'sar', 'pivothigh', 'pivotlow',
    'valuewhen', 'barssince', 'crossover', 'crossunder', 'cross', 'change',
    'roc', 'mom', 'cum', 'rising', 'falling', 'highest', 'lowest',
    'highestbars', 'lowestbars', 'stdev', 'variance', 'dev', 'median',
    'range', 'percentrank', 'correlation', 'linreg', 'kc', 'keltner', 'donchian',
    'cog', 'tsi',
  ].includes(fnName))) {
    switch (fnName) {
      case 'sma':
        return {
          handled: true,
          value: stepSma(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'ema':
        return {
          handled: true,
          value: stepEma(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'rma':
        return {
          handled: true,
          value: stepRma(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'wma':
        return {
          handled: true,
          value: stepWma(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'hma':
        return {
          handled: true,
          value: stepHma(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'dema':
        return {
          handled: true,
          value: stepDema(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'tema':
        return {
          handled: true,
          value: stepTema(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'vwma':
        return {
          handled: true,
          value: stepVwma(
            store,
            callKey,
            bar,
            toPineNum(args.positional[0]),
            ctx.candle.volume,
            toPineInt(args.positional[1], 20)
          ),
        };
      case 'alma':
        return {
          handled: true,
          value: stepAlma(
            store,
            callKey,
            bar,
            toPineNum(args.positional[0]),
            toPineInt(args.positional[1], 9),
            toPineNum(args.positional[2] ?? 0.85),
            toPineNum(args.positional[3] ?? 6)
          ),
        };
      case 'swma':
        return {
          handled: true,
          value: stepSwma(store, callKey, bar, toPineNum(args.positional[0])),
        };
      case 'rsi':
        return {
          handled: true,
          value: stepRsi(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'macd': {
        const src = toPineNum(args.positional[0]);
        const fast = toPineInt(args.positional[1], 12);
        const slow = toPineInt(args.positional[2], 26);
        const sig = toPineInt(args.positional[3], 9);
        const f = stepEma(store, `${callKey}:f`, bar, src, fast);
        const s = stepEma(store, `${callKey}:s`, bar, src, slow);
        const macdVal = Number.isFinite(f) && Number.isFinite(s) ? f - s : NaN;
        const sigVal = stepEma(store, `${callKey}:sig`, bar, macdVal, sig);
        const histVal = Number.isFinite(macdVal) && Number.isFinite(sigVal) ? macdVal - sigVal : NaN;
        return { handled: true, value: [macdVal, sigVal, histVal] };
      }
      case 'bb': {
        const src = toPineNum(args.positional[0]);
        const n = toPineInt(args.positional[1], 20);
        const mult = toPineNum(args.positional[2] ?? 2);
        const mid = stepSma(store, `${callKey}:mid`, bar, src, n);
        const sd = stepStdev(store, `${callKey}:sd`, bar, src, n, true);
        const upper = Number.isFinite(mid) && Number.isFinite(sd) ? mid + mult * sd : NaN;
        const lower = Number.isFinite(mid) && Number.isFinite(sd) ? mid - mult * sd : NaN;
        return { handled: true, value: [mid, upper, lower] };
      }
      case 'bbw': {
        const src = toPineNum(args.positional[0]);
        const n = toPineInt(args.positional[1], 20);
        const mult = toPineNum(args.positional[2] ?? 2);
        const mid = stepSma(store, `${callKey}:mid`, bar, src, n);
        const sd = stepStdev(store, `${callKey}:sd`, bar, src, n, true);
        return {
          handled: true,
          value: Number.isFinite(mid) && mid !== 0 && Number.isFinite(sd) ? (2 * mult * sd) / mid : NaN,
        };
      }
      case 'atr': {
        const n = toPineInt(args.positional[0], 14);
        return { handled: true, value: stepRma(store, callKey, bar, stepTrueRange(ctx, true), n) };
      }
      case 'tr':
        return { handled: true, value: stepTrueRange(ctx, toPineBool(args.positional[0] ?? false)) };
      case 'supertrend':
        return {
          handled: true,
          value: stepSupertrend(
            store,
            callKey,
            ctx,
            toPineNum(args.positional[0] ?? 3),
            toPineInt(args.positional[1], 10)
          ),
        };
      case 'dmi':
        return {
          handled: true,
          value: stepDmi(
            store,
            callKey,
            ctx,
            toPineInt(args.positional[0], 14),
            toPineInt(args.positional[1], 14)
          ),
        };
      case 'stoch': {
        const src = toPineNum(args.positional[0]);
        const h = toPineNum(args.positional[1]);
        const l = toPineNum(args.positional[2]);
        const n = toPineInt(args.positional[3], 14);
        const hh = stepHighest(store, `${callKey}:hh`, bar, h, n).val;
        const ll = stepLowest(store, `${callKey}:ll`, bar, l, n).val;
        const k =
          Number.isFinite(hh) && Number.isFinite(ll) && Number.isFinite(src)
            ? hh === ll
              ? 50
              : ((src - ll) / (hh - ll)) * 100
            : NaN;
        return { handled: true, value: k };
      }
      case 'cci': {
        const src = toPineNum(args.positional[0]);
        const n = toPineInt(args.positional[1], 20);
        const mean = stepSma(store, `${callKey}:m`, bar, src, n);
        const md = stepDev(store, `${callKey}:d`, bar, src, n);
        return {
          handled: true,
          value: Number.isFinite(mean) && Number.isFinite(md) && md > 0 ? (src - mean) / (0.015 * md) : NaN,
        };
      }
      case 'mfi': {
        const src = toPineNum(args.positional[0]);
        const n = toPineInt(args.positional[1], 14);
        const st = store.getState(callKey, () => ({ prevSrc: NaN, posVals: [] as number[], negVals: [] as number[] }));
        const prev = bar > 0 ? (st.prevSrc as number) : NaN;
        st.prevSrc = src;
        const mf = src * ctx.candle.volume;
        const posFlow = Number.isFinite(prev) && src > prev ? mf : 0;
        const negFlow = Number.isFinite(prev) && src < prev ? mf : 0;
        const posVals = st.posVals as number[];
        const negVals = st.negVals as number[];
        pushBarSeriesValue(posVals, bar, posFlow);
        pushBarSeriesValue(negVals, bar, negFlow);
        if (bar < n) return { handled: true, value: NaN };
        let sumP = 0;
        let sumN = 0;
        for (let i = bar - n + 1; i <= bar; i++) {
          sumP += posVals[i] || 0;
          sumN += negVals[i] || 0;
        }
        if (sumN === 0) return { handled: true, value: 100 };
        return { handled: true, value: 100 - 100 / (1 + sumP / sumN) };
      }
      case 'vwap': {
        const src = args.positional.length > 0 ? toPineNum(args.positional[0]) : (ctx.candle.high + ctx.candle.low + ctx.candle.close) / 3;
        const st = store.getState(callKey, () => ({ cumPV: 0, cumV: 0, lastDay: '' }));
        const day = new Date(ctx.candle.time * 1000).toISOString().slice(0, 10);
        if (st.lastDay !== day) {
          st.lastDay = day;
          st.cumPV = 0;
          st.cumV = 0;
        }
        st.cumPV = (st.cumPV as number) + src * ctx.candle.volume;
        st.cumV = (st.cumV as number) + ctx.candle.volume;
        const vwap = (st.cumV as number) > 0 ? (st.cumPV as number) / (st.cumV as number) : src;
        return { handled: true, value: vwap };
      }
      case 'cum': {
        const v = toPineNum(args.positional[0]);
        const st = store.getState(callKey, () => ({ total: 0 }));
        if (Number.isFinite(v)) st.total = (st.total as number) + v;
        return { handled: true, value: st.total as number };
      }
      case 'obv': {
        const st = store.getState(callKey, () => ({ total: 0 }));
        if (bar > 0) {
          const pc = ctx.candles[bar - 1].close;
          if (ctx.candle.close > pc) st.total = (st.total as number) + ctx.candle.volume;
          else if (ctx.candle.close < pc) st.total = (st.total as number) - ctx.candle.volume;
        }
        return { handled: true, value: st.total as number };
      }
      case 'wpr': {
        const n = toPineInt(args.positional[0], 14);
        const hh = stepHighest(store, `${callKey}:hh`, bar, ctx.candle.high, n).val;
        const ll = stepLowest(store, `${callKey}:ll`, bar, ctx.candle.low, n).val;
        return {
          handled: true,
          value: Number.isFinite(hh) && Number.isFinite(ll) && hh !== ll ? ((hh - ctx.candle.close) / (hh - ll)) * -100 : NaN,
        };
      }
      case 'cmo': {
        const src = toPineNum(args.positional[0]);
        const n = toPineInt(args.positional[1], 14);
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        if (bar < n) return { handled: true, value: NaN };
        let up = 0;
        let down = 0;
        for (let i = bar - n + 1; i <= bar; i++) {
          const d = vals[i] - vals[i - 1];
          if (d > 0) up += d;
          else if (d < 0) down -= d;
        }
        return { handled: true, value: up + down > 0 ? ((up - down) / (up + down)) * 100 : 0 };
      }
      case 'change': {
        const src = toPineNum(args.positional[0]);
        const len = toPineInt(args.positional[1], 1);
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        return { handled: true, value: bar >= len ? src - vals[bar - len] : NaN };
      }
      case 'roc': {
        const src = toPineNum(args.positional[0]);
        const len = toPineInt(args.positional[1], 9);
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        if (bar < len) return { handled: true, value: NaN };
        const prev = vals[bar - len];
        return { handled: true, value: Number.isFinite(prev) && prev !== 0 ? ((src - prev) / prev) * 100 : NaN };
      }
      case 'mom': {
        const src = toPineNum(args.positional[0]);
        const len = toPineInt(args.positional[1], 10);
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        return { handled: true, value: bar >= len ? src - vals[bar - len] : NaN };
      }
      case 'crossover': {
        const a = toPineNum(args.positional[0]);
        const b = toPineNum(args.positional[1]);
        const st = store.getState(callKey, () => ({ aVals: [] as number[], bVals: [] as number[] }));
        const aVals = st.aVals as number[];
        const bVals = st.bVals as number[];
        pushBarSeriesValue(aVals, bar, a);
        pushBarSeriesValue(bVals, bar, b);
        if (bar === 0) return { handled: true, value: false };
        return { handled: true, value: a > b && aVals[bar - 1] <= bVals[bar - 1] };
      }
      case 'crossunder': {
        const a = toPineNum(args.positional[0]);
        const b = toPineNum(args.positional[1]);
        const st = store.getState(callKey, () => ({ aVals: [] as number[], bVals: [] as number[] }));
        const aVals = st.aVals as number[];
        const bVals = st.bVals as number[];
        pushBarSeriesValue(aVals, bar, a);
        pushBarSeriesValue(bVals, bar, b);
        if (bar === 0) return { handled: true, value: false };
        return { handled: true, value: a < b && aVals[bar - 1] >= bVals[bar - 1] };
      }
      case 'cross': {
        const a = toPineNum(args.positional[0]);
        const b = toPineNum(args.positional[1]);
        const st = store.getState(callKey, () => ({ aVals: [] as number[], bVals: [] as number[] }));
        const aVals = st.aVals as number[];
        const bVals = st.bVals as number[];
        pushBarSeriesValue(aVals, bar, a);
        pushBarSeriesValue(bVals, bar, b);
        if (bar === 0) return { handled: true, value: false };
        return {
          handled: true,
          value: (a > b && aVals[bar - 1] <= bVals[bar - 1]) || (a < b && aVals[bar - 1] >= bVals[bar - 1]),
        };
      }
      case 'highest': {
        const hasSrc = args.positional.length >= 2;
        const src = hasSrc ? toPineNum(args.positional[0]) : ctx.candle.high;
        const n = toPineInt(hasSrc ? args.positional[1] : args.positional[0], 14);
        return { handled: true, value: stepHighest(store, callKey, bar, src, n).val };
      }
      case 'lowest': {
        const hasSrc = args.positional.length >= 2;
        const src = hasSrc ? toPineNum(args.positional[0]) : ctx.candle.low;
        const n = toPineInt(hasSrc ? args.positional[1] : args.positional[0], 14);
        return { handled: true, value: stepLowest(store, callKey, bar, src, n).val };
      }
      case 'highestbars': {
        const hasSrc = args.positional.length >= 2;
        const src = hasSrc ? toPineNum(args.positional[0]) : ctx.candle.high;
        const n = toPineInt(hasSrc ? args.positional[1] : args.positional[0], 14);
        return { handled: true, value: stepHighest(store, callKey, bar, src, n).offset };
      }
      case 'lowestbars': {
        const hasSrc = args.positional.length >= 2;
        const src = hasSrc ? toPineNum(args.positional[0]) : ctx.candle.low;
        const n = toPineInt(hasSrc ? args.positional[1] : args.positional[0], 14);
        return { handled: true, value: stepLowest(store, callKey, bar, src, n).offset };
      }
      case 'stdev':
        return {
          handled: true,
          value: stepStdev(
            store,
            callKey,
            bar,
            toPineNum(args.positional[0]),
            toPineInt(args.positional[1], 14),
            toPineBool(args.positional[2] ?? true)
          ),
        };
      case 'variance': {
        const sd = stepStdev(
          store,
          callKey,
          bar,
          toPineNum(args.positional[0]),
          toPineInt(args.positional[1], 14),
          toPineBool(args.positional[2] ?? true)
        );
        return { handled: true, value: Number.isFinite(sd) ? sd * sd : NaN };
      }
      case 'dev':
        return {
          handled: true,
          value: stepDev(store, callKey, bar, toPineNum(args.positional[0]), toPineInt(args.positional[1], 14)),
        };
      case 'median': {
        const src = toPineNum(args.positional[0]);
        const n = Math.max(1, toPineInt(args.positional[1], 14));
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        if (bar < n - 1) return { handled: true, value: NaN };
        const win = vals.slice(bar - n + 1, bar + 1);
        if (win.some((v) => !Number.isFinite(v))) return { handled: true, value: NaN };
        win.sort((a, b) => a - b);
        const mid = Math.floor(n / 2);
        return { handled: true, value: n % 2 === 1 ? win[mid] : (win[mid - 1] + win[mid]) / 2 };
      }
      case 'range': {
        const hasSrc = args.positional.length >= 2;
        const src = hasSrc ? toPineNum(args.positional[0]) : ctx.candle.close;
        const n = toPineInt(hasSrc ? args.positional[1] : args.positional[0], 14);
        const hh = stepHighest(store, `${callKey}:h`, bar, src, n).val;
        const ll = stepLowest(store, `${callKey}:l`, bar, src, n).val;
        return { handled: true, value: Number.isFinite(hh) && Number.isFinite(ll) ? hh - ll : NaN };
      }
      case 'percentrank': {
        const src = toPineNum(args.positional[0]);
        const n = Math.max(1, toPineInt(args.positional[1], 14));
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        if (bar < n || !Number.isFinite(src)) return { handled: true, value: NaN };
        let count = 0;
        for (let i = bar - n; i < bar; i++) {
          if (vals[i] <= src) count++;
        }
        return { handled: true, value: (count / n) * 100 };
      }
      case 'correlation': {
        const s1 = toPineNum(args.positional[0]);
        const s2 = toPineNum(args.positional[1]);
        const n = Math.max(2, toPineInt(args.positional[2], 14));
        const st = store.getState(callKey, () => ({ x: [] as number[], y: [] as number[] }));
        const xs = st.x as number[];
        const ys = st.y as number[];
        pushBarSeriesValue(xs, bar, s1);
        pushBarSeriesValue(ys, bar, s2);
        if (bar < n - 1) return { handled: true, value: NaN };
        let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
        for (let i = bar - n + 1; i <= bar; i++) {
          const x = xs[i], y = ys[i];
          if (!Number.isFinite(x) || !Number.isFinite(y)) return { handled: true, value: NaN };
          sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        }
        const num = n * sxy - sx * sy;
        const den = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
        return { handled: true, value: den > 0 ? num / den : 0 };
      }
      case 'linreg':
        return {
          handled: true,
          value: stepLinreg(
            store,
            callKey,
            bar,
            toPineNum(args.positional[0]),
            toPineInt(args.positional[1], 14),
            toPineInt(args.positional[2] ?? 0, 0)
          ),
        };
      case 'rising': {
        const src = toPineNum(args.positional[0]);
        const n = Math.max(1, toPineInt(args.positional[1], 1));
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        if (bar < n) return { handled: true, value: false };
        for (let i = 0; i < n; i++) {
          if (!(vals[bar - i] > vals[bar - i - 1])) return { handled: true, value: false };
        }
        return { handled: true, value: true };
      }
      case 'falling': {
        const src = toPineNum(args.positional[0]);
        const n = Math.max(1, toPineInt(args.positional[1], 1));
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        if (bar < n) return { handled: true, value: false };
        for (let i = 0; i < n; i++) {
          if (!(vals[bar - i] < vals[bar - i - 1])) return { handled: true, value: false };
        }
        return { handled: true, value: true };
      }
      case 'pivothigh': {
        const hasSrc = args.positional.length >= 3;
        const src = hasSrc ? toPineNum(args.positional[0]) : ctx.candle.high;
        const left = Math.max(1, toPineInt(hasSrc ? args.positional[1] : args.positional[0], 5));
        const right = Math.max(1, toPineInt(hasSrc ? args.positional[2] : args.positional[1], left));
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        const pivotIdx = bar - right;
        if (pivotIdx < left) return { handled: true, value: NaN };
        const cand = vals[pivotIdx];
        if (!Number.isFinite(cand)) return { handled: true, value: NaN };
        for (let k = pivotIdx - left; k <= pivotIdx + right; k++) {
          if (k === pivotIdx) continue;
          if (vals[k] > cand) return { handled: true, value: NaN };
          if (k > pivotIdx && vals[k] >= cand) return { handled: true, value: NaN };
        }
        return { handled: true, value: cand };
      }
      case 'pivotlow': {
        const hasSrc = args.positional.length >= 3;
        const src = hasSrc ? toPineNum(args.positional[0]) : ctx.candle.low;
        const left = Math.max(1, toPineInt(hasSrc ? args.positional[1] : args.positional[0], 5));
        const right = Math.max(1, toPineInt(hasSrc ? args.positional[2] : args.positional[1], left));
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, src);
        const pivotIdx = bar - right;
        if (pivotIdx < left) return { handled: true, value: NaN };
        const cand = vals[pivotIdx];
        if (!Number.isFinite(cand)) return { handled: true, value: NaN };
        for (let k = pivotIdx - left; k <= pivotIdx + right; k++) {
          if (k === pivotIdx) continue;
          if (vals[k] < cand) return { handled: true, value: NaN };
          if (k > pivotIdx && vals[k] <= cand) return { handled: true, value: NaN };
        }
        return { handled: true, value: cand };
      }
      case 'valuewhen': {
        const cond = toPineBool(args.positional[0] ?? false);
        const src = args.positional[1] ?? NaN;
        const occ = Math.max(0, toPineInt(args.positional[2] ?? 0, 0));
        const st = store.getState(callKey, () => ({ hits: [] as PineValue[], lastBar: -1 }));
        const hits = st.hits as PineValue[];
        if (cond && st.lastBar !== bar) {
          hits.push(src);
        }
        st.lastBar = bar;
        const idx = hits.length - 1 - occ;
        return { handled: true, value: idx >= 0 ? hits[idx] : NaN };
      }
      case 'barssince': {
        const cond = toPineBool(args.positional[0] ?? false);
        const st = store.getState(callKey, () => ({ conds: [] as boolean[] }));
        const conds = st.conds as boolean[];
        pushBarBoolValue(conds, bar, cond);
        for (let i = bar; i >= 0; i--) {
          if (conds[i]) return { handled: true, value: bar - i };
        }
        return { handled: true, value: NaN };
      }
      case 'kc':
      case 'keltner': {
        const src = toPineNum(args.positional[0]);
        const len = toPineInt(args.positional[1], 20);
        const mult = toPineNum(args.positional[2] ?? 2);
        const useTr = args.positional.length >= 4 ? toPineBool(args.positional[3]) : true;
        const mid = stepEma(store, `${callKey}:mid`, bar, src, len);
        const rng = useTr
          ? stepRma(store, `${callKey}:atr`, bar, stepTrueRange(ctx, true), len)
          : stepRma(store, `${callKey}:hl`, bar, ctx.candle.high - ctx.candle.low, len);
        return {
          handled: true,
          value: [mid, mid + mult * rng, mid - mult * rng],
        };
      }
      case 'donchian': {
        const len = toPineInt(args.positional[0], 20);
        const hh = stepHighest(store, `${callKey}:h`, bar, ctx.candle.high, len).val;
        const ll = stepLowest(store, `${callKey}:l`, bar, ctx.candle.low, len).val;
        return { handled: true, value: (hh + ll) / 2 };
      }
    }
  }

  // -------------------------------------------------------------------------
  // math.*
  // -------------------------------------------------------------------------
  if (ns === 'math' || (ns === null && ['abs', 'max', 'min', 'round', 'floor', 'ceil', 'sqrt', 'pow', 'log', 'log10', 'exp', 'sign'].includes(fnName))) {
    const a = toPineNum(args.positional[0]);
    const b = toPineNum(args.positional[1]);
    switch (fnName) {
      case 'abs':
        return { handled: true, value: Math.abs(a) };
      case 'max': {
        let best = -Infinity;
        for (const p of args.positional) {
          const n = toPineNum(p);
          if (!Number.isFinite(n)) return { handled: true, value: NaN };
          if (n > best) best = n;
        }
        return { handled: true, value: args.positional.length > 0 ? best : NaN };
      }
      case 'min': {
        let best = Infinity;
        for (const p of args.positional) {
          const n = toPineNum(p);
          if (!Number.isFinite(n)) return { handled: true, value: NaN };
          if (n < best) best = n;
        }
        return { handled: true, value: args.positional.length > 0 ? best : NaN };
      }
      case 'round': {
        if (args.positional.length >= 2 && Number.isFinite(b)) {
          const f = Math.pow(10, Math.trunc(b));
          return { handled: true, value: Math.round(a * f) / f };
        }
        return { handled: true, value: Math.round(a) };
      }
      case 'floor':
        return { handled: true, value: Math.floor(a) };
      case 'ceil':
        return { handled: true, value: Math.ceil(a) };
      case 'sqrt':
        return { handled: true, value: Math.sqrt(a) };
      case 'pow':
        return { handled: true, value: Math.pow(a, b) };
      case 'log':
        return { handled: true, value: Math.log(a) };
      case 'log10':
        return { handled: true, value: Math.log10(a) };
      case 'exp':
        return { handled: true, value: Math.exp(a) };
      case 'sign':
        return { handled: true, value: Math.sign(a) };
      case 'sin':
        return { handled: true, value: Math.sin(a) };
      case 'cos':
        return { handled: true, value: Math.cos(a) };
      case 'tan':
        return { handled: true, value: Math.tan(a) };
      case 'asin':
        return { handled: true, value: Math.asin(a) };
      case 'acos':
        return { handled: true, value: Math.acos(a) };
      case 'atan':
        return { handled: true, value: Math.atan(a) };
      case 'todegrees':
        return { handled: true, value: (a * 180) / Math.PI };
      case 'toradians':
        return { handled: true, value: (a * Math.PI) / 180 };
      case 'avg': {
        if (args.positional.length === 0) return { handled: true, value: NaN };
        let s = 0;
        for (const p of args.positional) {
          const n = toPineNum(p);
          if (!Number.isFinite(n)) return { handled: true, value: NaN };
          s += n;
        }
        return { handled: true, value: s / args.positional.length };
      }
      case 'sum': {
        const len = Math.max(1, toPineInt(args.positional[1], 1));
        const st = store.getState(callKey, () => ({ vals: [] as number[] }));
        const vals = st.vals as number[];
        pushBarSeriesValue(vals, bar, a);
        if (bar < len - 1) return { handled: true, value: NaN };
        let s = 0;
        for (let i = bar - len + 1; i <= bar; i++) s += vals[i];
        return { handled: true, value: s };
      }
      case 'random': {
        const min = Number.isFinite(a) ? a : 0;
        const max = Number.isFinite(b) ? b : 1;
        return { handled: true, value: min + Math.random() * (max - min) };
      }
      case 'round_to_mintick': {
        const mt = ctx.mintick || 0.01;
        return { handled: true, value: Math.round(a / mt) * mt };
      }
    }
  }

  // -------------------------------------------------------------------------
  // color.*
  // -------------------------------------------------------------------------
  if (ns === 'color') {
    switch (fnName) {
      case 'new': {
        const base = resolveColorString(args.positional[0], '#2962ff');
        const transp = toPineNum(args.positional[1] ?? 0);
        return { handled: true, value: colorWithTransparency(base, transp) };
      }
      case 'rgb': {
        const r = Math.max(0, Math.min(255, toPineInt(args.positional[0], 0)));
        const g = Math.max(0, Math.min(255, toPineInt(args.positional[1], 0)));
        const b = Math.max(0, Math.min(255, toPineInt(args.positional[2], 0)));
        const t = toPineNum(args.positional[3] ?? 0);
        const hex =
          '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
        return { handled: true, value: colorWithTransparency(hex, t) };
      }
      case 'from_gradient': {
        const val = toPineNum(args.positional[0]);
        const bot = toPineNum(args.positional[1]);
        const top = toPineNum(args.positional[2]);
        const cBot = resolveColorString(args.positional[3], '#f23645');
        const cTop = resolveColorString(args.positional[4], '#089981');
        if (!Number.isFinite(val) || !Number.isFinite(bot) || !Number.isFinite(top)) {
          return { handled: true, value: cBot };
        }
        const ratio = top === bot ? 0.5 : Math.max(0, Math.min(1, (val - bot) / (top - bot)));
        return { handled: true, value: ratio >= 0.5 ? cTop : cBot };
      }
      case 'r':
      case 'g':
      case 'b': {
        const hex = resolveColorString(args.positional[0], '#000000').replace('#', '');
        const offset = fnName === 'r' ? 0 : fnName === 'g' ? 2 : 4;
        return { handled: true, value: parseInt(hex.slice(offset, offset + 2) || '00', 16) };
      }
      case 't': {
        const hex = resolveColorString(args.positional[0], '#000000').replace('#', '');
        if (hex.length === 8) {
          const alpha = parseInt(hex.slice(6, 8), 16);
          return { handled: true, value: Math.round((1 - alpha / 255) * 100) };
        }
        return { handled: true, value: 0 };
      }
    }
  }

  // -------------------------------------------------------------------------
  // str.*
  // -------------------------------------------------------------------------
  if (ns === 'str' || (ns === null && (fnName === 'tostring' || fnName === 'tonumber'))) {
    switch (fnName) {
      case 'tostring': {
        const val = args.positional[0];
        if (isNaValue(val)) return { handled: true, value: 'NaN' };
        if (typeof val === 'number') {
          const fmt = typeof args.positional[1] === 'string' ? args.positional[1] : '';
          if (fmt === 'mintick') {
            const mt = ctx.mintick > 0 ? ctx.mintick : 0.01;
            const dec = Math.max(0, Math.min(8, Math.round(-Math.log10(mt))));
            return { handled: true, value: val.toFixed(dec) };
          }
          if (fmt && fmt.includes('.')) {
            const dec = fmt.split('.')[1].replace(/[^0#]/g, '').length;
            return { handled: true, value: val.toFixed(dec) };
          }
          return { handled: true, value: String(val) };
        }
        return { handled: true, value: String(val) };
      }
      case 'tonumber': {
        const n = parseFloat(String(args.positional[0] ?? ''));
        return { handled: true, value: Number.isFinite(n) ? n : NaN };
      }
      case 'length':
        return { handled: true, value: String(args.positional[0] ?? '').length };
      case 'contains':
        return { handled: true, value: String(args.positional[0] ?? '').includes(String(args.positional[1] ?? '')) };
      case 'startswith':
        return { handled: true, value: String(args.positional[0] ?? '').startsWith(String(args.positional[1] ?? '')) };
      case 'endswith':
        return { handled: true, value: String(args.positional[0] ?? '').endsWith(String(args.positional[1] ?? '')) };
      case 'pos':
        return { handled: true, value: String(args.positional[0] ?? '').indexOf(String(args.positional[1] ?? '')) };
      case 'substring': {
        const s = String(args.positional[0] ?? '');
        const b = toPineInt(args.positional[1], 0);
        const e = args.positional.length > 2 ? toPineInt(args.positional[2], s.length) : undefined;
        return { handled: true, value: s.slice(b, e) };
      }
      case 'replace':
        return {
          handled: true,
          value: String(args.positional[0] ?? '').replace(
            String(args.positional[1] ?? ''),
            String(args.positional[2] ?? '')
          ),
        };
      case 'replace_all':
        return {
          handled: true,
          value: String(args.positional[0] ?? '')
            .split(String(args.positional[1] ?? ''))
            .join(String(args.positional[2] ?? '')),
        };
      case 'lower':
        return { handled: true, value: String(args.positional[0] ?? '').toLowerCase() };
      case 'upper':
        return { handled: true, value: String(args.positional[0] ?? '').toUpperCase() };
      case 'trim':
        return { handled: true, value: String(args.positional[0] ?? '').trim() };
      case 'split':
        return { handled: true, value: String(args.positional[0] ?? '').split(String(args.positional[1] ?? '')) };
      case 'format': {
        const tpl = String(args.positional[0] ?? '');
        return {
          handled: true,
          value: tpl.replace(/\{(\d+)[^}]*\}/g, (_, i) => {
            const v = args.positional[parseInt(i, 10) + 1];
            return isNaValue(v) ? 'NaN' : String(v);
          }),
        };
      }
    }
  }

  // -------------------------------------------------------------------------
  // array.*
  // -------------------------------------------------------------------------
  if (ns === 'array') {
    if (fnName === 'new' || fnName.startsWith('new_')) {
      const size = Math.max(0, toPineInt(pickArg(args, 0, 'size', 0), 0));
      const defDefault =
        fnName === 'new_int' || fnName === 'new_float'
          ? NaN
          : fnName === 'new_bool'
          ? false
          : null;
      const initVal = pickArg(args, 1, 'initial_value', defDefault);
      return { handled: true, value: new Array<PineValue>(size).fill(initVal) };
    }
    if (fnName === 'from') {
      return { handled: true, value: [...args.positional] };
    }
    const arr = Array.isArray(args.positional[0]) ? (args.positional[0] as PineValue[]) : [];
    switch (fnName) {
      case 'get': {
        const i = resolveArrIdx(arr, toPineInt(args.positional[1], 0));
        return { handled: true, value: i >= 0 && i < arr.length ? arr[i] : NaN };
      }
      case 'set': {
        const i = resolveArrIdx(arr, toPineInt(args.positional[1], 0));
        if (i >= 0 && i < arr.length) arr[i] = args.positional[2] ?? NaN;
        return { handled: true, value: null };
      }
      case 'push':
        arr.push(args.positional[1] ?? NaN);
        return { handled: true, value: null };
      case 'pop':
        return { handled: true, value: arr.length > 0 ? (arr.pop() as PineValue) : NaN };
      case 'shift':
        return { handled: true, value: arr.length > 0 ? (arr.shift() as PineValue) : NaN };
      case 'unshift':
        arr.unshift(args.positional[1] ?? NaN);
        return { handled: true, value: null };
      case 'insert': {
        const i = resolveArrIdx(arr, toPineInt(args.positional[1], 0));
        arr.splice(Math.max(0, i), 0, args.positional[2] ?? NaN);
        return { handled: true, value: null };
      }
      case 'remove': {
        const i = resolveArrIdx(arr, toPineInt(args.positional[1], 0));
        if (i >= 0 && i < arr.length) return { handled: true, value: arr.splice(i, 1)[0] };
        return { handled: true, value: NaN };
      }
      case 'size':
        return { handled: true, value: arr.length };
      case 'clear':
        arr.length = 0;
        return { handled: true, value: null };
      case 'slice': {
        const b = toPineInt(args.positional[1], 0);
        const e = toPineInt(args.positional[2], arr.length);
        return { handled: true, value: arr.slice(b, e) };
      }
      case 'copy':
        return { handled: true, value: arr.slice() };
      case 'concat': {
        const b = Array.isArray(args.positional[1]) ? (args.positional[1] as PineValue[]) : [];
        arr.push(...b);
        return { handled: true, value: arr };
      }
      case 'includes':
        return { handled: true, value: arr.includes(args.positional[1]) };
      case 'indexof':
        return { handled: true, value: arr.indexOf(args.positional[1]) };
      case 'lastindexof':
        return { handled: true, value: arr.lastIndexOf(args.positional[1]) };
      case 'reverse':
        arr.reverse();
        return { handled: true, value: null };
      case 'sort': {
        const desc = args.positional[1] === 'descending' || args.positional[1] === 'desc';
        arr.sort((a, b) => (desc ? toPineNum(b) - toPineNum(a) : toPineNum(a) - toPineNum(b)));
        return { handled: true, value: null };
      }
      case 'first':
        return { handled: true, value: arr.length > 0 ? arr[0] : NaN };
      case 'last':
        return { handled: true, value: arr.length > 0 ? arr[arr.length - 1] : NaN };
      case 'sum': {
        const nums = arrayNumbers(arr);
        return { handled: true, value: nums.reduce((acc, v) => acc + v, 0) };
      }
      case 'avg': {
        const nums = arrayNumbers(arr);
        return { handled: true, value: nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : NaN };
      }
      case 'min': {
        const nums = arrayNumbers(arr);
        return { handled: true, value: nums.length > 0 ? Math.min(...nums) : NaN };
      }
      case 'max': {
        const nums = arrayNumbers(arr);
        return { handled: true, value: nums.length > 0 ? Math.max(...nums) : NaN };
      }
      case 'stdev': {
        const nums = arrayNumbers(arr);
        if (nums.length === 0) return { handled: true, value: NaN };
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        const biased = toPineBool(args.positional[1] ?? true);
        const sq = nums.reduce((a, v) => a + (v - mean) ** 2, 0);
        return { handled: true, value: Math.sqrt(sq / (biased ? nums.length : Math.max(1, nums.length - 1))) };
      }
      case 'variance': {
        const nums = arrayNumbers(arr);
        if (nums.length === 0) return { handled: true, value: NaN };
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        const biased = toPineBool(args.positional[1] ?? true);
        const sq = nums.reduce((a, v) => a + (v - mean) ** 2, 0);
        return { handled: true, value: sq / (biased ? nums.length : Math.max(1, nums.length - 1)) };
      }
      case 'median': {
        const nums = arrayNumbers(arr).sort((a, b) => a - b);
        if (nums.length === 0) return { handled: true, value: NaN };
        const mid = Math.floor(nums.length / 2);
        return { handled: true, value: nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2 };
      }
      case 'fill': {
        const val = args.positional[1] ?? NaN;
        const from = toPineInt(args.positional[2] ?? 0, 0);
        const to = toPineInt(args.positional[3] ?? arr.length, arr.length);
        arr.fill(val, from, to);
        return { handled: true, value: null };
      }
      case 'join':
        return { handled: true, value: arr.map((v) => String(v)).join(String(args.positional[1] ?? '')) };
    }
  }

  // -------------------------------------------------------------------------
  // matrix.*
  // -------------------------------------------------------------------------
  if (ns === 'matrix') {
    if (fnName === 'new' || fnName.startsWith('new_')) {
      const rows = Math.max(0, toPineInt(args.positional[0] ?? 0, 0));
      const cols = Math.max(0, toPineInt(args.positional[1] ?? 0, 0));
      const initVal = args.positional[2] ?? NaN;
      const mat: PineMatrix = {
        __type: 'matrix',
        rows,
        cols,
        data: Array.from({ length: rows }, () => new Array<PineValue>(cols).fill(initVal)),
      };
      return { handled: true, value: mat };
    }
    const m = args.positional[0] as PineMatrix | undefined;
    if (m && m.__type === 'matrix') {
      switch (fnName) {
        case 'get': {
          const r = toPineInt(args.positional[1], 0);
          const c = toPineInt(args.positional[2], 0);
          return { handled: true, value: m.data?.[r]?.[c] ?? NaN };
        }
        case 'set': {
          const r = toPineInt(args.positional[1], 0);
          const c = toPineInt(args.positional[2], 0);
          if (m.data[r] && c >= 0 && c < m.cols) m.data[r][c] = args.positional[3] ?? NaN;
          return { handled: true, value: null };
        }
        case 'rows':
          return { handled: true, value: m.rows };
        case 'columns':
          return { handled: true, value: m.cols };
        case 'elements_count':
          return { handled: true, value: m.rows * m.cols };
        case 'inv':
        case 'pinv':
          return { handled: true, value: matrixInvert(m) };
        case 'mult': {
          const b = args.positional[1];
          if (typeof b === 'number') {
            return {
              handled: true,
              value: {
                __type: 'matrix',
                rows: m.rows,
                cols: m.cols,
                data: m.data.map((row) => row.map((v) => toPineNum(v) * b)),
              } as PineMatrix,
            };
          }
          if (Array.isArray(b)) {
            const vecMat: PineMatrix = { __type: 'matrix', rows: b.length, cols: 1, data: b.map((v) => [v]) };
            const res = matrixMult(m, vecMat);
            return { handled: true, value: res.data.map((r) => r[0]) };
          }
          if (b && typeof b === 'object' && (b as PineMatrix).__type === 'matrix') {
            return { handled: true, value: matrixMult(m, b as PineMatrix) };
          }
          return { handled: true, value: m };
        }
        case 'transpose': {
          const data = Array.from({ length: m.cols }, (_, c) =>
            Array.from({ length: m.rows }, (_, r) => m.data[r][c])
          );
          return { handled: true, value: { __type: 'matrix', rows: m.cols, cols: m.rows, data } as PineMatrix };
        }
        case 'row':
          return { handled: true, value: m.data[toPineInt(args.positional[1], 0)]?.slice() ?? [] };
        case 'col': {
          const c = toPineInt(args.positional[1], 0);
          return { handled: true, value: m.data.map((r) => r[c] ?? NaN) };
        }
        case 'add_row': {
          const idx = toPineInt(args.positional[1] ?? m.rows, m.rows);
          const vals = Array.isArray(args.positional[2])
            ? (args.positional[2] as PineValue[]).slice(0, m.cols)
            : new Array<PineValue>(m.cols).fill(NaN);
          m.data.splice(idx, 0, vals);
          m.rows = m.data.length;
          return { handled: true, value: null };
        }
        case 'add_col': {
          const idx = toPineInt(args.positional[1] ?? m.cols, m.cols);
          const vals = Array.isArray(args.positional[2]) ? (args.positional[2] as PineValue[]) : [];
          for (let r = 0; r < m.rows; r++) m.data[r].splice(idx, 0, vals[r] ?? NaN);
          m.cols++;
          return { handled: true, value: null };
        }
        case 'remove_row': {
          const idx = toPineInt(args.positional[1] ?? m.rows - 1, m.rows - 1);
          const removed = m.data.splice(idx, 1)[0] ?? [];
          m.rows = m.data.length;
          return { handled: true, value: removed };
        }
        case 'copy':
          return {
            handled: true,
            value: { __type: 'matrix', rows: m.rows, cols: m.cols, data: m.data.map((r) => r.slice()) } as PineMatrix,
          };
        case 'fill': {
          const v = args.positional[1] ?? NaN;
          for (let r = 0; r < m.rows; r++) m.data[r].fill(v);
          return { handled: true, value: null };
        }
        case 'sum':
        case 'avg':
        case 'min':
        case 'max': {
          const nums = arrayNumbers(m.data.flat());
          if (nums.length === 0) return { handled: true, value: NaN };
          if (fnName === 'sum') return { handled: true, value: nums.reduce((a, b) => a + b, 0) };
          if (fnName === 'avg') return { handled: true, value: nums.reduce((a, b) => a + b, 0) / nums.length };
          if (fnName === 'min') return { handled: true, value: Math.min(...nums) };
          return { handled: true, value: Math.max(...nums) };
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // map.*
  // -------------------------------------------------------------------------
  if (ns === 'map') {
    if (fnName === 'new') {
      return { handled: true, value: { __type: 'map', entries: new Map() } as PineMap };
    }
    const mp = args.positional[0] as PineMap | undefined;
    if (mp && mp.__type === 'map') {
      const kStr = String(args.positional[1]);
      switch (fnName) {
        case 'put': {
          const prev = mp.entries.get(kStr)?.value ?? null;
          mp.entries.set(kStr, { key: args.positional[1], value: args.positional[2] ?? null });
          return { handled: true, value: prev };
        }
        case 'get':
          return { handled: true, value: mp.entries.get(kStr)?.value ?? null };
        case 'contains':
          return { handled: true, value: mp.entries.has(kStr) };
        case 'remove': {
          const prev = mp.entries.get(kStr)?.value ?? null;
          mp.entries.delete(kStr);
          return { handled: true, value: prev };
        }
        case 'clear':
          mp.entries.clear();
          return { handled: true, value: null };
        case 'size':
          return { handled: true, value: mp.entries.size };
        case 'keys':
          return { handled: true, value: Array.from(mp.entries.values()).map((e) => e.key) };
        case 'values':
          return { handled: true, value: Array.from(mp.entries.values()).map((e) => e.value) };
        case 'copy':
          return { handled: true, value: { __type: 'map', entries: new Map(mp.entries) } as PineMap };
      }
    }
  }

  // -------------------------------------------------------------------------
  // table.* (Live Scorecards!)
  // -------------------------------------------------------------------------
  if (ns === 'table') {
    if (fnName === 'new') {
      const position = String(pickArg(args, 0, 'position', 'top_right'));
      const columns = Math.max(1, toPineInt(pickArg(args, 1, 'columns', 2), 2));
      const rows = Math.max(1, toPineInt(pickArg(args, 2, 'rows', 2), 2));
      const bgcolor = pickArg(args, 3, 'bgcolor', undefined);
      const borderColor = pickArg(args, 4, 'border_color', undefined);
      const frameColor = pickArg(args, 6, 'frame_color', undefined);
      const id = store.nextId('table');
      const tbl: PineTable = {
        __type: 'table',
        id,
        position,
        columns,
        rows,
        bgcolor: typeof bgcolor === 'string' ? bgcolor : undefined,
        borderColor: typeof borderColor === 'string' ? borderColor : undefined,
        frameColor: typeof frameColor === 'string' ? frameColor : undefined,
        deleted: false,
        cells: new Map(),
      };
      store.tables.set(id, tbl);
      return { handled: true, value: tbl };
    }
    if (fnName === 'all') {
      return { handled: true, value: Array.from(store.tables.values()).filter((t) => !t.deleted) };
    }
    const tbl = args.positional[0] as PineTable | undefined;
    if (tbl && tbl.__type === 'table') {
      switch (fnName) {
        case 'cell': {
          const col = toPineInt(pickArg(args, 1, 'column', 0), 0);
          const row = toPineInt(pickArg(args, 2, 'row', 0), 0);
          const textRaw = pickArg(args, 3, 'text', '');
          const textColorRaw = pickArg(args, 6, 'text_color', undefined);
          const textSizeRaw = pickArg(args, 7, 'text_size', undefined);
          const bgcolorRaw = pickArg(args, 8, 'bgcolor', undefined);
          const halignRaw = pickArg(args, 4, 'text_halign', undefined);
          const cellKey = `${row}:${col}`;
          const prev = tbl.cells.get(cellKey);
          tbl.cells.set(cellKey, {
            row,
            col,
            text: isNaValue(textRaw) ? '' : String(textRaw),
            textColor: typeof textColorRaw === 'string' ? textColorRaw : prev?.textColor,
            bgcolor: typeof bgcolorRaw === 'string' ? bgcolorRaw : prev?.bgcolor,
            textSize:
              typeof textSizeRaw === 'string'
                ? (textSizeRaw as TableCellOutput['textSize'])
                : prev?.textSize,
            textHalign:
              typeof halignRaw === 'string'
                ? (halignRaw as TableCellOutput['textHalign'])
                : prev?.textHalign,
          });
          return { handled: true, value: null };
        }
        case 'cell_set_text': {
          const col = toPineInt(args.positional[1], 0);
          const row = toPineInt(args.positional[2], 0);
          const key = `${row}:${col}`;
          const prev = tbl.cells.get(key) || { row, col, text: '' };
          prev.text = String(args.positional[3] ?? '');
          tbl.cells.set(key, prev);
          return { handled: true, value: null };
        }
        case 'cell_set_bgcolor': {
          const col = toPineInt(args.positional[1], 0);
          const row = toPineInt(args.positional[2], 0);
          const key = `${row}:${col}`;
          const prev = tbl.cells.get(key) || { row, col, text: '' };
          if (typeof args.positional[3] === 'string') prev.bgcolor = args.positional[3];
          tbl.cells.set(key, prev);
          return { handled: true, value: null };
        }
        case 'cell_set_text_color': {
          const col = toPineInt(args.positional[1], 0);
          const row = toPineInt(args.positional[2], 0);
          const key = `${row}:${col}`;
          const prev = tbl.cells.get(key) || { row, col, text: '' };
          if (typeof args.positional[3] === 'string') prev.textColor = args.positional[3];
          tbl.cells.set(key, prev);
          return { handled: true, value: null };
        }
        case 'cell_set_text_size': {
          const col = toPineInt(args.positional[1], 0);
          const row = toPineInt(args.positional[2], 0);
          const key = `${row}:${col}`;
          const prev = tbl.cells.get(key) || { row, col, text: '' };
          if (typeof args.positional[3] === 'string') {
            prev.textSize = args.positional[3] as TableCellOutput['textSize'];
          }
          tbl.cells.set(key, prev);
          return { handled: true, value: null };
        }
        case 'clear': {
          tbl.cells.clear();
          return { handled: true, value: null };
        }
        case 'delete': {
          tbl.deleted = true;
          store.tables.delete(tbl.id);
          return { handled: true, value: null };
        }
        case 'set_position':
          tbl.position = String(args.positional[1] ?? tbl.position);
          return { handled: true, value: null };
        case 'set_bgcolor':
          if (typeof args.positional[1] === 'string') tbl.bgcolor = args.positional[1];
          return { handled: true, value: null };
        default:
          return { handled: true, value: null };
      }
    }
  }

  // -------------------------------------------------------------------------
  // timeframe.*
  // -------------------------------------------------------------------------
  if (ns === 'timeframe') {
    if (fnName === 'in_seconds') {
      const tfArg = args.positional[0];
      if (tfArg === undefined || isNaValue(tfArg) || String(tfArg).trim() === '') {
        return { handled: true, value: ctx.avgBarSec };
      }
      const s = String(tfArg).trim().toUpperCase();
      if (s === 'D' || s === '1D') return { handled: true, value: 86400 };
      if (s === 'W' || s === '1W') return { handled: true, value: 604800 };
      if (s === 'M' || s === '1M') return { handled: true, value: 2592000 };
      if (/^\d+$/.test(s)) return { handled: true, value: Math.max(60, parseInt(s, 10) * 60) };
      const m = s.match(/^(\d+)([SMHDW])$/);
      if (m) {
        const num = parseInt(m[1], 10);
        const u = m[2];
        if (u === 'S') return { handled: true, value: Math.max(1, num) };
        if (u === 'M') return { handled: true, value: num * 60 };
        if (u === 'H') return { handled: true, value: num * 3600 };
        if (u === 'D') return { handled: true, value: num * 86400 };
        if (u === 'W') return { handled: true, value: num * 604800 };
      }
      return { handled: true, value: ctx.avgBarSec };
    }
    if (fnName === 'from_seconds') {
      const sec = Math.max(60, toPineInt(args.positional[0], ctx.avgBarSec));
      if (sec >= 2592000) return { handled: true, value: 'M' };
      if (sec >= 604800) return { handled: true, value: 'W' };
      if (sec >= 86400) return { handled: true, value: 'D' };
      return { handled: true, value: String(Math.round(sec / 60)) };
    }
    if (fnName === 'change') {
      if (bar === 0) return { handled: true, value: false };
      const secRes = callBuiltinFunction('timeframe', 'in_seconds', args, `${callKey}:sec`, store, ctx, hooks);
      const bucketSec = Math.max(60, toPineInt(secRes.value, ctx.avgBarSec));
      const bCur = Math.floor(ctx.candle.time / bucketSec);
      const bPrev = Math.floor(ctx.candles[bar - 1].time / bucketSec);
      return { handled: true, value: bCur !== bPrev };
    }
  }

  // -------------------------------------------------------------------------
  // line.*, label.*, box.*, linefill.*, chart.point.*
  // -------------------------------------------------------------------------
  if (ns === 'line' || ns === 'label' || ns === 'box') {
    const registry = ns === 'line' ? store.lines : ns === 'label' ? store.labels : store.boxes;
    if (fnName === 'new') {
      const textVal = ns === 'label' ? pickArg(args, 2, 'text', '') : pickArg(args, -1, 'text', '');
      const obj: PineDrawingObj = {
        __type: ns,
        id: store.nextId(ns),
        props: {
          x1: pickArg(args, 0, ['x1', 'x', 'left'], bar),
          y1: pickArg(args, 1, ['y1', 'y', 'top'], NaN),
          x2: ns === 'line' ? pickArg(args, 2, ['x2', 'right'], bar) : pickArg(args, -1, ['x2', 'right'], bar),
          y2: ns === 'line' ? pickArg(args, 3, ['y2', 'bottom'], NaN) : pickArg(args, -1, ['y2', 'bottom'], NaN),
          color: pickArg(args, -1, 'color', '#2962ff'),
          textcolor: pickArg(args, -1, 'textcolor', '#ffffff'),
          width: pickArg(args, -1, 'width', 1),
          style: pickArg(args, -1, 'style', 'style_solid'),
          extend: pickArg(args, -1, 'extend', 'none'),
          text: textVal,
          ...args.named,
        },
      };
      registry.set(obj.id, obj);
      return { handled: true, value: obj };
    }
    if (fnName === 'all') {
      return { handled: true, value: Array.from(registry.values()).filter((o) => !o.deleted) };
    }
    const obj = args.positional[0] as PineDrawingObj | undefined;
    if (obj && typeof obj === 'object' && '__type' in obj) {
      if (fnName === 'delete') {
        obj.deleted = true;
        registry.delete(obj.id);
        return { handled: true, value: null };
      }
      if (fnName === 'copy') {
        const copy: PineDrawingObj = {
          __type: obj.__type,
          id: store.nextId(obj.__type),
          props: { ...obj.props },
        };
        registry.set(copy.id, copy);
        return { handled: true, value: copy };
      }
      if (fnName.startsWith('set_')) {
        const key = fnName.slice(4);
        obj.props[key] = args.positional[1] ?? null;
        return { handled: true, value: null };
      }
      if (fnName.startsWith('get_')) {
        const key = fnName.slice(4);
        return { handled: true, value: obj.props[key] ?? NaN };
      }
    }
    return { handled: true, value: null };
  }

  if (ns === 'linefill') {
    if (fnName === 'new') {
      const l1 = pickArg(args, 0, 'line1', null) as PineDrawingObj | null;
      const l2 = pickArg(args, 1, 'line2', null) as PineDrawingObj | null;
      const col = resolveColorString(pickArg(args, 2, 'color', '#2962ff26'), '#2962ff26');
      const obj: PineDrawingObj = {
        __type: 'linefill',
        id: store.nextId('lf'),
        props: {
          line1Id: l1 && typeof l1 === 'object' && 'id' in l1 ? l1.id : '',
          line2Id: l2 && typeof l2 === 'object' && 'id' in l2 ? l2.id : '',
          color: col,
        },
      };
      store.linefills.set(obj.id, obj);
      return { handled: true, value: obj };
    }
    if (fnName === 'all') {
      return { handled: true, value: Array.from(store.linefills.values()).filter((o) => !o.deleted) };
    }
    const lf = args.positional[0] as PineDrawingObj | undefined;
    if (lf && typeof lf === 'object' && lf.__type === 'linefill') {
      if (fnName === 'delete') {
        lf.deleted = true;
        store.linefills.delete(lf.id);
      } else if (fnName === 'set_color') {
        lf.props.color = resolveColorString(args.positional[1], '#2962ff26');
      } else if (fnName === 'get_line1') {
        const id = String(lf.props.line1Id || '');
        return { handled: true, value: store.lines.get(id) ?? null };
      } else if (fnName === 'get_line2') {
        const id = String(lf.props.line2Id || '');
        return { handled: true, value: store.lines.get(id) ?? null };
      }
    }
    return { handled: true, value: null };
  }

  if (ns === 'strategy') {
    return { handled: true, value: null };
  }
  if (ns === 'chart.point') {
    return {
      handled: true,
      value: {
        __type: 'chart.point',
        id: store.nextId('pt'),
        props: { index: args.positional[0] ?? bar, price: args.positional[1] ?? NaN },
      } as PineDrawingObj,
    };
  }

  return { handled: false, value: NaN };
}

export function extractRenderedTables(store: CallStateStore): TableOutput[] {
  const out: TableOutput[] = [];
  for (const tbl of store.tables.values()) {
    if (tbl.deleted || tbl.cells.size === 0) continue;
    out.push({
      id: tbl.id,
      position: tbl.position,
      columns: tbl.columns,
      rows: tbl.rows,
      bgcolor: tbl.bgcolor,
      borderColor: tbl.borderColor,
      frameColor: tbl.frameColor,
      cells: Array.from(tbl.cells.values()),
    });
  }
  return out;
}

export function extractRenderedLines(store: CallStateStore): PineLineOutput[] {
  const out: PineLineOutput[] = [];
  for (const ln of store.lines.values()) {
    if (ln.deleted) continue;
    const x1 = toPineNum(ln.props.x1);
    const y1 = toPineNum(ln.props.y1);
    const x2 = toPineNum(ln.props.x2);
    const y2 = toPineNum(ln.props.y2);
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
      continue;
    }
    const rawW = toPineNum(ln.props.width);
    const width = (Number.isFinite(rawW) ? Math.min(4, Math.max(1, Math.round(rawW))) : 1) as 1 | 2 | 3 | 4;
    const styleStr = String(ln.props.style ?? 'style_solid');
    const style: 0 | 1 | 2 | 3 = styleStr.includes('dotted') ? 1 : styleStr.includes('dashed') ? 2 : 0;
    const extStr = String(ln.props.extend ?? 'none');
    const extend: 'none' | 'left' | 'right' | 'both' =
      extStr === 'left' || extStr === 'right' || extStr === 'both' ? extStr : 'none';
    out.push({
      id: ln.id,
      x1,
      y1,
      x2,
      y2,
      color: resolveColorString(ln.props.color, '#2962ff'),
      width,
      style,
      extend,
    });
  }
  return out;
}

export function extractRenderedLineFills(store: CallStateStore): PineLineFillOutput[] {
  const out: PineLineFillOutput[] = [];
  for (const lf of store.linefills.values()) {
    if (lf.deleted) continue;
    const line1Id = String(lf.props.line1Id || '');
    const line2Id = String(lf.props.line2Id || '');
    const l1 = store.lines.get(line1Id);
    const l2 = store.lines.get(line2Id);
    if (!l1 || l1.deleted || !l2 || l2.deleted) continue;
    out.push({
      id: lf.id,
      line1Id,
      line2Id,
      color: resolveColorString(lf.props.color, '#2962ff26'),
    });
  }
  return out;
}

export function extractRenderedLabels(store: CallStateStore): PineLabelOutput[] {
  const out: PineLabelOutput[] = [];
  for (const lb of store.labels.values()) {
    if (lb.deleted) continue;
    const x = toPineNum(lb.props.x1 ?? lb.props.x);
    const y = toPineNum(lb.props.y1 ?? lb.props.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const txt = String(lb.props.text ?? '');
    if (!txt) continue;
    out.push({
      id: lb.id,
      x,
      y,
      text: txt,
      color: typeof lb.props.color === 'string' ? lb.props.color : undefined,
      textColor: typeof lb.props.textcolor === 'string' ? lb.props.textcolor : undefined,
      style: typeof lb.props.style === 'string' ? lb.props.style : undefined,
    });
  }
  return out;
}
