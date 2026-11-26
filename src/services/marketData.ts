import type { Candle, MarketSource, SymbolCategory, SymbolInfo, TickerQuote, Timeframe } from '../types/market';
import { filterMarketCatalog, MARKET_CATALOG } from '../data/marketCatalog';

const BINANCE_INTERVAL_MAP: Record<Timeframe, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1h': '1h',
  '4h': '4h',
  '1d': '1d',
  '1w': '1w',
};

const YAHOO_RANGE_MAP: Record<Timeframe, { interval: string; range: string; aggregateHours?: number }> = {
  '1m': { interval: '1m', range: '5d' },
  '5m': { interval: '5m', range: '1mo' },
  '15m': { interval: '15m', range: '1mo' },
  '1h': { interval: '60m', range: '6mo' },
  '4h': { interval: '60m', range: '1y', aggregateHours: 4 },
  '1d': { interval: '1d', range: '2y' },
  '1w': { interval: '1wk', range: '5y' },
};

export function normalizeCandles(raw: Candle[]): Candle[] {
  const map = new Map<number, Candle>();
  for (const c of raw) {
    if (
      !Number.isFinite(c.time) ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close)
    ) {
      continue;
    }
    map.set(c.time, c);
  }
  return Array.from(map.values()).sort((a, b) => a.time - b.time);
}

function aggregateCandles(candles: Candle[], bucketSeconds: number): Candle[] {
  if (candles.length === 0) return [];
  const buckets = new Map<number, Candle>();

  for (const c of candles) {
    const bucketTime = Math.floor(c.time / bucketSeconds) * bucketSeconds;
    const existing = buckets.get(bucketTime);
    if (!existing) {
      buckets.set(bucketTime, {
        time: bucketTime,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.volume += c.volume;
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

export async function fetchBinanceCandles(
  symbol: string,
  timeframe: Timeframe,
  limit = 1000
): Promise<Candle[]> {
  const interval = BINANCE_INTERVAL_MAP[timeframe] || '15m';
  const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(
    symbol.toUpperCase()
  )}&interval=${interval}&limit=${limit}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Binance HTTP ${res.status}: ${symbol} verisi alınamadı`);
  }
  const data = (await res.json()) as Array<[number, string, string, string, string, string, ...unknown[]]>;
  const candles: Candle[] = data.map((k) => ({
    time: Math.floor(k[0] / 1000),
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
    volume: parseFloat(k[5]),
  }));

  return normalizeCandles(candles);
}

export async function fetchYahooCandles(
  symbol: string,
  timeframe: Timeframe
): Promise<{ candles: Candle[]; metaPrice?: number; prevClose?: number; currency?: string }> {
  const cfg = YAHOO_RANGE_MAP[timeframe] || YAHOO_RANGE_MAP['1d'];
  const url = `/api/yahoo/chart?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(
    cfg.interval
  )}&range=${encodeURIComponent(cfg.range)}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Yahoo Finance HTTP ${res.status}: ${symbol} verisi alınamadı`);
  }

  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result) {
    const errMsg = json?.chart?.error?.description || `${symbol} için grafik verisi bulunamadı`;
    throw new Error(errMsg);
  }

  const timestamps: number[] = result.timestamp || [];
  const quote = result.indicators?.quote?.[0] || {};
  const opens: (number | null)[] = quote.open || [];
  const highs: (number | null)[] = quote.high || [];
  const lows: (number | null)[] = quote.low || [];
  const closes: (number | null)[] = quote.close || [];
  const volumes: (number | null)[] = quote.volume || [];

  const rawCandles: Candle[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const t = timestamps[i];
    const o = opens[i];
    const h = highs[i];
    const l = lows[i];
    const c = closes[i];
    const v = volumes[i] ?? 0;

    if (t != null && o != null && h != null && l != null && c != null) {
      rawCandles.push({
        time: t,
        open: o,
        high: h,
        low: l,
        close: c,
        volume: v ?? 0,
      });
    }
  }

  let candles = normalizeCandles(rawCandles);
  if (cfg.aggregateHours && cfg.aggregateHours > 1) {
    candles = aggregateCandles(candles, cfg.aggregateHours * 3600);
  }

  const meta = result.meta || {};
  return {
    candles,
    metaPrice: typeof meta.regularMarketPrice === 'number' ? meta.regularMarketPrice : undefined,
    prevClose:
      typeof meta.chartPreviousClose === 'number'
        ? meta.chartPreviousClose
        : typeof meta.previousClose === 'number'
        ? meta.previousClose
        : undefined,
    currency: typeof meta.currency === 'string' ? meta.currency : undefined,
  };
}

export async function fetchCandles(
  source: MarketSource,
  symbol: string,
  timeframe: Timeframe
): Promise<Candle[]> {
  if (source === 'binance') {
    return fetchBinanceCandles(symbol, timeframe);
  }
  const { candles } = await fetchYahooCandles(symbol, timeframe);
  return candles;
}

export function subscribeBinanceKline(
  symbol: string,
  timeframe: Timeframe,
  onCandle: (candle: Candle, isClosed: boolean) => void,
  onStatus: (status: 'connecting' | 'live' | 'error' | 'offline') => void
): () => void {
  const interval = BINANCE_INTERVAL_MAP[timeframe] || '15m';
  const streamName = `${symbol.toLowerCase()}@kline_${interval}`;
  let ws: WebSocket | null = null;
  let closedByUser = false;
  let reconnectTimer: number | null = null;

  const connect = () => {
    if (closedByUser) return;
    onStatus('connecting');
    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${streamName}`);
    } catch {
      onStatus('error');
      return;
    }

    ws.onopen = () => {
      if (!closedByUser) onStatus('live');
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        const k = msg?.k;
        if (!k) return;
        const candle: Candle = {
          time: Math.floor(k.t / 1000),
          open: parseFloat(k.o),
          high: parseFloat(k.h),
          low: parseFloat(k.l),
          close: parseFloat(k.c),
          volume: parseFloat(k.v),
        };
        onCandle(candle, Boolean(k.x));
      } catch {
        // ignore malformed message
      }
    };

    ws.onerror = () => {
      if (!closedByUser) onStatus('error');
    };

    ws.onclose = () => {
      if (closedByUser) return;
      onStatus('connecting');
      reconnectTimer = window.setTimeout(connect, 2500);
    };
  };

  connect();

  return () => {
    closedByUser = true;
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }
  };
}

