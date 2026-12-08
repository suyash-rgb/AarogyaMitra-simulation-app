import React, { useState, useEffect } from 'react';
import { Clock, Zap, Maximize2, Minimize2 } from 'lucide-react';

const BAR_COLORS = {
  EXECUTED: 'bg-emerald-500/85 border-emerald-600 dark:border-emerald-400',
  CACHE_HIT: 'bg-sky-500/85 border-sky-600 dark:border-sky-400',
  BYPASSED: 'bg-amber-500/85 border-amber-600 dark:border-amber-400',
  ERROR: 'bg-rose-500/85 border-rose-600 dark:border-rose-400',
};

export default function SpanWaterfall({ trace, selectedNodeId, onSelectSpan }) {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!isMaximized) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsMaximized(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMaximized]);

  if (!trace) return null;
  const totalMs = Math.max(trace.totalMs || 1, 1);

  return (
    <div
      className={`${
        isMaximized ? 'fixed inset-0 z-40' : 'h-full'
      } flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-auto p-4`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Execution Span Waterfall
          </h3>
          <p className="text-[11px] text-slate-500">
            Click any span row to inspect raw input/output payloads, Laya probabilities, RAG chunks, or ChatML prompts.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-700 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Total: {trace.totalMs}ms
          </span>
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
            <Zap className="w-3.5 h-3.5" />
            TTFT marker
          </span>
          <button
            onClick={() => setIsMaximized((v) => !v)}
            title={isMaximized ? 'Minimize Waterfall Widget (Esc)' : 'Maximize Waterfall Widget'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-sans font-medium"
          >
            {isMaximized ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" /> Minimize
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" /> Maximize
              </>
            )}
          </button>
        </div>
      </div>

      {/* Time Ruler */}
      <div className="grid grid-cols-12 gap-3 text-[10px] font-mono text-slate-500 pb-1.5 border-b border-slate-200 dark:border-slate-800/70">
        <div className="col-span-4">SPAN / NODE</div>
        <div className="col-span-7 flex justify-between">
          <span>0ms</span>
          <span>{Math.round(totalMs * 0.25)}ms</span>
          <span>{Math.round(totalMs * 0.5)}ms</span>
          <span>{Math.round(totalMs * 0.75)}ms</span>
          <span>{totalMs}ms</span>
        </div>
        <div className="col-span-1 text-right">DUR</div>
      </div>

      {/* Span Rows */}
      <div className="divide-y divide-slate-200 dark:divide-slate-800/60 mt-1">
        {trace.spans.map((span) => {
          const leftPct = Math.min(98, (span.startMs / totalMs) * 100);
          const widthPct = Math.max(1.5, (span.durationMs / totalMs) * 100);
          const ttftPct = span.ttftMs ? (span.ttftMs / span.durationMs) * 100 : null;
          const isSelected = selectedNodeId === span.nodeId;
          const barClass = BAR_COLORS[span.status] || BAR_COLORS.EXECUTED;

          return (
            <div
              key={span.id}
              onClick={() => onSelectSpan(span.nodeId)}
              className={`grid grid-cols-12 gap-3 items-center py-2 px-1.5 rounded cursor-pointer transition-colors ${
                isSelected ? 'bg-emerald-50 dark:bg-emerald-500/10' : 'hover:bg-slate-100 dark:hover:bg-slate-900/80'
              }`}
            >
              <div className="col-span-4 flex items-center gap-2 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-300">
                  {span.nodeId}
                </span>
                <span className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate">{span.name}</span>
              </div>

              <div className="col-span-7 relative h-5 bg-slate-200/80 dark:bg-slate-900 rounded border border-slate-300 dark:border-slate-800/80 overflow-hidden">
                <div
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-1 bottom-1 rounded-sm border ${barClass}`}
                >
                  {ttftPct !== null && (
                    <div
                      title={`TTFT: ${span.ttftMs}ms`}
                      style={{ left: `${Math.min(95, ttftPct)}%` }}
                      className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-amber-300 shadow-[0_0_6px_#fcd34d]"
                    />
                  )}
                </div>
              </div>

              <div className="col-span-1 text-right font-mono text-[11px] text-slate-800 dark:text-slate-300">
                {span.durationMs}ms
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
