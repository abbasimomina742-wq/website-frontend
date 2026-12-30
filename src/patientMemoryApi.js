import { API_BASE_URL } from './apiConfig';

/** Patient training & rating API wrappers — har function ke andar `fetch` par short Urdu/English comment hai. */
export const TRAINING_SESSION_IMAGE_TARGET = 8;

function patientAuthQuery(qrToken, passcode) {
  const qr = (qrToken || '').trim();
  const pass = (passcode || '').trim();
  if (qr) return { qr_token: qr };
  if (pass) return { passcode: pass };
  return {};
}

function appendAuthToSearchParams(q, qrToken, passcode) {
  const qr = (qrToken || '').trim();
  const pass = (passcode || '').trim();
  if (qr) q.set('qr_token', qr);
  else if (pass) q.set('passcode', pass);
}

/**
 * GET /memory/patient-training-gallery/{patient_id}
 * Optional exclude_ids (comma-separated) from the last finished session — requires passcode or qr_token.
 * recall_struggle: only photos that reached quiz recall threshold (server-side wrong_count ≥ 3).
 */
export async function fetchPatientTrainingGallery(
  patientId,
  { qrToken, passcode, excludeIds = [], recallStruggle = false } = {},
) {
  const id = (patientId || '').toString().trim();
  if (!id) return { ok: false, items: [], error: 'missing_patient' };
  const q = new URLSearchParams();
  const ids = (excludeIds || []).filter((x) => Number.isFinite(Number(x)));
  if (ids.length) q.set('exclude_ids', ids.join(','));
  if (recallStruggle) q.set('recall_struggle', 'true');
  appendAuthToSearchParams(q, qrToken, passcode);
  if (ids.length && !q.get('qr_token') && !q.get('passcode')) {
    return { ok: false, items: [], error: 'auth_required_for_exclude' };
  }
  if (recallStruggle && !q.get('qr_token') && !q.get('passcode')) {
    return { ok: false, items: [], error: 'auth_required_for_recall' };
  }
  try {
    // Training round ke liye image list laana — patient QR ya passcode se auth.
    const res = await fetch(`${API_BASE_URL}/memory/patient-training-gallery/${encodeURIComponent(id)}?${q}`);
    const data = await res.json().catch(() => []);
    if (!res.ok) {
      return {
        ok: false,
        items: [],
        error: data?.detail || `http_${res.status}`,
      };
    }
    return { ok: true, items: Array.isArray(data) ? data : [], error: null };
  } catch {
    return { ok: false, items: [], error: 'network' };
  }
}