export function subscribeBinanceWatchlist(
  symbols: string[],
  onTickers: (updates: Record<string, TickerQuote>) => void
): () => void {
  if (symbols.length === 0) return () => {};
  const symbolSet = new Set(symbols.map((s) => s.toUpperCase()));
  let ws: WebSocket | null = null;
  let closed = false;
  let reconnectTimer: number | null = null;

  // Fetch initial 24hr stats via REST for instant watchlist display
  Promise.allSettled(
    symbols.map(async (sym) => {
      const res = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}`);
      if (!res.ok) return null;
      const d = await res.json();
      return {
        symbol: sym,
        price: parseFloat(d.lastPrice),
        changePercent: parseFloat(d.priceChangePercent),
        volume: parseFloat(d.quoteVolume),
        updatedAt: Date.now(),
      } as TickerQuote;
    })
  ).then((results) => {
    if (closed) return;
    const initMap: Record<string, TickerQuote> = {};
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value && Number.isFinite(r.value.price)) {
        initMap[r.value.symbol] = r.value;
      }
    }
    if (Object.keys(initMap).length > 0) {
      onTickers(initMap);
    }
  });

  const streams = symbols.map((s) => `${s.toLowerCase()}@ticker`).join('/');
  const connect = () => {
    if (closed) return;
    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${streams}`);
    } catch {
      return;
    }

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        const d = msg?.data;
        if (!d || !d.s || !symbolSet.has(d.s)) return;
        const price = parseFloat(d.c);
        const changePercent = parseFloat(d.P);
        const volume = parseFloat(d.q);
        if (!Number.isFinite(price)) return;
        onTickers({
          [d.s]: {
            symbol: d.s,
            price,
            changePercent: Number.isFinite(changePercent) ? changePercent : 0,
            volume: Number.isFinite(volume) ? volume : undefined,
            updatedAt: Date.now(),
          },
        });
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      if (!closed) {
        reconnectTimer = window.setTimeout(connect, 3000);
      }
    };
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    if (ws) {
      ws.onmessage = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }
  };
}

