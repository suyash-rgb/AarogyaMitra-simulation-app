import { fetchWithDeviceContext } from './apiClient';

/**
 * Healthcare Schemes API Services
 */
export const searchSchemesRAG = async (query, state, conversationId = null) => {
  return await fetchWithDeviceContext('/schemes/healthcare-schemes/rag/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, state, conversation_id: conversationId }),
  });
};

export const getHealthcareSchemes = async (stateName) => {
  const queryParam = stateName ? `?state=${encodeURIComponent(stateName)}` : '';
  return await fetchWithDeviceContext(`/schemes/healthcare-schemes${queryParam}`);
};

export const getStates = async () => {
  return await fetchWithDeviceContext(`/schemes/healthcare-schemes/meta/states`);
};

export const getSchemeDetails = async (idOrSlug) => {
  return await fetchWithDeviceContext(`/schemes/healthcare-schemes/${idOrSlug}`);
};

/**
 * Healthcare Facilities API Services
 */
export const getNearbyFacilities = async (lat, lon, radius = 5000) => {
  return await fetchWithDeviceContext(`/healthcare-facilities/nearby?lat=${lat}&lon=${lon}&radius=${radius}`);
};

/**
 * User Intent Router Service
 */
export const classifyIntent = async (query, userContext = {}, conversationId = null) => {
  return await fetchWithDeviceContext('/router/classify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      user_context: userContext,
      conversation_id: conversationId,
    }),
  });
};

/**
 * General Medical LLM Query Service
 */
export const queryLLM = async (prompt, srcLang = null, targetIntent = null, conversationId = null) => {
  return await fetchWithDeviceContext('/llm/query', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt,
      src_lang: srcLang,
      target_intent: targetIntent,
      max_tokens: 512,
      temperature: 0.7,
      conversation_id: conversationId,
    }),
  });
};

/**
 * Conversation Context Reset Service
 */
export const resetConversationContext = async (conversationId) => {
  if (!conversationId) return null;
  return await fetchWithDeviceContext(
    `/conversations/reset?conversation_id=${encodeURIComponent(conversationId)}`,
    {
      method: 'POST',
    }
  );
};

/**
 * Voice / Text-To-Speech API Service
 */
export const requestTTS = async (text, languageTag = 'hin_Deva') => {
  return await fetchWithDeviceContext('/voice/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text,
      language_tag: languageTag,
      slow: false
    }),
  });
};


