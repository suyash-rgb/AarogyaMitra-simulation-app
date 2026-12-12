import React, { useState, useEffect } from 'react';
import { Database, Zap, Layers, Maximize2, Minimize2 } from 'lucide-react';

export default function RagCacheAnalytics({ analytics }) {
  const [isCacheMaximized, setIsCacheMaximized] = useState(false);

  useEffect(() => {
    if (!isCacheMaximized) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsCacheMaximized(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCacheMaximized]);

  if (!analytics) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500">
        Loading RAG and cache analytics…
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-5 space-y-6 text-slate-900 dark:text-slate-100">
      {/* Cache Layer Breakdown (Maximizable Widget) */}
      <section
        className={
          isCacheMaximized
            ? 'fixed inset-0 z-40 bg-slate-50 dark:bg-slate-950 p-6 overflow-y-auto space-y-4'
            : 'space-y-3'
        }
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              In-Memory / Valkey Cache Hit &amp; Latency Savings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Edge-first caching across Translation, Laya Intent, Hybrid RAG, and WRR Audio TTS
            </p>
          </div>
          <button
            onClick={() => setIsCacheMaximized((v) => !v)}
            title={isCacheMaximized ? 'Minimize Cache Chart Widget (Esc)' : 'Maximize Cache Chart Widget'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            {isCacheMaximized ? (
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

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {analytics.cacheLayers.map((layer) => (
            <div
              key={layer.layer}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-3"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">{layer.layer}</div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">{layer.store}</div>
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold font-mono text-sky-700 dark:text-sky-300">{layer.hitRate}%</span>
                <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                  -{layer.avgSavedMs}ms / hit
                </span>
              </div>

              <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div style={{ width: `${layer.hitRate}%` }} className="h-full bg-sky-500 dark:bg-sky-400 rounded-full" />
              </div>

              <div className="flex justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                <span>HIT: {layer.hits}</span>
                <span>MISS: {layer.misses}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Qdrant & PostGIS Retrieval Backends */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Qdrant Vector Collections &amp; PostgreSQL / PostGIS Indices
          </h2>
        </div>

        {analytics.postgres_counts && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {Object.entries(analytics.postgres_counts).map(([name, count]) => (
              <div key={name} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">{name.replace(/_/g, ' ')}</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">{Number(count).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {analytics.collections.map((col) => (
            <div
              key={col.name}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 flex items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">{col.name}</div>
                <div className="text-xs text-slate-700 dark:text-slate-300">{col.backend}</div>
                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{col.vectors}</div>
                {col.status && <div className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">{col.status}</div>}
              </div>
              <div className="text-right font-mono text-[11px] space-y-1 flex-shrink-0">
                {col.avgVectorScore !== null && (
                  <div className="text-cyan-700 dark:text-cyan-300">Vec: {col.avgVectorScore}</div>
                )}
                {col.avgRrfScore !== null && (
                  <div className="text-emerald-700 dark:text-emerald-300">RRF: {col.avgRrfScore}</div>
                )}
                <div className="text-slate-500 dark:text-slate-400">P95: {col.p95RetrievalMs}ms</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* RRF Breakdown Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <span>Recent RRF &amp; Structured PG Field Injection Samples</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
              <tr>
                <th className="py-2 pr-3">Query / timestamp</th>
                <th className="py-2 px-2">Collection / trace</th>
                <th className="py-2 px-2 text-right">Vector</th>
                <th className="py-2 px-2 text-right">BM25 Hits</th>
                <th className="py-2 px-2 text-right">RRF Score</th>
                <th className="py-2 pl-3">PG Fields Injected</th>
                <th className="py-2 pl-3 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {analytics.recentRrfSamples.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 text-slate-900 dark:text-slate-100 font-medium">
                    {row.query}
                    {row.timestamp && <div className="mt-0.5 font-mono text-[10px] text-slate-500">{row.timestamp}</div>}
                    {row.top_scheme && <div className="mt-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">{row.top_scheme}</div>}
                  </td>
                  <td className="py-2.5 px-2 font-mono text-[11px] text-sky-700 dark:text-sky-300">
                    {row.collection}
                    {row.trace_id && <div className="mt-0.5 text-[10px] text-slate-500">{row.trace_id}</div>}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-cyan-700 dark:text-cyan-300">
                    {row.vector ?? row.vector_score ?? '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300">
                    {row.bm25Hits ?? '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-emerald-700 dark:text-emerald-300">
                    {row.rrf ?? row.rrf_score ?? '—'}
                  </td>
                  <td className="py-2.5 pl-3 font-mono text-[11px] text-amber-700 dark:text-amber-300">{row.pgFields ?? row.pg_fields_injected}</td>
                  <td className="py-2.5 pl-3 text-right font-mono text-[11px] text-slate-700 dark:text-slate-300">{row.durationMs ?? row.duration_ms ?? '—'}{row.durationMs || row.duration_ms ? 'ms' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
