import React, { useState } from 'react';
import { Cpu, FileCode2, Copy, Check, Thermometer } from 'lucide-react';

export default function PromptModelRegistry({ registry }) {
  const [copiedId, setCopiedId] = useState(null);

  if (!registry) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500">
        Loading model and prompt registry…
      </div>
    );
  }

  const handleCopy = (id, text) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-5 space-y-6 text-slate-900 dark:text-slate-100">
      {(registry.processRamMb || Object.keys(registry.contextConfig || {}).length > 0) && (
        <section className="flex flex-wrap gap-2 text-[11px] font-mono">
          {registry.processRamMb && (
            <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              Process RAM: {registry.processRamMb} MB
            </span>
          )}
          {Object.entries(registry.contextConfig || {}).map(([key, value]) => (
            <span key={key} className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {key}: {value}
            </span>
          ))}
        </section>
      )}
      {/* Model Runtime Fleet */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Edge-First Model Runtime Registry
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Local CPU GGUF / ONNX / INT8 inference engines &amp; Track B hybrid vision fallbacks
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {registry.models.map((m) => (
            <div
              key={m.id || m.name}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{m.name || m.id}</h3>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold border ${
                      ['LOADED', 'READY', 'ACTIVE', 'RUNNING'].includes(String(m.status).toUpperCase())
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                        : 'bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30'
                    }`}
                  >
                    {m.status || 'UNKNOWN'}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-sky-700 dark:text-sky-300 truncate" title={m.artifact}>
                  {m.artifact}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{m.runtime}</div>
              </div>

              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
                <div>
                  <div className="text-slate-500">Quant</div>
                  <div className="text-slate-800 dark:text-slate-200">{m.quantization}</div>
                </div>
                <div>
                  <div className="text-slate-500">Avg Lat</div>
                  <div className="text-emerald-700 dark:text-emerald-300">{m.avgLatencyMs}ms</div>
                </div>
                <div>
                  <div className="text-slate-500">Avg TTFT</div>
                  <div className="text-emerald-700 dark:text-emerald-300">{m.avgTtftMs ?? m.avg_ttft_ms ?? '—'}{m.avgTtftMs || m.avg_ttft_ms ? 'ms' : ''}</div>
                </div>
                <div>
                  <div className="text-slate-500">RAM</div>
                  <div className="text-slate-800 dark:text-slate-200">                  {m.memoryMb ?? '—'} MB</div>
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-950 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800/80">
                {m.throughput || (m.tokens_per_sec ? `${m.tokens_per_sec} tok/s` : '—')}
              </div>
              {m.notes && <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.notes}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* SYSTEM_PROMPTS & Dynamic Templates */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            SYSTEM_PROMPTS &amp; Dynamic ChatML Templates
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Read-only snapshot of prompt templates injected by C1: Context Synthesizer
          </p>
        </div>

        <div className="space-y-3">
          {registry.systemPrompts.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 font-mono text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold">
                    {p.id}
                  </span>
                  <span className="font-mono text-xs text-slate-700 dark:text-slate-300">{p.file}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                    {p.version}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-700 dark:text-amber-300">
                    <Thermometer className="w-3 h-3" />
                    temp={p.temperature} • max={p.maxTokens}
                  </span>
                  <button
                    onClick={() => handleCopy(p.id, p.template)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200"
                  >
                    {copiedId === p.id ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedId === p.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <pre className="p-3 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-200 whitespace-pre-wrap overflow-x-auto">
                {p.template}
              </pre>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