let binanceSpotSet: Set<string> | null = null;
let binanceCatalogList: SymbolInfo[] = [];
let binanceCatalogPromise: Promise<SymbolInfo[]> | null = null;

export async function ensureBinanceSpotCatalog(): Promise<SymbolInfo[]> {
  if (binanceCatalogList.length > 0 && binanceSpotSet) {
    return binanceCatalogList;
  }
  if (binanceCatalogPromise) {
    return binanceCatalogPromise;
  }

  binanceCatalogPromise = (async () => {
    try {
      const res = await fetch('https://api.binance.com/api/v3/ticker/price');
      if (!res.ok) return [];
      const data = (await res.json()) as Array<{ symbol?: string; price?: string }>;
      const knownSet = new Set(
        MARKET_CATALOG.filter((s) => s.source === 'binance').map((s) => s.symbol)
      );
      const set = new Set<string>();
      const list: SymbolInfo[] = [];

      for (const item of data) {
        const sym = item?.symbol?.toUpperCase();
        if (!sym || !sym.endsWith('USDT') || sym.length <= 4) continue;
        // Skip deprecated leveraged tokens
        if (/(UP|DOWN|BULL|BEAR)USDT$/.test(sym)) continue;
        set.add(sym);
        if (!knownSet.has(sym)) {
          const base = sym.slice(0, -4);
          list.push({
            symbol: sym,
            displaySymbol: sym,
            name: `${base} / Tether US (Binance Spot)`,
            source: 'binance',
            category: 'Kripto',
            currency: 'USDT',
          });
        }
      }

      binanceSpotSet = set;
      binanceCatalogList = list;
      return list;
    } catch {
      return [];
    } finally {
      binanceCatalogPromise = null;
    }
  })();

  return binanceCatalogPromise;
}

export function getCachedBinanceExtraCatalog(): SymbolInfo[] {
  return binanceCatalogList;
}

export function searchMarketCatalog(
  query: string,
  category: 'Tümü' | SymbolCategory = 'Tümü'
): SymbolInfo[] {
  return filterMarketCatalog(query, category, binanceCatalogList);
}

async function fetchYahooSparkChunk(
  chunk: string[]
): Promise<Record<string, TickerQuote>> {
  const chunkOut: Record<string, TickerQuote> = {};
  try {
    const res = await fetch(
      `/api/yahoo/spark?symbols=${encodeURIComponent(chunk.join(','))}`
    );
    if (!res.ok) return chunkOut;
    const json = (await res.json()) as Record<
      string,
      {
        close?: (number | null)[];
        fulldayPrice?: number;
        fulldayChangePercent?: number;
        chartPreviousClose?: number;
      }
    >;

    for (const sym of chunk) {
      const entry = json?.[sym];
      if (!entry) continue;
      const closes = Array.isArray(entry.close)
        ? entry.close.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
        : [];
      const price =
        typeof entry.fulldayPrice === 'number' && Number.isFinite(entry.fulldayPrice)
          ? entry.fulldayPrice
          : closes.length > 0
          ? closes[closes.length - 1]
          : undefined;
      if (price == null) continue;

      let changePercent = 0;
      if (
        typeof entry.fulldayChangePercent === 'number' &&
        Number.isFinite(entry.fulldayChangePercent)
      ) {
        changePercent = entry.fulldayChangePercent;
      } else if (closes.length >= 2 && closes[closes.length - 2] !== 0) {
        const prev = closes[closes.length - 2];
        changePercent = ((price - prev) / prev) * 100;
      } else if (
        typeof entry.chartPreviousClose === 'number' &&
        entry.chartPreviousClose !== 0
      ) {
        changePercent =
          ((price - entry.chartPreviousClose) / entry.chartPreviousClose) * 100;
      }

      chunkOut[sym] = {
        symbol: sym,
        price,
        changePercent,
        updatedAt: Date.now(),
      };
    }
  } catch {
    // ignore batch error
  }
  return chunkOut;
}

