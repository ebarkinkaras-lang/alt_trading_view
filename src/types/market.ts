export type MarketSource = 'binance' | 'yahoo';

export type SymbolCategory = 'Kripto' | 'BIST' | 'ABD Hisseleri' | 'Döviz & Emtia';

export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w';

export type ChartType = 'candlestick' | 'line' | 'area';

export interface Candle {
  time: number; // Unix timestamp in seconds (UTCTimestamp)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SymbolInfo {
  symbol: string;
  displaySymbol: string;
  name: string;
  source: MarketSource;
  category: SymbolCategory;
  currency?: string;
}

export interface TickerQuote {
  symbol: string;
  price: number;
  changePercent: number;
  volume?: number;
  updatedAt: number;
}

export type IndicatorCategory =
  | 'Trend & Hareketli Ortalamalar'
  | 'Osilatörler & Momentum'
  | 'Volatilite & Hacim'
  | 'Strateji & Sinyaller'
  | 'Özel Scriptler';

export interface IndicatorParamDef {
  key: string;
  label: string;
  defaultValue: number;
  min?: number;
  max?: number;
  step?: number;
}

export interface IndicatorDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  category: IndicatorCategory;
  overlay: boolean;
  code: string;
  defaultColor?: string;
  isCustom?: boolean;
  createdAt?: number;
}

export interface ActiveIndicator {
  instanceId: string;
  definitionId: string;
  name: string;
  overlay: boolean;
  visible: boolean;
  code: string;
  params: Record<string, number>;
  paramDefs: IndicatorParamDef[];
  paneHeight: number;
  colorOverride?: string;
}

export interface PlotSeriesOutput {
  id: string;
  kind: 'line' | 'area' | 'histogram';
  title: string;
  color: string;
  colors?: (string | null)[];
  upColor?: string;
  downColor?: string;
  lineWidth: 1 | 2 | 3 | 4;
  lineStyle: 0 | 1 | 2 | 3; // Solid=0, Dotted=1, Dashed=2, LargeDashed=3
  forceOverlay?: boolean;
  values: (number | null)[];
}

export interface TableCellOutput {
  row: number;
  col: number;
  text: string;
  textColor?: string;
  bgcolor?: string;
  textSize?: 'tiny' | 'small' | 'normal' | 'large' | 'huge' | 'auto';
  textHalign?: 'left' | 'center' | 'right';
}

export interface TableOutput {
  id: string;
  position: string;
  columns: number;
  rows: number;
  bgcolor?: string;
  borderColor?: string;
  frameColor?: string;
  cells: TableCellOutput[];
}

export interface PineLineOutput {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: 1 | 2 | 3 | 4;
  style: 0 | 1 | 2 | 3;
  extend?: 'none' | 'left' | 'right' | 'both';
}

export interface PineLineFillOutput {
  id: string;
  line1Id: string;
  line2Id: string;
  color: string;
}

export interface PineLabelOutput {
  id: string;
  x: number;
  y: number;
  text: string;
  color?: string;
  textColor?: string;
  style?: string;
}

export interface BandOutput {
  id: string;
  title: string;
  color: string;
  upper: (number | null)[];
  lower: (number | null)[];
}

export interface HLineOutput {
  id: string;
  value: number;
  title: string;
  color: string;
  lineStyle: 0 | 1 | 2 | 3;
}

export interface MarkerOutput {
  time: number;
  position: 'aboveBar' | 'belowBar' | 'inBar';
  color: string;
  shape: 'arrowUp' | 'arrowDown' | 'circle' | 'square';
  text: string;
}

export interface ScriptDiagnostic {
  line: number;
  column: number;
  endColumn?: number;
  severity: 'error' | 'warning';
  message: string;
  lineText: string;
  token?: string;
}

export interface IndicatorResult {
  instanceId: string;
  language?: 'pine' | 'js';
  engine?: 'pine-vm' | 'js-dsl';
  pineVersion?: 6 | 5 | 4;
  detectedTitle?: string;
  detectedOverlay?: boolean;
  plots: PlotSeriesOutput[];
  bands: BandOutput[];
  hlines: HLineOutput[];
  markers: MarkerOutput[];
  tables?: TableOutput[];
  lines?: PineLineOutput[];
  labels?: PineLabelOutput[];
  linefills?: PineLineFillOutput[];
  discoveredParams: IndicatorParamDef[];
  logs: string[];
  error: string | null;
  diagnostics: ScriptDiagnostic[];
  executionTimeMs: number;
}

export interface HorizontalDrawing {
  id: string;
  price: number;
  color: string;
  title: string;
}

export type StreamStatus = 'connecting' | 'live' | 'polling' | 'error' | 'offline';
