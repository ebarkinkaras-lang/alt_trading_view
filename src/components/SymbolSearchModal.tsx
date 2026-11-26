import React, { useEffect, useMemo, useState } from 'react';
import { Check, ListPlus, Loader2, Plus, Search, X } from 'lucide-react';
import {
  BIST_CATALOG,
  CRYPTO_CATALOG,
  FOREX_COMMODITY_CATALOG,
  MARKET_CATALOG,
  US_CATALOG,
  matchesSymbolQuery,
} from '../data/marketCatalog';
import {
  ensureBinanceSpotCatalog,
  getCachedBinanceExtraCatalog,
  searchSymbolsRemote,
} from '../services/marketData';
import type { SymbolCategory, SymbolInfo } from '../types/market';
import { useI18n } from '../i18n/LanguageContext';

interface SymbolSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  presetSymbols: SymbolInfo[];
  watchlistSymbols?: SymbolInfo[];
  onSelectSymbol: (sym: SymbolInfo, addToWatchlist?: boolean) => void;
  onAddSymbolsBatch?: (syms: SymbolInfo[]) => void;
}

const MODAL_CATEGORIES: Array<'Tümü' | SymbolCategory> = [
  'Tümü',
  'BIST',
  'Kripto',
  'ABD Hisseleri',
  'Döviz & Emtia',
];

