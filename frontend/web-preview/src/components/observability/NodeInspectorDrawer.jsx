import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Cpu, Database, Sparkles, GitBranch } from 'lucide-react';

export default function NodeInspectorDrawer({ node, trace, onClose }) {
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    if (!node) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [node, onClose]);

  if (!node) return null;

  const details = trace?.nodeDetails?.[node.id] || {};
  const span = trace?.spans?.find((s) => s.nodeId === node.id);

  const handleCopy = (key, value) => {
    navigator.clipboard?.writeText(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1400);
  };

  return (
    <div
      onClick={onClose}
      style={{ backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/25 dark:bg-slate-950/50 animate-backdropFade"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="node-inspector-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[700px] max-h-[85vh] bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 animate-modalIn"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 flex-shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 font-mono text-[11px] text-emerald-800 dark:text-emerald-300">
                {node.id}
              </span>
              <h3 id="node-inspector-title" className="text-sm font-semibold text-slate-900 dark:text-white">
                {node.label}
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{node.description}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Tier: {node.tier}
              </span>
              {span && (
                <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                  Duration: {span.durationMs}ms (offset +{span.startMs}ms)
                </span>
              )}
              {trace?.skippedNodes?.includes(node.id) && (
                <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                  SKIPPED IN TRACE
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close node inspector"
            title="Close (Esc)"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
        {/* Laya 6-Class Probabilities */}
        {details.layaProbabilities && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-200 font-semibold">
              <GitBranch className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Laya ModernBERT 6-Class Probabilities &amp; Slots</span>
            </div>
            <div className="space-y-2">
              {details.layaProbabilities.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                    <span className="text-emerald-700 dark:text-emerald-300">{(item.prob * 100).toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(2, item.prob * 100)}%` }}
                      className="h-full bg-indigo-500 dark:bg-indigo-400 rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* RAG Chunks Table */}
        {details.ragChunks && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-200 font-semibold">
              <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Hybrid RAG Chunks &amp; Postgres Fields Injected</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono">
                  <tr>
                    <th className="py-1.5 pr-2">Scheme / Doc</th>
                    <th className="py-1.5 px-2 text-right">Vec</th>
                    <th className="py-1.5 px-2 text-right">BM25</th>
                    <th className="py-1.5 px-2 text-right">RRF</th>
                    <th className="py-1.5 pl-2">PG Fields</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                  {details.ragChunks.map((c) => (
                    <tr key={c.scheme_id}>
                      <td className="py-2 pr-2">
                        <div className="font-medium text-slate-900 dark:text-slate-200">{c.scheme_name}</div>
                        <div className="font-mono text-[10px] text-slate-500">{c.scheme_id}</div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-cyan-700 dark:text-cyan-300">{c.vector_score}</td>
                      <td className="py-2 px-2 text-right font-mono text-slate-700 dark:text-slate-300">{c.lexical_hits}</td>
                      <td className="py-2 px-2 text-right font-mono text-emerald-700 dark:text-emerald-300">{c.rrf_score}</td>
                      <td className="py-2 pl-2 font-mono text-[10px] text-amber-700 dark:text-amber-300">{c.pg_injected}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Qwen3.5-2B ChatML Prompt & Metrics */}
        {details.formattedPrompt && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-200 font-semibold">
                <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Qwen3.5-2B ChatML Formatted Prompt</span>
              </div>
              <button
                onClick={() => handleCopy('prompt', details.formattedPrompt)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300"
              >
                {copiedKey === 'prompt' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                Copy
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-200 whitespace-pre-wrap overflow-x-auto">
              {details.formattedPrompt}
            </pre>

            {trace?.contextInjectedBlock && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Context Injected Block</span>
                  <button
                    onClick={() => handleCopy('ctx', trace.contextInjectedBlock)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-700 dark:text-slate-300"
                  >
                    {copiedKey === 'ctx' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <pre className="p-2.5 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 font-mono text-[11px] text-amber-200 whitespace-pre-wrap">
                  {trace.contextInjectedBlock}
                </pre>
              </div>
            )}
          </section>
        )}

        {/* Raw Input vs Output JSON */}
        <section className="grid grid-cols-1 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" /> Input Payload
              </span>
              <button
                onClick={() => handleCopy('in', details.input || { rawQuery: trace?.rawQuery })}
                className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1"
              >
                {copiedKey === 'in' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                Copy JSON
              </button>
            </div>
            <pre className="p-2.5 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 font-mono text-[11px] text-sky-200 overflow-x-auto">
              {JSON.stringify(details.input || { traceId: trace?.id, rawQuery: trace?.rawQuery }, null, 2)}
            </pre>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Output Payload
              </span>
              <button
                onClick={() => handleCopy('out', details.output || { status: span?.status || 'IDLE' })}
                className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1"
              >
                {copiedKey === 'out' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                Copy JSON
              </button>
            </div>
            <pre className="p-2.5 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-200 overflow-x-auto">
              {JSON.stringify(
                details.output || { status: span?.status || 'NOT_EXECUTED_IN_TRACE', duration_ms: span?.durationMs ?? 0 },
                null,
                2
              )}
            </pre>
          </div>
        </section>
        </div>
      </div>
    </div>
  );
}
