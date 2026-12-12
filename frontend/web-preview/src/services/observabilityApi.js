const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    if (!response.ok) {
      throw new Error(`Observability API returned ${response.status} for ${path}`);
    }
    const body = await response.text();
    if (!body) return null;
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  } finally {
    clearTimeout(timeout);
  }
}

function firstValue(...values) {
  return values.find((value) => value !== undefined && value !== null);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function normalizeSpan(span, index) {
  return {
    ...span,
    id: firstValue(span.id, span.span_id, `span-${index + 1}`),
    nodeId: firstValue(span.nodeId, span.node_id, span.node, 'N1'),
    name: firstValue(span.name, span.operation, span.node_name, 'Execution'),
    startMs: Number(firstValue(span.startMs, span.start_ms, span.offset_ms, 0)),
    durationMs: Number(firstValue(span.durationMs, span.duration_ms, span.latency_ms, 0)),
    ttftMs: firstValue(span.ttftMs, span.ttft_ms),
    status: firstValue(span.status, span.state, 'EXECUTED'),
  };
}

export function normalizeTrace(trace) {
  const row = trace?.trace || trace || {};
  const nodes = firstValue(row.node_states, row.nodes, {});
  const nodeEntries = Array.isArray(nodes)
    ? nodes.map((node) => [firstValue(node.node_id, node.nodeId, node.id), node])
    : Object.entries(nodes || {});
  const stateFor = (node) => String(firstValue(node?.status, node?.state, node?.execution_status, '')).toUpperCase();
  const nodeIds = (state) => nodeEntries.filter(([, node]) => stateFor(node).includes(state)).map(([id]) => id).filter(Boolean);
  const query = firstValue(row.rawQuery, row.raw_query, row.original_query, row.query, '');
  const contextualizedQuery = firstValue(row.contextualizedQuery, row.contextualized_query, row.rewritten_query, query);
  const timestamp = firstValue(row.timestamp, row.created_at, row.started_at, new Date().toISOString());
  const status = String(firstValue(row.status, row.outcome, 'SUCCESS')).toUpperCase();
  const rawSpans = firstValue(row.spans, row.timeline, row.waterfall, []);
  const duration = Number(firstValue(row.totalMs, row.total_ms, row.total_latency_ms, row.duration_ms, 0));
  const spans = asArray(rawSpans).map(normalizeSpan);
  const executedNodes = firstValue(row.executedNodes, row.executed_nodes, nodeIds('EXECUT'));
  const cachedNodes = firstValue(row.cachedNodes, row.cached_nodes, nodeIds('CACHE'));
  const skippedNodes = firstValue(row.skippedNodes, row.skipped_nodes, nodeIds('SKIP').concat(nodeIds('BYPASS')));
  const rawEvaluation = firstValue(row.evalSummary, row.eval_summary, null);
  const topicShiftEvents = asArray(firstValue(row.topicShiftEvents, row.topic_shift_events, [])).map((event) => ({
    ...event,
    atTurn: firstValue(event.atTurn, event.at_turn, event.turn),
    fromIntent: firstValue(event.fromIntent, event.from_intent, ''),
    toIntent: firstValue(event.toIntent, event.to_intent, ''),
    clearedKeys: asArray(firstValue(event.clearedKeys, event.cleared_keys, [])),
  }));

  return {
    ...row,
    id: firstValue(row.id, row.trace_id, 'unknown-trace'),
    timestamp,
    displayTime: firstValue(row.displayTime, new Date(timestamp).toLocaleTimeString()),
    deviceId: firstValue(row.deviceId, row.device_id, ''),
    conversationId: firstValue(row.conversationId, row.conversation_id, ''),
    track: firstValue(row.track, row.pipeline_track, 'Track A'),
    intent: firstValue(row.intent, row.predicted_intent, row.intent_name, 'OUT_OF_SCOPE_GENERAL'),
    pathType: firstValue(row.pathType, row.path_type, row.path, 'Full LLM'),
    status,
    languageTag: firstValue(row.languageTag, row.language_tag, row.lang, 'eng_Latn'),
    totalMs: duration,
    turnNumber: Number(firstValue(row.turnNumber, row.turn_number, 1)),
    maxTurns: Number(firstValue(row.maxTurns, row.max_turns, 4)),
    querySnippet: firstValue(row.querySnippet, row.query_snippet, query),
    rawQuery: query,
    contextualizedQuery,
    executedNodes: asArray(executedNodes),
    cachedNodes: asArray(cachedNodes),
    skippedNodes: asArray(skippedNodes),
    activeEdges: asArray(firstValue(row.activeEdges, row.active_edges, [])),
    spans,
    nodeDetails: firstValue(row.nodeDetails, row.node_details, {}),
    contextInjectedBlock: firstValue(row.contextInjectedBlock, row.context_injected_block, row.context_preview, ''),
    activeEntities: firstValue(row.activeEntities, row.active_entities, row.extracted_slots, {}),
    topicShiftEvents,
    evalSummary: rawEvaluation
      ? {
        ...rawEvaluation,
        fcrStatus: firstValue(rawEvaluation.fcrStatus, rawEvaluation.fcr_status, 'N/A'),
        faithfulness: Number(firstValue(rawEvaluation.faithfulness, rawEvaluation.rag_faithfulness, 0)) > 1
          ? Number(firstValue(rawEvaluation.faithfulness, rawEvaluation.rag_faithfulness, 0)) / 100
          : Number(firstValue(rawEvaluation.faithfulness, rawEvaluation.rag_faithfulness, 0)),
      }
      : null,
  };
}

function normalizeSession(session, index) {
  const deviceId = firstValue(session.deviceId, session.device_id, '');
  const conversationId = firstValue(session.conversationId, session.conversation_id, '');
  const turns = asArray(firstValue(session.messages, session.turns, session.history, []));
  const messages = turns.flatMap((turn, turnIndex) => {
    if (turn.role) {
      return [{
        ...turn,
        turn: Number(firstValue(turn.turn, turn.turn_number, turnIndex + 1)),
        timestamp: firstValue(turn.timestamp, turn.created_at, ''),
        contentNative: firstValue(turn.contentNative, turn.content_native, turn.content, ''),
        contentEn: firstValue(turn.contentEn, turn.content_en, turn.content_native, turn.content, ''),
        languageTag: firstValue(turn.languageTag, turn.language_tag, session.language_tag, ''),
      }];
    }
    const number = Number(firstValue(turn.turn, turn.turn_number, turnIndex + 1));
    const common = {
      turn: number,
      timestamp: firstValue(turn.timestamp, turn.created_at, ''),
      languageTag: firstValue(turn.languageTag, turn.language_tag, session.language_tag, ''),
    };
    const userNative = firstValue(turn.user_content_native, turn.user_native, turn.user_message_native, turn.user_query_native);
    const userEn = firstValue(turn.user_content_en, turn.user_en, turn.user_message_en, turn.user_query);
    const assistantNative = firstValue(turn.assistant_content_native, turn.assistant_native, turn.response_native);
    const assistantEn = firstValue(turn.assistant_content_en, turn.assistant_en, turn.response_en, turn.assistant_response);
    return [
      ...(userNative || userEn ? [{ ...common, role: 'user', contentNative: userNative || userEn, contentEn: userEn || userNative }] : []),
      ...(assistantNative || assistantEn ? [{ ...common, role: 'assistant', contentNative: assistantNative || assistantEn, contentEn: assistantEn || assistantNative }] : []),
    ];
  });
  const turnCount = Number(firstValue(session.turnCount, session.turn_count, session.turns_count, Math.ceil(messages.length / 2)));
  const ttlRemainingSec = Number(firstValue(session.ttlRemainingSec, session.ttl_remaining_sec, session.ttl_remaining_seconds, session.ttl_remaining, 0));
  const activeEntities = firstValue(session.activeEntities, session.active_entities, session.extracted_slots, {});

  return {
    ...session,
    id: firstValue(session.id, `${deviceId}:${conversationId}`, `session-${index + 1}`),
    deviceId,
    conversationId,
    userLabel: firstValue(session.userLabel, session.user_label, session.name, deviceId || `Session ${index + 1}`),
    activeIntent: firstValue(session.activeIntent, session.active_intent, session.intent, 'OUT_OF_SCOPE_GENERAL'),
    turnCount,
    maxTurns: Number(firstValue(session.maxTurns, session.max_turns, 4)),
    ttlRemainingSec,
    ttlTotalSec: Number(firstValue(session.ttlTotalSec, session.ttl_total_sec, session.ttl_total_seconds, 3600)),
    activeEntities,
    topicShifts: asArray(firstValue(session.topicShifts, session.topic_shifts, [])),
    messages,
  };
}

function normalizeRegistry(data) {
  const prompts = firstValue(data.systemPrompts, data.system_prompts, {});
  const systemPrompts = Array.isArray(prompts)
    ? prompts
    : Object.entries(prompts || {}).map(([id, template]) => ({
      id,
      file: 'System prompt registry',
      version: 'live',
      temperature: null,
      maxTokens: null,
      template: typeof template === 'string' ? template : JSON.stringify(template, null, 2),
    }));
  return {
    ...data,
    processRamMb: firstValue(data.processRamMb, data.process_ram_mb, null),
    contextConfig: firstValue(data.contextConfig, data.context_config, {}),
    models: asArray(data.models).map((model) => ({
      ...model,
      name: firstValue(model.name, model.id, model.artifact, 'Unnamed model'),
      avgLatencyMs: firstValue(model.avgLatencyMs, model.avg_latency_ms, 0),
      avgTtftMs: firstValue(model.avgTtftMs, model.avg_ttft_ms, null),
      memoryMb: firstValue(model.memoryMb, model.memory_mb, null),
      throughput: firstValue(
        model.throughput,
        model.tokens_per_sec ? `${model.tokens_per_sec} tok/s${model.avg_ttft_ms ? ` • ${model.avg_ttft_ms}ms TTFT` : ''}` : model.notes,
        '—'
      ),
    })),
    systemPrompts,
  };
}

function normalizeRagAnalytics(data) {
  const cache = firstValue(data.cache, {});
  const cacheRows = Array.isArray(cache) ? cache : Object.entries(cache).map(([name, value]) => ({ name, ...value }));
  const cacheLayers = cacheRows.map((item) => {
    const hits = Number(firstValue(item.hits, item.hit_count, item.hit, 0));
    const misses = Number(firstValue(item.misses, item.miss_count, item.miss, 0));
    const rawRate = Number(firstValue(item.hitRate, item.hit_rate, item.hit_percentage, item.hit_pct, (hits + misses ? hits / (hits + misses) * 100 : 0)));
    const rate = rawRate <= 1 ? rawRate * 100 : rawRate;
    return {
      ...item,
      layer: firstValue(item.layer, item.name, item.tier, 'Cache'),
      store: firstValue(item.store, item.tier, 'Cache'),
      hitRate: Number(rate),
      hits,
      misses,
      avgSavedMs: Number(firstValue(item.avgSavedMs, item.avg_saved_ms, item.latency_savings_ms, 0)),
    };
  });
  const collections = Object.entries(data.qdrant_collections || {}).map(([name, value]) => ({
    ...value,
    name,
    backend: firstValue(value.backend, value.status, 'Qdrant'),
    vectors: `${firstValue(value.points_count, value.pointsCount, 0)} points`,
    avgVectorScore: firstValue(value.avg_vector_score, value.avgVectorScore, null),
    avgRrfScore: firstValue(value.avg_rrf_score, value.avgRrfScore, null),
    p95RetrievalMs: Number(firstValue(value.p95_retrieval_ms, value.duration_ms, 0)),
  }));
  const samples = asArray(firstValue(data.recentRrfSamples, data.recent_rag_samples, []));
  return {
    ...data,
    cacheLayers: cacheLayers.length ? cacheLayers : [],
    collections,
    recentRrfSamples: samples.map((sample) => ({
      ...sample,
      query: firstValue(sample.query, ''),
      collection: firstValue(sample.collection, ''),
      vector: firstValue(sample.vector, sample.vector_score, null),
      bm25Hits: firstValue(sample.bm25Hits, sample.bm25_hits, null),
      rrf: firstValue(sample.rrf, sample.rrf_score, null),
      pgFields: firstValue(sample.pgFields, sample.pg_fields_injected, ''),
      timestamp: firstValue(sample.timestamp, ''),
      durationMs: firstValue(sample.durationMs, sample.duration_ms, null),
    })),
  };
}

function normalizeGraphMetrics(metrics, topology) {
  const rows = firstValue(metrics?.nodes, metrics?.per_node, metrics?.node_metrics, metrics?.aggregates, []);
  const map = Array.isArray(rows)
    ? Object.fromEntries(rows.map((node) => [firstValue(node.id, node.node_id, node.name), node]))
    : rows || {};
  const heatmap = firstValue(metrics?.heatmap_buckets, metrics?.heatmap, {});
  const nodes = topology.nodes.map((node) => {
    const metric = map[node.id] || map[node.label] || {};
    const bucketRow = Array.isArray(heatmap)
      ? heatmap.find((bucket) => firstValue(bucket.node_id, bucket.nodeId, bucket.id) === node.id)
      : heatmap[node.id] || heatmap[node.label];
    return {
      ...node,
      avgMs: Number(firstValue(metric.avgMs, metric.avg_latency_ms, metric.avg_ms, metric.p50_latency_ms, node.avgMs)),
      heatmapBuckets: firstValue(
        metric.heatmap_buckets,
        metric.latency_buckets,
        metric.buckets,
        bucketRow?.buckets,
        bucketRow?.heatmap_buckets,
        Array.isArray(bucketRow) ? bucketRow : []
      ),
      p50Ms: firstValue(metric.p50_latency_ms, metric.p50_ms, null),
      p95Ms: firstValue(metric.p95_latency_ms, metric.p95_ms, null),
    };
  });
  return { ...topology, nodes, metrics };
}

export async function getObservabilityOverview() {
  return request('/api/v1/observability/overview');
}

export async function getTraces(filters = {}, { limit = 25, offset = 0 } = {}) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  const keys = { intent: 'intent', track: 'track', status: 'status', languageTag: 'lang', search: 'search' };
  Object.entries(keys).forEach(([key, param]) => {
    if (filters[key] && filters[key] !== 'ALL') params.set(param, filters[key]);
  });
  const data = await request(`/api/v1/observability/traces?${params}`);
  const traces = asArray(firstValue(data.traces, data.items, Array.isArray(data) ? data : [])).map(normalizeTrace);
  return { count: Number(firstValue(data.count, traces.length)), traces };
}

