import React, { useState, useEffect, useCallback } from 'react';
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
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { INTENT_CLASSES, INTENT_META } from '../../data/mockTraces';
import { useTheme } from '../../context/ThemeContext';
import {
  getKpiSummary,
  listTraces,
  getTraceById,
  getPipelineTopology,
  listSessions,
  getContextPreview,
  resetSessionWindow,
  getPromptAndModelRegistry,
  getRagAndCacheAnalytics,
} from '../../services/mockTelemetryAdapter';
import {
  getObservabilityOverview,
  getTraces,
  getTraceDetail,
  getPipelineMetrics,
  getActiveSessions,
  getSessionContextPreview,
  resetActiveSession,
  getModelRegistry,
  getRagCacheAnalytics as getLiveRagCacheAnalytics,
} from '../../services/observabilityApi';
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
const TRACE_PAGE_SIZE = 25;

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
  const [demoMode, setDemoMode] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [sourceNotice, setSourceNotice] = useState('');
  const [traceError, setTraceError] = useState('');
  const [tracePage, setTracePage] = useState(1);
  const [traceCount, setTraceCount] = useState(0);
  const [isTracesLoading, setIsTracesLoading] = useState(false);

  const [kpi, setKpi] = useState(null);
  const [topology, setTopology] = useState({ zones: [], nodes: [], edges: [] });
  const [traces, setTraces] = useState([]);
  const [selectedTrace, setSelectedTrace] = useState(null);
  const [traceDetailLoading, setTraceDetailLoading] = useState(false);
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

  const refreshDashboard = useCallback(() => setRefreshTick((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    const load = async () => {
      if (demoMode) {
        const [kpiRes, topoRes, sessRes, regRes, ragRes] = await Promise.all([
          getKpiSummary(),
          getPipelineTopology(),
          listSessions(),
          getPromptAndModelRegistry(),
          getRagAndCacheAnalytics(),
        ]);
        if (!active) return;
        setKpi(kpiRes);
        setTopology(topoRes);
        setSessions(sessRes);
        setRegistry(regRes);
        setRagAnalytics(ragRes);
        setSourceNotice('Demo data is active.');
        setIsLoading(false);
        return;
      }

      const [overviewResult, topologyResult, sessionsResult, registryResult, ragResult] = await Promise.allSettled([
        getObservabilityOverview(),
        getPipelineTopology(),
        getActiveSessions(),
        getModelRegistry(),
        getLiveRagCacheAnalytics(),
      ]);
      if (!active) return;
      const usingFallback = [];
      const [mockKpi, mockTopology, mockSessions, mockRegistry, mockRag] = await Promise.all([
        getKpiSummary(),
        getPipelineTopology(),
        listSessions(),
        getPromptAndModelRegistry(),
        getRagAndCacheAnalytics(),
      ]);
      if (!active) return;

      if (overviewResult.status === 'fulfilled') {
        const overview = overviewResult.value || {};
        const cacheValue = overview.cache || {};
        const cacheRows = Array.isArray(cacheValue)
          ? cacheValue
          : Object.entries(cacheValue).map(([name, value]) => ({ name, ...value }));
        const cacheBreakdown = cacheRows.map((item) => {
          const hitRate = Number(item.hit_percentage ?? item.hit_rate ?? item.hit_percent ?? item.hit_pct ?? item.hitRate ?? 0);
          return {
            name: item.name || item.tier || item.layer || 'Cache',
            rate: hitRate <= 1 ? hitRate * 100 : hitRate,
          };
        });
        setKpi({
          ...mockKpi,
          totalTraces24h: Number(overview.total_traces ?? overview.total_traces_24h ?? 0),
          p50LatencyMs: Number(overview.p50_latency_ms ?? 0),
          p95LatencyMs: Number(overview.p95_latency_ms ?? 0),
          tokensPerSec: Number(overview.avg_tokens_per_sec ?? 0),
          avgTtftMs: Number(overview.avg_ttft_ms ?? 0),
          processRamMb: Number(overview.process_ram_mb ?? 0),
          cacheBreakdown,
          cacheHitOverall: cacheBreakdown.length
            ? Number((cacheBreakdown.reduce((sum, item) => sum + item.rate, 0) / cacheBreakdown.length).toFixed(1))
            : 0,
          sparkline: [],
          totalDeltaPct: '',
          llmModel: overview.model_name || 'Live model metrics',
        });
      } else {
        setKpi(mockKpi);
        usingFallback.push('overview');
      }

      if (topologyResult.status === 'fulfilled') {
        try {
          setTopology(await getPipelineMetrics(topologyResult.value));
        } catch {
          setTopology(mockTopology);
          usingFallback.push('graph metrics');
        }
      } else {
        setTopology(mockTopology);
        usingFallback.push('pipeline graph');
      }
      setSessions(
        sessionsResult.status === 'fulfilled' && sessionsResult.value.length
          ? sessionsResult.value
          : (usingFallback.push('sessions'), mockSessions)
      );
      setRegistry(
        registryResult.status === 'fulfilled' && registryResult.value.models.length
          ? registryResult.value
          : (usingFallback.push('registry'), mockRegistry)
      );
      setRagAnalytics(
        ragResult.status === 'fulfilled' && ragResult.value.recentRrfSamples.length
          ? ragResult.value
          : (usingFallback.push('RAG samples'), mockRag)
      );
      setSourceNotice(usingFallback.length
        ? `Demo fallback active for ${usingFallback.join(', ')}.`
        : 'Live API data');
      setIsLoading(false);
    };

    load().catch((error) => {
      if (!active) return;
      console.error('Unable to load observability dashboard:', error);
      setSourceNotice('Unable to load dashboard data.');
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [demoMode, refreshTick]);

  useEffect(() => {
    let active = true;
    const loadTraces = async () => {
      setIsTracesLoading(true);
      setTraceError('');
      let nextTraces;
      const getDemoPage = async () => {
        const demoTraces = await listTraces(filters);
        const fallbackPage = Math.min(tracePage, Math.max(1, Math.ceil(demoTraces.length / TRACE_PAGE_SIZE)));
        if (fallbackPage !== tracePage) setTracePage(fallbackPage);
        setTraceCount(demoTraces.length);
        return demoTraces.slice((fallbackPage - 1) * TRACE_PAGE_SIZE, fallbackPage * TRACE_PAGE_SIZE);
      };

      try {
        if (demoMode) {
          nextTraces = await getDemoPage();
        } else {
          try {
            const result = await getTraces(filters, {
              limit: TRACE_PAGE_SIZE,
              offset: (tracePage - 1) * TRACE_PAGE_SIZE,
            });
            if (!active) return;
            setTraceCount(result.count);
            const lastPage = Math.max(1, Math.ceil(result.count / TRACE_PAGE_SIZE));
            if (tracePage > lastPage) {
              setTracePage(lastPage);
              return;
            }
            if (result.traces.length) {
              nextTraces = result.traces.slice(0, TRACE_PAGE_SIZE);
            } else {
              nextTraces = await getDemoPage();
              setSourceNotice('No live traces returned; showing matching demo scenarios.');
            }
          } catch (error) {
            if (!active) return;
            nextTraces = await getDemoPage();
            setTraceError(error.message);
            setSourceNotice('Live API unavailable; showing demo traces.');
          }
        }
        if (!active) return;
        setTraces(nextTraces);
        setSelectedTrace((prev) => (prev && nextTraces.some((trace) => trace.id === prev.id) ? prev : null));
      } catch (error) {
        if (active) setTraceError(error.message);
      } finally {
        if (active) setIsTracesLoading(false);
      }
    };
    loadTraces().catch((error) => {
      if (active) setTraceError(error.message);
    });
    return () => {
      active = false;
    };
  }, [filters, demoMode, refreshTick, tracePage]);

  useEffect(() => {
    if (!autoRefresh || !['traces', 'sessions'].includes(activeNav)) return undefined;
    const timer = setInterval(refreshDashboard, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, activeNav, refreshDashboard]);

  const handleSelectTrace = async (trace) => {
    setTraceDetailLoading(true);
    setInspectedNode(null);
    try {
      if (demoMode) {
        setSelectedTrace(await getTraceById(trace.id));
      } else {
        try {
          setSelectedTrace(await getTraceDetail(trace.id));
        } catch (error) {
          setSelectedTrace(await getTraceById(trace.id));
          setSourceNotice(`Trace detail unavailable (${error.message}); showing demo detail.`);
        }
      }
    } finally {
      setTraceDetailLoading(false);
    }
  };

  const handleCloseTraceDetail = () => {
    setSelectedTrace(null);
    setInspectedNode(null);
  };

  const handleSelectNodeId = (nodeId) => {
    const found = topology.nodes.find((n) => n.id === nodeId);
    if (found) setInspectedNode(found);
  };

  const handleResetSession = async (session) => {
    if (demoMode) {
      setSessions(await resetSessionWindow(session.id));
      return;
    }
    await resetActiveSession(session);
    setSessions(await getActiveSessions());
    refreshDashboard();
  };

  const loadSessionContextPreview = useCallback(async (session) => {
    if (demoMode) return getContextPreview(session);
    try {
      const response = await getSessionContextPreview(session);
      const context = typeof response === 'string'
        ? response
        : response?.context || response?.context_preview || response?.context_text || response?.prompt_context || response?.text || '';
      const text = typeof context === 'string' ? context : context.text || context.context_text || context.prompt_context || '';
      return { text, json: response };
    } catch (error) {
      setSourceNotice(`Session context unavailable (${error.message}); showing demo context.`);
      return getContextPreview(session);
    }
  }, [demoMode]);

  const resetFilters = () => {
    setTracePage(1);
    setFilters({
      search: '',
      intent: 'ALL',
      track: 'ALL',
      status: 'ALL',
      languageTag: 'ALL',
    });
  };

  const updateTraceFilters = (updater) => {
    setTracePage(1);
    setFilters(updater);
  };

  const tracePageCount = Math.max(1, Math.ceil(traceCount / TRACE_PAGE_SIZE));
  const firstTraceOnPage = traceCount === 0 ? 0 : (tracePage - 1) * TRACE_PAGE_SIZE + 1;
  const lastTraceOnPage = Math.min(tracePage * TRACE_PAGE_SIZE, traceCount);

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
            onClick={() => {
              setDemoMode((current) => !current);
              setSelectedTrace(null);
              setTracePage(1);
            }}
            title={demoMode ? 'Switch to live API data' : 'Switch to demo scenarios'}
            className={`w-full flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
              demoMode
                ? 'bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
                : 'bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${demoMode ? 'bg-amber-500' : 'bg-emerald-500'}`} />
            {!sidebarCollapsed && <span>{demoMode ? 'Demo Data' : 'Live API'}</span>}
          </button>
          {!sidebarCollapsed && (
            <div className="px-1 text-[9px] text-slate-500 truncate" title={sourceNotice}>
              {sourceNotice}
            </div>
          )}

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
            {!kpi && (
              <div className="px-4 py-3 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                Loading observability overview…
              </div>
            )}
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
                        {Number(kpi.totalTraces24h || 0).toLocaleString()}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        {kpi.totalDeltaPct || (isLoading ? 'Loading…' : '')}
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
                  <div className="text-[10px] font-mono text-slate-500">{kpi.llmModel}{kpi.processRamMb ? ` • ${kpi.processRamMb} MB RAM` : ''}</div>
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
                  onChange={(e) => updateTraceFilters((f) => ({ ...f, search: e.target.value }))}
                  placeholder="Search trace_id, deviceId, conversation_id, or query..."
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                value={filters.intent}
                onChange={(e) => updateTraceFilters((f) => ({ ...f, intent: e.target.value }))}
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
                onChange={(e) => updateTraceFilters((f) => ({ ...f, track: e.target.value }))}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Track: All</option>
                <option value="Track A">Track A</option>
                <option value="Track B Vision">Track B Vision</option>
              </select>

              <select
                value={filters.status}
                onChange={(e) => updateTraceFilters((f) => ({ ...f, status: e.target.value }))}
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
                onChange={(e) => updateTraceFilters((f) => ({ ...f, languageTag: e.target.value }))}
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
              <button
                type="button"
                onClick={refreshDashboard}
                disabled={isLoading || isTracesLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-700 dark:text-slate-300"
              >
                <RefreshCw className={`w-3 h-3 ${isLoading || isTracesLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                <input type="checkbox" checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} />
                Auto 15s
              </label>
              <span className="text-[10px] text-slate-500" role="status">{sourceNotice}</span>
              {traceError && <span className="text-[10px] text-rose-600 dark:text-rose-400">{traceError}</span>}
            </div>

            {/* Live Traces Workspace: Full-Width Table by Default; on Row Click -> 2-Col Summary Left + Graph Right */}
            <div className="flex-1 flex min-h-0 overflow-hidden">
              {!selectedTrace ? (
                <div className="relative flex-1 flex flex-col min-w-0 bg-white dark:bg-slate-950">
                  <TraceTable
                    traces={traces}
                    selectedTraceId={null}
                    onSelectTrace={handleSelectTrace}
                    isLoading={isTracesLoading}
                  />
                  {traceDetailLoading && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-white/40 dark:bg-slate-950/40 text-xs text-slate-600 dark:text-slate-300">
                      Loading trace detail…
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2 text-[11px] text-slate-500">
                    <span>
                      Showing {firstTraceOnPage}–{lastTraceOnPage} of {traceCount} traces
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Previous trace page"
                        disabled={tracePage <= 1 || isTracesLoading}
                        onClick={() => setTracePage((page) => Math.max(1, page - 1))}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-3 h-3" />
                        Previous
                      </button>
                      <span className="font-mono whitespace-nowrap">Page {tracePage} of {tracePageCount}</span>
                      <button
                        type="button"
                        aria-label="Next trace page"
                        disabled={tracePage >= tracePageCount || isTracesLoading}
                        onClick={() => setTracePage((page) => Math.min(tracePageCount, page + 1))}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Next
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Left 2-Column Summary (Header Elements | Row Elements) */}
                  <div className="w-[300px] xl:w-[336px] flex-shrink-0 border-r border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-950">
                    <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleCloseTraceDetail}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>All Traces</span>
                      </button>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        Selected Row
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <tr>
                            <th className="py-2 pl-3 pr-2 font-semibold w-[38%]">Field</th>
                            <th className="py-2 pl-2 pr-3 font-semibold">Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Trace ID</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[11px] text-slate-900 dark:text-slate-100 break-all">{selectedTrace.id}</td>
                          </tr>
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Timestamp</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">{selectedTrace.displayTime}</td>
                          </tr>
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Query</td>
                            <td className="py-2 pl-2 pr-3 text-slate-900 dark:text-slate-100 font-medium">{selectedTrace.rawQuery}</td>
                          </tr>
                          {selectedTrace.contextualizedQuery !== selectedTrace.rawQuery && (
                            <tr>
                              <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Rewritten</td>
                              <td className="py-2 pl-2 pr-3 text-emerald-700 dark:text-emerald-300">{selectedTrace.contextualizedQuery}</td>
                            </tr>
                          )}
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Intent</td>
                            <td className="py-2 pl-2 pr-3">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                                  (INTENT_META[selectedTrace.intent] || INTENT_META.OUT_OF_SCOPE_GENERAL).badgeClass
                                }`}
                              >
                                {selectedTrace.intent}
                              </span>
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Path</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">{selectedTrace.pathType} ({selectedTrace.track})</td>
                          </tr>
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Status</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">{selectedTrace.status}</td>
                          </tr>
                          {selectedTrace.evalSummary && (
                            <>
                              <tr>
                                <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">FCR</td>
                                <td className="py-2 pl-2 pr-3">
                                  <span
                                    className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${
                                      selectedTrace.evalSummary.fcrStatus === 'PASS'
                                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                        : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                                    }`}
                                  >
                                    {selectedTrace.evalSummary.fcrStatus === 'PASS' ? 'FCR: PASS' : 'LEAK DETECTED'}
                                  </span>
                                </td>
                              </tr>
                              <tr>
                                <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Faithfulness</td>
                                <td className="py-2 pl-2 pr-3 font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                                  {selectedTrace.evalSummary.faithfulness.toFixed(2)}
                                </td>
                              </tr>
                            </>
                          )}
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Total</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[11px] text-slate-900 dark:text-slate-100">{selectedTrace.totalMs}ms</td>
                          </tr>
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Language</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">{selectedTrace.languageTag}</td>
                          </tr>
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Device ID</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">{selectedTrace.deviceId}</td>
                          </tr>
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Conv ID</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[10px] text-slate-600 dark:text-slate-400 break-all">{selectedTrace.conversationId}</td>
                          </tr>
                          <tr>
                            <td className="py-2 pl-3 pr-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">Turn</td>
                            <td className="py-2 pl-2 pr-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">{selectedTrace.turnNumber} / {selectedTrace.maxTurns}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right Remaining Space: Detailed Trace View & Pipeline Execution Graph */}
                  <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-50 dark:bg-slate-950">
                  {/* Selected Trace Header & Sub-tabs */}
                  <div className="px-4 pt-2.5 pb-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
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
                        { id: 'graph', label: 'Pipeline Execution' },
                        { id: 'waterfall', label: 'Timeline Waterfall' },
                        { id: 'context', label: 'Context & Thread' },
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
                </>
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
          <SessionInspector
            sessions={sessions}
            onResetSession={handleResetSession}
            onGetContextPreview={loadSessionContextPreview}
            onRefresh={refreshDashboard}
            autoRefresh={autoRefresh}
            onAutoRefreshChange={setAutoRefresh}
            isLoading={isLoading}
            sourceNotice={sourceNotice}
            demoMode={demoMode}
          />
        )}

        {/* VIEW 4: PROMPT & MODEL REGISTRY */}
        {activeNav === 'prompts' && <PromptModelRegistry registry={registry} />}

        {/* VIEW 5: RAG & CACHE ANALYTICS */}
        {activeNav === 'rag' && <RagCacheAnalytics analytics={ragAnalytics} />}

        {/* VIEW 6: EVALUATIONS & GUARDRAILS */}
        {activeNav === 'evaluations' && <EvaluationsDashboard demoMode={demoMode} />}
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
