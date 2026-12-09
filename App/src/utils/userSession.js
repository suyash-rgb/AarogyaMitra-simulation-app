import AsyncStorage from '@react-native-async-storage/async-storage';

const DEVICE_ID_KEY = '@arogya_device_id';
const CONVERSATION_SESSION_KEY = '@arogya_conversation_session';
const ONE_HOUR_MS = 3600000;
const memoryStorageFallback = {};

/**
 * Generates a simple RFC4122 v4 compliant UUID in pure JS
 */
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const readSessionStorage = async (key) => {
  try {
    const value = await AsyncStorage.getItem(key);
    if (value !== null && value !== undefined) {
      return value;
    }
  } catch (error) {
    console.error(`Error reading AsyncStorage key ${key}:`, error);
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const localVal = window.localStorage.getItem(key);
      if (localVal !== null) return localVal;
    } catch (e) {
      // ignore localStorage restrictions
    }
  }
  return Object.prototype.hasOwnProperty.call(memoryStorageFallback, key)
    ? memoryStorageFallback[key]
    : null;
};

const writeSessionStorage = async (key, value) => {
  memoryStorageFallback[key] = value;
  try {
    await AsyncStorage.setItem(key, value);
  } catch (error) {
    console.error(`Error writing AsyncStorage key ${key}:`, error);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(key, value);
      } catch (e) {
        // ignore localStorage restrictions
      }
    }
  }
};

/**
 * Gets or creates a unique persistent Device ID for this installation.
 */
export const getOrCreateDeviceId = async () => {
  try {
    let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (!deviceId) {
      deviceId = generateUUID();
      await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
    }
    return deviceId;
  } catch (error) {
    console.error('Error with AsyncStorage device ID:', error);
    // Fallback in case storage is restricted
    if (typeof window !== 'undefined' && window.localStorage) {
      let deviceId = window.localStorage.getItem(DEVICE_ID_KEY);
      if (!deviceId) {
        deviceId = generateUUID();
        window.localStorage.setItem(DEVICE_ID_KEY, deviceId);
      }
      return deviceId;
    }
    return 'fallback-' + generateUUID().substring(0, 8);
  }
};

/**
 * Generates and persists a fresh conversation_id (`conv_<uuid>`) with current timestamp.
 */
export const rotateConversationId = async () => {
  const newConvId = `conv_${generateUUID()}`;
  const session = {
    conversation_id: newConvId,
    last_activity_at: Date.now(),
  };
  await writeSessionStorage(CONVERSATION_SESSION_KEY, JSON.stringify(session));
  return newConvId;
};

/**
 * Gets the active conversation_id or rotates it if missing or idle past ttlMs (default 1 hour).
 */
export const getOrCreateActiveConversationId = async (ttlMs = ONE_HOUR_MS) => {
  const raw = await readSessionStorage(CONVERSATION_SESSION_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.conversation_id === 'string' &&
        parsed.conversation_id.length > 0 &&
        typeof parsed.last_activity_at === 'number' &&
        Date.now() - parsed.last_activity_at <= ttlMs
      ) {
        return parsed.conversation_id;
      }
    } catch (e) {
      console.warn('Invalid conversation session JSON, rotating ID:', e);
    }
  }
  return await rotateConversationId();
};

/**
 * Updates last_activity_at for the active conversation thread on each sent message.
 */
export const touchConversationActivity = async () => {
  const raw = await readSessionStorage(CONVERSATION_SESSION_KEY);
  let conversationId = null;

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.conversation_id === 'string' && parsed.conversation_id.length > 0) {
        conversationId = parsed.conversation_id;
      }
    } catch (e) {
      // fall through to rotate
    }
  }

  if (!conversationId) {
    return await rotateConversationId();
  }

  const updatedSession = {
    conversation_id: conversationId,
    last_activity_at: Date.now(),
  };
  await writeSessionStorage(CONVERSATION_SESSION_KEY, JSON.stringify(updatedSession));
  return conversationId;
};

/**
 * Deterministic string hash function
 */
export const hashString = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
};

/**
 * Deterministically assigns a unique avatar and dummy chat setup per device
 */
export const getUserPersona = async () => {
  const deviceId = await getOrCreateDeviceId();
  const hash = hashString(deviceId);

  // Dynamic Avatar URL using Pravatar seed
  const avatarUrl = `https://i.pravatar.cc/150?img=${(hash % 70) + 1}`;

  // Pre-configured persona presets for different testing scenarios
  const dummyChatPresets = [
    {
      id: 'persona_chw',
      testerRole: 'Community Health Worker (CHW)',
      testerName: 'Anita Sharma',
      avatarUrl: avatarUrl,
      presetChats: [
        {
          id: 'ai-bot',
          name: 'ArogyaMitra AI Bot',
          avatar: null,
          isOfficial: true,
          status: 'Online • Official Healthcare Assistant',
          unreadCount: 1,
          messages: [
            {
              id: 'init-1',
              text: 'Namaste Anita! Welcome to ArogyaMitra CHW Portal.',
              sender: 'other',
              time: '09:00 AM'
            }
          ]
        },
        {
          id: 'dr-verma',
          name: 'Dr. Verma (PHC Dhar)',
          avatar: null,
          isOfficial: false,
          status: 'Online',
          unreadCount: 2,
          messages: [
            {
              id: 'dv-1',
              text: 'Please review the maternal health checklist for Ward 4.',
              sender: 'other',
              time: '08:45 AM'
            }
          ]
        }
      ]
    },
    {
      id: 'persona_emergency',
      testerRole: 'Rural Patient / Emergency Contact',
      testerName: 'Rajesh Kumar',
      avatarUrl: avatarUrl,
      presetChats: [
        {
          id: 'ai-bot',
          name: 'ArogyaMitra AI Bot',
          avatar: null,
          isOfficial: true,
          status: 'Online • Emergency & Hospital Finder',
          unreadCount: 1,
          messages: [
            {
              id: 'init-1',
              text: 'Namaste Rajesh! Tap "Locate a Healthcare Facility" to find nearby government hospitals.',
              sender: 'other',
              time: '09:00 AM'
            }
          ]
        },
        {
          id: '104-helpline',
          name: '104 Health Helpline',
          avatar: null,
          isOfficial: true,
          status: 'Available 24x7',
          unreadCount: 0,
          messages: [
            {
              id: 'hh-1',
              text: 'Toll-free 104 medical consultation active.',
              sender: 'other',
              time: 'Yesterday'
            }
          ]
        }
      ]
    }
  ];

  const selectedPreset = dummyChatPresets[hash % dummyChatPresets.length];
  return {
    deviceId,
    shortId: deviceId.substring(0, 8),
    ...selectedPreset
  };
};
