import React, { useState } from 'react';
import { Copy, Check, AlertTriangle, Clock, Layers } from 'lucide-react';

export default function ContextThreadView({ trace }) {
  const [copied, setCopied] = useState(false);

  if (!trace) return null;

  const ttlSec = trace.nodeDetails?.M1?.output?.ttl_remaining_sec ?? 3190;
  const ttlPct = Math.round((ttlSec / 3600) * 100);
  const ttlMins = Math.floor(ttlSec / 60);
  const ttlRemSecs = ttlSec % 60;

  const handleCopy = () => {
    navigator.clipboard?.writeText(trace.contextInjectedBlock || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 space-y-4 text-xs text-slate-800 dark:text-slate-200">
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">Original query</div>
          <p className="mt-1 leading-relaxed">{trace.rawQuery || '—'}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-slate-900/60 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-semibold">Contextualized query</div>
          <p className="mt-1 leading-relaxed">{trace.contextualizedQuery || trace.rawQuery || '—'}</p>
        </div>
      </section>

      {/* 1-hour TTL & Turn Counter */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              1-Hour Inactivity TTL Window
            </span>
            <span className="font-mono text-emerald-700 dark:text-emerald-300">
              {ttlMins}m {ttlRemSecs}s remaining
            </span>
          </div>
          <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div style={{ width: `${ttlPct}%` }} className="h-full bg-emerald-500 rounded-full" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5 font-semibold">
              <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              ConversationMemoryService Window
            </div>
            <div className="font-mono text-[11px] text-slate-500 mt-0.5">
              {trace.conversationId}
            </div>
          </div>
          <div className="px-3 py-1 rounded-lg bg-sky-100 dark:bg-sky-500/15 border border-sky-300 dark:border-sky-500/30 font-mono text-sm font-bold text-sky-800 dark:text-sky-300">
            Turn {trace.turnNumber} / {trace.maxTurns}
          </div>
        </div>
      </div>

      {/* Exact Context Injected Trace */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-slate-900 dark:text-slate-200">Prompt Context Injected Trace</h4>
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy Block'}
          </button>
        </div>
        <pre className="p-3 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 font-mono text-[11px] text-amber-200 whitespace-pre-wrap">
          {trace.contextInjectedBlock}
        </pre>
      </div>

      {/* Active Entities JSON Chips */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-2.5">
        <h4 className="font-semibold text-slate-900 dark:text-slate-200">active_entities State</h4>
        {Object.keys(trace.activeEntities || {}).length === 0 ? (
          <p className="text-slate-500 italic">No persistent entities stored for this trace.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {Object.entries(trace.activeEntities).map(([key, val]) => (
              <div
                key={key}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] flex items-center gap-1.5"
              >
                <span className="text-slate-600 dark:text-slate-400">{key}:</span>
                <span className={val === null ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-300'}>
                  {val === null ? 'null (cleared)' : JSON.stringify(val)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Topic Shift Event Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-2.5">
        <h4 className="font-semibold text-slate-900 dark:text-slate-200">Topic-Shift Guardrail Events</h4>
        {!trace.topicShiftEvents?.length ? (
          <p className="text-slate-500">No topic shift triggered in this turn.</p>
        ) : (
          trace.topicShiftEvents.map((ev, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <div className="font-semibold text-amber-900 dark:text-amber-200">
                  Turn {ev.atTurn}: {ev.fromIntent} → {ev.toIntent}
                </div>
                <p className="text-slate-700 dark:text-slate-300">{ev.reason}</p>
                <div className="font-mono text-[10px] text-amber-700 dark:text-amber-300">
                  Cleared keys: {ev.clearedKeys.join(', ')}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
