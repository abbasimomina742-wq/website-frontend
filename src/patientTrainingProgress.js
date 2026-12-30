import { API_BASE_URL } from './apiConfig';

/**
 * Zyada screens is helper se patient state mangti hain (direct fetch yahan — login / dashboard routing ke liye).
 * Har call: GET /memory/patient/training-progress?patient_id&qr_token|passcode
 */
export async function fetchPatientTrainingProgress(patientId, { qrToken, passcode } = {}) {
  const id = (patientId || '').toString().trim();
  if (!id) return null;
  const q = new URLSearchParams({ patient_id: id });
  const qr = (qrToken || '').trim();
  const pass = (passcode || '').trim();
  if (qr) q.set('qr_token', qr);
  else if (pass) q.set('passcode', pass);
  try {
    // Patient ke liye: wellness / quiz lock / sessions count waghera backend se — routing & UI gates is par depend karte hain.
    const res = await fetch(`${API_BASE_URL}/memory/patient/training-progress?${q}`);
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}
