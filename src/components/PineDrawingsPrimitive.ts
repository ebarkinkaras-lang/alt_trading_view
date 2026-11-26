import type {
  IChartApi,
  ISeriesApi,
  ISeriesPrimitive,
  ISeriesPrimitivePaneRenderer,
  ISeriesPrimitivePaneView,
  Logical,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import type { PineLabelOutput, PineLineFillOutput, PineLineOutput } from '../types/market';

interface ResolvedSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  raw: PineLineOutput;
}

type RenderTarget = Parameters<ISeriesPrimitivePaneRenderer['draw']>[0];

class PineDrawingsRenderer implements ISeriesPrimitivePaneRenderer {
  constructor(private readonly getDrawable: () => PineDrawingsState) {}

  drawBackground(target: RenderTarget) {
    const state = this.getDrawable();
    if (state.linefills.length === 0 || state.resolvedLinesMap.size === 0) return;

    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, mediaSize.width, mediaSize.height);
      ctx.clip();

      for (const lf of state.linefills) {
        const s1 = state.resolvedLinesMap.get(lf.line1Id);
        const s2 = state.resolvedLinesMap.get(lf.line2Id);
        if (!s1 || !s2) continue;

        ctx.beginPath();
        ctx.moveTo(s1.x1, s1.y1);
        ctx.lineTo(s1.x2, s1.y2);
        ctx.lineTo(s2.x2, s2.y2);
        ctx.lineTo(s2.x1, s2.y1);
        ctx.closePath();
        ctx.fillStyle = lf.color;
        ctx.fill();
      }

      ctx.restore();
    });
  }

  draw(target: RenderTarget) {
    const state = this.getDrawable();
    if (state.segments.length === 0 && state.resolvedLabels.length === 0) return;

    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, mediaSize.width, mediaSize.height);
      ctx.clip();

      // 1. Lines strictly bounded by [x1, x2] unless extend is explicitly set
      for (const seg of state.segments) {
        const { raw } = seg;
        ctx.beginPath();
        if (raw.style === 1) {
          ctx.setLineDash([2, 3]);
        } else if (raw.style === 2) {
          ctx.setLineDash([6, 4]);
        } else if (raw.style === 3) {
          ctx.setLineDash([10, 5]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.strokeStyle = raw.color;
        ctx.lineWidth = raw.width;
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 2. Labels anchored at exact (x, y)
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      for (const item of state.resolvedLabels) {
        const { x, y, raw } = item;
        if (x < -120 || x > mediaSize.width + 120 || y < -30 || y > mediaSize.height + 30) {
          continue;
        }
        const style = raw.style || '';
        const isPlainText = style === 'style_none' || style === 'none';

        if (isPlainText) {
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.fillStyle = raw.textColor || '#d1d4dc';
          ctx.fillText(raw.text, x + 2, y);
        } else {
          const padX = 6;
          const boxH = 17;
          const tw = ctx.measureText(raw.text).width;
          const boxW = tw + padX * 2;
          let bx = x + 2;
          let by = y - boxH / 2;

          if (style.includes('right')) {
            bx = x - boxW - 2;
          } else if (style.includes('center')) {
            bx = x - boxW / 2;
          } else if (style.includes('label_up')) {
            bx = x - boxW / 2;
            by = y + 4;
          } else if (style.includes('label_down')) {
            bx = x - boxW / 2;
            by = y - boxH - 4;
          }

          ctx.fillStyle = raw.color || '#2962ff';
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(bx, by, boxW, boxH, 3.5);
          } else {
            ctx.rect(bx, by, boxW, boxH);
          }
          ctx.fill();

          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.fillStyle = raw.textColor || '#ffffff';
          ctx.fillText(raw.text, bx + padX, by + boxH / 2 + 0.5);
        }
      }

      ctx.restore();
    });
  }
}

interface PineDrawingsState {
  segments: ResolvedSegment[];
  resolvedLinesMap: Map<string, ResolvedSegment>;
  resolvedLabels: Array<{ x: number; y: number; raw: PineLabelOutput }>;
  linefills: PineLineFillOutput[];
}

class PineDrawingsPaneView implements ISeriesPrimitivePaneView {
  constructor(private readonly primitive: PineDrawingsPrimitive) {}

  zOrder(): 'normal' {
    return 'normal';
  }

  renderer(): ISeriesPrimitivePaneRenderer | null {
    return this.primitive.getRenderer();
  }
}

