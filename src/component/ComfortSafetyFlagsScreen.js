import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './ComfortSafetyFlagsScreen.css';
import { API_BASE_URL } from '../apiConfig';

function IconBack() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconCheckCircle() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function imgUrl(path) {
  if (!path) return '';
  // Static/media path ko full URL banana — flag image CDN-style relative ho sakti hai.
  return path.startsWith('http') ? path : `${API_BASE_URL}/${path}`;
}

function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

function sourceLabel(lib) {
  const t = String(lib || '').toLowerCase();
  if (t === 'personal') return 'Personal';
  if (t === 'generic') return 'Library';
  return lib || '';
}

export default function ComfortSafetyFlagsScreen() {
  const navigate = useNavigate();
  const email = (localStorage.getItem('userEmail') || '').trim();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    if (!email) return;
    setLoading(true);
    setError('');
    try {
      // Patient ne training me jo distress flags lagaye, caretaker ko yahan list dikhane ke liye.
      const res = await fetch(
        `${API_BASE_URL}/memory/caretaker/patient-memory-flags?email=${encodeURIComponent(email)}`,
      );
      const data = await res.json().catch(() => []);
      if (!res.ok) {
        setError(data?.detail || `Could not load flags (${res.status})`);
        setRows([]);
        return;
      }
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setError('Could not reach server.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    if (!email) {
      navigate('/login', { replace: true });
      return;
    }
    load();
  }, [email, navigate, load]);

  const clearFlag = async (flagId) => {
    setBusyId(flagId);
    setError('');
    try {
      // Flag resolve / dismiss — list se hatane ke baad caregiver clear karta hai.
      const res = await fetch(
        `${API_BASE_URL}/memory/caretaker/patient-memory-flags/${flagId}?email=${encodeURIComponent(email)}`,
        { method: 'DELETE' },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail || `Clear failed (${res.status})`);
      setRows((prev) => prev.filter((r) => Number(r.flag_id) !== Number(flagId)));
    } catch (e) {
      setError(e.message || 'Could not clear flag');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mj-app-shell csf-shell">
      <div className="csf-inner">
        <header className="csf-top">
          <button type="button" className="csf-back mj-icon-btn" onClick={() => navigate('/home')} aria-label="Back">
            <IconBack />
          </button>
          <h1 className="csf-title">Comfort &amp; safety flags</h1>
          <span className="csf-head-spacer" aria-hidden />
        </header>

        <p className="csf-instruct">
          Patients may flag images that feel distressing or triggering — including PTSD-related reactions during memory
          training. Each row shows who flagged it and which image. Nothing is deleted automatically; clear a flag here
          when re-exposure is appropriate, or remove or edit the memory in Photos / Library when it should stay hidden.
        </p>

        {error ? (
          <p className="csf-err" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? <p className="csf-muted">Loading flagged items…</p> : null}

        {!loading && rows.length === 0 ? (
          <div className="csf-empty mj-card">
            <p>No open flags.</p>
            <p className="csf-muted">When patients use &quot;Flag if upsetting&quot; in training, items appear here.</p>
          </div>
        ) : null}

        <ul className="csf-list">
          {rows.map((raw) => {
            const id = Number(raw.flag_id ?? raw.flagId);
            const pname = raw.patient_name ?? raw.patientName ?? '';
            const mTitle = raw.memory_title ?? raw.memoryTitle ?? '';
            const fpath = raw.file_path ?? raw.filePath ?? '';
            const ltype = raw.library_type ?? raw.libraryType;
            const cre = raw.created_at ?? raw.createdAt;
            const pnote = raw.patient_note ?? raw.patientNote;
            const title = [mTitle, sourceLabel(ltype)].filter(Boolean).join(' · ');
            return (
              <li key={id} className="csf-card mj-card">
                <div className="csf-card-row">
                  <img src={imgUrl(fpath)} alt="" className="csf-thumb" />
                  <div className="csf-card-body">
                    <p className="csf-patient">{pname.trim() || 'Patient'}</p>
                    <p className="csf-caption">{title || 'Memory'}</p>
                    <p className="csf-flagged-meta">Flagged for safety ({fmtDate(cre)})</p>
                    {pnote ? (
                      <p className="csf-note">
                        Patient note:&nbsp;<em>{pnote}</em>
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  className="csf-clear-btn"
                  disabled={busyId === id}
                  onClick={() => clearFlag(id)}
                >
                  <IconCheckCircle />
                  <span>{busyId === id ? 'Clearing…' : 'Clear flag (safe to show again)'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