/** POST /memory/patient/training-session-finish */
export async function postTrainingSessionFinish({ patientId, qrToken, passcode }) {
  const id = parseInt((patientId || '').toString().trim(), 10);
  if (!Number.isFinite(id)) return { ok: false, data: null };
  const body = { patient_id: id, ...patientAuthQuery(qrToken, passcode) };
  try {
    // Ek gentle training session khatam hone par server ko batana taake session count update ho aur next batch exclude ho sake.
    const res = await fetch(`${API_BASE_URL}/memory/patient/training-session-finish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, data, error: data?.detail || `http_${res.status}` };
    return { ok: true, data, error: null };
  } catch {
    return { ok: false, data: null, error: 'network' };
  }
}

/** POST /memory/patient/image-rating (generic library images only) */
export async function postPatientImageRating({ patientId, memoryItemId, stars, qrToken, passcode }) {
  const id = parseInt((patientId || '').toString().trim(), 10);
  if (!Number.isFinite(id)) return { ok: false, error: 'missing_patient' };
  const mid = parseInt(memoryItemId, 10);
  if (!Number.isFinite(mid)) return { ok: false, error: 'missing_item' };
  const s = Number(stars);
  if (!Number.isFinite(s) || s < 1 || s > 5) {
    return { ok: false, error: 'stars must be 1–5' };
  }
  const body = {
    patient_id: id,
    memory_item_id: mid,
    stars: s,
    ...patientAuthQuery(qrToken, passcode),
  };
  try {
    // Generic library image par patient ne jo stars diye unhe save karna.
    const res = await fetch(`${API_BASE_URL}/memory/patient/image-rating`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.detail || `http_${res.status}` };
    return { ok: true, error: null };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** POST /memory/patient-training-complete */
export async function postPatientMemoryTrainingComplete({ patientId, qrToken, passcode }) {
  const id = parseInt((patientId || '').toString().trim(), 10);
  if (!Number.isFinite(id)) return { ok: false, error: 'missing_patient' };
  const body = { patient_id: id, ...patientAuthQuery(qrToken, passcode) };
  try {
    // Dashboard / flow ke liye: guided memory training “complete” mark karna (patient auth ke sath).
    const res = await fetch(`${API_BASE_URL}/memory/patient-training-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.detail || `http_${res.status}` };
    return { ok: true, data, error: null };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export function trainingExcludeStorageKey(patientId) {
  return `mj_training_exclude_${(patientId || '').toString().trim()}`;
}

/** Matches backend routers.memory.QUIZ_STRUGGLE_RECALL_THRESHOLD */
export const QUIZ_RECALL_WRONG_THRESHOLD = 3;

/** GET /memory/quiz/{patientId}/struggle-items — quiz misses list */
export async function fetchQuizStruggleItems(patientId, { qrToken, passcode }) {
  const id = parseInt(String(patientId || '').trim(), 10);
  if (!Number.isFinite(id)) return { ok: false, items: [], error: 'missing_patient' };
  const q = new URLSearchParams();
  appendAuthToSearchParams(q, qrToken, passcode);
  if (!q.get('qr_token') && !q.get('passcode')) {
    return { ok: false, items: [], error: 'auth_required' };
  }
  try {
    const res = await fetch(`${API_BASE_URL}/memory/quiz/${encodeURIComponent(id)}/struggle-items?${q}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, items: [], error: data?.detail || `http_${res.status}` };
    return { ok: true, items: Array.isArray(data.items) ? data.items : [], error: null };
  } catch {
    return { ok: false, items: [], error: 'network' };
  }
}

/** POST /memory/quiz/{id}/struggle/wrong */
export async function postQuizStruggleWrong({ patientId, memoryItemId, qrToken, passcode }) {
  const id = parseInt(String(patientId || '').trim(), 10);
  const mid = parseInt(memoryItemId, 10);
  if (!Number.isFinite(id) || !Number.isFinite(mid)) return { ok: false, error: 'missing_params' };
  const q = new URLSearchParams();
  appendAuthToSearchParams(q, qrToken, passcode);
  if (!q.get('qr_token') && !q.get('passcode')) return { ok: false, error: 'auth_required' };
  try {
    const res = await fetch(`${API_BASE_URL}/memory/quiz/${encodeURIComponent(id)}/struggle/wrong?${q}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memory_item_id: mid }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.detail || `http_${res.status}` };
    return {
      ok: true,
      wrongCount: data.wrong_count,
      removed: data.removed,
      error: null,
    };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** POST /memory/quiz/{id}/struggle/correct */
export async function postQuizStruggleCorrect({ patientId, memoryItemId, qrToken, passcode }) {
  const id = parseInt(String(patientId || '').trim(), 10);
  const mid = parseInt(memoryItemId, 10);
  if (!Number.isFinite(id) || !Number.isFinite(mid)) return { ok: false, error: 'missing_params' };
  const q = new URLSearchParams();
  appendAuthToSearchParams(q, qrToken, passcode);
  if (!q.get('qr_token') && !q.get('passcode')) return { ok: false, error: 'auth_required' };
  try {
    const res = await fetch(`${API_BASE_URL}/memory/quiz/${encodeURIComponent(id)}/struggle/correct?${q}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memory_item_id: mid }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.detail || `http_${res.status}` };
    return {
      ok: true,
      wrongCount: data.wrong_count,
      removed: data.removed,
      error: null,
    };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** POST /memory/patient-training-memory/{patient_id}/{memory_id}/flag — distress / safety during training */
export async function postPatientTrainingMemoryFlag({
  patientId,
  memoryItemId,
  patientNote,
  qrToken,
  passcode,
}) {
  const id = parseInt((patientId || '').toString().trim(), 10);
  const mid = parseInt(memoryItemId, 10);
  if (!Number.isFinite(id) || !Number.isFinite(mid)) {
    return { ok: false, error: 'missing_params' };
  }
  const qp = new URLSearchParams();
  appendAuthToSearchParams(qp, qrToken, passcode);
  if (!qp.get('qr_token') && !qp.get('passcode')) {
    return { ok: false, error: 'auth_required' };
  }
  const body = { patient_note: (patientNote || '').trim() || undefined };
  try {
    // Training ke doran distress / safety flag — caretaker Comfort & Safety screen par dikhega.
    const res = await fetch(
      `${API_BASE_URL}/memory/patient-training-memory/${encodeURIComponent(id)}/${encodeURIComponent(mid)}/flag?${qp}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.detail || `http_${res.status}` };
    return { ok: true, flagId: data.flag_id ?? data.flagId, error: null };
  } catch {
    return { ok: false, error: 'network' };
  }
}
