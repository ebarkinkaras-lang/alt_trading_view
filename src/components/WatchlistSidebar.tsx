import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Globe,
  ListPlus,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  BIST_CATALOG,
  MARKET_CATALOG,
  matchesSymbolQuery,
} from '../data/marketCatalog';
import {
  ensureBinanceSpotCatalog,
  getCachedBinanceExtraCatalog,
  searchSymbolsRemote,
} from '../services/marketData';
import type { SymbolCategory, SymbolInfo, TickerQuote } from '../types/market';
import { useI18n } from '../i18n/LanguageContext';

interface WatchlistSidebarProps {
  isOpen: boolean;
  symbols: SymbolInfo[];
  activeSymbol: SymbolInfo;
  quotes: Record<string, TickerQuote>;
  onSelectSymbol: (sym: SymbolInfo) => void;
  onRemoveSymbol: (symbolCode: string) => void;
  onAddSymbolsBatch: (syms: SymbolInfo[]) => void;
  onOpenSearchModal: () => void;
}

const CATEGORIES: Array<'Tümü' | SymbolCategory> = [
  'Tümü',
  'BIST',
  'Kripto',
  'ABD Hisseleri',
  'Döviz & Emtia',
];

function formatWatchPrice(price?: number, locale = 'tr-TR'): string {
  if (price == null || !Number.isFinite(price)) return '—';
  if (Math.abs(price) >= 1000) {
    return price.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (Math.abs(price) >= 1) return price.toFixed(2);
  if (Math.abs(price) >= 0.01) return price.toFixed(4);
  return price.toFixed(5);
}

export const WatchlistSidebar: React.FC<WatchlistSidebarProps> = ({
  isOpen,
  symbols,
  activeSymbol,
  quotes,
  onSelectSymbol,
  onRemoveSymbol,
  onAddSymbolsBatch,
  onOpenSearchModal,
}) => {
  const { locale, t } = useI18n();
  const [activeTab, setActiveTab] = useState<'watchlist' | 'market'>('watchlist');
  const [cat, setCat] = useState<'Tümü' | SymbolCategory>('Tümü');
  const [filterText, setFilterText] = useState('');
  const [extraBinanceCount, setExtraBinanceCount] = useState(
    () => getCachedBinanceExtraCatalog().length
  );
  const [showAllUnfiltered, setShowAllUnfiltered] = useState(false);

  const [remoteResults, setRemoteResults] = useState<SymbolInfo[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);

  // Warm up Binance full spot catalog when sidebar mounts or market tab opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    ensureBinanceSpotCatalog().then((extra) => {
      if (!cancelled && extra.length > 0) {
        setExtraBinanceCount(extra.length);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Debounced live remote search (Yahoo Finance + .IS probe + all Binance pairs)
  useEffect(() => {
    if (!isOpen) return;
    const q = filterText.trim();
    if (q.length < 2) {
      setRemoteResults([]);
      setRemoteLoading(false);
      return;
    }

    let cancelled = false;
    setRemoteLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchSymbolsRemote(q);
        if (!cancelled) {
          setRemoteResults(res);
          const extraLen = getCachedBinanceExtraCatalog().length;
          if (extraLen > 0) setExtraBinanceCount(extraLen);
        }
      } finally {
        if (!cancelled) setRemoteLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [filterText, isOpen]);

  const watchlistSet = useMemo(
    () => new Set(symbols.map((s) => s.symbol.toUpperCase())),
    [symbols]
  );

  const missingBistCount = useMemo(
    () => BIST_CATALOG.filter((b) => !watchlistSet.has(b.symbol.toUpperCase())).length,
    [watchlistSet]
  );

  const filteredWatchlist = useMemo(() => {
    return symbols.filter((s) => {
      if (cat !== 'Tümü' && s.category !== cat) return false;
      return matchesSymbolQuery(s, filterText);
    });
  }, [symbols, cat, filterText]);

  const fullCatalog = useMemo(() => {
    const extraBinance = getCachedBinanceExtraCatalog();
    return extraBinance.length > 0 ? [...MARKET_CATALOG, ...extraBinance] : MARKET_CATALOG;
  }, [extraBinanceCount]);

  const filteredCatalog = useMemo(() => {
    const q = filterText.trim();
    const list = fullCatalog.filter((s) => {
      if (cat !== 'Tümü' && s.category !== cat) return false;
      return matchesSymbolQuery(s, q);
    });
    return list;
  }, [fullCatalog, cat, filterText]);

  // Market discovery list shown when typing in Watchlist tab OR browsing Market tab
  const marketDiscoverResults = useMemo(() => {
    const q = filterText.trim();
    const merged: SymbolInfo[] = [];
    const seen = new Set<string>();

    // In 'watchlist' tab, only show items NOT already in filteredWatchlist
    const excludeSet =
      activeTab === 'watchlist'
        ? new Set(symbols.map((s) => s.symbol.toUpperCase()))
        : null;

    const pushIfAllowed = (item: SymbolInfo) => {
      const key = item.symbol.toUpperCase();
      if (seen.has(key)) return;
      if (excludeSet?.has(key)) return;
      if (q === '' && cat !== 'Tümü' && item.category !== cat) return;
      if (q !== '' && cat !== 'Tümü' && activeTab === 'market' && item.category !== cat) return;
      seen.add(key);
      merged.push(item);
    };

    for (const item of filteredCatalog) {
      pushIfAllowed(item);
    }
    if (q.length >= 2) {
      for (const item of remoteResults) {
        pushIfAllowed(item);
      }
    }
    return merged;
  }, [activeTab, cat, filterText, filteredCatalog, remoteResults, symbols]);

  if (!isOpen) return null;

  const hasQuery = filterText.trim().length > 0;
  const displayedMarketList =
    hasQuery || showAllUnfiltered ? marketDiscoverResults : marketDiscoverResults.slice(0, 160);

  const renderSymbolRow = (sym: SymbolInfo, inWatchlist: boolean) => {
    const isSelected = sym.symbol === activeSymbol.symbol;
    const q = quotes[sym.symbol];
    const pct = q?.changePercent;
    const isUp = (pct ?? 0) >= 0;

    return (
      <div
        key={`${activeTab}-${sym.symbol}`}
        onClick={() => onSelectSymbol(sym)}
        className={`group flex items-center justify-between px-3 py-2 cursor-pointer transition-colors ${
          isSelected
            ? 'bg-[#2962ff]/15 border-l-2 border-l-[#2962ff]'
            : 'hover:bg-[#1e222d]/70'
        }`}
      >
        <div className="min-w-0 pr-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-white truncate">
              {sym.displaySymbol}
            </span>
            <span
              className={`text-[9px] px-1 py-0.2 rounded ${
                sym.category === 'BIST'
                  ? 'bg-[#f59e0b]/15 text-[#fbbf24]'
                  : sym.source === 'binance'
                  ? 'bg-[#089981]/15 text-[#34d399]'
                  : 'bg-[#1e222d] text-[#787b86]'
              }`}
            >
              {sym.source === 'binance' ? 'WS' : sym.category === 'BIST' ? 'BIST' : 'YF'}
            </span>
          </div>
          <div className="text-[10px] text-[#787b86] truncate">{sym.name}</div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {q ? (
            <div className="text-right font-mono">
              <div className="text-xs text-[#d1d4dc] font-medium">
                {formatWatchPrice(q.price, locale)}
              </div>
              <div
                className={`text-[10.5px] flex items-center justify-end gap-0.5 ${
                  pct == null
                    ? 'text-[#787b86]'
                    : isUp
                    ? 'text-[#089981]'
                    : 'text-[#f23645]'
                }`}
              >
                {pct != null &&
                  (isUp ? (
                    <TrendingUp className="w-2.5 h-2.5" />
                  ) : (
                    <TrendingDown className="w-2.5 h-2.5" />
                  ))}
                {pct != null ? `${isUp ? '+' : ''}${pct.toFixed(2)}%` : '—'}
              </div>
            </div>
          ) : (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1e222d] group-hover:bg-[#2962ff] text-[#94a3b8] group-hover:text-white transition-colors">
              {t.watchlist.openAction}
            </span>
          )}

          {inWatchlist && symbols.length > 1 ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemoveSymbol(sym.symbol);
              }}
              title={t.watchlist.removeFromListTitle}
              className="opacity-0 group-hover:opacity-100 p-1 text-[#787b86] hover:text-[#f23645] transition-opacity"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          ) : !inWatchlist ? (
            <span
              title={t.watchlist.openAndAddTitle}
              className="p-0.5 text-[#38bdf8] opacity-70 group-hover:opacity-100"
            >
              <Plus className="w-3.5 h-3.5" />
            </span>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <aside className="w-72 sm:w-80 border-l border-[#2a2e39] bg-[#131722] flex flex-col shrink-0 h-full overflow-hidden">
      {/* Header + Mode Tabs */}
      <div className="px-2.5 pt-2.5 pb-2 border-b border-[#2a2e39] space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 bg-[#0b0e14] p-0.5 rounded-md border border-[#2a2e39]">
            <button
              onClick={() => setActiveTab('watchlist')}
              className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded transition-colors ${
                activeTab === 'watchlist'
                  ? 'bg-[#2962ff] text-white'
                  : 'text-[#94a3b8] hover:text-white'
              }`}
            >
              <Star className="w-3 h-3" />
              <span>{t.watchlist.myList(symbols.length)}</span>
            </button>
            <button
              onClick={() => setActiveTab('market')}
              className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded transition-colors ${
                activeTab === 'market'
                  ? 'bg-[#2962ff] text-white'
                  : 'text-[#94a3b8] hover:text-white'
              }`}
            >
              <Globe className="w-3 h-3" />
              <span>{t.watchlist.allMarkets(fullCatalog.length)}</span>
            </button>
          </div>

          <button
            onClick={onOpenSearchModal}
            title={t.watchlist.openSearchModalTitle}
            className="flex items-center gap-1 text-[11px] font-medium bg-[#1e222d] hover:bg-[#2962ff] text-[#d1d4dc] hover:text-white px-2 py-1 rounded transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.watchlist.searchBtn}
          </button>
        </div>

        {/* Universal Search Box */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#787b86] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => {
              setFilterText(e.target.value);
              setShowAllUnfiltered(false);
            }}
            placeholder={t.watchlist.searchPlaceholder}
            className="w-full bg-[#0b0e14] border border-[#2a2e39] focus:border-[#2962ff] rounded pl-8 pr-7 py-1.5 text-xs text-white placeholder-[#787b86] outline-none"
          />
          {remoteLoading ? (
            <Loader2 className="w-3.5 h-3.5 text-[#38bdf8] animate-spin absolute right-2 top-1/2 -translate-y-1/2" />
          ) : filterText ? (
            <button
              onClick={() => setFilterText('')}
              title={t.watchlist.clearSearchTitle}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#787b86] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => {
                setCat(c);
                setShowAllUnfiltered(false);
              }}
              className={`text-[10.5px] px-2 py-0.5 rounded whitespace-nowrap transition-colors ${
                cat === c
                  ? 'bg-[#2962ff] text-white font-medium'
                  : 'bg-[#1e222d] text-[#787b86] hover:text-white'
              }`}
            >
              {c === 'BIST'
                ? `BIST (${BIST_CATALOG.length})`
                : t.symbolCategoryPills[c]}
            </button>
          ))}
        </div>

        {/* One-Click Load All BIST Stocks Button */}
        {(activeTab === 'market' || cat === 'BIST') && (
          <button
            onClick={() => onAddSymbolsBatch(BIST_CATALOG)}
            disabled={missingBistCount === 0}
            className={`w-full flex items-center justify-center gap-1.5 text-[11px] font-medium py-1.5 px-2 rounded border transition-colors ${
              missingBistCount === 0
                ? 'bg-[#089981]/10 border-[#089981]/30 text-[#34d399] cursor-default'
                : 'bg-[#1e222d] hover:bg-[#2962ff]/20 border-[#2a2e39] hover:border-[#2962ff] text-[#38bdf8]'
            }`}
          >
            {missingBistCount === 0 ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{t.watchlist.allBistInList(BIST_CATALOG.length)}</span>
              </>
            ) : (
              <>
                <ListPlus className="w-3.5 h-3.5" />
                <span>{t.watchlist.addAllBist(missingBistCount)}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Column Headers */}
      <div className="flex items-center justify-between px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#787b86] border-b border-[#1e222d]">
        <span>{t.watchlist.colSymbol}</span>
        <div className="flex items-center gap-5">
          <span>{t.watchlist.colPrice}</span>
          <span className="w-12 text-right">{t.watchlist.colChangePct}</span>
        </div>
      </div>

      {/* Scrollable Results */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#1a1e29]">
        {activeTab === 'watchlist' ? (
          <>
            {filteredWatchlist.map((sym) => renderSymbolRow(sym, true))}

            {filteredWatchlist.length === 0 && !hasQuery && (
              <div className="px-4 py-8 text-center text-xs text-[#787b86]">
                {t.watchlist.emptyWatchlistPrefix}{' '}
                <button
                  onClick={() => setActiveTab('market')}
                  className="text-[#38bdf8] hover:underline font-medium"
                >
                  {t.watchlist.emptyWatchlistLink}
                </button>{' '}
                {t.watchlist.emptyWatchlistSuffix}
              </div>
            )}

            {/* When searching in Watchlist tab, also show live All-Market results right below */}
            {hasQuery && (
              <>
                <div className="px-3 py-1.5 bg-[#0f131d] border-y border-[#2a2e39] flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
                    {t.watchlist.allMarketResultsTitle}
                  </span>
                  {remoteLoading && (
                    <Loader2 className="w-3 h-3 text-[#38bdf8] animate-spin" />
                  )}
                </div>

                {marketDiscoverResults
                  .slice(0, 50)
                  .map((sym) =>
                    renderSymbolRow(sym, watchlistSet.has(sym.symbol.toUpperCase()))
                  )}

                {marketDiscoverResults.length === 0 && !remoteLoading && (
                  <div className="px-4 py-6 text-center text-[11px] text-[#787b86]">
                    {t.watchlist.noMarketMatchPrefix}{' '}
                    <span className="font-mono text-white">FROTO</span>{' '}
                    {t.watchlist.noMarketMatchOr}{' '}
                    <span className="font-mono text-white">CONSE.IS</span>
                    {t.watchlist.noMarketMatchSuffix}
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          <>
            {displayedMarketList.map((sym) =>
              renderSymbolRow(sym, watchlistSet.has(sym.symbol.toUpperCase()))
            )}

            {hasQuery && remoteLoading && (
              <div className="px-4 py-3 text-center text-[11px] text-[#94a3b8] flex items-center justify-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#38bdf8]" />
                <span>{t.watchlist.searchingRemote}</span>
              </div>
            )}

            {!hasQuery &&
              !showAllUnfiltered &&
              marketDiscoverResults.length > displayedMarketList.length && (
                <button
                  onClick={() => setShowAllUnfiltered(true)}
                  className="w-full py-2.5 text-[11px] font-medium text-[#38bdf8] hover:bg-[#1e222d] transition-colors"
                >
                  {t.watchlist.showRemainingSymbols(
                    marketDiscoverResults.length - displayedMarketList.length
                  )}
                </button>
              )}

            {displayedMarketList.length === 0 && !remoteLoading && (
              <div className="px-4 py-8 text-center text-xs text-[#787b86]">
                {t.watchlist.noResultsExample} <span className="font-mono text-white">THYAO</span>,{' '}
                <span className="font-mono text-white">FROTO</span>,{' '}
                <span className="font-mono text-white">PEPE</span>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
