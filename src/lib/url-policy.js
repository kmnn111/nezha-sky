'use strict';

/** Only explicit HTTP(S) URLs are allowed to leave the Electron renderer. */
function safeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const input = rawUrl.trim();
  if (!input || input.length > 4096 || /[\u0000-\u001f\u007f]/.test(input)) return null;
  try {
    const url = new URL(input);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname) return null;
    return url.toString();
  } catch (_) {
    return null;
  }
}

module.exports = { safeExternalUrl };
