import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type LogicalRange,
  type SeriesMarker,
  type Time,
} from 'lightweight-charts';
import {
  Code2,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Trash2,
  ChevronUp,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';
import type {
  ActiveIndicator,
  Candle,
  ChartType,
  HorizontalDrawing,
  IndicatorResult,
  PineLabelOutput,
  PineLineFillOutput,
  PineLineOutput,
  PlotSeriesOutput,
  SymbolInfo,
  TableCellOutput,
  TableOutput,
  Timeframe,
} from '../types/market';
import { PineDrawingsPrimitive } from './PineDrawingsPrimitive';
import { useI18n } from '../i18n/LanguageContext';

export type DrawingTool = 'cursor' | 'hline' | 'measure';

interface TradingChartProps {
  symbol: SymbolInfo;
  timeframe: Timeframe;
  chartType: ChartType;
  candles: Candle[];
  activeIndicators: ActiveIndicator[];
  indicatorResults: Record<string, IndicatorResult>;
  drawingTool: DrawingTool;
  horizontalDrawings: HorizontalDrawing[];
  onAddHorizontalDrawing: (price: number) => void;
  onRemoveHorizontalDrawing: (id: string) => void;
  onToggleIndicatorVisible: (instanceId: string) => void;
  onRemoveIndicator: (instanceId: string) => void;
  onOpenIndicatorSettings: (indicator: ActiveIndicator) => void;
  onEditIndicatorCode: (indicator: ActiveIndicator) => void;
  onResizePane: (instanceId: string, height: number) => void;
  onReorderIndicator: (instanceId: string, dir: 'up' | 'down') => void;
  onToolComplete: () => void;
}

function formatPrice(val: number, locale = 'tr-TR'): string {
  if (!Number.isFinite(val)) return '-';
  if (Math.abs(val) >= 1000) return val.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (Math.abs(val) >= 1) return val.toFixed(2);
  if (Math.abs(val) >= 0.01) return val.toFixed(4);
  return val.toFixed(6);
}

function formatVolume(val: number): string {
  if (!Number.isFinite(val)) return '-';
  if (val >= 1e9) return (val / 1e9).toFixed(2) + 'B';
  if (val >= 1e6) return (val / 1e6).toFixed(2) + 'M';
  if (val >= 1e3) return (val / 1e3).toFixed(1) + 'K';
  return val.toFixed(0);
}

function toLineStyle(style: 0 | 1 | 2 | 3): LineStyle {
  switch (style) {
    case 1:
      return LineStyle.Dotted;
    case 2:
      return LineStyle.Dashed;
    case 3:
      return LineStyle.LargeDashed;
    default:
      return LineStyle.Solid;
  }
}

function upsertPlotSeries(
  chart: IChartApi,
  seriesMap: Map<string, ISeriesApi<'Line' | 'Area' | 'Histogram'>>,
  key: string,
  p: PlotSeriesOutput,
  candles: Candle[],
  lastValueVisible: boolean
): ISeriesApi<'Line' | 'Area' | 'Histogram'> {
  let existing = seriesMap.get(key);
  if (p.kind === 'histogram') {
    if (!existing) {
      existing = chart.addHistogramSeries({
        priceScaleId: 'right',
        lastValueVisible,
        priceLineVisible: false,
      });
      seriesMap.set(key, existing);
    } else {
      (existing as ISeriesApi<'Histogram'>).applyOptions({ lastValueVisible });
    }
    const data = [];
    for (let i = 0; i < candles.length; i++) {
      const v = p.values[i];
      if (v !== null && Number.isFinite(v)) {
        const barColor = p.colors?.[i];
        data.push({
          time: candles[i].time as Time,
          value: v,
          color: barColor || (v >= 0 ? p.upColor || '#089981' : p.downColor || '#f23645'),
        });
      }
    }
    (existing as ISeriesApi<'Histogram'>).setData(data);
    return existing;
  }

  if (p.kind === 'area') {
    if (!existing) {
      existing = chart.addAreaSeries({
        lineColor: p.color,
        topColor: `${p.color}38`,
        bottomColor: `${p.color}04`,
        lineWidth: p.lineWidth,
        priceLineVisible: false,
        lastValueVisible,
      });
      seriesMap.set(key, existing);
    } else {
      (existing as ISeriesApi<'Area'>).applyOptions({
        lineColor: p.color,
        topColor: `${p.color}38`,
        bottomColor: `${p.color}04`,
        lineWidth: p.lineWidth,
        lastValueVisible,
      });
    }
    const data = [];
    for (let i = 0; i < candles.length; i++) {
      const v = p.values[i];
      if (v !== null && Number.isFinite(v)) {
        data.push({ time: candles[i].time as Time, value: v });
      }
    }
    (existing as ISeriesApi<'Area'>).setData(data);
    return existing;
  }

  if (!existing) {
    existing = chart.addLineSeries({
      color: p.color,
      lineWidth: p.lineWidth,
      lineStyle: toLineStyle(p.lineStyle),
      priceLineVisible: false,
      lastValueVisible,
    });
    seriesMap.set(key, existing);
  } else {
    (existing as ISeriesApi<'Line'>).applyOptions({
      color: p.color,
      lineWidth: p.lineWidth,
      lineStyle: toLineStyle(p.lineStyle),
      lastValueVisible,
    });
  }
  const data: Array<{ time: Time; value: number; color?: string }> = [];
  for (let i = 0; i < candles.length; i++) {
    const v = p.values[i];
    if (v !== null && Number.isFinite(v)) {
      const barCol = p.colors?.[i];
      if (barCol) {
        data.push({ time: candles[i].time as Time, value: v, color: barCol });
      } else {
        data.push({ time: candles[i].time as Time, value: v });
      }
    }
  }
  (existing as ISeriesApi<'Line'>).setData(data);
  return existing;
}

function getTablePositionClasses(pos: string, compact = false): string {
  switch (pos) {
    case 'top_left':
      return compact ? 'top-8 left-3' : 'top-28 left-3';
    case 'top_center':
      return compact ? 'top-1.5 left-1/2 -translate-x-1/2' : 'top-2.5 left-1/2 -translate-x-1/2';
    case 'middle_left':
      return 'top-1/2 -translate-y-1/2 left-3';
    case 'middle_center':
      return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
    case 'middle_right':
      return compact ? 'top-1/2 -translate-y-1/2 right-16' : 'top-1/2 -translate-y-1/2 right-20';
    case 'bottom_left':
      return compact ? 'bottom-1.5 left-3' : 'bottom-8 left-3';
    case 'bottom_center':
      return compact ? 'bottom-1.5 left-1/2 -translate-x-1/2' : 'bottom-8 left-1/2 -translate-x-1/2';
    case 'bottom_right':
      return compact ? 'bottom-1.5 right-16' : 'bottom-8 right-20';
    case 'top_right':
    default:
      return compact ? 'top-1.5 right-16' : 'top-2.5 right-20';
  }
}

function tableTextSizeClass(sz?: TableCellOutput['textSize'], compact = false): string {
  if (compact) {
    switch (sz) {
      case 'large':
      case 'huge':
        return 'text-[10.5px] px-2 py-[2px]';
      default:
        return 'text-[9px] px-1.5 py-[1px]';
    }
  }
  switch (sz) {
    case 'tiny':
      return 'text-[9.5px] px-1.5 py-[1.5px]';
    case 'small':
      return 'text-[10.5px] px-2 py-[2px]';
    case 'large':
      return 'text-xs px-2.5 py-1';
    case 'huge':
      return 'text-sm px-3 py-1.5';
    default:
      return 'text-[10.5px] px-2 py-[2px]';
  }
}

const PineTableHUD: React.FC<{ tables: TableOutput[]; compact?: boolean }> = ({
  tables,
  compact = false,
}) => {
  const nonEmpty = tables.filter((tbl) => tbl.cells.length > 0);
  if (nonEmpty.length === 0) return null;
  const grouped = new Map<string, TableOutput[]>();
  for (const t of nonEmpty) {
    const pos = t.position || 'top_right';
    const arr = grouped.get(pos) || [];
    arr.push(t);
    grouped.set(pos, arr);
  }

  return (
    <>
      {Array.from(grouped.entries()).map(([pos, list]) => (
        <div
          key={pos}
          className={`absolute z-10 flex flex-col gap-1.5 pointer-events-none ${
            compact ? 'max-h-[calc(100%-10px)]' : 'max-h-[calc(100%-24px)]'
          } overflow-y-auto ${getTablePositionClasses(pos, compact)}`}
        >
          {list.map((tbl, tblIdx) => {
            const cellMap = new Map<string, TableCellOutput>();
            let maxRow = Math.max(0, tbl.rows - 1);
            let maxCol = Math.max(0, tbl.columns - 1);
            for (const c of tbl.cells) {
              cellMap.set(`${c.row}:${c.col}`, c);
              if (c.row > maxRow) maxRow = c.row;
              if (c.col > maxCol) maxCol = c.col;
            }
            const rowIndices = Array.from({ length: maxRow + 1 }, (_, i) => i);
            const colIndices = Array.from({ length: maxCol + 1 }, (_, i) => i);

            return (
              <div
                key={`${tbl.id}-${tblIdx}`}
                style={{
                  backgroundColor: tbl.bgcolor || 'rgba(19, 23, 34, 0.88)',
                  borderColor: tbl.frameColor || tbl.borderColor || 'rgba(42, 46, 57, 0.9)',
                }}
                className="pointer-events-auto rounded-md border backdrop-blur-sm shadow-xl overflow-hidden"
              >
                <table className="border-collapse font-mono leading-tight">
                  <tbody>
                    {rowIndices.map((r) => (
                      <tr key={r} className="border-b border-[#2a2e39]/60 last:border-b-0">
                        {colIndices.map((c) => {
                          const cell = cellMap.get(`${r}:${c}`);
                          return (
                            <td
                              key={c}
                              style={{
                                backgroundColor: cell?.bgcolor,
                                color: cell?.textColor || '#d1d4dc',
                                textAlign: cell?.textHalign || (c > 0 ? 'right' : 'left'),
                              }}
                              className={`border-r border-[#2a2e39]/50 last:border-r-0 font-semibold whitespace-nowrap ${tableTextSizeClass(
                                cell?.textSize,
                                compact
                              )}`}
                            >
                              {cell?.text ?? ''}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
};

interface SubPaneProps {
  indicator: ActiveIndicator;
  result?: IndicatorResult;
  candles: Candle[];
  activeBarIdx: number;
  isLastPane: boolean;
  onRegisterChart: (id: string, chart: IChartApi | null) => void;
  onRangeChange: (sourceId: string, range: LogicalRange | null) => void;
  onCrosshairTime: (time: number | null) => void;
  onToggleVisible: (id: string) => void;
  onOpenSettings: (ind: ActiveIndicator) => void;
  onEditCode: (ind: ActiveIndicator) => void;
  onRemove: (id: string) => void;
  onResize: (id: string, height: number) => void;
  onReorder: (id: string, dir: 'up' | 'down') => void;
}

const SubPaneChart: React.FC<SubPaneProps> = ({
  indicator,
  result,
  candles,
  activeBarIdx,
  isLastPane,
  onRegisterChart,
  onRangeChange,
  onCrosshairTime,
  onToggleVisible,
  onOpenSettings,
  onEditCode,
  onRemove,
  onResize,
  onReorder,
}) => {
  const { locale, t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesMapRef = useRef<Map<string, ISeriesApi<'Line' | 'Area' | 'Histogram'>>>(new Map());
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const priceLineOwnerRef = useRef<ISeriesApi<'Line' | 'Area' | 'Histogram'> | null>(null);
  const anchorSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      localization: {
        locale,
      },
      layout: {
        background: { type: ColorType.Solid, color: '#0b0e14' },
        textColor: '#787b86',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#1a1e29' },
        horzLines: { color: '#1a1e29' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#475569', width: 1, style: LineStyle.Dashed },
        horzLine: { color: '#475569', width: 1, style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderColor: '#2a2e39',
        scaleMargins: { top: 0.14, bottom: 0.14 },
      },
      timeScale: {
        borderColor: '#2a2e39',
        visible: isLastPane,
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: true,
      handleScale: true,
    });

    chartRef.current = chart;
    onRegisterChart(indicator.instanceId, chart);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({ width, height });
        }
      }
    });
    ro.observe(el);

    const unsubRange = (range: LogicalRange | null) => {
      onRangeChange(indicator.instanceId, range);
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(unsubRange);

    chart.subscribeCrosshairMove((param) => {
      if (param.time != null && typeof param.time === 'number') {
        onCrosshairTime(param.time);
      } else if (!param.point) {
        onCrosshairTime(null);
      }
    });

    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(unsubRange);
      ro.disconnect();
      onRegisterChart(indicator.instanceId, null);
      chart.remove();
      chartRef.current = null;
      seriesMapRef.current.clear();
      priceLinesRef.current = [];
      anchorSeriesRef.current = null;
    };
  }, [indicator.instanceId]);

  useEffect(() => {
    chartRef.current?.applyOptions({
      localization: { locale },
      timeScale: {
        visible: isLastPane,
      },
    });
  }, [isLastPane, locale]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    // Remove previous priceLines from previous owner series
    if (priceLineOwnerRef.current) {
      for (const pl of priceLinesRef.current) {
        try {
          priceLineOwnerRef.current.removePriceLine(pl);
        } catch {
          // ignore
        }
      }
    }
    priceLinesRef.current = [];
    priceLineOwnerRef.current = null;

    const desiredKeys = new Set<string>();
    let firstSeries: ISeriesApi<'Line' | 'Area' | 'Histogram'> | null = null;

    if (indicator.visible && result && candles.length > 0) {
      result.plots.forEach((p, idx) => {
        if (p.forceOverlay) return;
        const key = `${p.id || `plot-${idx}`}-${p.kind}`;
        desiredKeys.add(key);
        const s = upsertPlotSeries(chart, seriesMapRef.current, key, p, candles, true);
        if (!firstSeries) firstSeries = s;
      });

      if (!firstSeries && result.hlines.length > 0) {
        const anchorKey = '__anchor-line';
        desiredKeys.add(anchorKey);
        let anchor = anchorSeriesRef.current;
        if (!anchor) {
          anchor = chart.addLineSeries({
            color: 'transparent',
            priceLineVisible: false,
            lastValueVisible: false,
          });
          anchorSeriesRef.current = anchor;
          seriesMapRef.current.set(anchorKey, anchor);
        }
        anchor.setData(candles.map((c) => ({ time: c.time as Time, value: result.hlines[0].value })));
        firstSeries = anchor;
      }

      if (firstSeries) {
        priceLineOwnerRef.current = firstSeries;
        for (const hl of result.hlines) {
          const pl = firstSeries.createPriceLine({
            price: hl.value,
            color: hl.color,
            lineWidth: 1,
            lineStyle: toLineStyle(hl.lineStyle),
            axisLabelVisible: true,
            title: hl.title,
          });
          priceLinesRef.current.push(pl);
        }

        const subMarkers: SeriesMarker<Time>[] = result.markers
          .map((m) => ({
            time: m.time as Time,
            position: m.position,
            color: m.color,
            shape: m.shape,
            text: m.text,
          }))
          .sort((a, b) => Number(a.time) - Number(b.time));
        try {
          firstSeries.setMarkers(subMarkers);
        } catch {
          // ignore if series has no data yet
        }
      }
    }

    // Clear markers on series that aren't the owner, and remove stale series
    for (const [k, s] of seriesMapRef.current.entries()) {
      if (!desiredKeys.has(k)) {
        try {
          chart.removeSeries(s);
        } catch {
          // ignore
        }
        seriesMapRef.current.delete(k);
        if (k === '__anchor-line') anchorSeriesRef.current = null;
      } else if (s !== firstSeries) {
        try {
          s.setMarkers([]);
        } catch {
          // ignore
        }
      }
    }
  }, [indicator.visible, result, candles]);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = indicator.paneHeight;
    const onMove = (me: MouseEvent) => {
      const delta = startY - me.clientY;
      onResize(indicator.instanceId, Math.min(420, Math.max(95, startH + delta)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      className="relative flex flex-col border-t border-[#2a2e39] bg-[#0b0e14]"
      style={{ height: indicator.paneHeight }}
    >
      {/* Top Resize Handle */}
      <div
        onMouseDown={startResize}
        title={t.chart.resizeSubPaneTitle}
        className="h-1 w-full cursor-row-resize hover:bg-[#2962ff]/70 transition-colors z-20"
      />

      {/* SubPane Overlay Header */}
      <div className="absolute top-1.5 left-3 right-16 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 bg-[#131722]/90 border border-[#2a2e39]/80 rounded px-2 py-0.5 pointer-events-auto">
          <span className="text-[11px] font-semibold text-[#d1d4dc]">{indicator.name}</span>
          {result?.error && (
            <span
              title={result.error}
              className="flex items-center gap-1 text-[10px] text-[#f23645] bg-[#f23645]/10 px-1.5 py-0.5 rounded"
            >
              <AlertCircle className="w-3 h-3" /> {t.chart.errorBadge}
            </span>
          )}
          {indicator.visible &&
            result?.plots
              .filter((p) => !p.forceOverlay)
              .map((p) => {
              const val = activeBarIdx >= 0 ? p.values[activeBarIdx] : null;
              return (
                <span key={p.id} className="text-[11px] font-mono flex items-center gap-1">
                  <span className="text-[#787b86]">{p.title}:</span>
                  <span style={{ color: p.kind === 'histogram' ? '#38bdf8' : p.color }}>
                    {val != null && Number.isFinite(val) ? formatPrice(val, locale) : '—'}
                  </span>
                </span>
              );
            })}

          <div className="flex items-center gap-0.5 ml-1 border-l border-[#2a2e39] pl-1.5">
            <button
              onClick={() => onToggleVisible(indicator.instanceId)}
              title={indicator.visible ? t.chart.hide : t.chart.show}
              className="p-0.5 text-[#787b86] hover:text-white rounded"
            >
              {indicator.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => onOpenSettings(indicator)}
              title={t.chart.parametersAndSettings}
              className="p-0.5 text-[#787b86] hover:text-white rounded"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onEditCode(indicator)}
              title={t.chart.editCodeInEditor}
              className="p-0.5 text-[#787b86] hover:text-[#38bdf8] rounded"
            >
              <Code2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onReorder(indicator.instanceId, 'up')}
              title={t.chart.moveUp}
              className="p-0.5 text-[#787b86] hover:text-white rounded"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onReorder(indicator.instanceId, 'down')}
              title={t.chart.moveDown}
              className="p-0.5 text-[#787b86] hover:text-white rounded"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onRemove(indicator.instanceId)}
              title={t.chart.remove}
              className="p-0.5 text-[#787b86] hover:text-[#f23645] rounded"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <PineTableHUD
        tables={indicator.visible && result?.tables ? result.tables : []}
        compact
      />

      <div ref={containerRef} className="flex-1 w-full h-full" />
    </div>
  );
};

export const TradingChart: React.FC<TradingChartProps> = ({
  symbol,
  timeframe,
  chartType,
  candles,
  activeIndicators,
  indicatorResults,
  drawingTool,
  horizontalDrawings,
  onAddHorizontalDrawing,
  onRemoveHorizontalDrawing,
  onToggleIndicatorVisible,
  onRemoveIndicator,
  onOpenIndicatorSettings,
  onEditIndicatorCode,
  onResizePane,
  onReorderIndicator,
  onToolComplete,
}) => {
  const { locale, t } = useI18n();
  const mainContainerRef = useRef<HTMLDivElement | null>(null);
  const mainChartRef = useRef<IChartApi | null>(null);
  const priceSeriesRef = useRef<ISeriesApi<'Candlestick' | 'Line' | 'Area'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const overlaySeriesRef = useRef<Map<string, ISeriesApi<'Line' | 'Area' | 'Histogram'>>>(new Map());
  const drawingLinesRef = useRef<IPriceLine[]>([]);
  const pinePrimitiveRef = useRef<PineDrawingsPrimitive | null>(null);
  const chartRegistryRef = useRef<Map<string, IChartApi>>(new Map());
  const isSyncingRef = useRef(false);
  const lastSymbolTfRef = useRef<string>('');
  const measureAnchorRef = useRef<{ time: number; price: number } | null>(null);

  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [measureBox, setMeasureBox] = useState<{
    fromPrice: number;
    toPrice: number;
    diff: number;
    pct: number;
    bars: number;
  } | null>(null);

  const overlayIndicators = useMemo(
    () => activeIndicators.filter((ind) => ind.overlay),
    [activeIndicators]
  );
  const subPaneIndicators = useMemo(
    () => activeIndicators.filter((ind) => !ind.overlay),
    [activeIndicators]
  );

  // Refs for click handler
  const drawingToolRef = useRef(drawingTool);
  drawingToolRef.current = drawingTool;
  const candlesRef = useRef(candles);
  candlesRef.current = candles;

  const handleRegisterChart = (id: string, chart: IChartApi | null) => {
    if (chart) {
      chartRegistryRef.current.set(id, chart);
      const mainRange = mainChartRef.current?.timeScale().getVisibleLogicalRange();
      if (mainRange) {
        try {
          chart.timeScale().setVisibleLogicalRange(mainRange);
        } catch {
          // ignore
        }
      }
    } else {
      chartRegistryRef.current.delete(id);
    }
  };

  const handleRangeChange = (sourceId: string, range: LogicalRange | null) => {
    if (!range || isSyncingRef.current) return;
    isSyncingRef.current = true;
    try {
      for (const [id, chart] of chartRegistryRef.current.entries()) {
        if (id !== sourceId) {
          chart.timeScale().setVisibleLogicalRange(range);
        }
      }
    } catch {
      // ignore range errors during transitions
    } finally {
      isSyncingRef.current = false;
    }
  };

  // Initialize main price chart
  useEffect(() => {
    const el = mainContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      localization: {
        locale,
      },
      layout: {
        background: { type: ColorType.Solid, color: '#0b0e14' },
        textColor: '#787b86',
        fontSize: 12,
      },
      grid: {
        vertLines: { color: '#1a1e29' },
        horzLines: { color: '#1a1e29' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#475569', width: 1, style: LineStyle.Dashed },
        horzLine: { color: '#475569', width: 1, style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderColor: '#2a2e39',
        scaleMargins: { top: 0.08, bottom: 0.2 },
      },
      timeScale: {
        borderColor: '#2a2e39',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 24,
      },
      handleScroll: true,
      handleScale: true,
    });

    mainChartRef.current = chart;
    chartRegistryRef.current.set('__main', chart);

    const volSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    });
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.84, bottom: 0 },
    });
    volumeSeriesRef.current = volSeries;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({ width, height });
        }
      }
    });
    ro.observe(el);

    const onRange = (range: LogicalRange | null) => {
      handleRangeChange('__main', range);
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(onRange);

    chart.subscribeCrosshairMove((param) => {
      const next = param.time != null && typeof param.time === 'number' ? param.time : !param.point ? null : undefined;
      if (next !== undefined) {
        setHoverTime((prev) => (prev === next ? prev : next));
      }
    });

    chart.subscribeClick((param) => {
      const tool = drawingToolRef.current;
      if (tool === 'cursor' || !param.point || !priceSeriesRef.current) return;
      const price = priceSeriesRef.current.coordinateToPrice(param.point.y);
      if (price == null || !Number.isFinite(price)) return;

      if (tool === 'hline') {
        onAddHorizontalDrawing(price);
        onToolComplete();
      } else if (tool === 'measure') {
        const t = typeof param.time === 'number' ? param.time : candlesRef.current[candlesRef.current.length - 1]?.time || 0;
        if (!measureAnchorRef.current) {
          measureAnchorRef.current = { time: t, price };
          setMeasureBox({ fromPrice: price, toPrice: price, diff: 0, pct: 0, bars: 0 });
        } else {
          const from = measureAnchorRef.current;
          const diff = price - from.price;
          const pct = from.price !== 0 ? (diff / from.price) * 100 : 0;
          const idx1 = candlesRef.current.findIndex((c) => c.time === from.time);
          const idx2 = candlesRef.current.findIndex((c) => c.time === t);
          const bars = idx1 >= 0 && idx2 >= 0 ? Math.abs(idx2 - idx1) : 0;
          setMeasureBox({ fromPrice: from.price, toPrice: price, diff, pct, bars });
          measureAnchorRef.current = null;
          onToolComplete();
        }
      }
    });

    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chartRegistryRef.current.delete('__main');
      chart.remove();
      mainChartRef.current = null;
      priceSeriesRef.current = null;
      volumeSeriesRef.current = null;
      overlaySeriesRef.current.clear();
    };
  }, []);

  // Show/hide main chart timescale depending on whether sub-panes exist
  useEffect(() => {
    mainChartRef.current?.applyOptions({
      localization: { locale },
      timeScale: {
        visible: subPaneIndicators.length === 0,
      },
    });
  }, [subPaneIndicators.length, locale]);

  // Recreate main price series when chartType changes
  useEffect(() => {
    const chart = mainChartRef.current;
    if (!chart) return;

    if (priceSeriesRef.current) {
      if (pinePrimitiveRef.current) {
        try {
          priceSeriesRef.current.detachPrimitive(pinePrimitiveRef.current);
        } catch {
          // ignore
        }
        pinePrimitiveRef.current = null;
      }
      try {
        chart.removeSeries(priceSeriesRef.current);
      } catch {
        // ignore
      }
      priceSeriesRef.current = null;
    }

    if (chartType === 'candlestick') {
      priceSeriesRef.current = chart.addCandlestickSeries({
        upColor: '#089981',
        downColor: '#f23645',
        borderUpColor: '#089981',
        borderDownColor: '#f23645',
        wickUpColor: '#089981',
        wickDownColor: '#f23645',
      });
    } else if (chartType === 'line') {
      priceSeriesRef.current = chart.addLineSeries({
        color: '#2962ff',
        lineWidth: 2,
      });
    } else {
      priceSeriesRef.current = chart.addAreaSeries({
        lineColor: '#2962ff',
        topColor: 'rgba(41, 98, 255, 0.35)',
        bottomColor: 'rgba(41, 98, 255, 0.02)',
        lineWidth: 2,
      });
    }

    const prim = new PineDrawingsPrimitive();
    priceSeriesRef.current.attachPrimitive(prim);
    pinePrimitiveRef.current = prim;
  }, [chartType]);

  // Update candle + volume data
  useEffect(() => {
    const chart = mainChartRef.current;
    const priceSeries = priceSeriesRef.current;
    const volSeries = volumeSeriesRef.current;
    if (!chart || !priceSeries || !volSeries) return;

    const key = `${symbol.symbol}:${timeframe}`;
    const isNewContext = lastSymbolTfRef.current !== key;
    const prevRange = !isNewContext ? chart.timeScale().getVisibleLogicalRange() : null;

    if (candles.length === 0) {
      priceSeries.setData([]);
      volSeries.setData([]);
      return;
    }

    if (chartType === 'candlestick') {
      (priceSeries as ISeriesApi<'Candlestick'>).setData(
        candles.map((c) => ({
          time: c.time as Time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
    } else {
      (priceSeries as ISeriesApi<'Line' | 'Area'>).setData(
        candles.map((c) => ({
          time: c.time as Time,
          value: c.close,
        }))
      );
    }

    volSeries.setData(
      candles.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(8, 153, 129, 0.35)' : 'rgba(242, 54, 69, 0.35)',
      }))
    );

    if (isNewContext && candles.length > 0) {
      lastSymbolTfRef.current = key;
      const to = candles.length + 18;
      const from = Math.max(0, candles.length - 140);
      chart.timeScale().setVisibleLogicalRange({ from, to });
    } else if (prevRange) {
      chart.timeScale().setVisibleLogicalRange(prevRange);
    }
  }, [candles, chartType, symbol.symbol, timeframe]);

  // Sync horizontal drawings on main price series
  useEffect(() => {
    const priceSeries = priceSeriesRef.current;
    if (!priceSeries) return;
    for (const pl of drawingLinesRef.current) {
      try {
        priceSeries.removePriceLine(pl);
      } catch {
        // ignore
      }
    }
    drawingLinesRef.current = [];
    for (const d of horizontalDrawings) {
      const pl = priceSeries.createPriceLine({
        price: d.price,
        color: d.color,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: d.title,
      });
      drawingLinesRef.current.push(pl);
    }
  }, [horizontalDrawings, chartType, candles.length]);

  const handleCrosshairTime = useCallback((t: number | null) => {
    setHoverTime((prev) => (prev === t ? prev : t));
  }, []);

  // Sync overlay indicator plots & markers on main chart (with series pooling)
  useEffect(() => {
    const chart = mainChartRef.current;
    const priceSeries = priceSeriesRef.current;
    if (!chart || !priceSeries) return;

    const desiredKeys = new Set<string>();
    const allMarkers: SeriesMarker<Time>[] = [];
    const allPineLines: PineLineOutput[] = [];
    const allPineLabels: PineLabelOutput[] = [];
    const allPineLineFills: PineLineFillOutput[] = [];

    if (candles.length > 0) {
      const mainChartRenderTargets = [
        ...overlayIndicators.map((ind) => ({ ind, onlyForced: false })),
        ...subPaneIndicators.map((ind) => ({ ind, onlyForced: true })),
      ];

      for (const { ind, onlyForced } of mainChartRenderTargets) {
        if (!ind.visible) continue;
        const res = indicatorResults[ind.instanceId];
        if (!res) continue;

        res.plots.forEach((p, idx) => {
          if (onlyForced && !p.forceOverlay) return;
          const key = `${ind.instanceId}-${idx}-${p.kind}`;
          desiredKeys.add(key);
          upsertPlotSeries(
            chart,
            overlaySeriesRef.current,
            key,
            p,
            candles,
            p.kind === 'line'
          );
        });

        // Collect bounded Pine line.new(), label.new(), and linefill.new() objects for native canvas primitive
        if (!onlyForced) {
          if (res.lines && res.lines.length > 0) {
            for (const ln of res.lines) {
              allPineLines.push({
                ...ln,
                id: `${ind.instanceId}::${ln.id}`,
              });
            }
          }
          if (res.labels && res.labels.length > 0) {
            for (const lb of res.labels) {
              allPineLabels.push({
                ...lb,
                id: `${ind.instanceId}::${lb.id}`,
              });
            }
          }
          if (res.linefills && res.linefills.length > 0) {
            for (const lf of res.linefills) {
              allPineLineFills.push({
                ...lf,
                id: `${ind.instanceId}::${lf.id}`,
                line1Id: `${ind.instanceId}::${lf.line1Id}`,
                line2Id: `${ind.instanceId}::${lf.line2Id}`,
              });
            }
          }
        }

        if (!onlyForced) {
          for (const m of res.markers) {
            allMarkers.push({
              time: m.time as Time,
              position: m.position,
              color: m.color,
              shape: m.shape,
              text: m.text,
            });
          }
        }
      }
    }

    pinePrimitiveRef.current?.setData(
      allPineLines,
      allPineLabels,
      allPineLineFills,
      candles.length
    );

    for (const [k, s] of overlaySeriesRef.current.entries()) {
      if (!desiredKeys.has(k)) {
        try {
          chart.removeSeries(s);
        } catch {
          // ignore
        }
        overlaySeriesRef.current.delete(k);
      }
    }

    allMarkers.sort((a, b) => Number(a.time) - Number(b.time));
    try {
      priceSeries.setMarkers(allMarkers);
    } catch {
      // ignore if chart has no data yet
    }
  }, [overlayIndicators, subPaneIndicators, indicatorResults, candles, chartType]);

  const timeToIndexMap = useMemo(() => {
    const map = new Map<number, number>();
    for (let i = 0; i < candles.length; i++) {
      map.set(candles[i].time, i);
    }
    return map;
  }, [candles]);

  // Active bar for OHLCV & legend display (O(1) lookup)
  const activeBarIdx = useMemo(() => {
    if (candles.length === 0) return -1;
    if (hoverTime == null) return candles.length - 1;
    const found = timeToIndexMap.get(hoverTime);
    return found !== undefined ? found : candles.length - 1;
  }, [candles.length, hoverTime, timeToIndexMap]);

  const activeCandle = activeBarIdx >= 0 ? candles[activeBarIdx] : null;
  const prevCandle = activeBarIdx > 0 ? candles[activeBarIdx - 1] : null;
  const barChange =
    activeCandle && prevCandle
      ? activeCandle.close - prevCandle.close
      : activeCandle
      ? activeCandle.close - activeCandle.open
      : 0;
  const barChangePct =
    activeCandle && prevCandle && prevCandle.close !== 0
      ? (barChange / prevCandle.close) * 100
      : activeCandle && activeCandle.open !== 0
      ? (barChange / activeCandle.open) * 100
      : 0;
  const isUp = activeCandle ? activeCandle.close >= activeCandle.open : true;

  const visibleTables = useMemo(() => {
    const out: TableOutput[] = [];
    for (const ind of overlayIndicators) {
      if (!ind.visible) continue;
      const res = indicatorResults[ind.instanceId];
      if (res?.tables && res.tables.length > 0) {
        out.push(...res.tables);
      }
    }
    return out;
  }, [overlayIndicators, indicatorResults]);

  return (
    <div className="flex flex-col w-full h-full min-h-0 overflow-hidden bg-[#0b0e14]">
      {/* Main Chart Container */}
      <div className="relative flex-1 min-h-[240px] w-full">
        {/* Top-Left Legend & Overlay Indicators List */}
        <div className="absolute top-2.5 left-3 right-20 z-10 flex flex-col gap-1.5 pointer-events-none">
          {/* Symbol + OHLCV Row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-[#131722]/85 backdrop-blur-sm border border-[#2a2e39]/70 rounded-md px-2.5 py-1 w-fit pointer-events-auto">
            <span className="text-xs font-bold text-white tracking-wide">
              {symbol.displaySymbol}
            </span>
            <span className="text-[11px] text-[#787b86] font-medium">
              {t.timeframes[timeframe]}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1e222d] text-[#94a3b8]">
              {symbol.source === 'binance' ? 'BINANCE' : 'YAHOO'}
            </span>
            {activeCandle && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                <span>
                  <span className="text-[#787b86]">{t.chart.ohlcv.open}:</span>
                  <span className={isUp ? 'text-[#089981]' : 'text-[#f23645]'}>
                    {formatPrice(activeCandle.open, locale)}
                  </span>
                </span>
                <span>
                  <span className="text-[#787b86]">{t.chart.ohlcv.high}:</span>
                  <span className={isUp ? 'text-[#089981]' : 'text-[#f23645]'}>
                    {formatPrice(activeCandle.high, locale)}
                  </span>
                </span>
                <span>
                  <span className="text-[#787b86]">{t.chart.ohlcv.low}:</span>
                  <span className={isUp ? 'text-[#089981]' : 'text-[#f23645]'}>
                    {formatPrice(activeCandle.low, locale)}
                  </span>
                </span>
                <span>
                  <span className="text-[#787b86]">{t.chart.ohlcv.close}:</span>
                  <span className={isUp ? 'text-[#089981]' : 'text-[#f23645]'}>
                    {formatPrice(activeCandle.close, locale)}
                  </span>
                </span>
                <span className={barChange >= 0 ? 'text-[#089981]' : 'text-[#f23645]'}>
                  {barChange >= 0 ? '+' : ''}
                  {formatPrice(barChange, locale)} ({barChangePct >= 0 ? '+' : ''}
                  {barChangePct.toFixed(2)}%)
                </span>
                <span className="text-[#787b86]">
                  {t.chart.ohlcv.volume}: <span className="text-[#d1d4dc]">{formatVolume(activeCandle.volume)}</span>
                </span>
              </div>
            )}
          </div>

          {/* Overlay Indicators Pills */}
          {overlayIndicators.length > 0 && (
            <div className="flex flex-col gap-1 items-start">
              {overlayIndicators.map((ind) => {
                const res = indicatorResults[ind.instanceId];
                return (
                  <div
                    key={ind.instanceId}
                    className="flex flex-wrap items-center gap-1.5 bg-[#131722]/85 backdrop-blur-sm border border-[#2a2e39]/70 rounded px-2 py-0.5 pointer-events-auto"
                  >
                    <span className="text-[11px] font-medium text-[#d1d4dc]">{ind.name}</span>
                    {res?.error && (
                      <span
                        title={res.error}
                        className="flex items-center gap-1 text-[10px] text-[#f23645] bg-[#f23645]/10 px-1 rounded"
                      >
                        <AlertCircle className="w-3 h-3" /> {t.chart.errorBadge}
                      </span>
                    )}
                    {ind.visible &&
                      res?.plots.map((p) => {
                        const val = activeBarIdx >= 0 ? p.values[activeBarIdx] : null;
                        return (
                          <span key={p.id} className="text-[11px] font-mono flex items-center gap-1">
                            <span className="text-[#787b86]">{p.title}:</span>
                            <span style={{ color: p.color }}>
                              {val != null && Number.isFinite(val) ? formatPrice(val, locale) : '—'}
                            </span>
                          </span>
                        );
                      })}
                    <div className="flex items-center gap-0.5 ml-1 border-l border-[#2a2e39] pl-1">
                      <button
                        onClick={() => onToggleIndicatorVisible(ind.instanceId)}
                        title={ind.visible ? t.chart.hide : t.chart.show}
                        className="p-0.5 text-[#787b86] hover:text-white rounded"
                      >
                        {ind.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() => onOpenIndicatorSettings(ind)}
                        title={t.chart.parameters}
                        className="p-0.5 text-[#787b86] hover:text-white rounded"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onEditIndicatorCode(ind)}
                        title={t.chart.editCodeInEditor}
                        className="p-0.5 text-[#787b86] hover:text-[#38bdf8] rounded"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onRemoveIndicator(ind.instanceId)}
                        title={t.chart.remove}
                        className="p-0.5 text-[#787b86] hover:text-[#f23645] rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Horizontal Drawings Badges */}
          {horizontalDrawings.length > 0 && (
            <div className="flex flex-wrap gap-1 pointer-events-auto">
              {horizontalDrawings.map((d) => (
                <span
                  key={d.id}
                  className="inline-flex items-center gap-1 text-[10px] font-mono bg-[#1e222d]/90 border border-[#2a2e39] rounded px-1.5 py-0.5 text-[#d1d4dc]"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.title}: {formatPrice(d.price, locale)}
                  <button
                    onClick={() => onRemoveHorizontalDrawing(d.id)}
                    className="text-[#787b86] hover:text-[#f23645] ml-0.5"
                    title={t.chart.removeLineTitle}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Measure Result Floating Badge */}
        {measureBox && (
          <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 bg-[#1e222d] border border-[#2962ff] rounded-md px-3 py-1.5 text-xs shadow-lg">
            <span className="font-semibold text-[#38bdf8]">{t.chart.ruler}</span>
            <span className="font-mono text-[#d1d4dc]">
              {formatPrice(measureBox.fromPrice, locale)} → {formatPrice(measureBox.toPrice, locale)}
            </span>
            <span
              className={`font-mono font-bold ${
                measureBox.pct >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
              }`}
            >
              {measureBox.pct >= 0 ? '+' : ''}
              {measureBox.pct.toFixed(2)}% ({measureBox.bars} {t.chart.barsUnit})
            </span>
            <button
              onClick={() => setMeasureBox(null)}
              className="text-[#787b86] hover:text-white ml-1"
            >
              ×
            </button>
          </div>
        )}

        {/* Pine Script table.new() HUD overlays */}
        <PineTableHUD tables={visibleTables} />

        {/* Active Drawing Tool Hint */}
        {drawingTool !== 'cursor' && (
          <div className="absolute top-3 right-20 z-20 bg-[#2962ff] text-white text-xs font-medium px-2.5 py-1 rounded shadow">
            {drawingTool === 'hline'
              ? t.chart.hintClickHline
              : measureAnchorRef.current
              ? t.chart.hintClickMeasureEnd
              : t.chart.hintClickMeasureStart}
          </div>
        )}

        <div
          ref={mainContainerRef}
          className={`w-full h-full ${drawingTool !== 'cursor' ? 'cursor-crosshair' : ''}`}
        />
      </div>

      {/* Dynamic Unlimited Sub-Panes */}
      {subPaneIndicators.map((ind, idx) => (
        <SubPaneChart
          key={ind.instanceId}
          indicator={ind}
          result={indicatorResults[ind.instanceId]}
          candles={candles}
          activeBarIdx={activeBarIdx}
          isLastPane={idx === subPaneIndicators.length - 1}
          onRegisterChart={handleRegisterChart}
          onRangeChange={handleRangeChange}
          onCrosshairTime={handleCrosshairTime}
          onToggleVisible={onToggleIndicatorVisible}
          onOpenSettings={onOpenIndicatorSettings}
          onEditCode={onEditIndicatorCode}
          onRemove={onRemoveIndicator}
          onResize={onResizePane}
          onReorder={onReorderIndicator}
        />
      ))}
    </div>
  );
};
