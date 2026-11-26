import type {
  ActiveIndicator,
  BandOutput,
  Candle,
  HLineOutput,
  IndicatorParamDef,
  IndicatorResult,
  MarkerOutput,
  PlotSeriesOutput,
  ScriptDiagnostic,
} from '../types/market';
import { detectPineVersion, isPineScript } from './pine/lexer';
import { parsePineScript, type ParsedPineProgram } from './pine/parser';
import { executePineVM } from './pine/vm';
import * as ta from './ta';

interface PlotOptions {
  title?: string;
  color?: string;
  lineWidth?: number;
  linewidth?: number;
  lineStyle?: number;
  linestyle?: number;
  style?: string;
  type?: 'line' | 'area';
  force_overlay?: boolean;
  display?: string;
}

interface HistogramOptions {
  title?: string;
  color?: string;
  upColor?: string;
  downColor?: string;
  force_overlay?: boolean;
}

interface HLineOptions {
  title?: string;
  color?: string;
  lineStyle?: number;
  linestyle?: number;
}

interface MarkerOptions {
  text?: string;
  position?: 'aboveBar' | 'belowBar' | 'inBar';
  color?: string;
  shape?: 'arrowUp' | 'arrowDown' | 'circle' | 'square';
}

const DEFAULT_PALETTE = [
  '#2962ff',
  '#f59e0b',
  '#a855f7',
  '#089981',
  '#f23645',
  '#38bdf8',
  '#ec4899',
  '#14b8a6',
];

function clampLineWidth(w?: number): 1 | 2 | 3 | 4 {
  if (w === 1 || w === 2 || w === 3 || w === 4) return w;
  if (typeof w === 'number' && Number.isFinite(w)) {
    return Math.min(4, Math.max(1, Math.round(w))) as 1 | 2 | 3 | 4;
  }
  return 2;
}

function clampLineStyle(s?: number): 0 | 1 | 2 | 3 {
  if (s === 0 || s === 1 || s === 2 || s === 3) return s;
  return 0;
}

function sanitizeArray(arr: unknown, length: number): (number | null)[] {
  if (typeof arr === 'number') {
    const val = Number.isFinite(arr) ? arr : null;
    return new Array<number | null>(length).fill(val);
  }
  if (typeof arr === 'boolean') {
    return new Array<number | null>(length).fill(arr ? 1 : 0);
  }
  if (!Array.isArray(arr)) {
    return new Array<number | null>(length).fill(null);
  }
  const out = new Array<number | null>(length);
  for (let i = 0; i < length; i++) {
    const v = arr[i];
    if (typeof v === 'number' && Number.isFinite(v)) out[i] = v;
    else if (typeof v === 'boolean') out[i] = v ? 1 : 0;
    else out[i] = null;
  }
  return out;
}

function isNamedArgObj(val: unknown): val is Record<string, unknown> & { __named: true } {
  return typeof val === 'object' && val !== null && (val as Record<string, unknown>).__named === true;
}

