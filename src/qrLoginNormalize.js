/**
 * Patient QR login expects POST /auth/patient-qr-login { qr_token } where qr_token
 * equals Patient.qr_token in the database (same value encoded in /patients/{id}/qr.png).
 * Some flows encode a full URL; extract a token from query or path when possible.
 * JSON payloads may include { "qr_token": "..." } — IDs-only JSON is rejected here.
 */

const QUERY_KEYS = ['qr_token', 'token', 'code', 't', 'secret', 'key', 'qr'];

const JSON_TOKEN_KEYS = ['qr_token', 'qrToken', 'token', 'secret', 'authToken', 'loginToken'];

/** Path segments that are never the secret token by themselves */
const GENERIC_SEGMENTS = new Set([
  'login',
  'signin',
  'sign-in',
  'auth',
  'patient',
  'patients',
  'api',
  'v1',
  'v2',
  'v3',
  'public',
  'static',
  'memory',
]);

function isLikelyImageOrQrAssetPath(pathname) {
  const p = (pathname || '').toLowerCase();
  return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(p) || /\/qr\.png$/i.test(p) || /\/patients\/\d+\/qr/i.test(p);
}

/**
 * @param {string} trimmed
 * @returns {{ token: string, raw: string, source: 'json' | 'json-no-token' } | null}
 *   null = not a JSON object we handle here
 */
function tryParseJsonQrPayload(trimmed) {
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
    return null;
  }
  let obj;
  try {
    obj = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return null;
  }
  for (const key of JSON_TOKEN_KEYS) {
    const v = obj[key];
    if (v != null && String(v).trim()) {
      return { token: String(v).trim(), raw: trimmed, source: 'json' };
    }
  }
  return { token: '', raw: trimmed, source: 'json-no-token' };
}

/**
 * @param {string} raw - raw string from QR scanner
 * @returns {{ token: string, raw: string, source: 'raw' | 'query' | 'path' | 'json' | 'json-no-token' | 'none' | 'qr-png-url' }}
 */
export function normalizeQrTokenForLogin(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { token: '', raw: '', source: 'none' };
  }

  const jsonResult = tryParseJsonQrPayload(trimmed);
  if (jsonResult) {
    return jsonResult;
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    return { token: trimmed, raw: trimmed, source: 'raw' };
  }

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return { token: trimmed, raw: trimmed, source: 'raw' };
  }

  for (const key of QUERY_KEYS) {
    const v = url.searchParams.get(key);
    if (v && v.trim()) {
      return { token: v.trim(), raw: trimmed, source: 'query' };
    }
  }

  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (isLikelyImageOrQrAssetPath(path)) {
    return { token: '', raw: trimmed, source: 'qr-png-url' };
  }

  const segments = path.split('/').filter(Boolean);
  if (segments.length === 0) {
    return { token: '', raw: trimmed, source: 'none' };
  }

  const last = segments[segments.length - 1];
  const lastLower = last.toLowerCase();
  if (/\.(png|jpe?g|webp|gif)$/i.test(last)) {
    return { token: '', raw: trimmed, source: 'qr-png-url' };
  }
  if (last && !GENERIC_SEGMENTS.has(lastLower) && last.length >= 6) {
    try {
      return { token: decodeURIComponent(last), raw: trimmed, source: 'path' };
    } catch {
      return { token: last, raw: trimmed, source: 'path' };
    }
  }

  if (segments.length >= 2) {
    const prev = segments[segments.length - 2];
    const prevLower = prev.toLowerCase();
    if (
      GENERIC_SEGMENTS.has(lastLower)
      && prev
      && !GENERIC_SEGMENTS.has(prevLower)
      && prev.length >= 6
    ) {
      try {
        return { token: decodeURIComponent(prev), raw: trimmed, source: 'path' };
      } catch {
        return { token: prev, raw: trimmed, source: 'path' };
      }
    }
  }

  return { token: '', raw: trimmed, source: 'none' };
}

export function qrLoginWrongFormatMessage(rawUrl) {
  return [
    'This QR code is only a web link, not your patient login secret.',
    '',
    'Ask your care team to use the Memory Jogger QR from Patients → Login QR code (download image),',
    'or the QR shown after adding a patient. That code must be scanned, not a generic /patient/login URL.',
    '',
    `Scanned: ${(rawUrl || '').slice(0, 120)}${(rawUrl || '').length > 120 ? '…' : ''}`,
  ].join('\n');
}

export function qrLoginPngUrlMessage(rawUrl) {
  return [
    'This QR encodes a link to a picture file, not the login secret itself.',
    '',
    'Open the downloaded QR **image** on the patient phone and use “Upload an image”,',
    'or print the QR so the camera scans the black-and-white pattern (not a QR that only contains this link).',
    '',
    `Link: ${(rawUrl || '').slice(0, 120)}${(rawUrl || '').length > 120 ? '…' : ''}`,
  ].join('\n');
}

export function qrLoginJsonIdsOnlyMessage(rawJson) {
  const preview = (rawJson || '').replace(/\s+/g, ' ').slice(0, 160);
  return [
    'This QR only contains patient/caretaker IDs (JSON), not the Memory Jogger login secret.',
    '',
    'In this app, patient login uses a code like PAT_LOGIN_… shown after adding a patient,',
    'or the same code embedded in Patients → Login QR code (download image).',
    'You can also sign in with patient name + passcode.',
    '',
    `Scanned: ${preview}${(rawJson || '').length > 160 ? '…' : ''}`,
  ].join('\n');
}

/**
 * If QR JSON carries name + passcode, caretaker apps can encode manual login.
 * @param {string} raw
 * @returns {{ patientName: string, passcode: string } | null}
 */
export function tryParseJsonManualLogin(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
    return null;
  }
  let obj;
  try {
    obj = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object') {
    return null;
  }
  const name = (
    obj.patientName
    || obj.name
    || obj.patient_name
    || obj.fullName
    || ''
  ).toString().trim();
  const pass = (
    obj.passcode
    || obj.password
    || obj.pin
    || ''
  ).toString().trim();
  if (name && pass) {
    return { patientName: name, passcode: pass };
  }
  return null;
}
