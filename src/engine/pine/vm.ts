import type {
  Candle,
  HLineOutput,
  IndicatorResult,
  MarkerOutput,
  PlotSeriesOutput,
  ScriptDiagnostic,
} from '../../types/market';
import type { Expr, FuncDeclStmt, Stmt, TypeDeclStmt } from './ast';
import type { ParsedPineProgram } from './parser';
import { KNOWN_PINE_NAMESPACES } from './parser';
import {
  CallStateStore,
  callBuiltinFunction,
  extractRenderedLabels,
  extractRenderedLineFills,
  extractRenderedLines,
  extractRenderedTables,
  getNamespaceConstant,
  isNaValue,
  resolveColorString,
  toPineBool,
  toPineInt,
  toPineNum,
  type BarContext,
  type CallArgsBag,
  type PineDrawingObj,
  type PineMap,
  type PineMatrix,
  type PineTable,
  type PineUDT,
  type PineValue,
} from './stdlib';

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

const MAX_LOOP_ITERATIONS = 50000;

class BreakSignal {}
class ContinueSignal {}

export type SeriesSourceRef = { kind: 'builtin' | 'rootVar'; name: string };

class ScopeFrame {
  readonly vars = new Map<string, PineValue>();
  readonly paramSeriesRefs = new Map<string, SeriesSourceRef>();
  readonly childScopes: ScopeFrame[] = [];

  constructor(readonly parent: ScopeFrame | null = null) {}

  get(name: string): PineValue | undefined {
    if (this.vars.has(name)) return this.vars.get(name);
    if (this.parent) return this.parent.get(name);
    return undefined;
  }

  has(name: string): boolean {
    if (this.vars.has(name)) return true;
    if (this.parent) return this.parent.has(name);
    return false;
  }

  getSeriesRef(name: string): SeriesSourceRef | undefined {
    if (this.paramSeriesRefs.has(name)) return this.paramSeriesRefs.get(name);
    if (this.parent) return this.parent.getSeriesRef(name);
    return undefined;
  }

  assignExisting(name: string, val: PineValue): boolean {
    if (this.vars.has(name)) {
      this.vars.set(name, val);
      return true;
    }
    if (this.parent) return this.parent.assignExisting(name, val);
    return false;
  }
}

function clampLineWidth(w: PineValue): 1 | 2 | 3 | 4 {
  const n = toPineNum(w);
  if (!Number.isFinite(n)) return 2;
  return Math.min(4, Math.max(1, Math.round(n))) as 1 | 2 | 3 | 4;
}

function clampLineStyle(s: PineValue): 0 | 1 | 2 | 3 {
  const n = toPineNum(s);
  if (n === 1 || n === 2 || n === 3) return n;
  return 0;
}

function inferMintick(candles: Candle[]): number {
  if (candles.length === 0) return 0.01;
  const sample = candles[candles.length - 1].close;
  if (!Number.isFinite(sample) || sample <= 0) return 0.01;
  if (sample >= 1000) return 0.01;
  if (sample >= 10) return 0.01;
  if (sample >= 1) return 0.001;
  if (sample >= 0.01) return 0.0001;
  return 0.000001;
}

function estimateAvgBarSec(candles: Candle[]): number {
  if (candles.length < 2) return 900;
  const n = Math.min(20, candles.length - 1);
  let sum = 0;
  let count = 0;
  for (let i = candles.length - n; i < candles.length; i++) {
    const dt = candles[i].time - candles[i - 1].time;
    if (dt > 0) {
      sum += dt;
      count++;
    }
  }
  return count > 0 ? Math.max(60, Math.round(sum / count)) : 900;
}

function parseTimeframeSeconds(tf: PineValue, baseBarSec: number): number {
  if (typeof tf === 'number' && Number.isFinite(tf)) {
    return Math.max(60, Math.round(tf * 60));
  }
  const s = String(tf ?? '').trim().toUpperCase();
  if (!s) return baseBarSec * 4;
  if (s === 'D' || s === '1D') return 86400;
  if (s === 'W' || s === '1W') return 604800;
  if (s === 'M' || s === '1M') return 2592000;
  if (/^\d+$/.test(s)) return Math.max(60, parseInt(s, 10) * 60);
  const m = s.match(/^(\d+)([SMHDW])$/);
  if (m) {
    const num = parseInt(m[1], 10);
    const unit = m[2];
    if (unit === 'S') return Math.max(1, num);
    if (unit === 'M') return num * 60;
    if (unit === 'H') return num * 3600;
    if (unit === 'D') return num * 86400;
    if (unit === 'W') return num * 604800;
  }
  return baseBarSec * 4;
}

