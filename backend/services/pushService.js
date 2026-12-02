/**
 * Expo Push Notification Service
 * Uses Node's native fetch to send pushes via Expo Push API (no custom native modules needed).
 */
const logger = require('../utils/logger');

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

function isValidExpoPushToken(token) {
  return typeof token === 'string' && /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/.test(token);
}

async function sendExpoPush({ toToken, title, body, data = {} }) {
  if (!isValidExpoPushToken(toToken) || typeof fetch !== 'function') {
    return { sent: false, reason: 'invalid_or_unavailable' };
  }

  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: toToken,
        sound: 'default',
        title,
        body,
        data,
      }),
    });

    if (!res.ok) {
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    logger.warn('Expo push delivery skipped', { error: err.message });
    return { sent: false, reason: err.message };
  }
}

module.exports = {
  isValidExpoPushToken,
  sendExpoPush,
};
