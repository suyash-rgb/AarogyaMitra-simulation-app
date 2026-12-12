import React, { useState, useEffect } from 'react';
import { RotateCcw, Clock, Code, FileText, Layers, ArrowRightLeft, RefreshCw } from 'lucide-react';
import { INTENT_META } from '../../data/mockTraces';

function formatTtl(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s remaining`;
}

export default function SessionInspector({
  sessions,
  onResetSession,
  onGetContextPreview,
  onRefresh,
  autoRefresh,
  onAutoRefreshChange,
  isLoading,
  sourceNotice,
  demoMode,
}) {
  const [selectedId, setSelectedId] = useState(sessions[0]?.id || null);
  const [previewMode, setPreviewMode] = useState('text'); // 'text' | 'json'
  const [previewData, setPreviewData] = useState({ text: '', json: {} });
  const [resetBanner, setResetBanner] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  const selectedSession = sessions.find((s) => s.id === selectedId) || sessions[0] || null;

  useEffect(() => {
    let active = true;
    if (!selectedSession) {
      setPreviewData({ text: '', json: {} });
      return () => {
        active = false;
      };
    }
    setPreviewLoading(true);
    setActionError('');
    onGetContextPreview(selectedSession)
      .then((res) => {
        if (active) setPreviewData({
          text: typeof res.text === 'string' ? res.text : '',
          json: res.json || {},
        });
      })
      .catch((error) => {
        if (active) setActionError(`Unable to load session context: ${error.message}`);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSession, onGetContextPreview]);

  const handleReset = async () => {
    if (!selectedSession) return;
    setIsResetting(true);
    setActionError('');
    try {
      await onResetSession(selectedSession);
      setResetBanner(true);
      setTimeout(() => setResetBanner(false), 2200);
    } catch (error) {
      setActionError(`Unable to reset the session window: ${error.message}`);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="flex-1 flex min-h-0 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left List of Sessions */}
      <div className="w-[36%] min-w-[300px] border-r border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-900/40">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Active Memory Sessions
            </h2>
            <p className="text-[11px] text-slate-500">Keyed by (deviceId, conversation_id)</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-700 dark:text-slate-300">
              {sessions.length} active
            </span>
            <button type="button" onClick={onRefresh} disabled={isLoading} title="Refresh sessions" className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <label className="flex items-center gap-1 text-[10px] text-slate-500">
              <input type="checkbox" checked={autoRefresh} onChange={(event) => onAutoRefreshChange(event.target.checked)} />
              15s
            </label>
          </div>
        </div>
        <div className="px-4 pb-2 text-[10px] text-slate-500" role="status">{sourceNotice}</div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200/80 dark:divide-slate-800/80">
          {!sessions.length && (
            <div className="p-6 text-center text-xs text-slate-500">
              {isLoading ? 'Loading active sessions…' : 'No active sessions are available.'}
            </div>
          )}
          {sessions.map((sess) => {
            const isSelected = sess.id === selectedSession?.id;
            const intentMeta = INTENT_META[sess.activeIntent] || INTENT_META.OUT_OF_SCOPE_GENERAL;
            const ttlPct = Math.round((sess.ttlRemainingSec / sess.ttlTotalSec) * 100);

            return (
              <div
                key={sess.id}
                onClick={() => setSelectedId(sess.id)}
                className={`p-3.5 cursor-pointer transition-colors border-l-2 ${
                  isSelected
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 border-l-emerald-500 dark:border-l-emerald-400'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border-l-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {sess.userLabel}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                    {sess.turnCount} / {sess.maxTurns}
                  </span>
                </div>

                <div className="mt-1 font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {sess.deviceId} • {sess.conversationId}
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${intentMeta.badgeClass}`}
                  >
                    {intentMeta.shortLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                    <Clock className="w-3 h-3" />
                    {formatTtl(sess.ttlRemainingSec)}
                  </span>
                </div>

                <div className="mt-2 h-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div style={{ width: `${ttlPct}%` }} className="h-full bg-emerald-500/80" />
                </div>

                {Object.keys(sess.activeEntities || {}).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {Object.entries(sess.activeEntities).map(([k, v]) => (
                      <span
                        key={k}
                        className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[9px] text-slate-700 dark:text-slate-300"
                      >
                        {k}={v === null ? 'null' : String(v)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Pane: Bilingual History & Context Preview */}
      {selectedSession && (
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="px-5 py-3 bg-white dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{selectedSession.userLabel}</h3>
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                deviceId: {selectedSession.deviceId} &nbsp;|&nbsp; conversation_id: {selectedSession.conversationId}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {resetBanner && (
                <span className="px-2.5 py-1 rounded bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 text-xs">
                    Window reset {demoMode ? '(demo)' : ''}
                </span>
              )}
              <button
                onClick={handleReset}
                  disabled={isResetting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-medium transition-colors"
              >
                  <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
                  {isResetting ? 'Resetting…' : 'Reset Window'}
              </button>
            </div>
          </div>
          {actionError && <p className="px-5 py-2 text-xs text-rose-600 dark:text-rose-400" role="alert">{actionError}</p>}

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Bilingual Turn History */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  Bilingual Turn History (content_native vs content_en)
                </h4>
                <span className="text-[11px] font-mono text-slate-500">
                  Turn {selectedSession.turnCount} / {selectedSession.maxTurns}
                </span>
              </div>

              {!selectedSession.messages?.length ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-500">
                  Session memory window is empty (reset). New turns will populate here.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {                  selectedSession.messages.map((msg, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        <span
                          className={`px-1.5 py-0.5 rounded font-semibold ${
                            msg.role === 'user'
                              ? 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                          }`}
                        >
                          Turn {msg.turn} • {msg.role.toUpperCase()}
                        </span>
                        <span>
                          {msg.languageTag} • {msg.timestamp}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80">
                          <div className="text-[10px] font-mono text-slate-500 mb-1">
                            content_native (Patient UI)
                          </div>
                          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{msg.contentNative}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80">
                          <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400/80 mb-1">
                            content_en (Sent to Qwen3.5-2B)
                          </div>
                          <p className="text-emerald-900 dark:text-emerald-100 leading-relaxed">{msg.contentEn}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* /api/v1/conversations/context-preview */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-200 font-mono">
                    GET /api/v1/conversations/context-preview
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Exact rolling context block injected into prompts.py
                  </p>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5 text-[11px]">
                  <button
                    onClick={() => setPreviewMode('text')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium ${
                      previewMode === 'text'
                        ? 'bg-white dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shadow-sm dark:shadow-none'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <FileText className="w-3 h-3" /> Text
                  </button>
                  <button
                    onClick={() => setPreviewMode('json')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium ${
                      previewMode === 'json'
                        ? 'bg-white dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shadow-sm dark:shadow-none'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Code className="w-3 h-3" /> JSON
                  </button>
                </div>
              </div>

              <pre className="p-3 rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 font-mono text-[11px] text-amber-200 whitespace-pre-wrap overflow-x-auto">
                {previewLoading
                  ? 'Loading exact context preview…'
                  : previewMode === 'text'
                  ? previewData.text || 'No context preview was returned.'
                  : JSON.stringify(previewData.json, null, 2)}
              </pre>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