function buildHtfCandles(
  candles: Candle[],
  htfSec: number
): { htfCandles: Candle[]; baseToClosedHtfIdx: number[]; baseToCurrentHtfIdx: number[] } {
  const htfCandles: Candle[] = [];
  const baseToClosedHtfIdx = new Array<number>(candles.length).fill(-1);
  const baseToCurrentHtfIdx = new Array<number>(candles.length).fill(0);
  if (candles.length === 0) return { htfCandles, baseToClosedHtfIdx, baseToCurrentHtfIdx };

  let currentBucket = -1;
  let cur: Candle | null = null;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const bucket = Math.floor(c.time / htfSec) * htfSec;
    if (bucket !== currentBucket) {
      if (cur) htfCandles.push(cur);
      currentBucket = bucket;
      cur = {
        time: bucket,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      };
    } else if (cur) {
      cur.high = Math.max(cur.high, c.high);
      cur.low = Math.min(cur.low, c.low);
      cur.close = c.close;
      cur.volume += c.volume;
    }
    baseToClosedHtfIdx[i] = htfCandles.length - 1;
    baseToCurrentHtfIdx[i] = htfCandles.length;
  }
  if (cur) htfCandles.push(cur);

  return { htfCandles, baseToClosedHtfIdx, baseToCurrentHtfIdx };
}

export interface ExecutePineVMOptions {
  instanceId: string;
  rawCode: string;
  userParams?: Record<string, number>;
  colorOverride?: string;
  symbol?: {
    ticker?: string;
    symbolType?: string;
    timeframePeriod?: string;
  };
  _subEval?: {
    expr: Expr;
    initialVars: Map<string, PineValue>;
    outValues: PineValue[];
    depth: number;
  };
}

const BUILTIN_SERIES_NAMES = new Set([
  'open',
  'high',
  'low',
  'close',
  'volume',
  'time',
  'time_close',
  'hl2',
  'hlc3',
  'ohlc4',
  'hlcc4',
  'bar_index',
]);

function resolveSeriesRef(expr: Expr, callerScope: ScopeFrame, rootHistories: Map<string, PineValue[]>): SeriesSourceRef | undefined {
  if (expr.kind !== 'IdentExpr') return undefined;
  const name = expr.name;
  const fromParam = callerScope.getSeriesRef(name);
  if (fromParam) return fromParam;
  if (BUILTIN_SERIES_NAMES.has(name)) return { kind: 'builtin', name };
  if (rootHistories.has(name)) return { kind: 'rootVar', name };
  return undefined;
}