export class PineDrawingsPrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApi | null = null;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdate: (() => void) | null = null;

  private lines: PineLineOutput[] = [];
  private labels: PineLabelOutput[] = [];
  private linefills: PineLineFillOutput[] = [];
  private totalBars = 0;

  private state: PineDrawingsState = {
    segments: [],
    resolvedLinesMap: new Map(),
    resolvedLabels: [],
    linefills: [],
  };

  private readonly paneView: PineDrawingsPaneView;
  private readonly rendererInstance: PineDrawingsRenderer;

  constructor() {
    this.paneView = new PineDrawingsPaneView(this);
    this.rendererInstance = new PineDrawingsRenderer(() => this.state);
  }

  attached(param: SeriesAttachedParameter<Time>) {
    this.chart = param.chart as IChartApi;
    this.series = param.series;
    this.requestUpdate = param.requestUpdate;
    this.updateAllViews();
  }

  detached() {
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
  }

  setData(
    lines: PineLineOutput[],
    labels: PineLabelOutput[],
    linefills: PineLineFillOutput[],
    totalBars: number
  ) {
    this.lines = lines;
    this.labels = labels;
    this.linefills = linefills;
    this.totalBars = totalBars;
    this.updateAllViews();
    this.requestUpdate?.();
  }

  getRenderer(): ISeriesPrimitivePaneRenderer {
    return this.rendererInstance;
  }

  paneViews(): readonly ISeriesPrimitivePaneView[] {
    return [this.paneView];
  }

  updateAllViews() {
    const segments: ResolvedSegment[] = [];
    const resolvedLinesMap = new Map<string, ResolvedSegment>();
    const resolvedLabels: Array<{ x: number; y: number; raw: PineLabelOutput }> = [];

    if (!this.chart || !this.series || (this.lines.length === 0 && this.labels.length === 0)) {
      this.state = { segments, resolvedLinesMap, resolvedLabels, linefills: [] };
      return;
    }

    const timeScale = this.chart.timeScale();
    const series = this.series;
    const mediaW = this.chart.paneSize().width || 1200;

    // Anchor bar spacing in case logicalToCoordinate returns null for far-future coordinates
    const lastIdx = Math.max(1, this.totalBars - 1);
    const anchorA = timeScale.logicalToCoordinate((lastIdx - 1) as Logical);
    const anchorB = timeScale.logicalToCoordinate(lastIdx as Logical);
    const barSpacing =
      anchorA !== null && anchorB !== null && anchorB > anchorA ? anchorB - anchorA : null;

    const resolveX = (logicalX: number): number | null => {
      const c = timeScale.logicalToCoordinate(logicalX as Logical);
      if (c !== null && Number.isFinite(c)) return c;
      if (anchorB !== null && barSpacing !== null) {
        return anchorB + (logicalX - lastIdx) * barSpacing;
      }
      return null;
    };

    for (const ln of this.lines) {
      const rx1 = resolveX(ln.x1);
      const rx2 = resolveX(ln.x2);
      const ry1 = series.priceToCoordinate(ln.y1);
      const ry2 = series.priceToCoordinate(ln.y2);
      if (rx1 === null || rx2 === null || ry1 === null || ry2 === null) continue;

      let x1: number = rx1;
      let y1: number = ry1;
      let x2: number = rx2;
      let y2: number = ry2;

      const ext = ln.extend || 'none';
      if (ext !== 'none' && Math.abs(rx2 - rx1) > 1e-6) {
        const slope = (ry2 - ry1) / (rx2 - rx1);
        if (ext === 'right' || ext === 'both') {
          const targetX = mediaW;
          if (targetX > x2) {
            y2 = ry1 + slope * (targetX - rx1);
            x2 = targetX;
          }
        }
        if (ext === 'left' || ext === 'both') {
          const targetX = 0;
          if (targetX < x1) {
            y1 = ry1 + slope * (targetX - rx1);
            x1 = targetX;
          }
        }
      }

      const seg: ResolvedSegment = { x1, y1, x2, y2, raw: ln };
      segments.push(seg);
      resolvedLinesMap.set(ln.id, seg);
    }

    for (const lb of this.labels) {
      const lx = resolveX(lb.x);
      const ly = series.priceToCoordinate(lb.y);
      if (lx === null || ly === null) continue;
      resolvedLabels.push({ x: lx, y: ly, raw: lb });
    }

    this.state = {
      segments,
      resolvedLinesMap,
      resolvedLabels,
      linefills: this.linefills,
    };
  }
}
