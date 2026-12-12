import React, { useEffect, useRef } from 'react';
import { INTENT_META } from '../../data/mockTraces';

const PATH_BADGE = {
  'Full LLM': 'bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
  'Direct Bypass': 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  RAG: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Vision: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:border-fuchsia-500/30',
};

const STATUS_DOT = {
  SUCCESS: 'bg-emerald-500 dark:bg-emerald-400',
  BYPASSED_LLM: 'bg-amber-500 dark:bg-amber-400',
  CACHE_HIT: 'bg-sky-500 dark:bg-sky-400',
  ERROR: 'bg-rose-500',
};

export default function TraceTable({ traces, selectedTraceId, onSelectTrace, isCompact = false, isLoading = false }) {
  const selectedRowRef = useRef(null);

  useEffect(() => {
    if (selectedTraceId && selectedRowRef.current) {
      selectedRowRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedTraceId, isCompact]);

  if (!traces.length) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-950">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          {isLoading ? 'Loading traces…' : 'No traces match current filters'}
        </p>
        {!isLoading && <p className="text-xs text-slate-500 mt-1">Try clearing search or resetting intent/status dropdowns.</p>}
      </div>
    );
  }

  const cellPadY = isCompact ? 'py-2' : 'py-3';

  return (
    <div className="flex-1 overflow-auto bg-white dark:bg-slate-950">
      <table className="w-full text-left border-collapse min-w-[680px]">
        <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <tr>
            <th className={`${isCompact ? 'py-2 pl-3 pr-2' : 'py-2.5 pl-4 pr-3'} font-semibold`}>Timestamp</th>
            <th className={`${isCompact ? 'py-2 px-2' : 'py-2.5 px-3'} font-semibold`}>Query Snippet</th>
            <th className={`${isCompact ? 'py-2 px-2' : 'py-2.5 px-3'} font-semibold`}>Intent</th>
            <th className={`${isCompact ? 'py-2 px-2' : 'py-2.5 px-3'} font-semibold`}>Path</th>
            <th className={`${isCompact ? 'py-2 px-2' : 'py-2.5 px-3'} font-semibold text-right`}>Total</th>
            <th className={`${isCompact ? 'py-2 pl-2 pr-3' : 'py-2.5 pl-3 pr-4'} font-semibold`}>Device / Conv</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-xs">
          {traces.map((trace) => {
            const isSelected = trace.id === selectedTraceId;
            const intentMeta = INTENT_META[trace.intent] || INTENT_META.OUT_OF_SCOPE_GENERAL;
            const pathStyle =
              PATH_BADGE[trace.pathType] ||
              'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
            const statusDot = STATUS_DOT[trace.status] || 'bg-slate-400';
            const evalSummary = trace.evalSummary;
            const faithVal = evalSummary?.faithfulness;
            const faithBadgeClass =
              faithVal >= 0.8
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                : faithVal < 0.5
                ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';

            return (
              <tr
                key={trace.id}
                ref={isSelected ? selectedRowRef : null}
                onClick={() => onSelectTrace(trace)}
                className={`cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-l-4 border-l-emerald-500 dark:border-l-emerald-400'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border-l-4 border-l-transparent'
                }`}
              >
                <td className={`${cellPadY} ${isCompact ? 'pl-3 pr-2' : 'pl-4 pr-3'} whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400`}>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${statusDot}`} title={trace.status} />
                    <span>{trace.displayTime}</span>
                  </div>
                </td>
                <td className={`${cellPadY} ${isCompact ? 'px-2 max-w-md' : 'px-3 max-w-xl'}`}>
                  <p className="truncate font-medium text-slate-900 dark:text-slate-100" title={trace.rawQuery}>
                    {trace.querySnippet}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono text-slate-500">{trace.languageTag}</span>
                    {evalSummary && (
                      <>
                        <span
                          className={`px-1 py-0.2 rounded border font-mono text-[9px] font-semibold ${
                            evalSummary.fcrStatus === 'PASS'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                              : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                          }`}
                        >
                          {evalSummary.fcrStatus === 'PASS' ? 'FCR: PASS' : 'LEAK DETECTED'}
                        </span>
                        <span className={`px-1 py-0.2 rounded border font-mono text-[9px] font-semibold ${faithBadgeClass}`}>
                          {faithVal.toFixed(2)}
                        </span>
                      </>
                    )}
                  </div>
                </td>
                <td className={`${cellPadY} ${isCompact ? 'px-2' : 'px-3'} whitespace-nowrap`}>
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${intentMeta.badgeClass}`}
                  >
                    {intentMeta.shortLabel}
                  </span>
                </td>
                <td className={`${cellPadY} ${isCompact ? 'px-2' : 'px-3'} whitespace-nowrap`}>
                  <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-medium ${pathStyle}`}>
                    {trace.pathType}
                  </span>
                </td>
                <td className={`${cellPadY} ${isCompact ? 'px-2' : 'px-3'} whitespace-nowrap text-right font-mono text-[11px] text-slate-800 dark:text-slate-200`}>
                  {trace.totalMs}ms
                </td>
                <td className={`${cellPadY} ${isCompact ? 'pl-2 pr-3' : 'pl-3 pr-4'} whitespace-nowrap font-mono text-[10px] text-slate-500 dark:text-slate-400`}>
                  <div>{trace.deviceId}</div>
                  <div className="text-slate-400 dark:text-slate-500">
                    {isCompact ? `${trace.conversationId.slice(0, 12)}…` : trace.conversationId}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