export const SymbolSearchModal: React.FC<SymbolSearchModalProps> = ({
  isOpen,
  onClose,
  presetSymbols,
  watchlistSymbols = [],
  onSelectSymbol,
  onAddSymbolsBatch,
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'Tümü' | SymbolCategory>('Tümü');
  const [remoteResults, setRemoteResults] = useState<SymbolInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [extraBinanceCount, setExtraBinanceCount] = useState(
    () => getCachedBinanceExtraCatalog().length
  );
  const [showAllUnfiltered, setShowAllUnfiltered] = useState(false);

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

  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      setRemoteResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchSymbolsRemote(q);
        if (!cancelled) {
          setRemoteResults(res);
          const extraLen = getCachedBinanceExtraCatalog().length;
          if (extraLen > 0) setExtraBinanceCount(extraLen);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, isOpen]);

  const watchlistSet = useMemo(
    () => new Set(watchlistSymbols.map((s) => s.symbol.toUpperCase())),
    [watchlistSymbols]
  );

  const missingBistCount = useMemo(
    () => BIST_CATALOG.filter((b) => !watchlistSet.has(b.symbol.toUpperCase())).length,
    [watchlistSet]
  );

  const allCatalog = useMemo(() => {
    const base = presetSymbols.length >= MARKET_CATALOG.length ? presetSymbols : MARKET_CATALOG;
    const extra = getCachedBinanceExtraCatalog();
    if (extra.length === 0) return base;
    const seen = new Set(base.map((s) => s.symbol.toUpperCase()));
    const combined = [...base];
    for (const e of extra) {
      if (!seen.has(e.symbol.toUpperCase())) {
        seen.add(e.symbol.toUpperCase());
        combined.push(e);
      }
    }
    return combined;
  }, [presetSymbols, extraBinanceCount]);

  const merged = useMemo(() => {
    const q = query.trim();
    const out: SymbolInfo[] = [];
    const seen = new Set<string>();

    const pushIfMatchesCategory = (s: SymbolInfo) => {
      if (category !== 'Tümü' && s.category !== category) return;
      const key = s.symbol.toUpperCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(s);
    };

    for (const s of allCatalog) {
      if (matchesSymbolQuery(s, q)) {
        pushIfMatchesCategory(s);
      }
    }

    if (q.length >= 2) {
      for (const r of remoteResults) {
        pushIfMatchesCategory(r);
      }
    }

    return out;
  }, [allCatalog, category, query, remoteResults]);

  if (!isOpen) return null;

  const hasQuery = query.trim().length > 0;
  const visibleItems =
    hasQuery || showAllUnfiltered ? merged.slice(0, 300) : merged.slice(0, 120);

  const totalCryptoCount = CRYPTO_CATALOG.length + extraBinanceCount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#131722] border border-[#2a2e39] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2a2e39]">
          <div>
            <h2 className="text-sm font-bold text-white">
              {t.symbolModal.title}
            </h2>
            <p className="text-[11px] text-[#787b86]">
              {t.symbolModal.subtitle(totalCryptoCount)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#787b86] hover:text-white rounded hover:bg-[#1e222d]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-[#2a2e39] bg-[#0f131d] space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#787b86] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowAllUnfiltered(false);
              }}
              placeholder={t.symbolModal.placeholder}
              className="w-full bg-[#1e222d] border border-[#2a2e39] focus:border-[#2962ff] rounded-lg pl-9 pr-9 py-2 text-xs text-white placeholder-[#787b86] outline-none"
            />
            {loading ? (
              <Loader2 className="w-4 h-4 text-[#2962ff] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
            ) : query ? (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#787b86] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {MODAL_CATEGORIES.map((catItem) => {
                const count =
                  catItem === 'Tümü'
                    ? allCatalog.length
                    : catItem === 'BIST'
                    ? BIST_CATALOG.length
                    : catItem === 'Kripto'
                    ? totalCryptoCount
                    : catItem === 'ABD Hisseleri'
                    ? US_CATALOG.length
                    : FOREX_COMMODITY_CATALOG.length;

                return (
                  <button
                    key={catItem}
                    onClick={() => {
                      setCategory(catItem);
                      setShowAllUnfiltered(false);
                    }}
                    className={`text-[11px] px-2.5 py-1 rounded-md font-medium transition-colors ${
                      category === catItem
                        ? 'bg-[#2962ff] text-white'
                        : 'bg-[#1e222d] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    {t.symbolCategories[catItem]} <span className="opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>

            {onAddSymbolsBatch && (
              <button
                onClick={() => onAddSymbolsBatch(BIST_CATALOG)}
                disabled={missingBistCount === 0}
                className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md border transition-colors ${
                  missingBistCount === 0
                    ? 'bg-[#089981]/15 border-[#089981]/40 text-[#34d399] cursor-default'
                    : 'bg-[#1e222d] hover:bg-[#2962ff] border-[#2a2e39] text-[#38bdf8] hover:text-white'
                }`}
              >
                {missingBistCount === 0 ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.symbolModal.allBistInList}</span>
                  </>
                ) : (
                  <>
                    <ListPlus className="w-3.5 h-3.5" />
                    <span>{t.symbolModal.addAllBistToList(missingBistCount)}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#1a1e29]">
          {visibleItems.map((sym) => {
            const inList = watchlistSet.has(sym.symbol.toUpperCase());
            return (
              <div
                key={sym.symbol}
                onClick={() => {
                  onSelectSymbol(sym, true);
                  onClose();
                }}
                className="flex items-center justify-between px-4 py-2.5 hover:bg-[#1e222d] cursor-pointer transition-colors"
              >
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">{sym.displaySymbol}</span>
                    <span className="text-[10px] font-mono text-[#787b86]">{sym.symbol}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        sym.category === 'BIST'
                          ? 'bg-[#f59e0b]/15 text-[#fbbf24]'
                          : sym.source === 'binance'
                          ? 'bg-[#089981]/15 text-[#34d399]'
                          : 'bg-[#2962ff]/15 text-[#60a5fa]'
                      }`}
                    >
                      {t.symbolCategories[sym.category]}
                    </span>
                    {inList && (
                      <span className="text-[10px] text-[#34d399] bg-[#089981]/10 px-1.5 py-0.5 rounded">
                        {t.symbolModal.inListBadge}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#94a3b8] truncate">{sym.name}</div>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSymbol(sym, true);
                    onClose();
                  }}
                  className="flex items-center gap-1 text-[11px] font-medium bg-[#1e222d] hover:bg-[#2962ff] border border-[#2a2e39] text-white px-2.5 py-1 rounded transition-colors shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  {inList ? t.symbolModal.openChart : t.symbolModal.openAndWatch}
                </button>
              </div>
            );
          })}

          {!hasQuery && !showAllUnfiltered && merged.length > visibleItems.length && (
            <button
              onClick={() => setShowAllUnfiltered(true)}
              className="w-full py-3 text-xs font-medium text-[#38bdf8] hover:bg-[#1e222d] transition-colors"
            >
              {t.symbolModal.showMore(merged.length - visibleItems.length)}
            </button>
          )}

          {visibleItems.length === 0 && !loading && (
            <div className="py-10 text-center text-xs text-[#787b86]">
              {t.symbolModal.noResultsPrefix}{' '}
              <span className="font-mono text-white">SASA</span> {t.symbolModal.noResultsOr}{' '}
              <span className="font-mono text-white">CONSE.IS</span>
              {t.symbolModal.noResultsSuffix}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
