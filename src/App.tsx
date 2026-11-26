import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AreaChart,
  CandlestickChart,
  ChevronRight,
  Code2,
  Crosshair,
  Eraser,
  Languages,
  Layers,
  LineChart,
  Minus,
  PanelRightClose,
  PanelRightOpen,
  Ruler,
  Search,
  Wifi,
  WifiOff,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { BUILTIN_INDICATORS, PRESET_SYMBOLS, SCRIPT_TEMPLATES } from './data/presets';
import { MARKET_CATALOG } from './data/marketCatalog';
import { executeIndicatorScript } from './engine/indicatorEngine';
import {
  ensureBinanceSpotCatalog,
  fetchCandles,
  fetchYahooCandles,
  fetchYahooWatchlistBatch,
  normalizeCandles,
  subscribeBinanceKline,
  subscribeBinanceWatchlist,
} from './services/marketData';
import type {
  ActiveIndicator,
  Candle,
  ChartType,
  HorizontalDrawing,
  IndicatorDefinition,
  IndicatorResult,
  StreamStatus,
  SymbolInfo,
  TickerQuote,
  Timeframe,
} from './types/market';
import { TradingChart, type DrawingTool } from './components/TradingChart';
import { IndicatorModal, IndicatorSettingsModal } from './components/IndicatorModal';
import { CodeEditorPanel } from './components/CodeEditorPanel';
import { WatchlistSidebar } from './components/WatchlistSidebar';
import { SymbolSearchModal } from './components/SymbolSearchModal';
import { useI18n } from './i18n/LanguageContext';
import { LANGUAGES } from './i18n/translations';

const STORAGE_CUSTOM_INDICATORS = 'opentv_custom_indicators_v1';
const STORAGE_ACTIVE_INDICATORS = 'opentv_active_indicators_v2';
const STORAGE_WATCHLIST = 'opentv_watchlist_v1';

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1h', '4h', '1d', '1w'];