function colorWithTransparency(hex: string, transp: number): string {
  const clean = hex.trim();
  const clamped = Math.min(100, Math.max(0, transp));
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

function makeTuple<T extends object, A extends unknown[]>(tupleItems: A, props: T): T & A {
  const arr = [...tupleItems] as unknown as T & A;
  return Object.assign(arr, props);
}

function resolveIdx(arr: unknown[], idx: number): number {
  const i = Math.trunc(idx);
  return i < 0 ? arr.length + i : i;
}

function attachPineArrayMethods<T>(arr: T[]): T[] {
  const define = (name: string, value: unknown) => {
    if (!Object.prototype.hasOwnProperty.call(arr, name)) {
      Object.defineProperty(arr, name, {
        value,
        enumerable: false,
        configurable: true,
      });
    }
  };
  define('get', (idx: number) => arr[resolveIdx(arr, idx)]);
  define('set', (idx: number, val: T) => {
    const r = resolveIdx(arr, idx);
    if (r >= 0 && r < arr.length) arr[r] = val;
  });
  define('size', () => arr.length);
  define('clear', () => {
    arr.length = 0;
  });
  define('sum', () =>
    (arr as unknown[]).reduce<number>(
      (acc, v) => (typeof v === 'number' && Number.isFinite(v) ? acc + v : acc),
      0
    )
  );
  define('avg', () => {
    const nums = (arr as unknown[]).filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : NaN;
  });
  define('max', () => {
    const nums = (arr as unknown[]).filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    return nums.length ? Math.max(...nums) : NaN;
  });
  define('min', () => {
    const nums = (arr as unknown[]).filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    return nums.length ? Math.min(...nums) : NaN;
  });
  return arr;
}

function makeNoopDrawingNamespace() {
  const noop = () => ({});
  return {
    new: noop,
    delete: noop,
    set_xy1: noop,
    set_xy2: noop,
    set_x1: noop,
    set_y1: noop,
    set_x2: noop,
    set_y2: noop,
    set_xloc: noop,
    set_color: noop,
    set_textcolor: noop,
    set_bgcolor: noop,
    set_border_color: noop,
    set_style: noop,
    set_width: noop,
    set_text: noop,
    set_size: noop,
    set_extend: noop,
    get_x1: () => 0,
    get_y1: () => NaN,
    get_x2: () => 0,
    get_y2: () => NaN,
    get_price: () => NaN,
    cell: noop,
    merge_cells: noop,
    clear: noop,
    all: [],
    style_solid: 'solid',
    style_dotted: 'dotted',
    style_dashed: 'dashed',
    style_arrow_left: 'arrow_left',
    style_arrow_right: 'arrow_right',
    style_arrow_both: 'arrow_both',
    style_none: 'none',
    style_label_up: 'label_up',
    style_label_down: 'label_down',
    style_label_left: 'label_left',
    style_label_right: 'label_right',
    style_label_center: 'label_center',
    style_triangleup: 'triangleup',
    style_triangledown: 'triangledown',
    style_circle: 'circle',
  };
}

interface CachedCompiledScript {
  isPine: boolean;
  pineVersion?: 6 | 5 | 4;
  staticDiagnostics: ScriptDiagnostic[];
  fn: ((env: Record<string, unknown>) => void) | null;
  compileError: string | null;
}

interface CandleSeriesBundle {
  open: number[];
  high: number[];
  low: number[];
  close: number[];
  volume: number[];
  time: number[];
  hl2: number[];
  hlc3: number[];
  ohlc4: number[];
  barIndex: number[];
}

const compiledScriptCache = new Map<string, CachedCompiledScript>();
const parsedPineCache = new Map<string, ParsedPineProgram>();
const candleBundleCache = new WeakMap<Candle[], CandleSeriesBundle>();

function getCandleBundle(candles: Candle[]): CandleSeriesBundle {
  const existing = candleBundleCache.get(candles);
  if (existing) return existing;

  const len = candles.length;
  const open = new Array<number>(len);
  const high = new Array<number>(len);
  const low = new Array<number>(len);
  const close = new Array<number>(len);
  const volume = new Array<number>(len);
  const time = new Array<number>(len);
  const hl2 = new Array<number>(len);
  const hlc3 = new Array<number>(len);
  const ohlc4 = new Array<number>(len);
  const barIndex = new Array<number>(len);

  for (let i = 0; i < len; i++) {
    const c = candles[i];
    open[i] = c.open;
    high[i] = c.high;
    low[i] = c.low;
    close[i] = c.close;
    volume[i] = c.volume;
    time[i] = c.time;
    hl2[i] = (c.high + c.low) / 2;
    hlc3[i] = (c.high + c.low + c.close) / 3;
    ohlc4[i] = (c.open + c.high + c.low + c.close) / 4;
    barIndex[i] = i;
  }

  const bundle: CandleSeriesBundle = {
    open,
    high,
    low,
    close,
    volume,
    time,
    hl2,
    hlc3,
    ohlc4,
    barIndex,
  };
  candleBundleCache.set(candles, bundle);
  return bundle;
}

export interface ScriptSymbolContext {
  ticker?: string;
  symbolType?: string;
  timeframePeriod?: string;
}

export function executeIndicatorScript(
  indicator: Pick<ActiveIndicator, 'instanceId' | 'code' | 'params' | 'colorOverride'>,
  candles: Candle[],
  symbolContext?: ScriptSymbolContext
): IndicatorResult {
  // Real Pine Script v4/v5/v6 AST + Bar-by-Bar Virtual Machine (no JS transpilation)
  if (isPineScript(indicator.code)) {
    let parsed = parsedPineCache.get(indicator.code);
    if (!parsed) {
      parsed = parsePineScript(indicator.code);
      if (parsedPineCache.size >= 100) {
        const oldestKey = parsedPineCache.keys().next().value;
        if (oldestKey !== undefined) parsedPineCache.delete(oldestKey);
      }
      parsedPineCache.set(indicator.code, parsed);
    }
    return executePineVM(parsed, candles, {
      instanceId: indicator.instanceId,
      rawCode: indicator.code,
      userParams: indicator.params,
      colorOverride: indicator.colorOverride,
      symbol: symbolContext,
    });
  }

  const t0 = performance.now();
  const plots: PlotSeriesOutput[] = [];
  const bands: BandOutput[] = [];
  const hlines: HLineOutput[] = [];
  const markers: MarkerOutput[] = [];
  const discoveredParams: IndicatorParamDef[] = [];
  const discoveredKeys = new Set<string>();
  const logs: string[] = [];

  const existingCache = compiledScriptCache.get(indicator.code);
  const isPine = false;
  const pineVersion = undefined;
  const language: 'pine' | 'js' = 'js';
  let detectedTitle: string | undefined;
  let detectedOverlay: boolean | undefined;

  if (candles.length === 0) {
    return {
      instanceId: indicator.instanceId,
      language,
      engine: 'js-dsl',
      pineVersion,
      plots,
      bands,
      hlines,
      markers,
      discoveredParams,
      logs,
      error: null,
      diagnostics: [],
      executionTimeMs: 0,
    };
  }

  const len = candles.length;
  const { open, high, low, close, volume, time, hl2, hlc3, ohlc4, barIndex } =
    getCandleBundle(candles);

  // Bar-loop cursor for stateful Pine blocks (`var`, `:=`, `x[1]`, `if/else`)
  let barCursor: number | null = null;
  const rawLines = indicator.code.split(/\r?\n/);
  const runtimeDiagnostics: ScriptDiagnostic[] = [];

  const __execLine = (lineNo: number, fn: () => void) => {
    try {
      fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const rawLine = rawLines[lineNo - 1] || '';
      runtimeDiagnostics.push({
        line: lineNo,
        column: Math.max(1, rawLine.search(/\S/) + 1),
        endColumn: rawLine.length + 1,
        severity: 'error',
        lineText: rawLine,
        message: msg,
      });
    }
  };

  const readAt = (val: unknown, idx: number): unknown =>
    Array.isArray(val) ? val[idx] : val;

  const vecMap2 = (a: unknown, b: unknown, fn: (x: number, y: number) => unknown): unknown => {
    if (barCursor !== null) {
      return fn(readAt(a, barCursor) as number, readAt(b, barCursor) as number);
    }
    const aArr = Array.isArray(a);
    const bArr = Array.isArray(b);
    if (!aArr && !bArr) {
      return fn(a as number, b as number);
    }
    const out = new Array(len);
    for (let i = 0; i < len; i++) {
      const av = aArr ? (a as number[])[i] : (a as number);
      const bv = bArr ? (b as number[])[i] : (b as number);
      out[i] = fn(av, bv);
    }
    return out;
  };

  const __add = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => x + y);
  const __sub = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => x - y);
  const __mul = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => x * y);
  const __div = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => (y === 0 ? NaN : x / y));
  const __mod = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => (y === 0 ? NaN : x % y));
  const __neg = (a: unknown) => {
    if (barCursor !== null) return -(readAt(a, barCursor) as number);
    return Array.isArray(a) ? a.map((v) => -v) : -(a as number);
  };

  const __gt = (a: unknown, b: unknown) =>
    vecMap2(a, b, (x, y) => Number.isFinite(x) && Number.isFinite(y) && x > y);
  const __lt = (a: unknown, b: unknown) =>
    vecMap2(a, b, (x, y) => Number.isFinite(x) && Number.isFinite(y) && x < y);
  const __gte = (a: unknown, b: unknown) =>
    vecMap2(a, b, (x, y) => Number.isFinite(x) && Number.isFinite(y) && x >= y);
  const __lte = (a: unknown, b: unknown) =>
    vecMap2(a, b, (x, y) => Number.isFinite(x) && Number.isFinite(y) && x <= y);
  const __eq = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => x === y);
  const __neq = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => x !== y);
  const __and = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => Boolean(x) && Boolean(y));
  const __or = (a: unknown, b: unknown) => vecMap2(a, b, (x, y) => Boolean(x) || Boolean(y));
  const __not = (a: unknown) => {
    if (barCursor !== null) return !readAt(a, barCursor);
    return Array.isArray(a) ? a.map((v) => !v) : !a;
  };
  const __isNa = (a: unknown) => {
    if (barCursor !== null) {
      const v = readAt(a, barCursor);
      return typeof v !== 'number' || !Number.isFinite(v);
    }
    return Array.isArray(a)
      ? a.map((v) => typeof v !== 'number' || !Number.isFinite(v))
      : typeof a !== 'number' || !Number.isFinite(a);
  };
  const __isTrue = (a: unknown) => {
    if (barCursor !== null) return Boolean(readAt(a, barCursor));
    return Array.isArray(a) ? Boolean(a[a.length - 1]) : Boolean(a);
  };

  const __iff = (cond: unknown, whenTrue: unknown, whenFalse: unknown): unknown => {
    if (barCursor !== null) {
      const c = Boolean(readAt(cond, barCursor));
      return c ? readAt(whenTrue, barCursor) : readAt(whenFalse, barCursor);
    }
    const cArr = Array.isArray(cond);
    const tArr = Array.isArray(whenTrue);
    const fArr = Array.isArray(whenFalse);
    if (!cArr && !tArr && !fArr) {
      return cond ? whenTrue : whenFalse;
    }
    const out = new Array(len);
    for (let i = 0; i < len; i++) {
      const c = cArr ? Boolean((cond as unknown[])[i]) : Boolean(cond);
      out[i] = c
        ? tArr
          ? (whenTrue as unknown[])[i]
          : whenTrue
        : fArr
        ? (whenFalse as unknown[])[i]
        : whenFalse;
    }
    return out;
  };

  const __pineHist = (series: unknown, offset: unknown): unknown => {
    const rawOff =
      barCursor !== null ? (readAt(offset, barCursor) as number) : (offset as number);
    const off = typeof rawOff === 'number' && Number.isFinite(rawOff) ? Math.floor(rawOff) : 0;
    if (!Array.isArray(series)) return series;
    if (barCursor !== null) {
      const idx = barCursor - off;
      return idx >= 0 && idx < series.length ? series[idx] : NaN;
    }
    if (off === 0) return series;
    return ta.shift(series as number[], off);
  };

  const nzPine = (val: unknown, fallback: unknown = 0): unknown => {
    if (barCursor !== null) {
      const v = readAt(val, barCursor);
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      const fb = readAt(fallback, barCursor);
      return typeof fb === 'number' && Number.isFinite(fb) ? fb : 0;
    }
    return ta.nz(val as number[], fallback as number[]);
  };

  const __initVar = (val: unknown): unknown => {
    if (Array.isArray(val) && val.length === len) return [...val];
    if (typeof val === 'number' || typeof val === 'boolean') {
      return new Array(len).fill(val);
    }
    return val;
  };

  const __ensureSeries = (val: unknown): unknown[] => {
    if (Array.isArray(val) && val.length === len) return val;
    if (typeof val === 'number' || typeof val === 'boolean') {
      return new Array(len).fill(val);
    }
    return new Array(len).fill(NaN);
  };

  const __carryVar = (series: unknown[]) => {
    if (barCursor !== null && barCursor > 0) {
      series[barCursor] = series[barCursor - 1];
    }
  };

  const __setBarVal = (series: unknown[], val: unknown) => {
    if (barCursor !== null) {
      series[barCursor] = readAt(val, barCursor);
    }
  };

  const __runBarLoop = (fn: () => void) => {
    const prev = barCursor;
    try {
      for (let b = 0; b < len; b++) {
        barCursor = b;
        fn();
      }
    } finally {
      barCursor = prev;
    }
  };

  const param = (key: string, defaultValue: number, label?: string): number => {
    if (!discoveredKeys.has(key)) {
      discoveredKeys.add(key);
      discoveredParams.push({
        key,
        label: label || key,
        defaultValue,
        step: Number.isInteger(defaultValue) ? 1 : 0.1,
      });
    }
    const override = indicator.params?.[key];
    return typeof override === 'number' && Number.isFinite(override) ? override : defaultValue;
  };

  let pendingInputKey: string | null = null;
  const __withInputKey = <T,>(key: string, fn: () => T): T => {
    pendingInputKey = key;
    try {
      return fn();
    } finally {
      pendingInputKey = null;
    }
  };

  const handlePineInput = (...args: unknown[]): unknown => {
    const named = args.find(isNamedArgObj);
    const pos = args.filter((a) => !isNamedArgObj(a));
    const defval = named?.defval !== undefined ? named.defval : pos[0];
    const title =
      typeof named?.title === 'string'
        ? named.title
        : typeof pos[1] === 'string'
        ? pos[1]
        : undefined;

    if (typeof defval === 'number') {
      const key = pendingInputKey || title || `param_${discoveredParams.length + 1}`;
      return param(key, defval, title || key);
    }
    return defval;
  };

  const inputFn = Object.assign((...args: unknown[]) => handlePineInput(...args), {
    int: (...args: unknown[]) => {
      const v = handlePineInput(...args);
      return typeof v === 'number' ? Math.round(v) : v;
    },
    float: (...args: unknown[]) => handlePineInput(...args),
    bool: (...args: unknown[]) => Boolean(handlePineInput(...args)),
    string: (...args: unknown[]) => String(handlePineInput(...args) ?? ''),
    source: (...args: unknown[]) => handlePineInput(...args),
    color: (...args: unknown[]) => handlePineInput(...args),
    timeframe: (...args: unknown[]) => String(handlePineInput(...args) ?? ''),
    symbol: (...args: unknown[]) => String(handlePineInput(...args) ?? ''),
    session: (...args: unknown[]) => String(handlePineInput(...args) ?? ''),
    time: (...args: unknown[]) => handlePineInput(...args),
    price: (...args: unknown[]) => handlePineInput(...args),
  });

  const indicatorMeta = (...args: unknown[]) => {
    const named = args.find(isNamedArgObj);
    const pos = args.filter((a) => !isNamedArgObj(a));
    if (typeof named?.title === 'string') detectedTitle = named.title;
    else if (typeof pos[0] === 'string') detectedTitle = pos[0];

    if (typeof named?.overlay === 'boolean') detectedOverlay = named.overlay;
    else if (typeof pos[2] === 'boolean') detectedOverlay = pos[2];
  };

  const resolveColor = (c: unknown, fallback: string): string => {
    if (typeof c === 'string' && c.trim()) return c;
    return fallback;
  };

  const plotHistogram = (series: unknown, opts: HistogramOptions = {}) => {
    const idx = plots.length;
    plots.push({
      id: `${indicator.instanceId}-hist-${idx}`,
      kind: 'histogram',
      title: opts.title || `Histogram ${idx + 1}`,
      color: opts.color || '#2962ff',
      upColor: opts.upColor || '#089981',
      downColor: opts.downColor || '#f23645',
      lineWidth: 1,
      lineStyle: 0,
      forceOverlay: Boolean(opts.force_overlay),
      values: sanitizeArray(series, len),
    });
  };

  const plotFn = Object.assign(
    (series: unknown, second?: unknown, ...rest: unknown[]) => {
      const idx = plots.length;
      const defaultColor =
        idx === 0 && indicator.colorOverride
          ? indicator.colorOverride
          : DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];

      if (
        typeof second === 'object' &&
        second !== null &&
        !Array.isArray(second) &&
        !isNamedArgObj(second) &&
        rest.length === 0
      ) {
        const opts = second as PlotOptions;
        if (opts.display === 'none') return null;
        if (opts.style === 'histogram' || opts.style === 'columns') {
          plotHistogram(series, {
            title: opts.title,
            color: opts.color,
            upColor: opts.color || '#089981',
            downColor: opts.color || '#f23645',
            force_overlay: Boolean(opts.force_overlay),
          });
          return plots[plots.length - 1];
        }
        plots.push({
          id: `${indicator.instanceId}-plot-${idx}`,
          kind: opts.type === 'area' || opts.style === 'area' ? 'area' : 'line',
          title: opts.title || `Çizgi ${idx + 1}`,
          color: resolveColor(opts.color, defaultColor),
          lineWidth: clampLineWidth(opts.lineWidth ?? opts.linewidth),
          lineStyle: clampLineStyle(opts.lineStyle ?? opts.linestyle),
          forceOverlay: Boolean(opts.force_overlay),
          values: sanitizeArray(series, len),
        });
        return plots[plots.length - 1];
      }

      const allArgs = second !== undefined ? [second, ...rest] : [];
      const named = allArgs.find(isNamedArgObj);
      const pos = allArgs.filter((a) => !isNamedArgObj(a));

      if (named?.display === 'none') return null;

      const forceOverlay = Boolean(named?.force_overlay);
      const title =
        typeof named?.title === 'string'
          ? named.title
          : typeof pos[0] === 'string'
          ? pos[0]
          : `Çizgi ${idx + 1}`;
      const rawColor = named?.color ?? pos[1];
      const linewidth =
        typeof named?.linewidth === 'number'
          ? named.linewidth
          : typeof pos[2] === 'number'
          ? pos[2]
          : 2;
      const style =
        typeof named?.style === 'string'
          ? named.style
          : typeof pos[3] === 'string'
          ? pos[3]
          : 'line';

      if (style === 'histogram' || style === 'columns') {
        const baseColor = typeof rawColor === 'string' ? rawColor : undefined;
        plotHistogram(series, {
          title,
          color: baseColor || '#2962ff',
          upColor: baseColor || '#089981',
          downColor: baseColor || '#f23645',
          force_overlay: forceOverlay,
        });
        return plots[plots.length - 1];
      }

      const resolvedColor = Array.isArray(rawColor)
        ? resolveColor(rawColor[rawColor.length - 1], defaultColor)
        : resolveColor(rawColor, defaultColor);

      plots.push({
        id: `${indicator.instanceId}-plot-${idx}`,
        kind: style === 'area' ? 'area' : 'line',
        title,
        color: resolvedColor,
        lineWidth: clampLineWidth(linewidth),
        lineStyle: 0,
        forceOverlay,
        values: sanitizeArray(series, len),
      });
      return plots[plots.length - 1];
    },
    {
      style_line: 'line',
      style_linebr: 'line',
      style_stepline: 'line',
      style_area: 'area',
      style_areabr: 'area',
      style_histogram: 'histogram',
      style_columns: 'columns',
      style_circles: 'line',
      style_cross: 'line',
    }
  );

  const plotBand = (
    upper: unknown,
    lower: unknown,
    opts: { title?: string; color?: string } = {}
  ) => {
    const idx = bands.length;
    const col = opts.color || '#38bdf8';
    const upArr = sanitizeArray(upper, len);
    const loArr = sanitizeArray(lower, len);
    bands.push({
      id: `${indicator.instanceId}-band-${idx}`,
      title: opts.title || `Bant ${idx + 1}`,
      color: col,
      upper: upArr,
      lower: loArr,
    });
    plots.push({
      id: `${indicator.instanceId}-band-up-${idx}`,
      kind: 'line',
      title: `${opts.title || 'Bant'} Üst`,
      color: col,
      lineWidth: 1,
      lineStyle: 0,
      values: upArr,
    });
    plots.push({
      id: `${indicator.instanceId}-band-lo-${idx}`,
      kind: 'line',
      title: `${opts.title || 'Bant'} Alt`,
      color: col,
      lineWidth: 1,
      lineStyle: 0,
      values: loArr,
    });
  };

  const hlineFn = Object.assign(
    (value: number, second?: unknown, ...rest: unknown[]) => {
      if (!Number.isFinite(value)) return;
      if (
        typeof second === 'object' &&
        second !== null &&
        !isNamedArgObj(second) &&
        rest.length === 0
      ) {
        const opts = second as HLineOptions;
        hlines.push({
          id: `${indicator.instanceId}-hline-${hlines.length}`,
          value,
          title: opts.title || String(value),
          color: opts.color || '#787b86',
          lineStyle: clampLineStyle(opts.lineStyle ?? opts.linestyle ?? 2),
        });
        return;
      }

      const allArgs = second !== undefined ? [second, ...rest] : [];
      const named = allArgs.find(isNamedArgObj);
      const pos = allArgs.filter((a) => !isNamedArgObj(a));

      if (named?.display === 'none') return;

      const title =
        typeof named?.title === 'string'
          ? named.title
          : typeof pos[0] === 'string'
          ? pos[0]
          : String(value);
      const color = resolveColor(named?.color ?? pos[1], '#787b86');
      const linestyle =
        typeof named?.linestyle === 'number'
          ? named.linestyle
          : typeof pos[2] === 'number'
          ? pos[2]
          : 2;

      hlines.push({
        id: `${indicator.instanceId}-hline-${hlines.length}`,
        value,
        title,
        color,
        lineStyle: clampLineStyle(linestyle),
      });
    },
    {
      style_solid: 0,
      style_dotted: 1,
      style_dashed: 2,
    }
  );

  const plotMarkers = (conditionSeries: unknown, opts: MarkerOptions = {}) => {
    if (!Array.isArray(conditionSeries)) return;
    const position = opts.position || 'belowBar';
    const shape = opts.shape || (position === 'aboveBar' ? 'arrowDown' : 'arrowUp');
    const color = opts.color || (position === 'aboveBar' ? '#f23645' : '#089981');
    const text = opts.text ?? (position === 'aboveBar' ? 'SAT' : 'AL');

    for (let i = 0; i < len; i++) {
      if (Boolean(conditionSeries[i])) {
        markers.push({
          time: candles[i].time,
          position,
          color,
          shape,
          text,
        });
      }
    }
  };

  const mapPineShape = (
    shapeVal: unknown,
    locVal: unknown
  ): 'arrowUp' | 'arrowDown' | 'circle' | 'square' => {
    if (shapeVal === 'circle') return 'circle';
    if (shapeVal === 'square') return 'square';
    if (shapeVal === 'arrowDown' || shapeVal === 'triangledown' || shapeVal === 'labeldown') {
      return 'arrowDown';
    }
    if (shapeVal === 'arrowUp' || shapeVal === 'triangleup' || shapeVal === 'labelup') {
      return 'arrowUp';
    }
    return locVal === 'aboveBar' ? 'arrowDown' : 'arrowUp';
  };

  const plotshape = (series: unknown, ...rest: unknown[]) => {
    if (!Array.isArray(series)) return;
    const named = rest.find(isNamedArgObj);
    const pos = rest.filter((a) => !isNamedArgObj(a));

    if (named?.display === 'none') return;

    const title =
      typeof named?.title === 'string'
        ? named.title
        : typeof pos[0] === 'string'
        ? pos[0]
        : '';
    const styleVal = named?.style ?? pos[1];
    const locVal = named?.location ?? pos[2];
    const colorVal = named?.color ?? pos[3];
    const textVal = typeof named?.text === 'string' ? named.text : title || '';

    const position: 'aboveBar' | 'belowBar' | 'inBar' =
      locVal === 'aboveBar' || locVal === 'belowBar' || locVal === 'inBar'
        ? locVal
        : styleVal === 'triangledown' || styleVal === 'arrowDown' || styleVal === 'labeldown'
        ? 'aboveBar'
        : 'belowBar';

    const shape = mapPineShape(styleVal, position);
    const color = resolveColor(
      colorVal,
      position === 'aboveBar' ? '#f23645' : '#089981'
    );

    plotMarkers(series, {
      text: textVal,
      position,
      color,
      shape,
    });
  };

  const plotarrow = (series: unknown, ...rest: unknown[]) => {
    if (!Array.isArray(series)) return;
    const named = rest.find(isNamedArgObj);
    if (named?.display === 'none') return;
    const upCol = resolveColor(named?.colorup, '#089981');
    const dnCol = resolveColor(named?.colordown, '#f23645');
    for (let i = 0; i < len; i++) {
      const v = series[i];
      if (typeof v === 'number' && Number.isFinite(v) && v !== 0) {
        markers.push({
          time: candles[i].time,
          position: v > 0 ? 'belowBar' : 'aboveBar',
          color: v > 0 ? upCol : dnCol,
          shape: v > 0 ? 'arrowUp' : 'arrowDown',
          text: v > 0 ? '↑' : '↓',
        });
      }
    }
  };

  const log = (...args: unknown[]) => {
    if (logs.length < 50) {
      logs.push(
        args
          .map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a)))
          .join(' ')
      );
    }
  };

  const arrayNamespace = {
    from: <T,>(...items: T[]) => attachPineArrayMethods<T>([...items]),
    new_float: (size = 0, init = NaN) =>
      attachPineArrayMethods<number>(new Array(Math.max(0, Math.floor(size))).fill(init)),
    new_int: (size = 0, init = 0) =>
      attachPineArrayMethods<number>(new Array(Math.max(0, Math.floor(size))).fill(init)),
    new_bool: (size = 0, init = false) =>
      attachPineArrayMethods<boolean>(new Array(Math.max(0, Math.floor(size))).fill(init)),
    new_string: (size = 0, init = '') =>
      attachPineArrayMethods<string>(new Array(Math.max(0, Math.floor(size))).fill(init)),
    new_color: (size = 0, init = '#2962ff') =>
      attachPineArrayMethods<string>(new Array(Math.max(0, Math.floor(size))).fill(init)),
    get: <T,>(arr: T[], idx: number) => arr[resolveIdx(arr, idx)],
    set: <T,>(arr: T[], idx: number, val: T) => {
      const r = resolveIdx(arr, idx);
      if (r >= 0 && r < arr.length) arr[r] = val;
    },
    push: <T,>(arr: T[], val: T) => arr.push(val),
    pop: <T,>(arr: T[]) => arr.pop(),
    shift: <T,>(arr: T[]) => arr.shift(),
    unshift: <T,>(arr: T[], val: T) => arr.unshift(val),
    size: <T,>(arr: T[]) => arr.length,
    clear: <T,>(arr: T[]) => {
      arr.length = 0;
    },
    slice: <T,>(arr: T[], from: number, to?: number) =>
      attachPineArrayMethods(
        arr.slice(resolveIdx(arr, from), to !== undefined ? resolveIdx(arr, to) : undefined)
      ),
    includes: <T,>(arr: T[], val: T) => arr.includes(val),
    indexof: <T,>(arr: T[], val: T) => arr.indexOf(val),
    reverse: <T,>(arr: T[]) => arr.reverse(),
    sort: (arr: number[], order = 'asc') =>
      arr.sort((a, b) => (order === 'desc' ? b - a : a - b)),
    sum: (arr: number[]) =>
      arr.reduce((acc, v) => (Number.isFinite(v) ? acc + v : acc), 0),
    avg: (arr: number[]) => {
      const nums = arr.filter((v) => Number.isFinite(v));
      return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : NaN;
    },
    max: (arr: number[]) => {
      const nums = arr.filter((v) => Number.isFinite(v));
      return nums.length ? Math.max(...nums) : NaN;
    },
    min: (arr: number[]) => {
      const nums = arr.filter((v) => Number.isFinite(v));
      return nums.length ? Math.min(...nums) : NaN;
    },
    stdev: (arr: number[]) => {
      const nums = arr.filter((v) => Number.isFinite(v));
      if (!nums.length) return NaN;
      const m = nums.reduce((a, b) => a + b, 0) / nums.length;
      return Math.sqrt(nums.reduce((a, b) => a + (b - m) ** 2, 0) / nums.length);
    },
    variance: (arr: number[]) => {
      const nums = arr.filter((v) => Number.isFinite(v));
      if (!nums.length) return NaN;
      const m = nums.reduce((a, b) => a + b, 0) / nums.length;
      return nums.reduce((a, b) => a + (b - m) ** 2, 0) / nums.length;
    },
    median: (arr: number[]) => {
      const nums = arr.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
      if (!nums.length) return NaN;
      const mid = Math.floor(nums.length / 2);
      return nums.length % 2 === 0 ? (nums[mid - 1] + nums[mid]) / 2 : nums[mid];
    },
    range: (arr: number[]) => {
      const nums = arr.filter((v) => Number.isFinite(v));
      return nums.length ? Math.max(...nums) - Math.min(...nums) : NaN;
    },
    copy: <T,>(arr: T[]) => attachPineArrayMethods([...arr]),
    concat: <T,>(a: T[], b: T[]) => {
      a.push(...b);
      return a;
    },
    first: <T,>(arr: T[]) => arr[0],
    last: <T,>(arr: T[]) => arr[arr.length - 1],
    fill: <T,>(arr: T[], val: T, from = 0, to?: number) => {
      arr.fill(val, from, to);
    },
    insert: <T,>(arr: T[], idx: number, val: T) => {
      arr.splice(resolveIdx(arr, idx), 0, val);
    },
    remove: <T,>(arr: T[], idx: number) => arr.splice(resolveIdx(arr, idx), 1)[0],
  };

  const strNamespace = {
    tostring: (val: unknown, _fmt?: string) => {
      if (Array.isArray(val)) {
        const last = val[barCursor ?? val.length - 1];
        return last === undefined || Number.isNaN(last) ? 'NaN' : String(last);
      }
      return val === undefined || Number.isNaN(val) ? 'NaN' : String(val);
    },
    tonumber: (s: string) => parseFloat(s),
    length: (s: string) => String(s).length,
    contains: (s: string, sub: string) => String(s).includes(sub),
    pos: (s: string, sub: string) => String(s).indexOf(sub),
    substring: (s: string, begin: number, end?: number) => String(s).slice(begin, end),
    split: (s: string, sep: string) => attachPineArrayMethods(String(s).split(sep)),
    startswith: (s: string, prefix: string) => String(s).startsWith(prefix),
    endswith: (s: string, suffix: string) => String(s).endsWith(suffix),
    trim: (s: string) => String(s).trim(),
    upper: (s: string) => String(s).toUpperCase(),
    lower: (s: string) => String(s).toLowerCase(),
    replace_all: (s: string, target: string, repl: string) => String(s).split(target).join(repl),
    format: (pattern: string, ...args: unknown[]) =>
      pattern.replace(/\{(\d+)\}/g, (_, idxStr) => {
        const v = args[Number(idxStr)];
        return v !== undefined ? String(v) : '';
      }),
  };

  let cachedVwap: number[] | null = null;
  let cachedTr: number[] | null = null;
  let cachedObv: number[] | null = null;

  const taNamespace: Record<string, unknown> = {
    sma: (src: number[], n = 14) => ta.sma(src, n),
    ema: (src: number[], n = 14) => ta.ema(src, n),
    wma: (src: number[], n = 14) => ta.wma(src, n),
    rma: (src: number[], n = 14) => ta.rma(src, n),
    hma: (src: number[], n = 14) => ta.hma(src, n),
    dema: (src: number[], n = 14) => ta.dema(src, n),
    tema: (src: number[], n = 14) => ta.tema(src, n),
    cmo: (src: number[], n = 14) => ta.cmo(src, n),
    dev: (src: number[], n = 14) => ta.dev(src, n),
    variance: (src: number[], n = 20) => ta.variance(src, n),
    vwma: (src: number[], n = 20) => ta.vwma(src, volume, n),
    alma: (src: number[], n = 9, offset = 0.85, sigma = 6) => ta.alma(src, n, offset, sigma),
    swma: (src: number[]) => ta.swma(src),
    rsi: (src: number[], n = 14) => ta.rsi(src, n),
    atr: (n = 14) => ta.atr(candles, n),
    sar: (start = 0.02, inc = 0.02, max = 0.2) => ta.sar(candles, start, inc, max),
    wpr: (n = 14) => ta.wpr(candles, n),
    cci: (srcOrLen: number[] | number = hlc3, n = 20) => {
      const actualLen = typeof srcOrLen === 'number' ? srcOrLen : n;
      return ta.cci(candles, actualLen);
    },
    mfi: (srcOrLen: number[] | number = hlc3, n = 14) => {
      const actualLen = typeof srcOrLen === 'number' ? srcOrLen : n;
      return ta.mfi(candles, actualLen);
    },
    roc: (src: number[], n = 9) => ta.roc(src, n),
    mom: (src: number[], n = 10) => ta.change(src, n),
    change: (src: number[], n = 1) => ta.change(src, n),
    rising: (src: number[], n = 1) => ta.rising(src, n),
    falling: (src: number[], n = 1) => ta.falling(src, n),
    highest: (srcOrLen: number[] | number, n?: number) => {
      if (typeof srcOrLen === 'number') return ta.highest(high, srcOrLen);
      return ta.highest(srcOrLen, n ?? 14);
    },
    lowest: (srcOrLen: number[] | number, n?: number) => {
      if (typeof srcOrLen === 'number') return ta.lowest(low, srcOrLen);
      return ta.lowest(srcOrLen, n ?? 14);
    },
    pivothigh: (srcOrLeft: number[] | number = high, leftOrRight = 5, rightOpt?: number) => {
      if (typeof srcOrLeft === 'number') {
        return ta.pivothigh(high, srcOrLeft, leftOrRight);
      }
      return ta.pivothigh(srcOrLeft, leftOrRight, rightOpt ?? leftOrRight);
    },
    pivotlow: (srcOrLeft: number[] | number = low, leftOrRight = 5, rightOpt?: number) => {
      if (typeof srcOrLeft === 'number') {
        return ta.pivotlow(low, srcOrLeft, leftOrRight);
      }
      return ta.pivotlow(srcOrLeft, leftOrRight, rightOpt ?? leftOrRight);
    },
    percentrank: (src: number[], n = 20) => ta.percentrank(src, n),
    correlation: (src1: number[], src2: number[], n = 20) => ta.correlation(src1, src2, n),
    median: (src: number[], n = 14) => ta.median(src, n),
    range: (src: number[], n = 14) => ta.range(src, n),
    stdev: (src: number[], n = 20) => ta.stdev(src, n),
    crossover: (a: number[], b: number[] | number) => ta.crossover(a, b),
    crossunder: (a: number[], b: number[] | number) => ta.crossunder(a, b),
    cross: (a: number[], b: number[] | number) => ta.cross(a, b),
    cum: (src: number[]) => ta.cum(src),
    barssince: (cond: unknown[]) => ta.barssince(cond),
    dmi: (diLen = 14, adxSmooth = 14) => {
      const res = ta.dmi(candles, diLen, adxSmooth);
      return makeTuple([res.plusDI, res.minusDI, res.adx], res);
    },
    macd: (src: number[], fast = 12, slow = 26, sig = 9) => {
      const m = ta.macd(src, fast, slow, sig);
      return makeTuple([m.macd, m.signal, m.histogram], m);
    },
    bb: (src: number[], n = 20, mult = 2) => {
      const b = ta.bb(src, n, mult);
      return makeTuple([b.middle, b.upper, b.lower], b);
    },
    supertrend: (factor = 3, period = 10) => {
      const st = ta.supertrend(candles, factor, period);
      const pineDir = st.direction.map((d) => (d === 1 ? -1 : d === -1 ? 1 : 0));
      return makeTuple([st.trend, pineDir], { ...st, pineDirection: pineDir });
    },
    kc: (srcOrLen: number[] | number = close, n = 20, mult = 2) => {
      const actualLen = typeof srcOrLen === 'number' ? srcOrLen : n;
      const actualMult = typeof srcOrLen === 'number' ? n : mult;
      const k = ta.keltner(candles, actualLen, actualMult, 10);
      return makeTuple([k.middle, k.upper, k.lower], k);
    },
    donchian: (n = 20) => {
      const d = ta.donchian(candles, n);
      return makeTuple([d.middle, d.upper, d.lower], d);
    },
    stoch: (
      srcOrKLen: number[] | number = 14,
      _h?: number[] | number,
      _l?: number[] | number,
      lenArg?: number
    ) => {
      if (Array.isArray(srcOrKLen)) {
        const kLen = typeof lenArg === 'number' ? lenArg : 14;
        return ta.stoch(candles, kLen, 1, 1).k;
      }
      return ta.stoch(
        candles,
        srcOrKLen,
        typeof _h === 'number' ? _h : 3,
        typeof _l === 'number' ? _l : 3
      );
    },
    linreg: (src: number[], n = 14, offset = 0) => ta.linreg(src, n, offset),
    valuewhen: (cond: unknown[], src: number[]) => {
      const out = new Array<number>(len).fill(NaN);
      let last = NaN;
      for (let i = 0; i < len; i++) {
        if (Boolean(cond[i])) last = src[i];
        out[i] = last;
      }
      return out;
    },
  };

  Object.defineProperties(taNamespace, {
    vwap: {
      enumerable: true,
      get: () => (cachedVwap ??= ta.vwap(candles)),
    },
    tr: {
      enumerable: true,
      get: () => (cachedTr ??= ta.trueRange(candles)),
    },
    obv: {
      enumerable: true,
      get: () => (cachedObv ??= ta.obv(candles)),
    },
  });

  const wrapMath1 = (fn: (x: number) => number) => (a: unknown) => {
    if (barCursor !== null) {
      const v = readAt(a, barCursor) as number;
      return Number.isFinite(v) ? fn(v) : NaN;
    }
    return Array.isArray(a) ? a.map((v) => (Number.isFinite(v) ? fn(v) : NaN)) : fn(a as number);
  };
  const wrapMath2 = (fn: (a: number, b: number) => number) => (a: unknown, b: unknown) =>
    vecMap2(a, b, fn);

  const mathNamespace = {
    abs: wrapMath1(Math.abs),
    sqrt: wrapMath1(Math.sqrt),
    log: wrapMath1(Math.log),
    log10: wrapMath1(Math.log10),
    exp: wrapMath1(Math.exp),
    round: wrapMath1(Math.round),
    floor: wrapMath1(Math.floor),
    ceil: wrapMath1(Math.ceil),
    sign: wrapMath1(Math.sign),
    sin: wrapMath1(Math.sin),
    cos: wrapMath1(Math.cos),
    tan: wrapMath1(Math.tan),
    pi: Math.PI,
    e: Math.E,
    toradians: wrapMath1((d) => (d * Math.PI) / 180),
    todegrees: wrapMath1((r) => (r * 180) / Math.PI),
    random: (min = 0, max = 1) => min + Math.random() * (max - min),
    sum: (src: number[], n = 14) => {
      const s = ta.sma(src, n);
      return s.map((v) => (Number.isFinite(v) ? v * n : NaN));
    },
    pow: wrapMath2(Math.pow),
    max: (...args: unknown[]) => {
      if (args.length === 1) return args[0];
      return args.reduce((acc, cur) =>
        vecMap2(acc, cur, (a, b) => {
          if (!Number.isFinite(a)) return b;
          if (!Number.isFinite(b)) return a;
          return Math.max(a, b);
        })
      );
    },
    min: (...args: unknown[]) => {
      if (args.length === 1) return args[0];
      return args.reduce((acc, cur) =>
        vecMap2(acc, cur, (a, b) => {
          if (!Number.isFinite(a)) return b;
          if (!Number.isFinite(b)) return a;
          return Math.min(a, b);
        })
      );
    },
    avg: (...args: unknown[]) => {
      if (args.length === 0) return NaN;
      let sum: unknown = args[0];
      for (let i = 1; i < args.length; i++) {
        sum = __add(sum, args[i]);
      }
      return __div(sum, args.length);
    },
  };

  const colorNamespace = {
    aqua: '#00bcd4',
    blue: '#2962ff',
    teal: '#00897b',
    green: '#089981',
    lime: '#00e676',
    red: '#f23645',
    maroon: '#880e4f',
    orange: '#ff9800',
    yellow: '#ffeb3b',
    purple: '#9c27b0',
    fuchsia: '#e040fb',
    white: '#ffffff',
    gray: '#787b86',
    silver: '#b2b5be',
    black: '#000000',
    new: (col: string, transp = 0) => colorWithTransparency(String(col || '#2962ff'), transp),
    rgb: (r: number, g: number, b: number, transp = 0) => {
      const hex =
        '#' +
        [r, g, b]
          .map((x) => Math.min(255, Math.max(0, Math.round(x))).toString(16).padStart(2, '0'))
          .join('');
      return colorWithTransparency(hex, transp);
    },
  };

  const avgBarDurationSec =
    len > 1 ? Math.max(60, Math.round((candles[len - 1].time - candles[0].time) / (len - 1))) : 900;

  const drawingNs = makeNoopDrawingNamespace();
  const securityFallback = (_sym: unknown, _tf: unknown, expr: unknown) => expr ?? close;

  const env: Record<string, unknown> = {
    candles,
    open,
    high,
    low,
    close,
    volume,
    time,
    hl2,
    hlc3,
    ohlc4,
    bar_index: barIndex,
    last_bar_index: len - 1,
    param,
    plot: plotFn,
    plotHistogram,
    plotBand,
    hline: hlineFn,
    plotMarkers,
    plotshape,
    plotchar: plotshape,
    plotarrow,
    indicator: indicatorMeta,
    study: indicatorMeta,
    strategy: Object.assign(indicatorMeta, {
      entry: () => undefined,
      close: () => undefined,
      exit: () => undefined,
      long: 1,
      short: -1,
    }),
    input: inputFn,
    fill: () => undefined,
    bgcolor: () => undefined,
    barcolor: () => undefined,
    alertcondition: () => undefined,
    log,
    print: log,
    // Pine v6 namespaces & environment objects
    ta: taNamespace,
    math: mathNamespace,
    color: colorNamespace,
    array: arrayNamespace,
    str: strNamespace,
    line: drawingNs,
    label: drawingNs,
    box: drawingNs,
    table: drawingNs,
    linefill: {
      new: () => ({}),
      delete: () => undefined,
      set_color: () => undefined,
    },
    matrix: {
      new_float: (rows = 0, cols = 0, init = NaN) =>
        Array.from({ length: rows }, () => new Array<number>(cols).fill(init)),
      new_int: (rows = 0, cols = 0, init = 0) =>
        Array.from({ length: rows }, () => new Array<number>(cols).fill(init)),
      get: (m: number[][], r: number, c: number) => m?.[r]?.[c] ?? NaN,
      set: (m: number[][], r: number, c: number, v: number) => {
        if (m?.[r]) m[r][c] = v;
      },
      rows: (m: unknown[][]) => m?.length ?? 0,
      columns: (m: unknown[][]) => m?.[0]?.length ?? 0,
      inv: (m: number[][]) => m,
      mult: (a: number[][], _b: number[][]) => a,
      transpose: (m: number[][]) => m,
      avg: () => NaN,
      min: () => NaN,
      max: () => NaN,
    },
    order: {
      ascending: 'asc',
      descending: 'desc',
    },
    chart: {
      bg_color: '#0b0e14',
      fg_color: '#d1d4dc',
      point: {
        from_index: (idx: number, price: number) => ({ idx, price }),
        from_time: (t: number, price: number) => ({ time: t, price }),
      },
    },
    font: {
      family_default: 'sans-serif',
      family_monospace: 'monospace',
    },
    request: {
      security: securityFallback,
      security_lower_tf: securityFallback,
    },
    security: securityFallback,
    syminfo: {
      ticker: 'CHART',
      tickerid: 'OPENTV:CHART',
      currency: 'USD',
      basecurrency: 'BASE',
      type: 'spot',
      prefix: 'OPENTV',
      mintick: 0.01,
      pointvalue: 1,
      description: 'OpenTradingView',
      session: '24x7',
      timezone: 'UTC',
      volumetype: 'base',
    },
    timeframe: {
      period: String(Math.round(avgBarDurationSec / 60)),
      isintraday: avgBarDurationSec < 86400,
      isdaily: avgBarDurationSec >= 86400 && avgBarDurationSec < 604800,
      isweekly: avgBarDurationSec >= 604800,
      ismonthly: false,
      multiplier: Math.max(1, Math.round(avgBarDurationSec / 60)),
      in_seconds: () => avgBarDurationSec,
      change: () => new Array<boolean>(len).fill(false),
    },
    barstate: {
      islast: true,
      isfirst: false,
      isrealtime: true,
      ishistory: false,
      isconfirmed: true,
      isnew: false,
      islastconfirmedhistory: true,
    },
    display: {
      all: 'all',
      none: 'none',
      pane: 'pane',
      data_window: 'data_window',
      status_line: 'status_line',
    },
    format: {
      price: 'price',
      volume: 'volume',
      percent: 'percent',
      inherit: 'inherit',
    },
    yloc: {
      belowbar: 'belowBar',
      abovebar: 'aboveBar',
      price: 'inBar',
    },
    xloc: {
      bar_index: 'bar_index',
      bar_time: 'bar_time',
    },
    extend: {
      none: 'none',
      right: 'right',
      left: 'left',
      both: 'both',
    },
    position: {
      top_left: 'top_left',
      top_center: 'top_center',
      top_right: 'top_right',
      middle_left: 'middle_left',
      middle_center: 'middle_center',
      middle_right: 'middle_right',
      bottom_left: 'bottom_left',
      bottom_center: 'bottom_center',
      bottom_right: 'bottom_right',
    },
    text: {
      align_left: 'left',
      align_center: 'center',
      align_right: 'right',
    },
    location: {
      belowbar: 'belowBar',
      abovebar: 'aboveBar',
      top: 'aboveBar',
      bottom: 'belowBar',
      absolute: 'inBar',
    },
    shape: {
      triangleup: 'triangleup',
      triangledown: 'triangledown',
      arrowup: 'arrowUp',
      arrowdown: 'arrowDown',
      labelup: 'labelup',
      labeldown: 'labeldown',
      circle: 'circle',
      square: 'square',
      cross: 'circle',
      xcross: 'circle',
      diamond: 'square',
      flag: 'square',
    },
    size: {
      auto: 'auto',
      tiny: 'tiny',
      small: 'small',
      normal: 'normal',
      large: 'large',
      huge: 'huge',
    },
    // Pine transpiler runtime helpers
    __add,
    __sub,
    __mul,
    __div,
    __mod,
    __neg,
    __gt,
    __lt,
    __gte,
    __lte,
    __eq,
    __neq,
    __and,
    __or,
    __not,
    __iff,
    __isNa,
    __isTrue,
    __pineHist,
    __withInputKey,
    __initVar,
    __ensureSeries,
    __carryVar,
    __setBarVal,
    __runBarLoop,
    __execLine,
    // Top-level TA functions for JS DSL compatibility
    nz: nzPine,
    shift: ta.shift,
    change: ta.change,
    roc: ta.roc,
    sma: ta.sma,
    ema: ta.ema,
    wma: ta.wma,
    rma: ta.rma,
    hma: ta.hma,
    vwma: (src: number[], n = 20) => ta.vwma(src, volume, n),
    alma: ta.alma,
    swma: ta.swma,
    rising: ta.rising,
    falling: ta.falling,
    highest: ta.highest,
    lowest: ta.lowest,
    stdev: ta.stdev,
    rsi: ta.rsi,
    macd: ta.macd,
    bb: ta.bb,
    dmi: (diLen = 14, adxSmooth = 14) => ta.dmi(candles, diLen, adxSmooth),
    sar: (start = 0.02, inc = 0.02, max = 0.2) => ta.sar(candles, start, inc, max),
    wpr: (n = 14) => ta.wpr(candles, n),
    obv: () => ta.obv(candles),
    crossover: ta.crossover,
    crossunder: ta.crossunder,
    cross: ta.cross,
    atr: (n = 14) => ta.atr(candles, n),
    supertrend: (factor = 3, period = 10) => ta.supertrend(candles, factor, period),
    stoch: (kLen = 14, kSmooth = 3, dLen = 3) => ta.stoch(candles, kLen, kSmooth, dLen),
    cci: (n = 20) => ta.cci(candles, n),
    mfi: (n = 14) => ta.mfi(candles, n),
    vwap: () => ta.vwap(candles),
    donchian: (n = 20) => ta.donchian(candles, n),
    keltner: (n = 20, mult = 2, atrLen = 10) => ta.keltner(candles, n, mult, atrLen),
    Math,
  };

  let compiled = existingCache;
  if (!compiled) {
    const staticDiagnostics: ScriptDiagnostic[] = [];
    let fn: ((e: Record<string, unknown>) => void) | null = null;
    let compileError: string | null = null;

    try {
      const envKeys = Object.keys(env);
      const executableCode = `const { ${envKeys.join(', ')} } = __env;\n{\n${indicator.code}\n}`;
      fn = new Function('__env', `"use strict";\n${executableCode}`) as (
        e: Record<string, unknown>
      ) => void;
    } catch (err) {
      compileError = err instanceof Error ? err.message : String(err);
      for (let i = 0; i < rawLines.length; i++) {
        const lineStr = rawLines[i].trim();
        if (!lineStr || lineStr.startsWith('//')) continue;
        if (/[{(\[]\s*$/.test(lineStr) || /^[})\]]/.test(lineStr)) continue;
        try {
          new Function(lineStr);
        } catch (lineErr) {
          const lineNo = i + 1;
          if (!staticDiagnostics.some((d) => d.line === lineNo)) {
            const rawLine = rawLines[i];
            staticDiagnostics.push({
              line: lineNo,
              column: Math.max(1, rawLine.search(/\S/) + 1),
              endColumn: rawLine.length + 1,
              severity: 'error',
              lineText: rawLine,
              message: lineErr instanceof Error ? lineErr.message : String(lineErr),
            });
          }
        }
      }
    }

    compiled = {
      isPine,
      pineVersion,
      staticDiagnostics,
      fn,
      compileError,
    };
    if (compiledScriptCache.size >= 100) {
      const oldestKey = compiledScriptCache.keys().next().value;
      if (oldestKey !== undefined) compiledScriptCache.delete(oldestKey);
    }
    compiledScriptCache.set(indicator.code, compiled);
  }

  let uncaughtError: string | null = compiled.compileError;
  if (compiled.fn) {
    try {
      compiled.fn(env);
    } catch (err) {
      uncaughtError = err instanceof Error ? err.message : String(err);
    }
  }

  // Merge static & runtime diagnostics, keeping detailed static hints over redundant TypeErrors on the same line
  const merged: ScriptDiagnostic[] = [...compiled.staticDiagnostics];
  for (const rt of runtimeDiagnostics) {
    const alreadyHasSameLine = merged.some((d) => d.line === rt.line);
    if (!alreadyHasSameLine) {
      merged.push(rt);
    }
  }

  if (uncaughtError && merged.length === 0) {
    merged.push({
      line: 1,
      column: 1,
      severity: 'error',
      lineText: rawLines[0] || '',
      message: uncaughtError,
    });
  }

  // Deduplicate identical (line, column, message) and sort by line then column
  const seenDiag = new Set<string>();
  const diagnostics = merged
    .filter((d) => {
      const k = `${d.line}:${d.column}:${d.message}`;
      if (seenDiag.has(k)) return false;
      seenDiag.add(k);
      return true;
    })
    .sort((a, b) => (a.line !== b.line ? a.line - b.line : a.column - b.column));

  const executionTimeMs = Math.round((performance.now() - t0) * 100) / 100;
  const errorSummary =
    diagnostics.length > 0
      ? diagnostics.map((d) => `Satır ${d.line}: ${d.message}`).join(' | ')
      : null;

  return {
    instanceId: indicator.instanceId,
    language,
    engine: 'js-dsl',
    pineVersion,
    detectedTitle,
    detectedOverlay,
    plots,
    bands,
    hlines,
    markers,
    discoveredParams,
    logs,
    error: errorSummary,
    diagnostics,
    executionTimeMs,
  };
}
