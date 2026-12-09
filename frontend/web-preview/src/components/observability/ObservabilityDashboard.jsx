import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  GitFork,
  Users,
  FileCode2,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  MessageSquare,
  Cpu,
  Clock,
  Zap,
  RotateCcw,
  Sun,
  Moon,
  ShieldCheck,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { INTENT_CLASSES, INTENT_META } from '../../data/mockTraces';
import { useTheme } from '../../context/ThemeContext';
import {
  getKpiSummary,
  listTraces,
  getPipelineTopology,
  listSessions,
  resetSessionWindow,
  getPromptAndModelRegistry,
  getRagAndCacheAnalytics,
} from '../../services/mockTelemetryAdapter';
import TraceTable from './TraceTable';
import PipelineGraph from './PipelineGraph';
import SpanWaterfall from './SpanWaterfall';
import ContextThreadView from './ContextThreadView';
import NodeInspectorDrawer from './NodeInspectorDrawer';
import SessionInspector from './SessionInspector';
import PromptModelRegistry from './PromptModelRegistry';
import RagCacheAnalytics from './RagCacheAnalytics';
import EvaluationsDashboard from '../EvaluationsDashboard';

const NAV_ITEMS = [
  { id: 'traces', label: 'Live Traces', icon: Activity },
  { id: 'graph', label: 'Pipeline Graph', icon: GitFork },
  { id: 'sessions', label: 'Sessions & Memory', icon: Users },
  { id: 'prompts', label: 'Prompt & Model Registry', icon: FileCode2 },
  { id: 'rag', label: 'RAG & Cache Analytics', icon: Database },
  { id: 'evaluations', label: 'Evaluations & Guardrails', icon: ShieldCheck },
];

