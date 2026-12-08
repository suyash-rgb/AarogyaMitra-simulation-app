import {
  MOCK_KPI_SUMMARY,
  MOCK_TRACES,
  MOCK_SESSIONS,
  MOCK_PROMPT_REGISTRY,
  MOCK_RAG_CACHE_ANALYTICS,
  PIPELINE_ZONES,
  PIPELINE_NODES,
  PIPELINE_EDGES,
} from '../data/mockTraces';

// In-memory mutable clone for UI interactions like "Reset Window"
let sessionStore = MOCK_SESSIONS.map((session) => ({
  ...session,
  activeEntities: { ...session.activeEntities },
  messages: session.messages.map((m) => ({ ...m })),
  topicShifts: [...session.topicShifts],
}));

export async function getKpiSummary() {
  return MOCK_KPI_SUMMARY;
}

export async function listTraces(filters = {}) {
  const { search = '', intent = 'ALL', track = 'ALL', status = 'ALL', languageTag = 'ALL' } = filters;
  const q = search.trim().toLowerCase();

  return MOCK_TRACES.filter((trace) => {
    if (intent !== 'ALL' && trace.intent !== intent) return false;
    if (track !== 'ALL' && trace.track !== track) return false;
    if (status !== 'ALL' && trace.status !== status) return false;
    if (languageTag !== 'ALL' && trace.languageTag !== languageTag) return false;

    if (q) {
      const haystack = [
        trace.id,
        trace.deviceId,
        trace.conversationId,
        trace.querySnippet,
        trace.rawQuery,
        trace.contextualizedQuery,
        trace.intent,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export async function getTraceById(traceId) {
  return MOCK_TRACES.find((t) => t.id === traceId) || MOCK_TRACES[0];
}

export async function getPipelineTopology() {
  return {
    zones: PIPELINE_ZONES,
    nodes: PIPELINE_NODES,
    edges: PIPELINE_EDGES,
  };
}

export async function listSessions() {
  return sessionStore.map((s) => ({
    ...s,
    activeEntities: { ...s.activeEntities },
    messages: s.messages.map((m) => ({ ...m })),
  }));
}

export async function getContextPreview(session) {
  if (!session) return { text: '', json: {} };

  const lines = ['Context Injected -'];
  session.messages.forEach((m) => {
    const speaker = m.role === 'user' ? 'User' : 'Bot';
    lines.push(`${speaker}: ${m.contentEn}`);
  });

  return {
    text: lines.join('\n'),
    json: {
      device_id: session.deviceId,
      conversation_id: session.conversationId,
      turn_count: session.turnCount,
      max_turns: session.maxTurns,
      ttl_remaining_sec: session.ttlRemainingSec,
      active_intent: session.activeIntent,
      active_entities: session.activeEntities,
      turns: session.messages.map((m) => ({
        turn: m.turn,
        role: m.role,
        content_en: m.contentEn,
        content_native: m.contentNative,
        language_tag: m.languageTag,
      })),
    },
  };
}

export async function resetSessionWindow(sessionId) {
  sessionStore = sessionStore.map((s) => {
    if (s.id !== sessionId) return s;
    return {
      ...s,
      turnCount: 0,
      ttlRemainingSec: 3600,
      activeIntent: 'OUT_OF_SCOPE_GENERAL',
      activeEntities: {},
      topicShifts: [],
      messages: [],
    };
  });
  return listSessions();
}

export async function getPromptAndModelRegistry() {
  return MOCK_PROMPT_REGISTRY;
}

export async function getRagAndCacheAnalytics() {
  return MOCK_RAG_CACHE_ANALYTICS;
}
