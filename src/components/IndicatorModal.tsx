import React, { useMemo, useState } from 'react';
import { Code2, Plus, Search, Sparkles, Trash2, X, Layers } from 'lucide-react';
import type {
  ActiveIndicator,
  IndicatorCategory,
  IndicatorDefinition,
} from '../types/market';
import { useI18n } from '../i18n/LanguageContext';

interface IndicatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  builtinIndicators: IndicatorDefinition[];
  customIndicators: IndicatorDefinition[];
  activeCount: number;
  onAddIndicator: (def: IndicatorDefinition) => void;
  onEditDefinitionInStudio: (def: IndicatorDefinition) => void;
  onDeleteCustomIndicator: (id: string) => void;
  onCreateNewInStudio: () => void;
}

const CATEGORIES: Array<'Tümü' | IndicatorCategory> = [
  'Tümü',
  'Özel Scriptler',
  'Trend & Hareketli Ortalamalar',
  'Osilatörler & Momentum',
  'Volatilite & Hacim',
  'Strateji & Sinyaller',
];

export const IndicatorModal: React.FC<IndicatorModalProps> = ({
  isOpen,
  onClose,
  builtinIndicators,
  customIndicators,
  activeCount,
  onAddIndicator,
  onEditDefinitionInStudio,
  onDeleteCustomIndicator,
  onCreateNewInStudio,
}) => {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<'Tümü' | IndicatorCategory>('Tümü');

  const allDefs = useMemo(
    () => [...customIndicators, ...builtinIndicators],
    [customIndicators, builtinIndicators]
  );

  const getLocalizedMeta = (def: IndicatorDefinition) => {
    const loc = !def.isCustom ? t.builtinIndicators[def.id] : undefined;
    return {
      name: loc?.name ?? def.name,
      description: loc?.description ?? def.description,
    };
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDefs.filter((def) => {
      const catMatch =
        selectedCat === 'Tümü' ||
        (selectedCat === 'Özel Scriptler' ? def.isCustom : def.category === selectedCat);
      if (!catMatch) return false;
      if (!q) return true;
      const loc = !def.isCustom ? t.builtinIndicators[def.id] : undefined;
      return (
        def.name.toLowerCase().includes(q) ||
        def.shortName.toLowerCase().includes(q) ||
        def.description.toLowerCase().includes(q) ||
        (loc?.name.toLowerCase().includes(q) ?? false) ||
        (loc?.description.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allDefs, search, selectedCat, t.builtinIndicators]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#131722] border border-[#2a2e39] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#2a2e39]">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[#2962ff]" />
            <div>
              <h2 className="text-sm font-bold text-white">
                {t.indicatorModal.title}
                <span className="ml-2 text-[11px] font-normal px-2 py-0.5 rounded-full bg-[#089981]/20 text-[#089981]">
                  {t.indicatorModal.unlimitedBadge(activeCount)}
                </span>
              </h2>
              <p className="text-[11px] text-[#787b86]">
                {t.indicatorModal.subtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onCreateNewInStudio();
              }}
              className="flex items-center gap-1.5 text-xs font-medium bg-[#2962ff] hover:bg-[#1e53e5] text-white px-3 py-1.5 rounded-md transition-colors"
            >
              <Code2 className="w-3.5 h-3.5" />
              {t.indicatorModal.writeNewIndicator}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-[#787b86] hover:text-white rounded-md hover:bg-[#1e222d]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-[#2a2e39] bg-[#0f131d]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#787b86] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.indicatorModal.searchPlaceholder}
              className="w-full bg-[#1e222d] border border-[#2a2e39] focus:border-[#2962ff] rounded-lg pl-9 pr-4 py-2 text-xs text-white placeholder-[#787b86] outline-none"
            />
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0">
          {/* Categories Sidebar */}
          <div className="w-52 border-r border-[#2a2e39] p-2.5 flex flex-col gap-1 bg-[#11151f] shrink-0">
            {CATEGORIES.map((cat) => {
              const count =
                cat === 'Tümü'
                  ? allDefs.length
                  : cat === 'Özel Scriptler'
                  ? customIndicators.length
                  : allDefs.filter((d) => d.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCat(cat)}
                  className={`flex items-center justify-between text-left px-3 py-2 rounded-md text-xs transition-colors ${
                    selectedCat === cat
                      ? 'bg-[#2962ff]/20 text-[#60a5fa] font-medium'
                      : 'text-[#94a3b8] hover:bg-[#1e222d] hover:text-white'
                  }`}
                >
                  <span className="truncate">{t.indicatorCategories[cat]}</span>
                  <span className="text-[10px] text-[#787b86] ml-1">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Indicator List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Sparkles className="w-8 h-8 text-[#787b86] mb-2" />
                <p className="text-xs text-[#94a3b8]">{t.indicatorModal.noMatch}</p>
                <button
                  onClick={() => {
                    onClose();
                    onCreateNewInStudio();
                  }}
                  className="mt-3 text-xs text-[#60a5fa] hover:underline"
                >
                  {t.indicatorModal.createInEditorLink}
                </button>
              </div>
            ) : (
              filtered.map((def) => {
                const meta = getLocalizedMeta(def);
                return (
                <div
                  key={def.id}
                  className="group flex items-center justify-between p-3 rounded-lg bg-[#181c28] hover:bg-[#1e222d] border border-[#2a2e39]/60 hover:border-[#363a45] transition-all"
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {meta.name}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          def.overlay
                            ? 'bg-[#2962ff]/20 text-[#60a5fa]'
                            : 'bg-[#a855f7]/20 text-[#c084fc]'
                        }`}
                      >
                        {def.overlay ? t.indicatorModal.overlayBadge : t.indicatorModal.subPaneBadge}
                      </span>
                      {def.isCustom && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#089981]/20 text-[#34d399]">
                          {t.indicatorModal.myScriptBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#787b86] mt-0.5 line-clamp-1">
                      {meta.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        onClose();
                        onEditDefinitionInStudio(def);
                      }}
                      title={t.indicatorModal.viewOrCustomizeTitle}
                      className="p-1.5 text-[#787b86] hover:text-[#38bdf8] hover:bg-[#131722] rounded-md transition-colors"
                    >
                      <Code2 className="w-4 h-4" />
                    </button>
                    {def.isCustom && (
                      <button
                        onClick={() => onDeleteCustomIndicator(def.id)}
                        title={t.indicatorModal.deleteFromLibraryTitle}
                        className="p-1.5 text-[#787b86] hover:text-[#f23645] hover:bg-[#131722] rounded-md transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => onAddIndicator(def)}
                      className="flex items-center gap-1 text-xs font-medium bg-[#2962ff] hover:bg-[#1e53e5] text-white px-2.5 py-1.5 rounded-md transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t.indicatorModal.addBtn}
                    </button>
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface IndicatorSettingsModalProps {
  indicator: ActiveIndicator | null;
  onClose: () => void;
  onUpdate: (
    instanceId: string,
    patch: Partial<Pick<ActiveIndicator, 'name' | 'params' | 'colorOverride' | 'overlay'>>
  ) => void;
  onEditCode: (ind: ActiveIndicator) => void;
}

const COLOR_SWATCHES = [
  '#2962ff',
  '#f59e0b',
  '#089981',
  '#f23645',
  '#a855f7',
  '#38bdf8',
  '#ec4899',
  '#eab308',
  '#14b8a6',
  '#ffffff',
];

export const IndicatorSettingsModal: React.FC<IndicatorSettingsModalProps> = ({
  indicator,
  onClose,
  onUpdate,
  onEditCode,
}) => {
  const { t } = useI18n();
  if (!indicator) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#131722] border border-[#2a2e39] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2a2e39]">
          <h3 className="text-sm font-bold text-white truncate">
            {t.indicatorModal.settingsTitle(indicator.name)}
          </h3>
          <button
            onClick={onClose}
            className="p-1 text-[#787b86] hover:text-white rounded hover:bg-[#1e222d]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-[11px] font-medium text-[#94a3b8] mb-1">
              {t.indicatorModal.displayNameLabel}
            </label>
            <input
              type="text"
              value={indicator.name}
              onChange={(e) => onUpdate(indicator.instanceId, { name: e.target.value })}
              className="w-full bg-[#1e222d] border border-[#2a2e39] focus:border-[#2962ff] rounded-md px-3 py-1.5 text-xs text-white outline-none"
            />
          </div>

          {/* Parameters */}
          {indicator.paramDefs.length > 0 ? (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider">
                {t.indicatorModal.inputParametersHeader}
              </div>
              {indicator.paramDefs.map((p) => {
                const currentVal = indicator.params[p.key] ?? p.defaultValue;
                return (
                  <div key={p.key} className="flex items-center justify-between gap-3">
                    <label className="text-xs text-[#d1d4dc]">{p.label}</label>
                    <input
                      type="number"
                      step={p.step ?? 1}
                      value={currentVal}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) {
                          onUpdate(indicator.instanceId, {
                            params: { ...indicator.params, [p.key]: v },
                          });
                        }
                      }}
                      className="w-28 bg-[#1e222d] border border-[#2a2e39] focus:border-[#2962ff] rounded-md px-2.5 py-1 text-xs font-mono text-white text-right outline-none"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-[#787b86] bg-[#1e222d]/60 rounded-md p-2.5">
              {t.indicatorModal.noParamsNotice}
            </div>
          )}

          {/* Color override */}
          <div>
            <label className="block text-[11px] font-medium text-[#94a3b8] mb-1.5">
              {t.indicatorModal.mainColorOverride}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((col) => (
                <button
                  key={col}
                  onClick={() => onUpdate(indicator.instanceId, { colorOverride: col })}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${
                    indicator.colorOverride === col
                      ? 'border-white scale-110'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-[#2a2e39] bg-[#0f131d]">
          <button
            onClick={() => {
              onClose();
              onEditCode(indicator);
            }}
            className="flex items-center gap-1.5 text-xs text-[#38bdf8] hover:underline"
          >
            <Code2 className="w-3.5 h-3.5" />
            {t.indicatorModal.openInCodeEditor}
          </button>
          <button
            onClick={onClose}
            className="bg-[#2962ff] hover:bg-[#1e53e5] text-white text-xs font-medium px-4 py-1.5 rounded-md"
          >
            {t.indicatorModal.doneBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