export async function getTraceDetail(traceId) {
  return normalizeTrace(await request(`/api/v1/observability/traces/${encodeURIComponent(traceId)}`));
}

export async function getPipelineMetrics(topology) {
  return normalizeGraphMetrics(await request('/api/v1/observability/graph-metrics'), topology);
}

export async function getActiveSessions() {
  const data = await request('/api/v1/conversations/active');
  return asArray(firstValue(data.active_sessions, data.sessions, Array.isArray(data) ? data : [])).map(normalizeSession);
}

export async function getSessionContextPreview(session) {
  const params = new URLSearchParams({
    deviceId: session.deviceId,
    conversation_id: session.conversationId,
  });
  return request(`/api/v1/conversations/context-preview?${params}`);
}

export async function resetActiveSession(session) {
  const params = new URLSearchParams({
    deviceId: session.deviceId,
    conversation_id: session.conversationId,
  });
  return request(`/api/v1/conversations/reset?${params}`, { method: 'POST' });
}

export async function getModelRegistry() {
  return normalizeRegistry(await request('/api/v1/observability/registry'));
}

export async function getRagCacheAnalytics() {
  return normalizeRagAnalytics(await request('/api/v1/observability/rag-cache'));
}

export async function getEvaluationSummary() {
  return request('/api/v1/evaluations/summary?limit=100');
}

export async function getEvaluationRuns(intent) {
  const params = new URLSearchParams({ limit: '50' });
  if (intent && intent !== 'ALL') params.set('intent', intent);
  return request(`/api/v1/evaluations/runs?${params}`);
}

export async function getGoldenCases() {
  return request('/api/v1/evaluations/golden-cases');
}

export async function runEvaluationSuite(runLiveLlm) {
  return request('/api/v1/evaluations/run-suite', {
    method: 'POST',
    body: JSON.stringify({ run_live_llm: runLiveLlm, suite_name: 'golden_default' }),
  });
}

export async function getEvaluationSuiteHistory() {
  return request('/api/v1/evaluations/suite-history?limit=20');
}
