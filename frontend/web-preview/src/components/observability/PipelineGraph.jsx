import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  LocateFixed,
  Maximize2,
  Minimize2,
  Sun,
  Moon,
  Flame,
  Activity,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const NODE_W = 192;
const NODE_H = 62;
const CANVAS_W = 1900;
const CANVAS_H = 540;

const ZONE_STYLE_DARK = {
  sky: 'border-sky-500/35 bg-sky-950/20 text-sky-300',
  indigo: 'border-indigo-500/35 bg-indigo-950/20 text-indigo-300',
  violet: 'border-violet-500/35 bg-violet-950/20 text-violet-300',
  emerald: 'border-emerald-500/35 bg-emerald-950/20 text-emerald-300',
  teal: 'border-teal-500/35 bg-teal-950/20 text-teal-300',
};

const ZONE_STYLE_LIGHT = {
  sky: 'border-sky-300 bg-sky-50/80 text-sky-800',
  indigo: 'border-indigo-300 bg-indigo-50/80 text-indigo-800',
  violet: 'border-violet-300 bg-violet-50/80 text-violet-800',
  emerald: 'border-emerald-300 bg-emerald-50/80 text-emerald-800',
  teal: 'border-teal-300 bg-teal-50/80 text-teal-800',
};

function getHeatColor(ms, isLight) {
  if (!ms || ms === 0) {
    return isLight ? 'border-slate-300 bg-slate-100' : 'border-slate-600/50 bg-slate-900/70';
  }
  if (ms >= 600) {
    return isLight
      ? 'border-rose-500 bg-rose-50 shadow-[0_0_14px_rgba(244,63,94,0.18)]'
      : 'border-rose-500/80 bg-rose-950/50 shadow-[0_0_16px_rgba(244,63,94,0.22)]';
  }
  if (ms >= 140) {
    return isLight
      ? 'border-amber-500 bg-amber-50 shadow-[0_0_12px_rgba(245,158,11,0.16)]'
      : 'border-amber-500/75 bg-amber-950/40 shadow-[0_0_14px_rgba(245,158,11,0.18)]';
  }
  if (ms >= 40) {
    return isLight ? 'border-cyan-500 bg-cyan-50' : 'border-cyan-500/70 bg-cyan-950/35';
  }
  return isLight ? 'border-emerald-500 bg-emerald-50' : 'border-emerald-500/60 bg-emerald-950/30';
}