function createInstanceId(): string {
  return `ind-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getDefaultActiveIndicators(): ActiveIndicator[] {
  const mcDef = BUILTIN_INDICATORS.find((d) => d.id === 'builtin-mc-predict-hull-v4')!;
  const rsiDef = BUILTIN_INDICATORS.find((d) => d.id === 'builtin-rsi')!;
  return [
    {
      instanceId: 'init-mc-hull-v4',
      definitionId: mcDef.id,
      name: mcDef.shortName || mcDef.name,
      overlay: true,
      visible: true,
      code: mcDef.code,
      params: {},
      paramDefs: [],
      paneHeight: 150,
    },
    {
      instanceId: 'init-rsi-14',
      definitionId: rsiDef.id,
      name: 'RSI (14)',
      overlay: false,
      visible: true,
      code: rsiDef.code,
      params: { length: 14, signal: 9 },
      paramDefs: [],
      paneHeight: 145,
    },
  ];
}

function formatHeaderPrice(val?: number, locale = 'tr-TR'): string {
  if (val == null || !Number.isFinite(val)) return '—';
  if (Math.abs(val) >= 1000) return val.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (Math.abs(val) >= 1) return val.toFixed(2);
  if (Math.abs(val) >= 0.01) return val.toFixed(4);
  return val.toFixed(6);
}

export function App() {
  const { lang, setLang, locale, t } = useI18n();
  // Watchlist & Symbol state
  const [watchlist, setWatchlist] = useState<SymbolInfo[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_WATCHLIST);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return PRESET_SYMBOLS;
  });

  const [activeSymbol, setActiveSymbol] = useState<SymbolInfo>(PRESET_SYMBOLS[0]);
  const [timeframe, setTimeframe] = useState<Timeframe>('15m');
  const [chartType, setChartType] = useState<ChartType>('candlestick');
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loadingChart, setLoadingChart] = useState<boolean>(true);
  const [chartError, setChartError] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('connecting');
  const [quotes, setQuotes] = useState<Record<string, TickerQuote>>({});

  // Custom saved indicators library
  const [customIndicators, setCustomIndicators] = useState<IndicatorDefinition[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CUSTOM_INDICATORS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Active indicators on chart (UNLIMITED)
  const [activeIndicators, setActiveIndicators] = useState<ActiveIndicator[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_INDICATORS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return getDefaultActiveIndicators();
  });

  // UI states
  const [isIndicatorModalOpen, setIsIndicatorModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [settingsTargetId, setSettingsTargetId] = useState<string | null>(null);
  const [isWatchlistOpen, setIsWatchlistOpen] = useState(true);

  // Code Editor Studio states
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editorHeight, setEditorHeight] = useState(330);
  const [editingInstanceId, setEditingInstanceId] = useState<string | null>(null);
  const [editorName, setEditorName] = useState(SCRIPT_TEMPLATES[0].name);
  const [editorOverlay, setEditorOverlay] = useState(SCRIPT_TEMPLATES[0].overlay);
  const [editorCode, setEditorCode] = useState(SCRIPT_TEMPLATES[0].code);
  const [debouncedEditorCode, setDebouncedEditorCode] = useState(SCRIPT_TEMPLATES[0].code);
  const [editorBanner, setEditorBanner] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedEditorCode(editorCode);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [editorCode]);

  // Drawings
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('cursor');
  const [drawingsBySymbol, setDrawingsBySymbol] = useState<Record<string, HorizontalDrawing[]>>({});

  const candlesRef = useRef<Candle[]>([]);
  candlesRef.current = candles;

  // Persist user data in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_INDICATORS, JSON.stringify(customIndicators));
    } catch {
      // ignore
    }
  }, [customIndicators]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_INDICATORS, JSON.stringify(activeIndicators));
    } catch {
      // ignore
    }
  }, [activeIndicators]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WATCHLIST, JSON.stringify(watchlist));
    } catch {
      // ignore
    }
  }, [watchlist]);

  // Warm up Binance full USDT spot symbol catalog in background
  useEffect(() => {
    void ensureBinanceSpotCatalog();
  }, []);

  // Load historical candles + subscribe to live feed
  useEffect(() => {
    let cancelled = false;
    let cleanupFeed: (() => void) | null = null;
    let pollTimer: number | null = null;
    let candleFlushTimer: number | null = null;
    let pendingLiveCandle: Candle | null = null;

    const flushLiveCandle = () => {
      candleFlushTimer = null;
      const liveCandle = pendingLiveCandle;
      pendingLiveCandle = null;
      if (cancelled || !liveCandle) return;

      setCandles((prev) => {
        if (prev.length === 0) return [liveCandle];
        const last = prev[prev.length - 1];
        if (liveCandle.time === last.time) {
          if (
            last.close === liveCandle.close &&
            last.high === liveCandle.high &&
            last.low === liveCandle.low &&
            last.volume === liveCandle.volume
          ) {
            return prev;
          }
          const copy = prev.slice();
          copy[copy.length - 1] = liveCandle;
          return copy;
        }
        if (liveCandle.time > last.time) {
          return [...prev, liveCandle];
        }
        return prev;
      });
      setQuotes((prev) => {
        const old = prev[activeSymbol.symbol];
        return {
          ...prev,
          [activeSymbol.symbol]: {
            symbol: activeSymbol.symbol,
            price: liveCandle.close,
            changePercent: old?.changePercent ?? 0,
            volume: liveCandle.volume,
            updatedAt: Date.now(),
          },
        };
      });
    };

    const load = async () => {
      setLoadingChart(true);
      setChartError(null);
      setStreamStatus('connecting');

      try {
        const data = await fetchCandles(activeSymbol.source, activeSymbol.symbol, timeframe);
        if (cancelled) return;
        setCandles(data);
        setLoadingChart(false);

        if (data.length > 0) {
          const last = data[data.length - 1];
          const first = data[Math.max(0, data.length - 2)];
          const pct = first.close ? ((last.close - first.close) / first.close) * 100 : 0;
          setQuotes((prev) => ({
            ...prev,
            [activeSymbol.symbol]: {
              symbol: activeSymbol.symbol,
              price: last.close,
              changePercent: prev[activeSymbol.symbol]?.changePercent ?? pct,
              volume: last.volume,
              updatedAt: Date.now(),
            },
          }));
        }

        if (activeSymbol.source === 'binance') {
          cleanupFeed = subscribeBinanceKline(
            activeSymbol.symbol,
            timeframe,
            (liveCandle) => {
              if (cancelled) return;
              pendingLiveCandle = liveCandle;
              if (candleFlushTimer === null) {
                candleFlushTimer = window.setTimeout(flushLiveCandle, 400);
              }
            },
            (status) => {
              if (!cancelled) setStreamStatus(status);
            }
          );
        } else {
          setStreamStatus('polling');
          pollTimer = window.setInterval(async () => {
            if (cancelled) return;
            try {
              const res = await fetchYahooCandles(activeSymbol.symbol, timeframe);
              if (cancelled || res.candles.length === 0) return;
              setCandles((prev) => normalizeCandles([...prev.slice(0, -2), ...res.candles.slice(-5)]));
              const latestPrice = res.metaPrice ?? res.candles[res.candles.length - 1].close;
              const prevClose = res.prevClose ?? res.candles[0].open;
              const changePct = prevClose ? ((latestPrice - prevClose) / prevClose) * 100 : 0;
              setQuotes((prev) => ({
                ...prev,
                [activeSymbol.symbol]: {
                  symbol: activeSymbol.symbol,
                  price: latestPrice,
                  changePercent: changePct,
                  updatedAt: Date.now(),
                },
              }));
            } catch {
              // keep existing candles on transient poll error
            }
          }, 5000);
        }
      } catch (err) {
        if (cancelled) return;
        setLoadingChart(false);
        setStreamStatus('error');
        setChartError(err instanceof Error ? err.message : t.chart.genericFetchError);
      }
    };

    load();

    return () => {
      cancelled = true;
      if (cleanupFeed) cleanupFeed();
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (candleFlushTimer !== null) window.clearTimeout(candleFlushTimer);
    };
  }, [activeSymbol.symbol, activeSymbol.source, timeframe]);

  // Watchlist live quotes (Binance WS batched every 1000ms + Yahoo periodic refresh)
  const binanceSymbols = useMemo(
    () => watchlist.filter((s) => s.source === 'binance').map((s) => s.symbol),
    [watchlist]
  );
  const yahooSymbols = useMemo(
    () => watchlist.filter((s) => s.source === 'yahoo').map((s) => s.symbol),
    [watchlist]
  );

  useEffect(() => {
    let pendingBatch: Record<string, TickerQuote> = {};
    let flushTimer: number | null = null;
    let firstBatchSent = false;

    const flush = () => {
      flushTimer = null;
      const batch = pendingBatch;
      pendingBatch = {};
      if (Object.keys(batch).length > 0) {
        setQuotes((prev) => ({ ...prev, ...batch }));
      }
    };

    const unsub = subscribeBinanceWatchlist(binanceSymbols, (updates) => {
      Object.assign(pendingBatch, updates);
      if (!firstBatchSent) {
        firstBatchSent = true;
        flush();
        return;
      }
      if (flushTimer === null) {
        flushTimer = window.setTimeout(flush, 1000);
      }
    });

    return () => {
      unsub();
      if (flushTimer !== null) window.clearTimeout(flushTimer);
    };
  }, [binanceSymbols]);

  useEffect(() => {
    if (yahooSymbols.length === 0) return;
    let cancelled = false;

    const refreshYahooWatchlist = async () => {
      const updates = await fetchYahooWatchlistBatch(yahooSymbols);
      if (cancelled) return;
      if (Object.keys(updates).length > 0) {
        setQuotes((prev) => ({ ...prev, ...updates }));
      }
    };

    refreshYahooWatchlist();
    const timer = window.setInterval(refreshYahooWatchlist, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [yahooSymbols]);

  const scriptSymbolContext = useMemo(
    () => ({
      ticker: activeSymbol.displaySymbol,
      symbolType: activeSymbol.source === 'binance' ? 'crypto' : 'stock',
      timeframePeriod: timeframe,
    }),
    [activeSymbol.displaySymbol, activeSymbol.source, timeframe]
  );

  // Execute visible active indicators whenever candles or indicators change
  const indicatorResults = useMemo(() => {
    const map: Record<string, IndicatorResult> = {};
    for (const ind of activeIndicators) {
      if (!ind.visible) continue;
      map[ind.instanceId] = executeIndicatorScript(ind, candles, scriptSymbolContext);
    }
    return map;
  }, [activeIndicators, candles, scriptSymbolContext]);

  // Sync discovered parameters into activeIndicators if missing
  const enrichedIndicators = useMemo(() => {
    return activeIndicators.map((ind) => {
      const res = indicatorResults[ind.instanceId];
      if (!res || res.discoveredParams.length === 0) return ind;
      return {
        ...ind,
        paramDefs: res.discoveredParams,
      };
    });
  }, [activeIndicators, indicatorResults]);

  // Add unlimited indicators
  const handleAddIndicator = useCallback((def: IndicatorDefinition) => {
    const newInst: ActiveIndicator = {
      instanceId: createInstanceId(),
      definitionId: def.id,
      name: def.shortName || def.name,
      overlay: def.overlay,
      visible: true,
      code: def.code,
      params: {},
      paramDefs: [],
      paneHeight: 145,
      colorOverride: def.defaultColor,
    };
    setActiveIndicators((prev) => [...prev, newInst]);
  }, []);

  const handleToggleVisible = useCallback((instanceId: string) => {
    setActiveIndicators((prev) =>
      prev.map((ind) => (ind.instanceId === instanceId ? { ...ind, visible: !ind.visible } : ind))
    );
  }, []);

  const handleRemoveIndicator = useCallback(
    (instanceId: string) => {
      setActiveIndicators((prev) => prev.filter((ind) => ind.instanceId !== instanceId));
      if (editingInstanceId === instanceId) {
        setEditingInstanceId(null);
      }
      if (settingsTargetId === instanceId) {
        setSettingsTargetId(null);
      }
    },
    [editingInstanceId, settingsTargetId]
  );

  const handleUpdateIndicator = useCallback(
    (
      instanceId: string,
      patch: Partial<Pick<ActiveIndicator, 'name' | 'params' | 'colorOverride' | 'overlay'>>
    ) => {
      setActiveIndicators((prev) =>
        prev.map((ind) => (ind.instanceId === instanceId ? { ...ind, ...patch } : ind))
      );
    },
    []
  );

  const handleResizePane = useCallback((instanceId: string, paneHeight: number) => {
    setActiveIndicators((prev) =>
      prev.map((ind) => (ind.instanceId === instanceId ? { ...ind, paneHeight } : ind))
    );
  }, []);

  const handleReorderIndicator = useCallback((instanceId: string, dir: 'up' | 'down') => {
    setActiveIndicators((prev) => {
      const subIndices = prev
        .map((item, idx) => (!item.overlay ? idx : -1))
        .filter((idx) => idx !== -1);
      const currentPos = prev.findIndex((i) => i.instanceId === instanceId);
      const subPos = subIndices.indexOf(currentPos);
      if (subPos === -1) return prev;
      const targetSubPos = dir === 'up' ? subPos - 1 : subPos + 1;
      if (targetSubPos < 0 || targetSubPos >= subIndices.length) return prev;
      const targetIdx = subIndices[targetSubPos];
      const next = prev.slice();
      const temp = next[currentPos];
      next[currentPos] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  }, []);

  // Code Editor actions
  const openEditorForNew = () => {
    setEditingInstanceId(null);
    setEditorName(SCRIPT_TEMPLATES[0].name);
    setEditorOverlay(SCRIPT_TEMPLATES[0].overlay);
    setEditorCode(SCRIPT_TEMPLATES[0].code);
    setIsEditorOpen(true);
  };

  const openEditorForInstance = (ind: ActiveIndicator) => {
    setEditingInstanceId(ind.instanceId);
    setEditorName(ind.name);
    setEditorOverlay(ind.overlay);
    setEditorCode(ind.code);
    setIsEditorOpen(true);
  };

  const openEditorForDefinition = (def: IndicatorDefinition) => {
    setEditingInstanceId(null);
    setEditorName(def.name);
    setEditorOverlay(def.overlay);
    setEditorCode(def.code);
    setIsEditorOpen(true);
  };

  const showBanner = (msg: string) => {
    setEditorBanner(msg);
    window.setTimeout(() => setEditorBanner(null), 2600);
  };

  const resolveEditorMeta = () => {
    const preview = executeIndicatorScript(
      { instanceId: 'meta-check', code: editorCode, params: {} },
      candlesRef.current
    );
    const resolvedOverlay =
      preview.detectedOverlay !== undefined ? preview.detectedOverlay : editorOverlay;
    const resolvedName =
      editorName.trim() || preview.detectedTitle || t.editor.defaultIndicatorName;
    if (preview.detectedOverlay !== undefined && preview.detectedOverlay !== editorOverlay) {
      setEditorOverlay(preview.detectedOverlay);
    }
    return { resolvedOverlay, resolvedName };
  };

  const handleApplyEditorToChart = () => {
    const { resolvedOverlay, resolvedName } = resolveEditorMeta();
    if (editingInstanceId && activeIndicators.some((i) => i.instanceId === editingInstanceId)) {
      setActiveIndicators((prev) =>
        prev.map((ind) =>
          ind.instanceId === editingInstanceId
            ? {
                ...ind,
                name: resolvedName,
                overlay: resolvedOverlay,
                code: editorCode,
                visible: true,
              }
            : ind
        )
      );
      showBanner(t.editor.bannerUpdated);
    } else {
      const newId = createInstanceId();
      const newInst: ActiveIndicator = {
        instanceId: newId,
        definitionId: 'custom-inline',
        name: resolvedName,
        overlay: resolvedOverlay,
        visible: true,
        code: editorCode,
        params: {},
        paramDefs: [],
        paneHeight: 150,
      };
      setActiveIndicators((prev) => [...prev, newInst]);
      setEditingInstanceId(newId);
      showBanner(t.editor.bannerAdded);
    }
  };

  const handleAddEditorAsNew = () => {
    const { resolvedOverlay, resolvedName } = resolveEditorMeta();
    const newId = createInstanceId();
    const newInst: ActiveIndicator = {
      instanceId: newId,
      definitionId: 'custom-inline',
      name: resolvedName,
      overlay: resolvedOverlay,
      visible: true,
      code: editorCode,
      params: {},
      paramDefs: [],
      paneHeight: 150,
    };
    setActiveIndicators((prev) => [...prev, newInst]);
    setEditingInstanceId(newId);
    showBanner(t.editor.bannerAddedCopy);
  };

  const handleSaveToLibrary = () => {
    const { resolvedOverlay, resolvedName } = resolveEditorMeta();
    const newDef: IndicatorDefinition = {
      id: `custom-${Date.now()}`,
      name: resolvedName,
      shortName: resolvedName,
      description: t.editor.customScriptDesc,
      category: 'Özel Scriptler',
      overlay: resolvedOverlay,
      code: editorCode,
      isCustom: true,
      createdAt: Date.now(),
    };
    setCustomIndicators((prev) => [newDef, ...prev]);
    showBanner(t.editor.bannerSavedToLibrary);
  };

  const handleSelectSymbol = (sym: SymbolInfo, addToWatchlist = false) => {
    setActiveSymbol(sym);
    if (addToWatchlist) {
      setWatchlist((prev) => {
        if (prev.some((s) => s.symbol.toUpperCase() === sym.symbol.toUpperCase())) return prev;
        return [sym, ...prev];
      });
    }
  };

  const handleAddSymbolsBatch = useCallback((syms: SymbolInfo[]) => {
    setWatchlist((prev) => {
      const existing = new Set(prev.map((s) => s.symbol.toUpperCase()));
      const additions = syms.filter((s) => !existing.has(s.symbol.toUpperCase()));
      if (additions.length === 0) return prev;
      return [...prev, ...additions];
    });
  }, []);

  const currentQuote = quotes[activeSymbol.symbol];
  const currentDrawings = drawingsBySymbol[activeSymbol.symbol] || [];
  const settingsTarget =
    enrichedIndicators.find((i) => i.instanceId === settingsTargetId) || null;
  const editingActive = editingInstanceId
    ? activeIndicators.find((i) => i.instanceId === editingInstanceId) || null
    : null;

  // Live preview result evaluates debouncedEditorCode (150ms) so typing never stutters
  const editorPreviewResult = useMemo(() => {
    if (!isEditorOpen) return null;
    return executeIndicatorScript(
      {
        instanceId: editingInstanceId || 'preview',
        code: debouncedEditorCode,
        params: editingActive?.params || {},
        colorOverride: editingActive?.colorOverride,
      },
      candles,
      scriptSymbolContext
    );
  }, [
    isEditorOpen,
    editingInstanceId,
    editingActive?.params,
    editingActive?.colorOverride,
    debouncedEditorCode,
    candles,
    scriptSymbolContext,
  ]);

  // When editing an existing active indicator and the code becomes valid, sync to chart after 350ms
  useEffect(() => {
    if (!isEditorOpen || !editingInstanceId || !editingActive) return;
    if (!editorPreviewResult || editorPreviewResult.error !== null) return;
    const nextOverlay =
      editorPreviewResult.detectedOverlay !== undefined
        ? editorPreviewResult.detectedOverlay
        : editorOverlay;
    const nextName = editorName.trim() || editorPreviewResult.detectedTitle || editingActive.name;
    if (
      editingActive.code === editorCode &&
      editingActive.overlay === nextOverlay &&
      editingActive.name === nextName
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setActiveIndicators((prev) =>
        prev.map((ind) =>
          ind.instanceId === editingInstanceId
            ? {
                ...ind,
                code: editorCode,
                overlay: nextOverlay,
                name: nextName,
              }
            : ind
        )
      );
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    isEditorOpen,
    editingInstanceId,
    editingActive,
    editorCode,
    editorName,
    editorOverlay,
    editorPreviewResult,
  ]);

  return (
    <div className="flex flex-col w-screen h-screen bg-[#0b0e14] text-[#d1d4dc] overflow-hidden">
      {/* TOP NAVIGATION BAR */}
      <header className="h-12 border-b border-[#2a2e39] bg-[#131722] px-3 flex items-center justify-between gap-2 shrink-0">
        {/* Left: Logo + Symbol + Timeframes + Chart Type + Indicators */}
        <div className="flex items-center gap-2 min-w-0 overflow-x-auto">
          {/* Brand */}
          <div className="flex items-center gap-1.5 pr-2 border-r border-[#2a2e39] shrink-0">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#2962ff] to-[#089981] flex items-center justify-center">
              <Activity className="w-4 h-4 text-white" />
            </div>
            <span className="text-xs font-extrabold tracking-tight text-white hidden sm:inline">
              Open<span className="text-[#38bdf8]">TradingView</span>
            </span>
          </div>

          {/* Symbol Selector Button */}
          <button
            onClick={() => setIsSearchModalOpen(true)}
            className="flex items-center gap-1.5 bg-[#1e222d] hover:bg-[#2a2e39] border border-[#2a2e39] rounded-md px-2.5 py-1 text-xs font-bold text-white transition-colors shrink-0"
          >
            <Search className="w-3.5 h-3.5 text-[#787b86]" />
            <span>{activeSymbol.displaySymbol}</span>
            <span className="text-[10px] font-normal text-[#787b86] hidden md:inline">
              • {t.symbolCategories[activeSymbol.category]}
            </span>
          </button>

          {/* Timeframes */}
          <div className="flex items-center bg-[#0b0e14] border border-[#2a2e39] rounded-md p-0.5 shrink-0">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                  timeframe === tf
                    ? 'bg-[#2962ff] text-white'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                {t.timeframes[tf]}
              </button>
            ))}
          </div>

          {/* Chart Type */}
          <div className="flex items-center bg-[#0b0e14] border border-[#2a2e39] rounded-md p-0.5 shrink-0">
            <button
              onClick={() => setChartType('candlestick')}
              title={t.header.candlestickTitle}
              className={`p-1 rounded ${
                chartType === 'candlestick'
                  ? 'bg-[#1e222d] text-[#38bdf8]'
                  : 'text-[#787b86] hover:text-white'
              }`}
            >
              <CandlestickChart className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setChartType('line')}
              title={t.header.lineTitle}
              className={`p-1 rounded ${
                chartType === 'line'
                  ? 'bg-[#1e222d] text-[#38bdf8]'
                  : 'text-[#787b86] hover:text-white'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setChartType('area')}
              title={t.header.areaTitle}
              className={`p-1 rounded ${
                chartType === 'area'
                  ? 'bg-[#1e222d] text-[#38bdf8]'
                  : 'text-[#787b86] hover:text-white'
              }`}
            >
              <AreaChart className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Unlimited Indicators Button */}
          <button
            onClick={() => setIsIndicatorModalOpen(true)}
            className="flex items-center gap-1.5 bg-[#1e222d] hover:bg-[#2962ff]/25 border border-[#2a2e39] hover:border-[#2962ff] text-xs font-medium text-white px-2.5 py-1 rounded-md transition-colors shrink-0"
          >
            <Layers className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>{t.header.indicators}</span>
            <span className="text-[10px] font-mono bg-[#2962ff] text-white px-1.5 py-0.2 rounded-full">
              {activeIndicators.length} / ∞
            </span>
          </button>

          {activeIndicators.length > 2 && (
            <button
              onClick={() => setActiveIndicators(getDefaultActiveIndicators())}
              title={t.header.resetIndicatorsTitle}
              className="flex items-center gap-1 bg-[#1e222d] hover:bg-[#2a2e39] border border-[#2a2e39] text-[11px] text-[#94a3b8] hover:text-white px-2 py-1 rounded-md transition-colors shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden xl:inline">{t.header.reset}</span>
            </button>
          )}

          {/* Code Studio Toggle */}
          <button
            onClick={() => (isEditorOpen ? setIsEditorOpen(false) : openEditorForNew())}
            className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors shrink-0 ${
              isEditorOpen
                ? 'bg-[#2962ff] border-[#2962ff] text-white'
                : 'bg-[#1e222d] hover:bg-[#2a2e39] border-[#2a2e39] text-[#38bdf8]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{t.header.writeIndicator}</span>
          </button>
        </div>

        {/* Right: Live Price + Language Selector + Feed Status + Watchlist Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          {currentQuote && (
            <div className="hidden lg:flex items-center gap-2 font-mono text-xs bg-[#0b0e14] border border-[#2a2e39] rounded-md px-2.5 py-1">
              <span className="text-white font-bold">{formatHeaderPrice(currentQuote.price, locale)}</span>
              <span
                className={
                  currentQuote.changePercent >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
                }
              >
                {currentQuote.changePercent >= 0 ? '+' : ''}
                {currentQuote.changePercent.toFixed(2)}%
              </span>
            </div>
          )}

          {/* Language Switcher (TR / EN / DE) */}
          <div
            title={t.languageTooltip}
            className="flex items-center gap-0.5 bg-[#0b0e14] border border-[#2a2e39] rounded-md p-0.5 shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-[#787b86] ml-1 mr-0.5 hidden sm:inline" />
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => setLang(l.code)}
                title={l.nativeName}
                aria-label={l.nativeName}
                className={`px-1.5 py-0.5 text-[10.5px] font-semibold rounded transition-colors ${
                  lang === l.code
                    ? 'bg-[#2962ff] text-white'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          {/* Live Status Pill */}
          <div
            className={`flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-md border ${
              streamStatus === 'live'
                ? 'bg-[#089981]/15 border-[#089981]/40 text-[#34d399]'
                : streamStatus === 'polling'
                ? 'bg-[#2962ff]/15 border-[#2962ff]/40 text-[#60a5fa]'
                : streamStatus === 'error'
                ? 'bg-[#f23645]/15 border-[#f23645]/40 text-[#f23645]'
                : 'bg-[#1e222d] border-[#2a2e39] text-[#94a3b8]'
            }`}
          >
            {streamStatus === 'live' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-[#089981] animate-pulse" />
                <Wifi className="w-3 h-3" />
                <span className="hidden md:inline">{t.header.liveWs}</span>
              </>
            ) : streamStatus === 'polling' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-[#38bdf8] animate-pulse" />
                <RefreshCw className="w-3 h-3" />
                <span className="hidden md:inline">{t.header.livePolling}</span>
              </>
            ) : streamStatus === 'error' ? (
              <>
                <WifiOff className="w-3 h-3" />
                <span className="hidden md:inline">{t.header.connectionError}</span>
              </>
            ) : (
              <span>{t.header.connecting}</span>
            )}
          </div>

          <button
            onClick={() => setIsWatchlistOpen((v) => !v)}
            title={t.header.toggleWatchlistTitle}
            className="p-1.5 rounded-md bg-[#1e222d] hover:bg-[#2a2e39] border border-[#2a2e39] text-[#d1d4dc]"
          >
            {isWatchlistOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE AREA */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Drawing Toolbar */}
        <div className="w-11 border-r border-[#2a2e39] bg-[#131722] flex flex-col items-center py-2.5 gap-2 shrink-0">
          <button
            onClick={() => setDrawingTool('cursor')}
            title={t.toolbar.cursorTitle}
            className={`p-2 rounded-md transition-colors ${
              drawingTool === 'cursor'
                ? 'bg-[#2962ff] text-white'
                : 'text-[#787b86] hover:text-white hover:bg-[#1e222d]'
            }`}
          >
            <Crosshair className="w-4 h-4" />
          </button>

          <button
            onClick={() => setDrawingTool(drawingTool === 'hline' ? 'cursor' : 'hline')}
            title={t.toolbar.hlineTitle}
            className={`p-2 rounded-md transition-colors ${
              drawingTool === 'hline'
                ? 'bg-[#2962ff] text-white'
                : 'text-[#787b86] hover:text-white hover:bg-[#1e222d]'
            }`}
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            onClick={() => setDrawingTool(drawingTool === 'measure' ? 'cursor' : 'measure')}
            title={t.toolbar.measureTitle}
            className={`p-2 rounded-md transition-colors ${
              drawingTool === 'measure'
                ? 'bg-[#2962ff] text-white'
                : 'text-[#787b86] hover:text-white hover:bg-[#1e222d]'
            }`}
          >
            <Ruler className="w-4 h-4" />
          </button>

          <div className="w-6 border-t border-[#2a2e39] my-1" />

          <button
            onClick={() =>
              setDrawingsBySymbol((prev) => ({
                ...prev,
                [activeSymbol.symbol]: [],
              }))
            }
            title={t.toolbar.clearDrawingsTitle}
            className="p-2 rounded-md text-[#787b86] hover:text-[#f23645] hover:bg-[#1e222d] transition-colors"
          >
            <Eraser className="w-4 h-4" />
          </button>

          <div className="mt-auto">
            <button
              onClick={() => (isEditorOpen ? setIsEditorOpen(false) : openEditorForNew())}
              title={t.toolbar.codeEditorTitle}
              className={`p-2 rounded-md transition-colors ${
                isEditorOpen
                  ? 'bg-[#2962ff]/20 text-[#38bdf8]'
                  : 'text-[#787b86] hover:text-[#38bdf8] hover:bg-[#1e222d]'
              }`}
            >
              <Code2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Column: Charts + Optional Bottom Code Studio */}
        <div className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden">
          <div className="relative flex-1 min-h-0">
            {loadingChart && candles.length === 0 && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0b0e14]/80">
                <RefreshCw className="w-7 h-7 text-[#2962ff] animate-spin mb-2" />
                <span className="text-xs text-[#94a3b8]">
                  {t.chart.loadingRealtime(activeSymbol.displaySymbol)}
                </span>
              </div>
            )}

            {chartError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0b0e14]/90 p-6 text-center">
                <WifiOff className="w-8 h-8 text-[#f23645] mb-2" />
                <p className="text-sm font-semibold text-white mb-1">{t.chart.dataFetchFailed}</p>
                <p className="text-xs text-[#94a3b8] max-w-md mb-4">{chartError}</p>
                <button
                  onClick={() => setActiveSymbol({ ...activeSymbol })}
                  className="bg-[#2962ff] hover:bg-[#1e53e5] text-white text-xs font-medium px-4 py-1.5 rounded-md"
                >
                  {t.chart.retry}
                </button>
              </div>
            )}

            <TradingChart
              symbol={activeSymbol}
              timeframe={timeframe}
              chartType={chartType}
              candles={candles}
              activeIndicators={enrichedIndicators}
              indicatorResults={indicatorResults}
              drawingTool={drawingTool}
              horizontalDrawings={currentDrawings}
              onAddHorizontalDrawing={(price) => {
                setDrawingsBySymbol((prev) => {
                  const list = prev[activeSymbol.symbol] || [];
                  return {
                    ...prev,
                    [activeSymbol.symbol]: [
                      ...list,
                      {
                        id: `draw-${Date.now()}`,
                        price,
                        color: '#38bdf8',
                        title: t.chart.drawingLevelTitle(list.length + 1),
                      },
                    ],
                  };
                });
              }}
              onRemoveHorizontalDrawing={(id) => {
                setDrawingsBySymbol((prev) => ({
                  ...prev,
                  [activeSymbol.symbol]: (prev[activeSymbol.symbol] || []).filter(
                    (d) => d.id !== id
                  ),
                }));
              }}
              onToggleIndicatorVisible={handleToggleVisible}
              onRemoveIndicator={handleRemoveIndicator}
              onOpenIndicatorSettings={(ind) => setSettingsTargetId(ind.instanceId)}
              onEditIndicatorCode={openEditorForInstance}
              onResizePane={handleResizePane}
              onReorderIndicator={handleReorderIndicator}
              onToolComplete={() => setDrawingTool('cursor')}
            />
          </div>

          {/* Bottom Pine/JS Indicator Studio */}
          <CodeEditorPanel
            isOpen={isEditorOpen}
            height={editorHeight}
            onResizeHeight={setEditorHeight}
            onClose={() => setIsEditorOpen(false)}
            editingInstanceId={editingInstanceId}
            name={editorName}
            overlay={editorOverlay}
            code={editorCode}
            onChangeName={setEditorName}
            onChangeOverlay={setEditorOverlay}
            onChangeCode={setEditorCode}
            onApplyToChart={handleApplyEditorToChart}
            onAddAsNewInstance={handleAddEditorAsNew}
            onSaveToLibrary={handleSaveToLibrary}
            activeResult={editorPreviewResult}
            statusBanner={editorBanner}
          />
        </div>

        {/* Right Watchlist Sidebar */}
        <WatchlistSidebar
          isOpen={isWatchlistOpen}
          symbols={watchlist}
          activeSymbol={activeSymbol}
          quotes={quotes}
          onSelectSymbol={(sym) => handleSelectSymbol(sym, true)}
          onRemoveSymbol={(code) =>
            setWatchlist((prev) => prev.filter((s) => s.symbol !== code))
          }
          onAddSymbolsBatch={handleAddSymbolsBatch}
          onOpenSearchModal={() => setIsSearchModalOpen(true)}
        />
      </div>

      {/* Bottom Quick Footer Bar */}
      <footer className="h-7 border-t border-[#2a2e39] bg-[#131722] px-3 flex items-center justify-between text-[11px] text-[#787b86] shrink-0">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-[#94a3b8]">
            <ChevronRight className="w-3 h-3 text-[#38bdf8]" />
            {t.footer.activeIndicators} <strong className="text-white">{activeIndicators.length}</strong> {t.footer.unlimited}
          </span>
          <span className="hidden sm:inline">•</span>
          <button
            onClick={() => (isEditorOpen ? setIsEditorOpen(false) : openEditorForNew())}
            className="hidden sm:inline text-[#38bdf8] hover:underline"
          >
            {isEditorOpen ? t.footer.hideStudio : t.footer.openStudio}
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:inline">
            {t.footer.dataSources}
          </span>
          <span className="font-mono text-[#94a3b8]">{t.footer.barsCount(candles.length)}</span>
        </div>
      </footer>

      {/* Modals */}
      <IndicatorModal
        isOpen={isIndicatorModalOpen}
        onClose={() => setIsIndicatorModalOpen(false)}
        builtinIndicators={BUILTIN_INDICATORS}
        customIndicators={customIndicators}
        activeCount={activeIndicators.length}
        onAddIndicator={handleAddIndicator}
        onEditDefinitionInStudio={openEditorForDefinition}
        onDeleteCustomIndicator={(id) =>
          setCustomIndicators((prev) => prev.filter((c) => c.id !== id))
        }
        onCreateNewInStudio={openEditorForNew}
      />

      <IndicatorSettingsModal
        indicator={settingsTarget}
        onClose={() => setSettingsTargetId(null)}
        onUpdate={handleUpdateIndicator}
        onEditCode={openEditorForInstance}
      />

      <SymbolSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        presetSymbols={MARKET_CATALOG}
        watchlistSymbols={watchlist}
        onSelectSymbol={handleSelectSymbol}
        onAddSymbolsBatch={handleAddSymbolsBatch}
      />
    </div>
  );
}

export default App;