export async function fetchYahooWatchlistBatch(
  symbols: string[]
): Promise<Record<string, TickerQuote>> {
  const out: Record<string, TickerQuote> = {};
  if (symbols.length === 0) return out;

  const chunkSize = 20;
  const chunks: string[][] = [];
  for (let i = 0; i < symbols.length; i += chunkSize) {
    chunks.push(symbols.slice(i, i + chunkSize));
  }

  // Run chunks in parallel waves of 3 to stay fast without triggering rate limits
  const concurrency = 3;
  for (let i = 0; i < chunks.length; i += concurrency) {
    const wave = chunks.slice(i, i + concurrency);
    const waveResults = await Promise.allSettled(
      wave.map((chunk) => fetchYahooSparkChunk(chunk))
    );
    for (const r of waveResults) {
      if (r.status === 'fulfilled') {
        Object.assign(out, r.value);
      }
    }
  }

  return out;
}

export async function fetchYahooQuote(symbol: string): Promise<TickerQuote | null> {
  try {
    const res = await fetch(
      `/api/yahoo/chart?symbol=${encodeURIComponent(symbol)}&interval=1d&range=5d`
    );
    if (!res.ok) return null;
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') return null;

    const price = meta.regularMarketPrice;
    const prev = meta.chartPreviousClose ?? meta.previousClose ?? price;
    const changePercent = prev ? ((price - prev) / prev) * 100 : 0;

    return {
      symbol,
      price,
      changePercent,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

async function queryYahooSearchEndpoint(q: string): Promise<SymbolInfo[]> {
  const items: SymbolInfo[] = [];
  try {
    const res = await fetch(`/api/yahoo/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) return items;
    const json = await res.json();
    const quotes = Array.isArray(json?.quotes) ? json.quotes : [];
    for (const item of quotes) {
      if (!item?.symbol) continue;
      const sym: string = String(item.symbol);
      const isBist = sym.toUpperCase().endsWith('.IS') || item.exchange === 'IST';
      const quoteType: string = item.quoteType || '';
      let category: SymbolInfo['category'] = 'ABD Hisseleri';
      if (isBist) category = 'BIST';
      else if (quoteType === 'CURRENCY' || quoteType === 'FUTURE' || quoteType === 'INDEX') {
        category = 'Döviz & Emtia';
      } else if (quoteType === 'CRYPTOCURRENCY') {
        category = 'Kripto';
      }

      items.push({
        symbol: sym,
        displaySymbol: sym.replace(/\.IS$/i, ''),
        name: item.shortname || item.longname || sym,
        source: 'yahoo',
        category,
        currency: isBist ? 'TRY' : undefined,
      });
    }
  } catch {
    // ignore search error
  }
  return items;
}

export async function searchSymbolsRemote(query: string): Promise<SymbolInfo[]> {
  const q = query.trim();
  if (!q) return [];

  await ensureBinanceSpotCatalog();

  const clean = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const shouldProbeBist =
    clean.length >= 2 && clean.length <= 6 && !q.includes('.') && !q.includes('=') && !q.includes(' ');

  const [yahooDirect, yahooBist] = await Promise.all([
    queryYahooSearchEndpoint(q),
    shouldProbeBist ? queryYahooSearchEndpoint(`${clean}.IS`) : Promise.resolve([]),
  ]);

  const catalogMatches = filterMarketCatalog(q, 'Tümü', binanceCatalogList);

  const merged: SymbolInfo[] = [];
  const seen = new Set<string>();
  const pushUnique = (item: SymbolInfo) => {
    const key = item.symbol.toUpperCase();
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(item);
  };

  // Prioritize verified Binance USDT match if exact crypto ticker exists on Binance
  if (clean.length >= 2 && clean.length <= 12 && !q.includes('.') && !q.includes('=')) {
    const binanceSym = clean.endsWith('USDT') ? clean : `${clean}USDT`;
    if (binanceSpotSet?.has(binanceSym)) {
      const exactCatalogCrypto = catalogMatches.find((m) => m.symbol === binanceSym);
      pushUnique(
        exactCatalogCrypto || {
          symbol: binanceSym,
          displaySymbol: binanceSym,
          name: `${binanceSym.replace('USDT', '')} / Tether US (Binance Spot)`,
          source: 'binance',
          category: 'Kripto',
          currency: 'USDT',
        }
      );
    }
  }

  // Exact or prefix catalog matches first
  for (const m of catalogMatches) pushUnique(m);
  // BIST .IS probe matches next (ensures any ~600 BIST ticker is surfaced near top)
  for (const m of yahooBist) pushUnique(m);
  // General Yahoo Finance search matches
  for (const m of yahooDirect) pushUnique(m);

  return merged.slice(0, 60);
}