export default function PipelineGraph({
  zones = [],
  nodes = [],
  edges = [],
  trace = null,
  selectedNodeId = null,
  onSelectNode,
  mode = 'trace', // 'trace' | 'aggregate'
}) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef(null);
  const [zoom, setZoom] = useState(0.58);
  const [zoomInput, setZoomInput] = useState('58');
  const [pan, setPan] = useState({ x: 16, y: 16 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [canvasOverride, setCanvasOverride] = useState(null); // null -> follows app theme
  const [heatmapOn, setHeatmapOn] = useState(mode === 'aggregate');
  const [isMaximized, setIsMaximized] = useState(false);

  const lightCanvas = canvasOverride !== null ? canvasOverride : resolvedTheme === 'light';

  const applyZoom = useCallback((nextZoom) => {
    const clamped = Math.max(0.3, Math.min(2.0, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    setZoomInput(String(Math.round(clamped * 100)));
  }, []);

  const fitToViewport = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scaleX = (rect.width - 36) / CANVAS_W;
    const scaleY = (rect.height - 36) / CANVAS_H;
    const nextZoom = Math.max(0.32, Math.min(1.3, Math.min(scaleX, scaleY)));
    applyZoom(nextZoom);
    setPan({
      x: Math.max(12, Math.round((rect.width - CANVAS_W * nextZoom) / 2)),
      y: Math.max(12, Math.round((rect.height - CANVAS_H * nextZoom) / 2)),
    });
  }, [applyZoom]);

  useEffect(() => {
    const timer = setTimeout(fitToViewport, 30);
    window.addEventListener('resize', fitToViewport);
    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        fitToViewport();
      });
      observer.observe(containerRef.current);
    }
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', fitToViewport);
      if (observer) observer.disconnect();
    };
  }, [fitToViewport, isMaximized]);

  useEffect(() => {
    if (!isMaximized) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsMaximized(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMaximized]);

  if (!nodes.length) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500">
        Loading pipeline graph…
      </div>
    );
  }

  const handleManualZoomSubmit = () => {
    const parsed = parseInt(zoomInput, 10);
    if (!Number.isNaN(parsed)) {
      applyZoom(parsed / 100);
    } else {
      setZoomInput(String(Math.round(zoom * 100)));
    }
  };

  const nodeMap = {};
  nodes.forEach((n) => {
    nodeMap[n.id] = n;
  });

  const spanByNode = {};
  if (trace?.spans) {
    trace.spans.forEach((s) => {
      spanByNode[s.nodeId] = s;
    });
  }

  const getNodeStatus = (node) => {
    if (mode === 'aggregate') {
      return node.planned ? 'PLANNED' : 'AGGREGATE';
    }
    if (!trace) return 'IDLE';
    if (trace.cachedNodes?.includes(node.id)) return 'CACHE_HIT';
    if (trace.skippedNodes?.includes(node.id)) return 'SKIPPED';
    if (trace.executedNodes?.includes(node.id)) {
      if ((node.id === 'H1' || node.id === 'H6') && trace.status === 'BYPASSED_LLM') {
        return 'BYPASSED';
      }
      return 'EXECUTED';
    }
    if (node.planned) return 'PLANNED_DIM';
    return 'DIM';
  };

  const handleMouseDown = (e) => {
    if (e.target.closest('[data-node-card="true"]') || e.target.closest('[data-graph-toolbar="true"]')) {
      return;
    }
    setIsDragging(true);
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleWheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.06 : 0.06;
    applyZoom(zoom + delta);
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      className={`${
        isMaximized ? 'fixed inset-0 z-40' : 'relative w-full h-full'
      } overflow-hidden select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'} ${
        lightCanvas ? 'bg-slate-100 text-slate-900' : 'bg-[#080d17] text-slate-100'
      }`}
      style={{
        backgroundImage: lightCanvas
          ? 'radial-gradient(#cbd5e1 1px, transparent 1px)'
          : 'radial-gradient(#1e293b 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Top-Left Legend */}
      <div
        data-graph-toolbar="true"
        className={`absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] backdrop-blur ${
          lightCanvas
            ? 'bg-white/90 border-slate-300 text-slate-700'
            : 'bg-slate-900/90 border-slate-700/80 text-slate-300'
        }`}
      >
        {mode === 'trace' ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Executed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-400" /> Cache Hit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400" /> Bypassed LLM
            </span>
            <span className="inline-flex items-center gap-1.5 opacity-60">
              <span className="w-2 h-2 rounded-full bg-slate-500" /> Unexecuted
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-rose-400" /> Latency Heatmap
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">&lt;40ms</span>
            <span className="text-amber-600 dark:text-amber-400">140ms+</span>
            <span className="text-rose-600 dark:text-rose-400">600ms+</span>
          </>
        )}
      </div>

      {/* Top-Right Controls: Manual Zoom Entry + Fit + Canvas Theme + Maximize/Minimize */}
      <div
        data-graph-toolbar="true"
        className={`absolute top-3 right-3 z-20 flex items-center gap-1 p-1 rounded-lg border backdrop-blur ${
          lightCanvas
            ? 'bg-white/95 border-slate-300 text-slate-700 shadow-sm'
            : 'bg-slate-900/95 border-slate-700/80 text-slate-300'
        }`}
      >
        {mode === 'aggregate' && (
          <button
            onClick={() => setHeatmapOn((v) => !v)}
            title="Toggle latency heatmap"
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
              heatmapOn
                ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
                : 'hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Heatmap
          </button>
        )}

        <button
          onClick={() => applyZoom(zoom - 0.1)}
          title="Zoom Out"
          className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700/40"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>

        {/* Manual Zoom % Entry */}
        <div className="flex items-center">
          <input
            type="number"
            min={30}
            max={200}
            value={zoomInput}
            onChange={(e) => setZoomInput(e.target.value)}
            onBlur={handleManualZoomSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleManualZoomSubmit();
                e.currentTarget.blur();
              }
            }}
            aria-label="Manual zoom percentage"
            title="Enter zoom percentage (30–200%)"
            className={`w-11 text-center font-mono text-[11px] py-0.5 rounded border focus:outline-none focus:border-emerald-500 ${
              lightCanvas
                ? 'bg-slate-50 border-slate-300 text-slate-800'
                : 'bg-slate-950 border-slate-700 text-slate-200'
            }`}
          />
          <span className="ml-0.5 font-mono text-[10px] opacity-70">%</span>
        </div>

        <button
          onClick={() => applyZoom(zoom + 0.1)}
          title="Zoom In"
          className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700/40"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={fitToViewport}
          title="Fit Graph to Viewport"
          className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700/40"
        >
          <LocateFixed className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-slate-300 dark:bg-slate-700/60 mx-0.5" />

        <button
          onClick={() => setCanvasOverride(!lightCanvas)}
          title={lightCanvas ? 'Switch Canvas to Dark Slate' : 'Switch Canvas to Light Mode'}
          className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700/40"
        >
          {lightCanvas ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={() => setIsMaximized((v) => !v)}
          title={isMaximized ? 'Minimize Graph Widget (Esc)' : 'Maximize Graph Widget'}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
            isMaximized
              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
              : 'hover:bg-slate-200/70 dark:hover:bg-slate-700/40'
          }`}
        >
          {isMaximized ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Minimize</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Maximize</span>
            </>
          )}
        </button>
      </div>

      {/* Transformed Canvas */}
      <div
        className="origin-top-left relative"
        style={{
          width: `${CANVAS_W}px`,
          height: `${CANVAS_H}px`,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {/* Zone Containers */}
        {zones.map((zone) => {
          const zoneClasses = lightCanvas
            ? ZONE_STYLE_LIGHT[zone.accent]
            : ZONE_STYLE_DARK[zone.accent];
          return (
            <div
              key={zone.id}
              style={{
                left: `${zone.x}px`,
                top: `${zone.y}px`,
                width: `${zone.width}px`,
                height: `${zone.height}px`,
              }}
              className={`absolute rounded-xl border border-dashed ${zoneClasses}`}
            >
              <div className="px-3 py-1.5 text-[11px] font-semibold tracking-wide uppercase">
                {zone.title}
              </div>
            </div>
          );
        })}

        {/* SVG Edge Layer */}
        <svg width={CANVAS_W} height={CANVAS_H} className="absolute inset-0 pointer-events-none">
          <defs>
            <marker id="arrow-dim" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <polygon points="0 0, 7 3.5, 0 7" fill={lightCanvas ? '#94a3b8' : '#475569'} />
            </marker>
            <marker id="arrow-exec" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <polygon points="0 0, 7 3.5, 0 7" fill="#10b981" />
            </marker>
            <marker id="arrow-bypass" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <polygon points="0 0, 7 3.5, 0 7" fill="#f59e0b" />
            </marker>
          </defs>

          {edges.map((edge) => {
            const fromNode = nodeMap[edge.from];
            const toNode = nodeMap[edge.to];
            if (!fromNode || !toNode) return null;

            const x1 = fromNode.x + NODE_W;
            const y1 = fromNode.y + NODE_H / 2;
            const x2 = toNode.x;
            const y2 = toNode.y + NODE_H / 2;

            const sameColumn = Math.abs(fromNode.x - toNode.x) < 40;
            const pathD = sameColumn
              ? `M ${fromNode.x + NODE_W / 2} ${fromNode.y + NODE_H} C ${fromNode.x + NODE_W / 2} ${fromNode.y + NODE_H + 35}, ${toNode.x + NODE_W / 2} ${toNode.y - 35}, ${toNode.x + NODE_W / 2} ${toNode.y}`
              : `M ${x1} ${y1} C ${x1 + Math.max(40, (x2 - x1) * 0.45)} ${y1}, ${x2 - Math.max(40, (x2 - x1) * 0.45)} ${y2}, ${x2} ${y2}`;

            const isActive = mode === 'aggregate' || trace?.activeEdges?.includes(edge.id);
            const isBypassActive = isActive && edge.isBypass;

            let stroke = lightCanvas ? '#cbd5e1' : '#334155';
            let strokeWidth = 1.5;
            let opacity = mode === 'aggregate' ? 0.65 : 0.28;
            let marker = 'url(#arrow-dim)';
            let dashArray = edge.isBypass ? '5 4' : undefined;

            if (isBypassActive) {
              stroke = '#f59e0b';
              strokeWidth = 2.6;
              opacity = 1;
              marker = 'url(#arrow-bypass)';
              dashArray = '7 4';
            } else if (isActive && mode === 'trace') {
              stroke = '#10b981';
              strokeWidth = 2.4;
              opacity = 0.95;
              marker = 'url(#arrow-exec)';
            }

            return (
              <path
                key={edge.id}
                d={pathD}
                fill="none"
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeOpacity={opacity}
                strokeDasharray={dashArray}
                markerEnd={marker}
              />
            );
          })}
        </svg>

        {/* Node Cards */}
        {nodes.map((node) => {
          const status = getNodeStatus(node);
          const span = spanByNode[node.id];
          const isSelected = selectedNodeId === node.id;

          let cardClass = lightCanvas
            ? 'bg-white border-slate-300 text-slate-800'
            : 'bg-slate-900/95 border-slate-700 text-slate-100';
          let opacityClass = 'opacity-100';
          let statusPill = null;

          if (status === 'EXECUTED') {
            cardClass = lightCanvas
              ? 'bg-emerald-50 border-emerald-500 text-slate-900 shadow-[0_0_16px_rgba(16,185,129,0.22)]'
              : 'bg-slate-900 border-emerald-400 text-slate-100 shadow-[0_0_18px_rgba(52,211,153,0.28)]';
            statusPill = (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-mono text-[9px] font-bold">
                {span ? `${span.durationMs}ms` : 'OK'}
              </span>
            );
          } else if (status === 'CACHE_HIT') {
            cardClass = lightCanvas
              ? 'bg-sky-50 border-sky-500 text-slate-900 shadow-[0_0_14px_rgba(14,165,233,0.2)]'
              : 'bg-slate-900 border-sky-400 text-slate-100 shadow-[0_0_16px_rgba(56,189,248,0.25)]';
            statusPill = (
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-700 dark:text-sky-400 font-mono text-[9px] font-bold">
                CACHE HIT {span ? `• ${span.durationMs}ms` : ''}
              </span>
            );
          } else if (status === 'BYPASSED') {
            cardClass = lightCanvas
              ? 'bg-amber-50 border-amber-500 text-slate-900 shadow-[0_0_14px_rgba(245,158,11,0.25)]'
              : 'bg-slate-900 border-amber-400 text-slate-100 shadow-[0_0_18px_rgba(251,191,36,0.28)]';
            statusPill = (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-400 font-mono text-[9px] font-bold">
                BYPASS {span ? `• ${span.durationMs}ms` : ''}
              </span>
            );
          } else if (status === 'SKIPPED') {
            opacityClass = 'opacity-45';
            cardClass = lightCanvas
              ? 'bg-rose-50/70 border-rose-300 border-dashed text-slate-600'
              : 'bg-slate-950 border-rose-500/45 border-dashed text-slate-400';
            statusPill = (
              <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-400 font-mono text-[9px] font-bold">
                SKIPPED
              </span>
            );
          } else if (status === 'AGGREGATE') {
            cardClass = heatmapOn
              ? `${getHeatColor(node.avgMs, lightCanvas)} ${lightCanvas ? 'text-slate-900' : 'text-slate-100'}`
              : lightCanvas
              ? 'bg-white border-slate-300 text-slate-800'
              : 'bg-slate-900 border-slate-700 text-slate-100';
            statusPill = (
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[9px] ${
                  lightCanvas ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                }`}
              >
                avg {node.avgMs}ms
              </span>
            );
          } else if (status === 'PLANNED' || status === 'PLANNED_DIM') {
            opacityClass = status === 'PLANNED_DIM' ? 'opacity-30' : 'opacity-80';
            cardClass = lightCanvas
              ? 'bg-slate-50 border-violet-300 border-dashed text-slate-600'
              : 'bg-slate-950/90 border-violet-500/40 border-dashed text-slate-300';
            statusPill = (
              <span className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-700 dark:text-violet-300 font-mono text-[9px]">
                R&amp;D
              </span>
            );
          } else {
            opacityClass = 'opacity-30';
          }

          return (
            <div
              key={node.id}
              data-node-card="true"
              title={node.heatmapBuckets?.length
                ? `Avg ${node.avgMs}ms • P50 ${node.p50Ms ?? '—'}ms • P95 ${node.p95Ms ?? '—'}ms • Buckets: ${node.heatmapBuckets.map((bucket) => typeof bucket === 'object' ? JSON.stringify(bucket) : bucket).join(', ')}`
                : `Avg latency: ${node.avgMs}ms`}
              onClick={() => onSelectNode?.(node)}
              style={{
                left: `${node.x}px`,
                top: `${node.y}px`,
                width: `${NODE_W}px`,
                height: `${NODE_H}px`,
              }}
              className={`absolute rounded-lg border px-2.5 py-1.5 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between ${cardClass} ${opacityClass} ${
                isSelected ? 'ring-2 ring-emerald-500 dark:ring-white/80' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold truncate">{node.label}</span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[10px] truncate ${lightCanvas ? 'text-slate-500' : 'text-slate-400'}`}>
                  {node.subtitle}
                </span>
                {statusPill || (
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[9px] ${
                      lightCanvas ? 'bg-slate-100 text-slate-600' : 'bg-slate-800/80 text-slate-400'
                    }`}
                  >
                    {node.tier}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
