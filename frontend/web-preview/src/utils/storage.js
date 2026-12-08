// Storage helper for persistence

const KEYS = {
  DEVICE_ID: 'X-Device-ID',
  USER_STATE: 'user_state',
  LANGUAGE: 'currentLanguage',
  CHATS: 'aarogya_chats_history',
  THEME: 'theme_preference',
  CONVERSATION_ID: '@arogya_conversation_id',
  CONVERSATION_LAST_ACTIVITY: '@arogya_conversation_last_activity',
};

const ONE_HOUR_MS = 3600000;
const memoryStorageFallback = {};

function safeGetItem(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch (e) {
    console.warn('localStorage read fallback:', e);
  }
  return Object.prototype.hasOwnProperty.call(memoryStorageFallback, key)
    ? memoryStorageFallback[key]
    : null;
}

function safeSetItem(key, value) {
  memoryStorageFallback[key] = String(value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, String(value));
    }
  } catch (e) {
    console.warn('localStorage write fallback:', e);
  }
}

/**
 * Generates an RFC4122 v4 compliant UUID in pure JS.
 */
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getDeviceId() {
  let deviceId = localStorage.getItem(KEYS.DEVICE_ID);
  if (!deviceId) {
    deviceId = 'dev_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();
    localStorage.setItem(KEYS.DEVICE_ID, deviceId);
  }
  return deviceId;
}

/**
 * Gets the active conversation UUID or creates a new one if missing or idle > ttlMs (1 hour).
 */
export function getOrCreateActiveConversationId(ttlMs = ONE_HOUR_MS) {
  const existingId = safeGetItem(KEYS.CONVERSATION_ID);
  const lastActivityRaw = safeGetItem(KEYS.CONVERSATION_LAST_ACTIVITY);
  const lastActivity = lastActivityRaw ? Number(lastActivityRaw) : NaN;
  const now = Date.now();

  if (!existingId || Number.isNaN(lastActivity) || now - lastActivity > ttlMs) {
    return rotateConversationId();
  }

  return existingId;
}

/**
 * Refreshes the last-activity timestamp for the active conversation thread.
 */
export function touchConversationActivity() {
  const now = String(Date.now());
  safeSetItem(KEYS.CONVERSATION_LAST_ACTIVITY, now);
  return now;
}

/**
 * Generates and persists a fresh conversation UUID and resets last activity to now.
 */
export function rotateConversationId() {
  const newConvId = generateUUID();
  safeSetItem(KEYS.CONVERSATION_ID, newConvId);
  safeSetItem(KEYS.CONVERSATION_LAST_ACTIVITY, String(Date.now()));
  return newConvId;
}

export function getUserState() {
  return localStorage.getItem(KEYS.USER_STATE) || 'Maharashtra';
}

export function setUserState(stateName) {
  localStorage.setItem(KEYS.USER_STATE, stateName);
}

export function getCurrentLanguage() {
  return localStorage.getItem(KEYS.LANGUAGE) || 'en';
}

export function setCurrentLanguage(langCode) {
  localStorage.setItem(KEYS.LANGUAGE, langCode);
}

export function getSavedChats() {
  try {
    const raw = localStorage.getItem(KEYS.CHATS);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // Filter out any personal contact chats
      const officialOnly = parsed.filter(c => c.isOfficial || c.id === 'ai-bot' || c.id === 'meta-ai');
      return officialOnly.length ? officialOnly : null;
    }
    return null;
  } catch (e) {
    console.error('Failed to load saved chats', e);
    return null;
  }
}

export function saveChats(chats) {
  try {
    localStorage.setItem(KEYS.CHATS, JSON.stringify(chats));
  } catch (e) {
    console.error('Failed to save chats', e);
  }
}
