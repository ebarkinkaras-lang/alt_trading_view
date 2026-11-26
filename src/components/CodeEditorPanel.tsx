import React, { useMemo, useRef, useState } from 'react';
import {
  Play,
  Save,
  PlusSquare,
  BookOpen,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Terminal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { SCRIPT_TEMPLATES } from '../data/presets';
import { detectPineVersion } from '../engine/pine/lexer';
import type { IndicatorResult, ScriptDiagnostic } from '../types/market';
import { useI18n } from '../i18n/LanguageContext';

interface CodeEditorPanelProps {
  isOpen: boolean;
  height: number;
  onResizeHeight: (h: number) => void;
  onClose: () => void;
  editingInstanceId: string | null;
  name: string;
  overlay: boolean;
  code: string;
  onChangeName: (v: string) => void;
  onChangeOverlay: (v: boolean) => void;
  onChangeCode: (v: string) => void;
  onApplyToChart: () => void;
  onAddAsNewInstance: () => void;
  onSaveToLibrary: () => void;
  activeResult?: IndicatorResult | null;
  statusBanner?: string | null;
}

const SNIPPETS = [
  { label: 'Pine v6: ta.ema', code: 'e = ta.ema(close, 21)\nplot(e, title="EMA 21", color=color.aqua, linewidth=2)' },
  { label: 'Pine v6: ta.dmi', code: '[p, m, adx] = ta.dmi(14, 14)\nplot(adx, title="ADX", color=color.white)' },
  { label: 'Pine v6: fn(x) =>', code: 'myMa(src, len) =>\n    ta.alma(src, len, 0.85, 6)' },
  { label: 'Pine v6: force_overlay', code: 'plot(ta.ema(close, 50), title="EMA50", color=color.aqua, force_overlay=true)' },
  { label: 'Pine v6: plotshape AL', code: 'plotshape(ta.crossover(a, b), title="AL", style=shape.triangleup, location=location.belowbar, color=color.green, text="AL")' },
  { label: 'Pine v6: array.get(-1)', code: 'arr = array.from(1, 2, 3)\nlastVal = array.get(arr, -1)' },
  { label: 'JS: ema + plot', code: 'const e = ema(close, 21);\nplot(e, { title: "EMA 21", color: "#2962ff" });' },
];

const LINE_HEIGHT_PX = 19;
const EDITOR_PAD_Y_PX = 10;

export const CodeEditorPanel: React.FC<CodeEditorPanelProps> = ({
  isOpen,
  height,
  onResizeHeight,
  onClose,
  editingInstanceId,
  name,
  overlay,
  code,
  onChangeName,
  onChangeOverlay,
  onChangeCode,
  onApplyToChart,
  onAddAsNewInstance,
  onSaveToLibrary,
  activeResult,
  statusBanner,
}) => {
  const { t } = useI18n();
  const [showDocs, setShowDocs] = useState(true);
  const [showErrorList, setShowErrorList] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lineNumRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);

  const rawLines = useMemo(() => code.split(/\r?\n/), [code]);
  const lineCount = Math.max(12, rawLines.length);
  const pineVer = useMemo(() => detectPineVersion(code), [code]);
  const detectedLang = pineVer !== null ? 'pine' : 'js';

  const diagnostics: ScriptDiagnostic[] = activeResult?.diagnostics || [];

  const diagsByLine = useMemo(() => {
    const map = new Map<number, ScriptDiagnostic[]>();
    for (const d of diagnostics) {
      const list = map.get(d.line) || [];
      list.push(d);
      map.set(d.line, list);
    }
    return map;
  }, [diagnostics]);

  if (!isOpen) return null;

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = height;
    const onMove = (me: MouseEvent) => {
      const delta = startY - me.clientY;
      onResizeHeight(Math.min(640, Math.max(220, startH + delta)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onApplyToChart();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = code.slice(0, start) + '  ' + code.slice(end);
      onChangeCode(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChangeCode(code + '\n' + snippet);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = code.slice(0, start) + snippet + code.slice(end);
    onChangeCode(next);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + snippet.length;
    });
  };

  const jumpToDiagnostic = (diag: ScriptDiagnostic) => {
    const el = textareaRef.current;
    if (!el) return;

    const lines = code.split(/\r?\n/);
    const targetLineIdx = Math.min(Math.max(0, diag.line - 1), lines.length - 1);
    let offset = 0;
    for (let i = 0; i < targetLineIdx; i++) {
      offset += lines[i].length + 1;
    }
    const lineLen = lines[targetLineIdx]?.length ?? 0;
    const colStart = Math.min(lineLen, Math.max(0, diag.column - 1));
    const colEnd =
      diag.endColumn !== undefined
        ? Math.min(lineLen, Math.max(colStart, diag.endColumn - 1))
        : colStart;

    const targetScrollTop = Math.max(0, targetLineIdx * LINE_HEIGHT_PX - el.clientHeight / 2 + LINE_HEIGHT_PX);
    el.focus();
    el.setSelectionRange(offset + colStart, offset + colEnd);
    el.scrollTop = targetScrollTop;
    if (lineNumRef.current) lineNumRef.current.scrollTop = targetScrollTop;
    if (backdropRef.current) backdropRef.current.scrollTop = targetScrollTop;
  };

  const syncScroll = (scrollTop: number) => {
    if (lineNumRef.current) lineNumRef.current.scrollTop = scrollTop;
    if (backdropRef.current) backdropRef.current.scrollTop = scrollTop;
  };

  return (
    <div
      className="flex flex-col border-t border-[#2a2e39] bg-[#131722] shrink-0 z-30"
      style={{ height }}
    >
      {/* Drag Resize Bar */}
      <div
        onMouseDown={startResize}
        title={t.editor.resizeEditorTitle}
        className="h-1.5 w-full cursor-row-resize bg-[#1a1e29] hover:bg-[#2962ff] transition-colors flex items-center justify-center shrink-0"
      >
        <div className="w-10 h-0.5 rounded-full bg-[#475569]" />
      </div>

      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[#2a2e39] bg-[#161a26] shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#38bdf8]">
            <Terminal className="w-4 h-4" />
            <span>{t.editor.studioTitle}</span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                detectedLang === 'pine'
                  ? 'bg-[#a855f7]/20 text-[#d8b4fe] border border-[#a855f7]/40'
                  : 'bg-[#eab308]/20 text-[#fde047] border border-[#eab308]/40'
              }`}
            >
              {detectedLang === 'pine' ? `Pine v${pineVer ?? 6} • Bar-by-Bar VM` : 'JavaScript DSL'}
            </span>
          </div>

          <input
            type="text"
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder={t.editor.indicatorNamePlaceholder}
            className="bg-[#0b0e14] border border-[#2a2e39] focus:border-[#2962ff] rounded px-2.5 py-1 text-xs text-white w-44 outline-none"
          />

          <div className="flex items-center bg-[#0b0e14] border border-[#2a2e39] rounded p-0.5 text-[11px]">
            <button
              onClick={() => onChangeOverlay(true)}
              className={`px-2 py-0.5 rounded transition-colors ${
                overlay ? 'bg-[#2962ff] text-white font-medium' : 'text-[#787b86] hover:text-white'
              }`}
            >
              {t.editor.overlay}
            </button>
            <button
              onClick={() => onChangeOverlay(false)}
              className={`px-2 py-0.5 rounded transition-colors ${
                !overlay ? 'bg-[#a855f7] text-white font-medium' : 'text-[#787b86] hover:text-white'
              }`}
            >
              {t.editor.subPane}
            </button>
          </div>

          <select
            value=""
            onChange={(e) => {
              const tpl = SCRIPT_TEMPLATES.find((item) => item.label === e.target.value);
              if (tpl) {
                onChangeName(tpl.name);
                onChangeOverlay(tpl.overlay);
                onChangeCode(tpl.code);
              }
            }}
            className="bg-[#1e222d] border border-[#2a2e39] rounded px-2 py-1 text-[11px] text-[#d1d4dc] outline-none cursor-pointer"
          >
            <option value="" disabled>
              {t.editor.loadTemplate}
            </option>
            {SCRIPT_TEMPLATES.map((tpl) => (
              <option key={tpl.label} value={tpl.label}>
                {t.templateLabels[tpl.label] ?? tpl.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {statusBanner && (
            <span className="text-[11px] text-[#34d399] bg-[#089981]/15 px-2 py-0.5 rounded">
              {statusBanner}
            </span>
          )}

          <button
            onClick={onApplyToChart}
            title={t.editor.applyTitle}
            className="flex items-center gap-1.5 text-xs font-medium bg-[#089981] hover:bg-[#07826d] text-white px-3 py-1 rounded transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {editingInstanceId ? t.editor.updateAndRun : t.editor.addToChart}
          </button>

          {editingInstanceId && (
            <button
              onClick={onAddAsNewInstance}
              title={t.editor.addAsNewTitle}
              className="flex items-center gap-1 text-xs font-medium bg-[#2962ff] hover:bg-[#1e53e5] text-white px-2.5 py-1 rounded transition-colors"
            >
              <PlusSquare className="w-3.5 h-3.5" />
              {t.editor.addAsNew}
            </button>
          )}

          <button
            onClick={onSaveToLibrary}
            title={t.editor.saveToLibraryTitle}
            className="flex items-center gap-1 text-xs font-medium bg-[#1e222d] hover:bg-[#2a2e39] border border-[#363a45] text-[#d1d4dc] px-2.5 py-1 rounded transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            {t.editor.save}
          </button>

          <button
            onClick={() => setShowDocs((v) => !v)}
            title={t.editor.toggleApiTitle}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${
              showDocs
                ? 'bg-[#2962ff]/20 border-[#2962ff]/50 text-[#60a5fa]'
                : 'bg-[#1e222d] border-[#2a2e39] text-[#787b86] hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {t.editor.api}
          </button>

          <button
            onClick={onClose}
            className="p-1 text-[#787b86] hover:text-white rounded hover:bg-[#1e222d]"
            title={t.editor.closeEditorTitle}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Code Area + Docs */}
      <div className="flex flex-1 min-h-0">
        {/* Editor + All-Errors List */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#0b0e14]">
          <div className="flex flex-1 min-h-[100px] relative overflow-hidden">
            {/* Line Number Gutter with Error Indicators */}
            <div
              ref={lineNumRef}
              style={{ paddingTop: EDITOR_PAD_Y_PX, paddingBottom: EDITOR_PAD_Y_PX }}
              className="w-12 text-right font-mono text-[12px] text-[#475569] bg-[#0e121a] border-r border-[#1e222d] overflow-hidden select-none shrink-0"
            >
              {Array.from({ length: lineCount }, (_, i) => {
                const ln = i + 1;
                const lineDiags = diagsByLine.get(ln);
                const hasErr = Boolean(lineDiags && lineDiags.length > 0);
                return (
                  <div
                    key={ln}
                    onClick={() => lineDiags && jumpToDiagnostic(lineDiags[0])}
                    title={lineDiags ? lineDiags.map((d) => d.message).join('\n') : undefined}
                    style={{ height: LINE_HEIGHT_PX, lineHeight: `${LINE_HEIGHT_PX}px` }}
                    className={`pr-2 flex items-center justify-end gap-1 ${
                      hasErr
                        ? 'bg-[#f23645]/25 text-[#ff6b78] font-bold cursor-pointer'
                        : ''
                    }`}
                  >
                    {hasErr && <span className="w-1.5 h-1.5 rounded-full bg-[#f23645] shrink-0" />}
                    <span>{ln}</span>
                  </div>
                );
              })}
            </div>

            {/* Synchronized Line-Highlight Backdrop + Textarea */}
            <div className="relative flex-1 min-w-0 h-full overflow-hidden">
              <div
                ref={backdropRef}
                aria-hidden="true"
                style={{ paddingTop: EDITOR_PAD_Y_PX, paddingBottom: EDITOR_PAD_Y_PX }}
                className="absolute inset-0 pointer-events-none overflow-hidden"
              >
                {Array.from({ length: lineCount }, (_, i) => {
                  const ln = i + 1;
                  const hasErr = diagsByLine.has(ln);
                  return (
                    <div
                      key={ln}
                      style={{ height: LINE_HEIGHT_PX }}
                      className={
                        hasErr
                          ? 'w-full bg-[#f23645]/15 border-l-2 border-[#f23645]'
                          : 'w-full'
                      }
                    />
                  );
                })}
              </div>

              <textarea
                ref={textareaRef}
                value={code}
                wrap="off"
                onChange={(e) => onChangeCode(e.target.value)}
                onKeyDown={handleKeyDown}
                onScroll={(e) => syncScroll(e.currentTarget.scrollTop)}
                spellCheck={false}
                style={{
                  lineHeight: `${LINE_HEIGHT_PX}px`,
                  paddingTop: EDITOR_PAD_Y_PX,
                  paddingBottom: EDITOR_PAD_Y_PX,
                }}
                className="tv-code-editor relative z-10 w-full h-full px-2.5 bg-transparent text-[#e2e8f0] font-mono text-[12px] whitespace-pre resize-none outline-none overflow-auto select-text"
                placeholder={t.editor.codePlaceholder}
              />
            </div>
          </div>

          {/* All Errors Panel (shown whenever there are 1+ errors) */}
          {diagnostics.length > 0 && (
            <div className="border-t border-[#f23645]/40 bg-[#140e13] shrink-0">
              <div className="flex items-center justify-between px-3 py-1 bg-[#f23645]/15 border-b border-[#f23645]/25">
                <button
                  onClick={() => setShowErrorList((v) => !v)}
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-[#ff7b86]"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-[#f23645]" />
                  <span>
                    {t.editor.errorsFound(diagnostics.length)}
                  </span>
                  {showErrorList ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={() => jumpToDiagnostic(diagnostics[0])}
                  className="text-[10.5px] font-mono text-[#fda4af] hover:text-white underline"
                >
                  {t.editor.jumpFirstError(diagnostics[0].line)}
                </button>
              </div>

              {showErrorList && (
                <div className="max-h-28 overflow-y-auto divide-y divide-[#2a1a20]">
                  {diagnostics.map((d, idx) => (
                    <button
                      key={`${d.line}-${d.column}-${idx}`}
                      onClick={() => jumpToDiagnostic(d)}
                      className="w-full text-left flex items-center justify-between gap-3 px-3 py-1.5 hover:bg-[#f23645]/10 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#f23645]/20 text-[#ff8590] border border-[#f23645]/35 shrink-0">
                          {t.editor.lineCol(d.line, d.column)}
                        </span>
                        <span className="text-[11px] text-[#fecdd3] truncate">
                          {d.message}
                        </span>
                      </div>
                      {d.lineText.trim() && (
                        <code className="text-[10.5px] font-mono text-[#94a3b8] bg-[#0b0e14]/80 px-1.5 py-0.5 rounded max-w-[260px] truncate shrink-0 hidden md:inline">
                          {d.lineText.trim()}
                        </code>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Console / Execution Status Bar */}
          <div className="flex items-center justify-between px-3 py-1.5 border-t border-[#1e222d] bg-[#10141e] text-[11px] font-mono shrink-0">
            {diagnostics.length > 0 ? (
              <div className="flex items-center gap-1.5 text-[#f23645] truncate">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {t.editor.statusErrors(
                    diagnostics.length,
                    diagnostics.map((d) => t.editor.lineWord(d.line)).join(', ')
                  )}
                </span>
              </div>
            ) : activeResult ? (
              <div className="flex items-center gap-2 text-[#089981] truncate">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t.editor.statusSuccess(
                    activeResult.executionTimeMs,
                    activeResult.plots.length,
                    activeResult.markers.length
                  )}
                </span>
                {activeResult.logs.length > 0 && (
                  <span className="text-[#94a3b8] ml-2 truncate">
                    {t.editor.statusLog} {activeResult.logs[activeResult.logs.length - 1]}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[#787b86]">
                {t.editor.statusShortcutHint}
              </span>
            )}
            <span className="text-[#475569] shrink-0 ml-2">
              {detectedLang === 'pine' ? `Pine v${pineVer ?? 6} Bar-by-Bar VM` : 'JS-TA Engine'}
            </span>
          </div>
        </div>

        {/* Quick Reference Sidebar */}
        {showDocs && (
          <div className="w-72 border-l border-[#2a2e39] bg-[#11151f] p-2.5 overflow-y-auto shrink-0 space-y-3">
            <div>
              <div className="flex items-center gap-1 text-[11px] font-semibold text-white mb-1">
                <Sparkles className="w-3.5 h-3.5 text-[#38bdf8]" />
                {t.editor.docsHeading}
              </div>
              <p className="text-[11px] font-mono text-[#94a3b8] leading-relaxed">
                {t.editor.docsSeriesLabel}
              </p>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-white mb-1">
                {t.editor.docsFunctionsTitle}
              </div>
              <p className="text-[10.5px] font-mono text-[#94a3b8] leading-relaxed">
                ta.sma, ta.ema, ta.alma, ta.dmi, ta.sar, ta.wpr, ta.rsi, ta.macd, ta.bb,
                ta.atr, ta.supertrend, ta.stoch, ta.cci, ta.mfi, ta.vwap, ta.obv, ta.rising,
                ta.falling, ta.pivothigh, ta.pivotlow, fn(x) =&gt;, force_overlay=true,
                array.new&lt;float&gt;, array.get(a, -1), str.tostring, math.*, color.*
              </p>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-white mb-1.5">
                {t.editor.docsSnippetsTitle}
              </div>
              <div className="flex flex-wrap gap-1">
                {SNIPPETS.map((sn) => (
                  <button
                    key={sn.label}
                    onClick={() => insertSnippet(sn.code)}
                    className="text-[10.5px] font-mono bg-[#1e222d] hover:bg-[#2962ff]/25 border border-[#2a2e39] hover:border-[#2962ff] text-[#cbd5e1] px-1.5 py-0.5 rounded transition-colors"
                  >
                    + {sn.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