export function executePineVM(
  parsed: ParsedPineProgram,
  candles: Candle[],
  options: ExecutePineVMOptions
): IndicatorResult {
  const t0 = performance.now();
  const rawLines = options.rawCode.split(/\r?\n/);
  const userParams = options.userParams || {};
  const len = candles.length;

  const store = new CallStateStore();
  const plotsMap = new Map<string, PlotSeriesOutput>();
  const hlinesMap = new Map<string, HLineOutput>();
  const markers: MarkerOutput[] = [];
  const markerSeenKeys = new Set<string>();
  const logs: string[] = [];
  const runtimeDiagnostics: ScriptDiagnostic[] = [];

  let detectedTitle: string | undefined;
  let detectedOverlay: boolean | undefined;

  // Persistent storage across bars
  const rootHistories = new Map<string, PineValue[]>();
  const varPersistNames = new Set<string>();
  const varPersistValues = new Map<string, PineValue>();
  const historyNodeBuffers = new Map<string, PineValue[]>();
  const funcDeclMap = new Map<string, FuncDeclStmt>();
  const typeDeclMap = new Map<string, TypeDeclStmt>();
  const securityCache = new Map<string, PineValue[]>();

  // Pre-register top-level functions & UDT types
  for (const stmt of parsed.program.body) {
    if (stmt.kind === 'FuncDeclStmt') {
      funcDeclMap.set(stmt.name, stmt);
    } else if (stmt.kind === 'TypeDeclStmt') {
      typeDeclMap.set(stmt.name, stmt);
    }
  }

  const mintick = inferMintick(candles);
  const avgBarSec = estimateAvgBarSec(candles);
  let plotColorIdx = 0;

  const evalProgramBar = (
    barCandles: Candle[],
    barIndex: number,
    barCtx: BarContext,
    exprOnly?: Expr
  ): PineValue => {
    const rootScope = new ScopeFrame(null);
    if (options._subEval) {
      for (const [k, v] of options._subEval.initialVars.entries()) {
        rootScope.vars.set(k, v);
      }
    }
    const callStack: number[] = [];

    const recordRootVar = (name: string, val: PineValue) => {
      let hist = rootHistories.get(name);
      if (!hist) {
        hist = [];
        rootHistories.set(name, hist);
      }
      while (hist.length < barIndex) hist.push(NaN);
      hist[barIndex] = val;
    };

    const getSeriesBuiltinAt = (name: string, idx: number): PineValue | undefined => {
      if (idx < 0 || idx >= barCandles.length) return NaN;
      const c = barCandles[idx];
      switch (name) {
        case 'open':
          return c.open;
        case 'high':
          return c.high;
        case 'low':
          return c.low;
        case 'close':
          return c.close;
        case 'volume':
          return c.volume;
        case 'time':
        case 'time_close':
          return c.time * 1000;
        case 'hl2':
          return (c.high + c.low) / 2;
        case 'hlc3':
          return (c.high + c.low + c.close) / 3;
        case 'ohlc4':
          return (c.open + c.high + c.low + c.close) / 4;
        case 'hlcc4':
          return (c.high + c.low + c.close + c.close) / 4;
        case 'bar_index':
          return idx;
        case 'last_bar_index':
          return barCandles.length - 1;
        case 'last_bar_time':
          return (barCandles[barCandles.length - 1]?.time ?? 0) * 1000;
        case 'timenow':
          return Date.now();
        case 'na':
          return NaN;
      }
      return undefined;
    };

    const callKeyFor = (id: number): string =>
      callStack.length > 0 ? `${callStack.join(':')}:${id}` : String(id);

    const hooks = {
      userParams,
      onIndicatorMeta: (title?: string, overlay?: boolean) => {
        if (title) detectedTitle = title;
        if (overlay !== undefined) detectedOverlay = overlay;
      },
      onPlot: (callKey: string, bag: CallArgsBag): PineValue => {
        const seriesVal = bag.positional[0] ?? NaN;
        const numVal = toPineNum(seriesVal);
        const cleanVal = Number.isFinite(numVal) ? numVal : null;

        const colorArg = bag.named.color ?? bag.positional[2];
        const barColor =
          typeof colorArg === 'string' && colorArg.length > 0
            ? colorArg
            : options.colorOverride || null;

        let plot = plotsMap.get(callKey);
        if (!plot) {
          const titleVal = bag.named.title ?? bag.positional[1];
          const title = typeof titleVal === 'string' && titleVal ? titleVal : `Seri ${plotsMap.size + 1}`;
          const styleArg = bag.named.style ?? bag.positional[4];
          const kind: PlotSeriesOutput['kind'] =
            styleArg === 'style_histogram' || styleArg === 'histogram' || styleArg === 'style_columns'
              ? 'histogram'
              : styleArg === 'style_area' || styleArg === 'style_areabr' || styleArg === 'area'
              ? 'area'
              : 'line';

          const displayArg = bag.named.display;
          if (displayArg === 'none') {
            return null;
          }

          const defaultCol =
            barColor ||
            options.colorOverride ||
            DEFAULT_PALETTE[plotColorIdx++ % DEFAULT_PALETTE.length];

          plot = {
            id: `pine-plot-${callKey}`,
            kind,
            title,
            color: defaultCol,
            colors: new Array<string | null>(barCandles.length).fill(null),
            upColor: defaultCol,
            downColor: defaultCol,
            lineWidth: clampLineWidth(bag.named.linewidth ?? bag.positional[3] ?? 2),
            lineStyle: clampLineStyle(bag.named.linestyle),
            forceOverlay: toPineBool(bag.named.force_overlay ?? false),
            values: new Array<number | null>(barCandles.length).fill(null),
          };
          plotsMap.set(callKey, plot);
        }

        if (barIndex < plot.values.length) {
          plot.values[barIndex] = cleanVal;
          if (plot.colors && barColor) {
            plot.colors[barIndex] = barColor;
            plot.color = barColor;
          }
        }
        return null;
      },
      onPlotShape: (callKey: string, bag: CallArgsBag, isArrow = false) => {
        const cond = bag.positional[0] ?? false;
        const active = isArrow
          ? typeof cond === 'number' && Number.isFinite(cond) && cond !== 0
          : toPineBool(cond);
        if (!active) return;

        const mKey = `${callKey}:${barIndex}`;
        if (markerSeenKeys.has(mKey)) return;
        markerSeenKeys.add(mKey);

        const locRaw = String(bag.named.location ?? bag.positional[3] ?? 'aboveBar');
        const position: MarkerOutput['position'] =
          locRaw === 'belowBar' || locRaw === 'belowbar' || locRaw === 'bottom'
            ? 'belowBar'
            : locRaw === 'inBar' || locRaw === 'absolute'
            ? 'inBar'
            : 'aboveBar';

        const shapeRaw = String(bag.named.style ?? bag.positional[2] ?? (isArrow ? (toPineNum(cond) > 0 ? 'arrowUp' : 'arrowDown') : 'triangleup'));
        const shape: MarkerOutput['shape'] =
          shapeRaw.includes('down') || shapeRaw === 'arrowDown'
            ? 'arrowDown'
            : shapeRaw.includes('up') || shapeRaw === 'arrowUp'
            ? 'arrowUp'
            : shapeRaw === 'circle'
            ? 'circle'
            : shapeRaw === 'square' || shapeRaw === 'diamond' || shapeRaw === 'flag'
            ? 'square'
            : position === 'belowBar'
            ? 'arrowUp'
            : 'arrowDown';

        const textRaw = bag.named.text ?? bag.positional[5] ?? bag.named.title ?? bag.positional[1];
        const colorRaw = bag.named.color ?? bag.positional[4];
        const defaultColor = position === 'belowBar' ? '#089981' : '#f23645';

        markers.push({
          time: barCandles[barIndex].time,
          position,
          color: resolveColorString(colorRaw, defaultColor),
          shape,
          text: textRaw != null && !isNaValue(textRaw) ? String(textRaw) : '',
        });
      },
      onHLine: (callKey: string, bag: CallArgsBag): PineValue => {
        const val = toPineNum(bag.positional[0] ?? bag.named.price ?? 0);
        if (!Number.isFinite(val)) return null;
        if (!hlinesMap.has(callKey)) {
          const titleRaw = bag.named.title ?? bag.positional[1];
          const colorRaw = bag.named.color ?? bag.positional[2];
          hlinesMap.set(callKey, {
            id: `pine-hline-${callKey}`,
            value: val,
            title: typeof titleRaw === 'string' && titleRaw ? titleRaw : `Seviye ${val}`,
            color: resolveColorString(colorRaw, '#64748b'),
            lineStyle: clampLineStyle(bag.named.linestyle ?? bag.positional[3] ?? 2),
          });
        }
        return null;
      },
      onLog: (msg: string) => {
        if (logs.length < 100) logs.push(msg);
      },
    };

    const invokeUserFunc = (
      fnDecl: FuncDeclStmt,
      argsBag: CallArgsBag,
      callSiteId: number,
      selfArg?: PineValue,
      callerScope?: ScopeFrame,
      argNodes?: Array<{ name?: string; value: Expr }>
    ): PineValue => {
      const fnScope = new ScopeFrame(rootScope);
      const paramOffset = selfArg !== undefined ? 1 : 0;
      if (selfArg !== undefined && fnDecl.params.length > 0) {
        fnScope.vars.set(fnDecl.params[0].name, selfArg);
      }

      for (let i = paramOffset; i < fnDecl.params.length; i++) {
        const p = fnDecl.params[i];
        let val: PineValue;
        let argExpr: Expr | undefined;
        if (Object.prototype.hasOwnProperty.call(argsBag.named, p.name)) {
          val = argsBag.named[p.name];
          argExpr = argNodes?.find((a) => a.name === p.name)?.value;
        } else if (i - paramOffset < argsBag.positional.length) {
          val = argsBag.positional[i - paramOffset];
          const posNodes = argNodes?.filter((a) => !a.name);
          argExpr = posNodes?.[i - paramOffset]?.value;
        } else if (p.defaultValue) {
          val = evalExpr(p.defaultValue, fnScope);
        } else {
          val = NaN;
        }
        fnScope.vars.set(p.name, val);
        if (argExpr && callerScope) {
          const ref = resolveSeriesRef(argExpr, callerScope, rootHistories);
          if (ref) fnScope.paramSeriesRefs.set(p.name, ref);
        }
      }

      callStack.push(callSiteId);
      try {
        let lastVal: PineValue = null;
        for (const s of fnDecl.body) {
          lastVal = execStmt(s, fnScope, false);
        }
        return lastVal;
      } finally {
        callStack.pop();
      }
    };

    const evalExpr = (expr: Expr, scope: ScopeFrame): PineValue => {
      switch (expr.kind) {
        case 'NumberLit':
          return expr.value;
        case 'StringLit':
          return expr.value;
        case 'BoolLit':
          return expr.value;
        case 'ColorLit':
          return expr.value;
        case 'NaLit':
          return NaN;
        case 'IdentExpr': {
          if (scope.has(expr.name)) {
            return scope.get(expr.name) ?? NaN;
          }
          const builtin = getSeriesBuiltinAt(expr.name, barIndex);
          if (builtin !== undefined) return builtin;
          if (typeDeclMap.has(expr.name) || KNOWN_PINE_NAMESPACES[expr.name]) {
            return expr.name;
          }
          return NaN;
        }
        case 'MemberExpr': {
          if (expr.object.kind === 'IdentExpr') {
            const ns = expr.object.name;
            const nsConst = getNamespaceConstant(ns, expr.property, barCtx);
            if (nsConst !== undefined) return nsConst;
          }
          const objVal = evalExpr(expr.object, scope);
          if (objVal && typeof objVal === 'object' && '__type' in objVal && objVal.__type === 'udt') {
            return (objVal as PineUDT).fields[expr.property] ?? NaN;
          }
          return NaN;
        }
        case 'HistoryExpr': {
          const offset = toPineInt(evalExpr(expr.offset, scope), 0);
          if (offset < 0) return NaN;
          if (expr.expr.kind === 'IdentExpr') {
            const name = expr.expr.name;
            const builtin = getSeriesBuiltinAt(name, barIndex - offset);
            if (builtin !== undefined) return builtin;

            const paramRef = scope.getSeriesRef(name);
            if (paramRef) {
              if (paramRef.kind === 'builtin') {
                return getSeriesBuiltinAt(paramRef.name, barIndex - offset) ?? NaN;
              }
              const hist = rootHistories.get(paramRef.name);
              const idx = barIndex - offset;
              return hist && idx >= 0 ? hist[idx] ?? NaN : NaN;
            }

            if (rootScope.has(name) && scope === rootScope) {
              if (offset === 0) return rootScope.get(name) ?? NaN;
              const hist = rootHistories.get(name);
              const idx = barIndex - offset;
              return hist && idx >= 0 ? hist[idx] ?? NaN : NaN;
            }
            if (!scope.vars.has(name) && rootHistories.has(name)) {
              const hist = rootHistories.get(name)!;
              const idx = barIndex - offset;
              return idx >= 0 ? hist[idx] ?? NaN : NaN;
            }
          }
          const curVal = evalExpr(expr.expr, scope);
          const hKey = `${callStack.join(':')}:${expr.historyId}`;
          let buf = historyNodeBuffers.get(hKey);
          if (!buf) {
            buf = [];
            historyNodeBuffers.set(hKey, buf);
          }
          while (buf.length < barIndex) buf.push(NaN);
          buf[barIndex] = curVal;
          const idx = barIndex - offset;
          return idx >= 0 ? buf[idx] ?? NaN : NaN;
        }
        case 'UnaryExpr': {
          const v = evalExpr(expr.expr, scope);
          if (expr.op === 'not') return !toPineBool(v);
          const n = toPineNum(v);
          return expr.op === '-' ? -n : n;
        }
        case 'BinaryExpr': {
          if (expr.op === 'and') {
            return toPineBool(evalExpr(expr.left, scope)) && toPineBool(evalExpr(expr.right, scope));
          }
          if (expr.op === 'or') {
            return toPineBool(evalExpr(expr.left, scope)) || toPineBool(evalExpr(expr.right, scope));
          }
          const l = evalExpr(expr.left, scope);
          const r = evalExpr(expr.right, scope);
          switch (expr.op) {
            case '+': {
              if (typeof l === 'string' || typeof r === 'string') {
                return `${isNaValue(l) ? 'NaN' : String(l)}${isNaValue(r) ? 'NaN' : String(r)}`;
              }
              return toPineNum(l) + toPineNum(r);
            }
            case '-':
              return toPineNum(l) - toPineNum(r);
            case '*':
              return toPineNum(l) * toPineNum(r);
            case '/': {
              const b = toPineNum(r);
              return b === 0 ? NaN : toPineNum(l) / b;
            }
            case '%': {
              const b = toPineNum(r);
              return b === 0 ? NaN : toPineNum(l) % b;
            }
            case '<':
              return !isNaValue(l) && !isNaValue(r) && toPineNum(l) < toPineNum(r);
            case '<=':
              return !isNaValue(l) && !isNaValue(r) && toPineNum(l) <= toPineNum(r);
            case '>':
              return !isNaValue(l) && !isNaValue(r) && toPineNum(l) > toPineNum(r);
            case '>=':
              return !isNaValue(l) && !isNaValue(r) && toPineNum(l) >= toPineNum(r);
            case '==':
              if (isNaValue(l) || isNaValue(r)) return false;
              return l === r;
            case '!=':
              if (isNaValue(l) && isNaValue(r)) return false;
              if (isNaValue(l) || isNaValue(r)) return true;
              return l !== r;
          }
          return NaN;
        }
        case 'TernaryExpr':
          return toPineBool(evalExpr(expr.cond, scope))
            ? evalExpr(expr.whenTrue, scope)
            : evalExpr(expr.whenFalse, scope);
        case 'TupleExpr':
          return expr.items.map((it) => evalExpr(it, scope));
        case 'IfExpr': {
          for (const b of expr.branches) {
            if (toPineBool(evalExpr(b.cond, scope))) {
              const child = new ScopeFrame(scope);
              let res: PineValue = NaN;
              for (const s of b.body) res = execStmt(s, child, false);
              return res;
            }
          }
          if (expr.elseBody) {
            const child = new ScopeFrame(scope);
            let res: PineValue = NaN;
            for (const s of expr.elseBody) res = execStmt(s, child, false);
            return res;
          }
          return NaN;
        }
        case 'SwitchExpr': {
          const hasDisc = expr.discriminant !== undefined;
          const discVal = hasDisc ? evalExpr(expr.discriminant!, scope) : true;
          for (const c of expr.cases) {
            if (!c.match) {
              const child = new ScopeFrame(scope);
              let res: PineValue = NaN;
              for (const s of c.body) res = execStmt(s, child, false);
              return res;
            }
            const matchVal = evalExpr(c.match, scope);
            const matched = hasDisc ? discVal === matchVal : toPineBool(matchVal);
            if (matched) {
              const child = new ScopeFrame(scope);
              let res: PineValue = NaN;
              for (const s of c.body) res = execStmt(s, child, false);
              return res;
            }
          }
          return NaN;
        }
        case 'CallExpr': {
          const callKey = callKeyFor(expr.callSiteId);

          // Special AST-level handling for request.security(symbol, timeframe, expr)
          if (
            expr.callee.kind === 'MemberExpr' &&
            expr.callee.object.kind === 'IdentExpr' &&
            expr.callee.object.name === 'request' &&
            (expr.callee.property === 'security' || expr.callee.property === 'security_lower_tf')
          ) {
            if ((options._subEval?.depth ?? 0) >= 2) return NaN;
            if (!securityCache.has(callKey)) {
              const tfVal = expr.args[1] ? evalExpr(expr.args[1].value, scope) : '';
              const targetSec = parseTimeframeSeconds(tfVal, avgBarSec);
              const lookaheadArg = expr.args.find((a) => a.name === 'lookahead');
              const lookaheadOn =
                lookaheadArg !== undefined && evalExpr(lookaheadArg.value, scope) === 'lookahead_on';
              const targetExpr = expr.args[2]?.value;
              const mapped = new Array<PineValue>(barCandles.length).fill(NaN);
              if (targetExpr) {
                const { htfCandles, baseToClosedHtfIdx, baseToCurrentHtfIdx } = buildHtfCandles(
                  barCandles,
                  targetSec
                );
                const htfValues = new Array<PineValue>(htfCandles.length).fill(NaN);
                executePineVM(parsed, htfCandles, {
                  instanceId: `${options.instanceId}:sec`,
                  rawCode: options.rawCode,
                  userParams,
                  symbol: options.symbol,
                  _subEval: {
                    expr: targetExpr,
                    initialVars: new Map(rootScope.vars),
                    outValues: htfValues,
                    depth: (options._subEval?.depth ?? 0) + 1,
                  },
                });
                const idxMap = lookaheadOn ? baseToCurrentHtfIdx : baseToClosedHtfIdx;
                for (let b = 0; b < barCandles.length; b++) {
                  const hIdx = idxMap[b];
                  mapped[b] = hIdx >= 0 ? htfValues[hIdx] ?? NaN : NaN;
                }
              }
              securityCache.set(callKey, mapped);
            }
            return securityCache.get(callKey)![barIndex] ?? NaN;
          }

          // Evaluate arguments eagerly
          const positional: PineValue[] = [];
          const named: Record<string, PineValue> = {};
          for (const a of expr.args) {
            const v = evalExpr(a.value, scope);
            if (a.name) named[a.name] = v;
            else positional.push(v);
          }
          const bag: CallArgsBag = { positional, named, typeArgs: expr.typeArgs };

          // 1. Namespaced built-in call (ta.ema, math.max, table.cell, chart.point.from_index...)
          if (expr.callee.kind === 'MemberExpr') {
            if (expr.callee.object.kind === 'IdentExpr') {
              const ns = expr.callee.object.name;
              const fn = expr.callee.property;

              // UDT Constructor: MyType.new(...)
              if (fn === 'new' && typeDeclMap.has(ns)) {
                const tDecl = typeDeclMap.get(ns)!;
                const fields: Record<string, PineValue> = {};
                tDecl.fields.forEach((f, idx) => {
                  if (Object.prototype.hasOwnProperty.call(named, f.name)) {
                    fields[f.name] = named[f.name];
                  } else if (idx < positional.length) {
                    fields[f.name] = positional[idx];
                  } else if (f.defaultValue) {
                    fields[f.name] = evalExpr(f.defaultValue, scope);
                  } else {
                    fields[f.name] = NaN;
                  }
                });
                return { __type: 'udt', typeName: ns, fields } as PineUDT;
              }

              if (KNOWN_PINE_NAMESPACES[ns]) {
                const res = callBuiltinFunction(ns, fn, bag, callKey, store, barCtx, hooks);
                if (res.handled) return res.value;
              }
            }

            // Dotted chart.point.from_index / from_time
            if (
              expr.callee.object.kind === 'MemberExpr' &&
              expr.callee.object.object.kind === 'IdentExpr' &&
              expr.callee.object.object.name === 'chart' &&
              expr.callee.object.property === 'point'
            ) {
              const res = callBuiltinFunction('chart.point', expr.callee.property, bag, callKey, store, barCtx, hooks);
              if (res.handled) return res.value;
            }

            // Instance method dispatch (arr.get(-1), tbl.cell(...), s.length(), myUdt.method())
            const targetVal = evalExpr(expr.callee.object, scope);
            const methodName = expr.callee.property;
            if (Array.isArray(targetVal)) {
              const res = callBuiltinFunction(
                'array',
                methodName,
                { positional: [targetVal, ...positional], named, typeArgs: expr.typeArgs },
                callKey,
                store,
                barCtx,
                hooks
              );
              if (res.handled) return res.value;
            } else if (typeof targetVal === 'string') {
              const res = callBuiltinFunction(
                'str',
                methodName,
                { positional: [targetVal, ...positional], named, typeArgs: expr.typeArgs },
                callKey,
                store,
                barCtx,
                hooks
              );
              if (res.handled) return res.value;
            } else if (targetVal && typeof targetVal === 'object' && '__type' in targetVal) {
              const tName = (targetVal as { __type: string }).__type;
              if (tName === 'table' || tName === 'matrix' || tName === 'map' || tName === 'line' || tName === 'label' || tName === 'box') {
                const res = callBuiltinFunction(
                  tName,
                  methodName,
                  { positional: [targetVal, ...positional], named, typeArgs: expr.typeArgs },
                  callKey,
                  store,
                  barCtx,
                  hooks
                );
                if (res.handled) return res.value;
              }
            }

            // User-defined `method`
            const userMethod = funcDeclMap.get(methodName);
            if (userMethod && userMethod.isMethod) {
              return invokeUserFunc(userMethod, bag, expr.callSiteId, targetVal, scope, expr.args);
            }
          }

          // 2. Top-level function call (User function or global Pine function)
          if (expr.callee.kind === 'IdentExpr') {
            const fnName = expr.callee.name;
            const userFn = funcDeclMap.get(fnName);
            if (userFn) {
              return invokeUserFunc(userFn, bag, expr.callSiteId, undefined, scope, expr.args);
            }
            const res = callBuiltinFunction(null, fnName, bag, callKey, store, barCtx, hooks);
            if (res.handled) return res.value;
          }

          return NaN;
        }
      }
    };

    const execStmt = (stmt: Stmt, scope: ScopeFrame, isRoot: boolean): PineValue => {
      switch (stmt.kind) {
        case 'FuncDeclStmt':
        case 'TypeDeclStmt':
          return null;

        case 'VarDeclStmt': {
          if (isRoot && (stmt.qualifier === 'var' || stmt.qualifier === 'varip')) {
            varPersistNames.add(stmt.name);
            if (!varPersistValues.has(stmt.name)) {
              const initVal = evalExpr(stmt.value, scope);
              varPersistValues.set(stmt.name, initVal);
            }
            const cur = varPersistValues.get(stmt.name) ?? NaN;
            scope.vars.set(stmt.name, cur);
            recordRootVar(stmt.name, cur);
            return cur;
          }
          const val = evalExpr(stmt.value, scope);
          scope.vars.set(stmt.name, val);
          if (isRoot) recordRootVar(stmt.name, val);
          return val;
        }

        case 'TupleDeclStmt': {
          const val = evalExpr(stmt.value, scope);
          const arr = Array.isArray(val) ? val : [val];
          stmt.names.forEach((name, idx) => {
            const item = arr[idx] ?? NaN;
            if (stmt.isReassign) {
              if (!scope.assignExisting(name, item)) {
                scope.vars.set(name, item);
              }
              if (varPersistNames.has(name)) {
                varPersistValues.set(name, item);
              }
            } else {
              scope.vars.set(name, item);
            }
            if (isRoot) recordRootVar(name, item);
          });
          return val;
        }

        case 'AssignStmt': {
          const rhs = evalExpr(stmt.value, scope);
          const cur = scope.get(stmt.target) ?? NaN;
          let nextVal: PineValue = rhs;
          if (stmt.op === '+=') {
            nextVal =
              typeof cur === 'string' || typeof rhs === 'string'
                ? `${String(cur)}${String(rhs)}`
                : toPineNum(cur) + toPineNum(rhs);
          } else if (stmt.op === '-=') {
            nextVal = toPineNum(cur) - toPineNum(rhs);
          } else if (stmt.op === '*=') {
            nextVal = toPineNum(cur) * toPineNum(rhs);
          } else if (stmt.op === '/=') {
            const b = toPineNum(rhs);
            nextVal = b === 0 ? NaN : toPineNum(cur) / b;
          } else if (stmt.op === '%=') {
            const b = toPineNum(rhs);
            nextVal = b === 0 ? NaN : toPineNum(cur) % b;
          }

          if (!scope.assignExisting(stmt.target, nextVal)) {
            scope.vars.set(stmt.target, nextVal);
          }
          if (varPersistNames.has(stmt.target)) {
            varPersistValues.set(stmt.target, nextVal);
          }
          if (rootScope.has(stmt.target) || isRoot) {
            recordRootVar(stmt.target, nextVal);
          }
          return nextVal;
        }

        case 'MemberAssignStmt': {
          const objVal = evalExpr(stmt.object, scope);
          const rhs = evalExpr(stmt.value, scope);
          if (objVal && typeof objVal === 'object' && '__type' in objVal && objVal.__type === 'udt') {
            const udt = objVal as PineUDT;
            const cur = udt.fields[stmt.property] ?? NaN;
            let next = rhs;
            if (stmt.op === '+=') next = toPineNum(cur) + toPineNum(rhs);
            else if (stmt.op === '-=') next = toPineNum(cur) - toPineNum(rhs);
            else if (stmt.op === '*=') next = toPineNum(cur) * toPineNum(rhs);
            else if (stmt.op === '/=') next = toPineNum(rhs) === 0 ? NaN : toPineNum(cur) / toPineNum(rhs);
            udt.fields[stmt.property] = next;
          }
          return rhs;
        }

        case 'IfStmt': {
          for (const b of stmt.branches) {
            if (toPineBool(evalExpr(b.cond, scope))) {
              const child = new ScopeFrame(scope);
              let res: PineValue = null;
              for (const s of b.body) res = execStmt(s, child, false);
              return res;
            }
          }
          if (stmt.elseBody) {
            const child = new ScopeFrame(scope);
            let res: PineValue = null;
            for (const s of stmt.elseBody) res = execStmt(s, child, false);
            return res;
          }
          return null;
        }

        case 'ForStmt': {
          const fromVal = toPineInt(evalExpr(stmt.from, scope), 0);
          const toVal = toPineInt(evalExpr(stmt.to, scope), 0);
          const stepVal = stmt.by
            ? toPineInt(evalExpr(stmt.by, scope), 1)
            : fromVal <= toVal
            ? 1
            : -1;
          if (stepVal === 0) return null;

          let iters = 0;
          let last: PineValue = null;
          for (
            let i = fromVal;
            stepVal > 0 ? i <= toVal : i >= toVal;
            i += stepVal
          ) {
            if (++iters > MAX_LOOP_ITERATIONS) {
              throw { span: stmt.span, message: 'for döngüsü maksimum iterasyon sınırını aştı.' };
            }
            const loopScope = new ScopeFrame(scope);
            loopScope.vars.set(stmt.iterVar, i);
            try {
              for (const s of stmt.body) last = execStmt(s, loopScope, false);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          return last;
        }

        case 'ForInStmt': {
          const iterable = evalExpr(stmt.iterable, scope);
          let entries: Array<[PineValue, PineValue]> = [];
          if (Array.isArray(iterable)) {
            entries = iterable.map((v, idx) => [idx, v]);
          } else if (iterable && typeof iterable === 'object' && '__type' in iterable && iterable.__type === 'map') {
            entries = Array.from((iterable as PineMap).entries.values()).map((e) => [e.key, e.value]);
          }
          let last: PineValue = null;
          for (const [k, v] of entries) {
            const loopScope = new ScopeFrame(scope);
            if (stmt.keyVar) loopScope.vars.set(stmt.keyVar, k);
            loopScope.vars.set(stmt.valVar, v);
            try {
              for (const s of stmt.body) last = execStmt(s, loopScope, false);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          return last;
        }

        case 'WhileStmt': {
          let iters = 0;
          let last: PineValue = null;
          while (toPineBool(evalExpr(stmt.cond, scope))) {
            if (++iters > MAX_LOOP_ITERATIONS) {
              throw { span: stmt.span, message: 'while döngüsü sonsuz döngü sınırını aştı.' };
            }
            const loopScope = new ScopeFrame(scope);
            try {
              for (const s of stmt.body) last = execStmt(s, loopScope, false);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          return last;
        }

        case 'SwitchStmt': {
          const hasDisc = stmt.discriminant !== undefined;
          const discVal = hasDisc ? evalExpr(stmt.discriminant!, scope) : true;
          for (const c of stmt.cases) {
            if (!c.match) {
              const child = new ScopeFrame(scope);
              let res: PineValue = null;
              for (const s of c.body) res = execStmt(s, child, false);
              return res;
            }
            const matchVal = evalExpr(c.match, scope);
            const matched = hasDisc ? discVal === matchVal : toPineBool(matchVal);
            if (matched) {
              const child = new ScopeFrame(scope);
              let res: PineValue = null;
              for (const s of c.body) res = execStmt(s, child, false);
              return res;
            }
          }
          return null;
        }

        case 'BreakStmt':
          throw new BreakSignal();
        case 'ContinueStmt':
          throw new ContinueSignal();
        case 'ExprStmt':
          return evalExpr(stmt.expr, scope);
      }
    };

    // Execute either the sub-evaluation target expression or the full program body
    if (exprOnly) {
      return evalExpr(exprOnly, rootScope);
    }
    let resultVal: PineValue = null;
    for (const stmt of parsed.program.body) {
      resultVal = execStmt(stmt, rootScope, true);
    }
    return resultVal;
  };

  // Run Bar-by-Bar execution loop!
  if (len > 0 && (parsed.program.body.length > 0 || options._subEval)) {
    for (let barIndex = 0; barIndex < len; barIndex++) {
      const barCtx: BarContext = {
        barIndex,
        candles,
        candle: candles[barIndex],
        mintick,
        isFirst: barIndex === 0,
        isLast: barIndex === len - 1,
        isConfirmed: true,
        avgBarSec,
        ticker: options.symbol?.ticker,
        symbolType: options.symbol?.symbolType,
        timeframePeriod: options.symbol?.timeframePeriod,
      };
      try {
        const res = evalProgramBar(candles, barIndex, barCtx, options._subEval?.expr);
        if (options._subEval) {
          options._subEval.outValues[barIndex] = res;
        }
      } catch (err) {
        const span =
          err && typeof err === 'object' && 'span' in err
            ? (err as { span: { line: number; col: number; endCol: number } }).span
            : { line: 1, col: 1, endCol: 1 };
        const msg =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : err instanceof Error
            ? err.message
            : String(err);
        runtimeDiagnostics.push({
          line: span.line,
          column: span.col,
          endColumn: span.endCol,
          severity: 'error',
          lineText: rawLines[span.line - 1] || '',
          message: msg,
        });
        break;
      }
    }
  }

  // Merge static (lexer + parser + semantic) diagnostics with any runtime diagnostics
  const merged = [...parsed.diagnostics];
  for (const rt of runtimeDiagnostics) {
    if (!merged.some((d) => d.line === rt.line && d.message === rt.message)) {
      merged.push(rt);
    }
  }
  const diagnostics = merged.sort((a, b) => (a.line !== b.line ? a.line - b.line : a.column - b.column));
  const executionTimeMs = Math.round((performance.now() - t0) * 100) / 100;
  const errorSummary =
    diagnostics.length > 0
      ? diagnostics.map((d) => `Satır ${d.line}: ${d.message}`).join(' | ')
      : null;

  return {
    instanceId: options.instanceId,
    language: 'pine',
    engine: 'pine-vm',
    pineVersion: parsed.pineVersion,
    detectedTitle,
    detectedOverlay,
    plots: Array.from(plotsMap.values()),
    bands: [],
    hlines: Array.from(hlinesMap.values()),
    markers,
    tables: options._subEval ? [] : extractRenderedTables(store),
    lines: options._subEval ? [] : extractRenderedLines(store),
    labels: options._subEval ? [] : extractRenderedLabels(store),
    linefills: options._subEval ? [] : extractRenderedLineFills(store),
    discoveredParams: Array.from(store.registeredParams.values()),
    logs,
    error: errorSummary,
    diagnostics,
    executionTimeMs,
  };
}