function MiniSparkline({ values = [] }) {
  if (!values.length) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = Math.max(1, max - min);
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 84;
      const y = 22 - ((v - min) / range) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width="84" height="24" className="overflow-visible">
      <polyline
        fill="none"
        stroke="#10b981"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export default function ObservabilityDashboard() {
  const { resolvedTheme, setTheme } = useTheme();
  const [activeNav, setActiveNav] = useState('traces');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Data state via telemetry adapter
  const [kpi, setKpi] = useState(null);
  const [topology, setTopology] = useState({ zones: [], nodes: [], edges: [] });
  const [traces, setTraces] = useState([]);
  const [selectedTrace, setSelectedTrace] = useState(null);
  const [isTableExpanded, setIsTableExpanded] = useState(false);
  const [activeTraceTab, setActiveTraceTab] = useState('graph'); // 'graph' | 'waterfall' | 'context'
  const [inspectedNode, setInspectedNode] = useState(null);

  const [sessions, setSessions] = useState([]);
  const [registry, setRegistry] = useState(null);
  const [ragAnalytics, setRagAnalytics] = useState(null);

  // Filters
  const [filters, setFilters] = useState({
    search: '',
    intent: 'ALL',
    track: 'ALL',
    status: 'ALL',
    languageTag: 'ALL',
  });

  useEffect(() => {
    Promise.all([
      getKpiSummary(),
      getPipelineTopology(),
      listSessions(),
      getPromptAndModelRegistry(),
      getRagAndCacheAnalytics(),
    ]).then(([kpiRes, topoRes, sessRes, regRes, ragRes]) => {
      setKpi(kpiRes);
      setTopology(topoRes);
      setSessions(sessRes);
      setRegistry(regRes);
      setRagAnalytics(ragRes);
    });
  }, []);

  useEffect(() => {
    listTraces(filters).then((filtered) => {
      setTraces(filtered);
      setSelectedTrace((prev) => {
        if (prev && filtered.some((t) => t.id === prev.id)) return prev;
        return null;
      });
    });
  }, [filters]);

  const handleSelectTrace = (trace) => {
    if (!selectedTrace) {
      setIsTableExpanded(false);
    }
    setSelectedTrace(trace);
    setInspectedNode(null);
  };

  const handleCloseTraceDetail = () => {
    setSelectedTrace(null);
    setInspectedNode(null);
    setIsTableExpanded(false);
  };

  const handleSelectNodeId = (nodeId) => {
    const found = topology.nodes.find((n) => n.id === nodeId);
    if (found) setInspectedNode(found);
  };

  const handleResetSession = async (sessionId) => {
    const updated = await resetSessionWindow(sessionId);
    setSessions(updated);
  };

  const resetFilters = () => {
    setFilters({
      search: '',
      intent: 'ALL',
      track: 'ALL',
      status: 'ALL',
      languageTag: 'ALL',
    });
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-sans">
      {/* Persistent Left Navigation Sidebar */}
      <aside
        className={`flex-shrink-0 bg-white dark:bg-slate-900/95 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-all duration-200 ${
          sidebarCollapsed ? 'w-[64px]' : 'w-[220px]'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="px-3.5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2">
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  AarogyaMitra
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                  Edge-First Telemetry
                </div>
                <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-700 dark:text-slate-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                  Local CPU • Valkey
                </div>
              </div>
            )}
            <button
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Nav Links */}
          <nav className="p-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveNav(item.id);
                    setInspectedNode(null);
                  }}
                  title={item.label}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Controls: Theme Switch + WhatsApp Sim Link */}
        <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          <button
            onClick={toggleTheme}
            title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-full flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />
            )}
            {!sidebarCollapsed && (
              <span>{resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            )}
          </button>

          <Link
            to="/"
            title="Open WhatsApp Simulation"
            className="w-full flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            {!sidebarCollapsed && <span>WhatsApp Sim</span>}
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* VIEW 1: LIVE TRACES */}
        {activeNav === 'traces' && (
          <>
            {/* Top KPI Strip (4 compact cards) */}
            {kpi && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 p-3 border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50">
                {/* Card 1 */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-xs dark:shadow-none">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                      Total Traces (24h)
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                        {kpi.totalTraces24h.toLocaleString()}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        {kpi.totalDeltaPct}
                      </span>
                    </div>
                  </div>
                  <MiniSparkline values={kpi.sparkline} />
                </div>

                {/* Card 2 */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 flex flex-col justify-between shadow-xs dark:shadow-none">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                    P50 / P95 End-to-End Latency
                  </div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono">
                    <span className="text-lg font-bold text-slate-900 dark:text-white">
                      {(kpi.p50LatencyMs / 1000).toFixed(2)}s
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      / P95 {(kpi.p95LatencyMs / 1000).toFixed(2)}s
                    </span>
                  </div>
                </div>

                {/* Card 3 */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 flex flex-col justify-between shadow-xs dark:shadow-none">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                    <Cpu className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    LLM Tokens/Sec &amp; Avg TTFT
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2 font-mono">
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                      {kpi.tokensPerSec} tok/s • {kpi.avgTtftMs}ms TTFT
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">{kpi.llmModel}</div>
                </div>

                {/* Card 4 */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 flex flex-col justify-between shadow-xs dark:shadow-none">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <Zap className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                      Cache Hit (Mem / Valkey)
                    </span>
                    <span className="font-mono text-sky-700 dark:text-sky-300 font-bold">{kpi.cacheHitOverall}%</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {kpi.cacheBreakdown.map((item) => (
                      <span
                        key={item.name}
                        className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[9px] text-slate-700 dark:text-slate-300"
                      >
                        {item.name} <strong className="text-sky-700 dark:text-sky-300">{item.rate}%</strong>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Filter Bar */}
            <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/30 flex flex-wrap items-center gap-2 text-xs">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                  placeholder="Search trace_id, deviceId, conversation_id, or query..."
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                value={filters.intent}
                onChange={(e) => setFilters((f) => ({ ...f, intent: e.target.value }))}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Intent: All (6)</option>
                {INTENT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={filters.track}
                onChange={(e) => setFilters((f) => ({ ...f, track: e.target.value }))}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Track: All</option>
                <option value="Track A">Track A</option>
                <option value="Track B Vision">Track B Vision</option>
              </select>

              <select
                value={filters.status}
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Status: All</option>
                <option value="SUCCESS">SUCCESS</option>
                <option value="BYPASSED_LLM">BYPASSED_LLM</option>
                <option value="CACHE_HIT">CACHE_HIT</option>
                <option value="ERROR">ERROR</option>
              </select>

              <select
                value={filters.languageTag}
                onChange={(e) => setFilters((f) => ({ ...f, languageTag: e.target.value }))}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Lang: All</option>
                <option value="eng_Latn">eng_Latn</option>
                <option value="hin_Latn">hin_Latn</option>
                <option value="hin_Deva">hin_Deva</option>
                <option value="ben_Beng">ben_Beng</option>
              </select>

              <button
                onClick={resetFilters}
                title="Reset filters"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            {/* Live Traces Workspace: Full-Width Table by Default, Collapsible + Graph on Row Select */}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Trace Table Panel */}
              <div
                className={`flex flex-col bg-white dark:bg-slate-950 transition-all duration-200 ${
                  selectedTrace
                    ? isTableExpanded
                      ? 'h-[52%] min-h-[240px] border-b border-slate-200 dark:border-slate-800'
                      : 'h-[21%] min-h-[148px] max-h-[205px] border-b border-slate-200 dark:border-slate-800'
                    : 'flex-1 min-h-0'
                }`}
              >
                {selectedTrace && (
                  <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Live Traces ({traces.length})
                      </span>
                      <span className="hidden sm:inline-block text-[11px] font-mono text-emerald-700 dark:text-emerald-300 truncate">
                        Selected: {selectedTrace.id}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsTableExpanded((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        {isTableExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Collapse Table</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>Expand Table</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <TraceTable
                  traces={traces}
                  selectedTraceId={selectedTrace?.id}
                  onSelectTrace={handleSelectTrace}
                  isCompact={Boolean(selectedTrace && !isTableExpanded)}
                />
              </div>

              {/* Detailed Trace View & Pipeline Execution Graph (hidden until a row is clicked) */}
              {selectedTrace && (
                <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-slate-950">
                  {/* Selected Trace Header & Sub-tabs */}
                  <div className="px-4 pt-2.5 pb-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={handleCloseTraceDetail}
                          title="Back to full-width Live Traces table"
                          className="mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors flex-shrink-0"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Back</span>
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                              {selectedTrace.id}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                                (INTENT_META[selectedTrace.intent] || INTENT_META.OUT_OF_SCOPE_GENERAL)
                                  .badgeClass
                              }`}
                            >
                              {selectedTrace.intent}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-300">
                              {selectedTrace.status}
                            </span>
                            {selectedTrace.evalSummary && (
                              <>
                                <span
                                  className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${
                                    selectedTrace.evalSummary.fcrStatus === 'PASS'
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                      : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                                  }`}
                                >
                                  {selectedTrace.evalSummary.fcrStatus === 'PASS'
                                    ? 'FCR: PASS'
                                    : 'LEAK DETECTED'}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${
                                    selectedTrace.evalSummary.faithfulness >= 0.8
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                      : selectedTrace.evalSummary.faithfulness < 0.5
                                      ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                                      : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                                  }`}
                                >
                                  Faithfulness: {selectedTrace.evalSummary.faithfulness.toFixed(2)}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-slate-700 dark:text-slate-300 truncate">
                            <span className="text-slate-500">Query:</span> &ldquo;{selectedTrace.rawQuery}&rdquo;
                            {selectedTrace.contextualizedQuery !== selectedTrace.rawQuery && (
                              <span className="text-emerald-700 dark:text-emerald-300 ml-2">
                                → &ldquo;{selectedTrace.contextualizedQuery}&rdquo;
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 flex-shrink-0">
                        <div className="text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          <div>{selectedTrace.totalMs}ms • {selectedTrace.languageTag}</div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">
                            {selectedTrace.deviceId} • Turn {selectedTrace.turnNumber}/{selectedTrace.maxTurns}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleCloseTraceDetail}
                          title="Close trace detail"
                          aria-label="Close trace detail"
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Sub-tabs */}
                    <div className="flex items-center gap-1 mt-2 overflow-x-auto">
                      {[
                        { id: 'graph', label: 'Tab A — Pipeline Execution Graph' },
                        { id: 'waterfall', label: 'Tab B — Timeline Waterfall' },
                        { id: 'context', label: 'Tab C — Context & Thread' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTraceTab(tab.id)}
                          className={`px-3 py-1.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
                            activeTraceTab === tab.id
                              ? 'border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sub-tab Viewport */}
                  <div className="flex-1 min-h-0 relative overflow-hidden">
                    {activeTraceTab === 'graph' && (
                      <PipelineGraph
                        zones={topology.zones}
                        nodes={topology.nodes}
                        edges={topology.edges}
                        trace={selectedTrace}
                        selectedNodeId={inspectedNode?.id}
                        onSelectNode={(node) => setInspectedNode(node)}
                        mode="trace"
                      />
                    )}
                    {activeTraceTab === 'waterfall' && (
                      <SpanWaterfall
                        trace={selectedTrace}
                        selectedNodeId={inspectedNode?.id}
                        onSelectSpan={handleSelectNodeId}
                      />
                    )}
                    {activeTraceTab === 'context' && (
                      <ContextThreadView trace={selectedTrace} />
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* VIEW 2: FULL-SCREEN PIPELINE GRAPH */}
        {activeNav === 'graph' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  AarogyaMitra Edge Orchestration Map
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Interactive n8n-style topology with aggregate latency heatmap • Click any node to inspect specs
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                24h Aggregate Latency View
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <PipelineGraph
                zones={topology.zones}
                nodes={topology.nodes}
                edges={topology.edges}
                selectedNodeId={inspectedNode?.id}
                onSelectNode={(node) => setInspectedNode(node)}
                mode="aggregate"
              />
            </div>
          </div>
        )}

        {/* VIEW 3: SESSIONS & MEMORY */}
        {activeNav === 'sessions' && (
          <SessionInspector sessions={sessions} onResetSession={handleResetSession} />
        )}

        {/* VIEW 4: PROMPT & MODEL REGISTRY */}
        {activeNav === 'prompts' && <PromptModelRegistry registry={registry} />}

        {/* VIEW 5: RAG & CACHE ANALYTICS */}
        {activeNav === 'rag' && <RagCacheAnalytics analytics={ragAnalytics} />}

        {/* VIEW 6: EVALUATIONS & GUARDRAILS */}
        {activeNav === 'evaluations' && <EvaluationsDashboard />}
      </main>

      {/* Slide-Over Node Inspector Drawer */}
      <NodeInspectorDrawer
        node={inspectedNode}
        trace={activeNav === 'traces' ? selectedTrace : null}
        onClose={() => setInspectedNode(null)}
      />
    </div>
  );
}
