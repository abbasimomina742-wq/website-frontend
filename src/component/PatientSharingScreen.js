import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './PatientSharingScreen.css';
import { API_BASE_URL } from '../apiConfig';

function IconBack() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function normalizeDelegation(row) {
  if (!row) return null;
  const sid = Number(row.share_id ?? row.shareId);
  const pid = Number(row.patient_id ?? row.patientId);
  const mail = String(row.delegate_email ?? row.delegateEmail ?? '').trim();
  if (!Number.isFinite(sid) || !Number.isFinite(pid)) return null;
  return { share_id: sid, patient_id: pid, delegate_email: mail };
}

function isDelegatedPatient(p) {
  return Boolean(p?.delegate_access ?? p?.delegateAccess ?? false);
}

function apiDetail(data) {
  const d = data?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d))
    return d
      .map((x) => (typeof x === 'string' ? x : x?.msg || JSON.stringify(x)))
      .join(' ')
      .trim();
  return '';
}

export default function PatientSharingScreen() {
  const navigate = useNavigate();
  const email = (localStorage.getItem('userEmail') || '').trim();

  const [patients, setPatients] = useState([]);
  const [delegations, setDelegations] = useState([]);
  const [draftByPatientId, setDraftByPatientId] = useState({});
  const [busyPatientId, setBusyPatientId] = useState(null);
  const [removingShareId, setRemovingShareId] = useState(null);
  const [feedbackByPid, setFeedbackByPid] = useState({});
  const [loadErr, setLoadErr] = useState('');
  const [delegationLoadWarn, setDelegationLoadWarn] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!email) return;
    setLoadErr('');
    setDelegationLoadWarn('');
    setLoading(true);
    try {
      // (1) Tumhare patients ki list (owned + shared). (2) Co-caretaker delegations list — share screen dono se banti hai.
      const [pr, dr] = await Promise.all([
        fetch(`${API_BASE_URL}/dashboard/patients?email=${encodeURIComponent(email)}`),
        fetch(`${API_BASE_URL}/dashboard/patient-delegations?email=${encodeURIComponent(email)}`),
      ]);
      const pdata = await pr.json().catch(() => ([]));
      if (!pr.ok) {
        setLoadErr(apiDetail(pdata) || `Could not load patients (${pr.status})`);
        setPatients([]);
        setDelegations([]);
        setLoading(false);
        return;
      }
      setPatients(Array.isArray(pdata) ? pdata : []);

      if (dr.ok) {
        const raw = await dr.json();
        const list = Array.isArray(raw)
          ? raw.map(normalizeDelegation).filter(Boolean)
          : [];
        setDelegations(list);
      } else {
        const errBody = await dr.json().catch(() => ({}));
        setDelegations([]);
        setDelegationLoadWarn(
          apiDetail(errBody) || `Could not load existing co-caretakers (${dr.status}). You can still try adding one.`,
        );
      }
    } catch {
      setLoadErr('Could not reach server.');
      setPatients([]);
      setDelegations([]);
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    if (!email || localStorage.getItem('userRole') !== 'caretaker') {
      navigate('/login', { replace: true });
      return;
    }
    reload();
  }, [email, navigate, reload]);

  const ownedPatients = patients.filter((p) => !isDelegatedPatient(p));
  const sharedPatients = patients.filter(isDelegatedPatient);

  const delegatesForPatient = (patientId) =>
    delegations.filter((d) => Number(d.patient_id) === Number(patientId));

  const clearFeedback = (pid) => {
    setFeedbackByPid((prev) => {
      const next = { ...prev };
      delete next[pid];
      return next;
    });
  };

  const setFeedback = (pid, type, text) => {
    setFeedbackByPid((prev) => ({ ...prev, [pid]: { type, text } }));
  };

  const requestAddDelegate = async (patientId) => {
    const raw = (draftByPatientId[patientId] || '').trim();
    clearFeedback(patientId);
    if (!raw) {
      setFeedback(patientId, 'err', 'Enter the other caretaker’s email.');
      return;
    }
    setBusyPatientId(Number(patientId));
    try {
      // Naya co-caretaker add: dusre caretaker ko is patient par access (email se).
      const res = await fetch(
        `${API_BASE_URL}/dashboard/patient-delegations?email=${encodeURIComponent(email)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patient_id: Number(patientId), delegate_email: raw }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback(patientId, 'err', apiDetail(data) || `Could not add (${res.status})`);
        setBusyPatientId(null);
        return;
      }
      setDraftByPatientId((prev) => ({ ...prev, [patientId]: '' }));
      const n = normalizeDelegation(data);
      if (n)
        setDelegations((prev) => [...prev.filter((x) => x.share_id !== n.share_id), n]);
      await reload();
      setFeedback(
        patientId,
        'ok',
        'Added. They log in as a caretaker with that email and see this patient.',
      );
    } catch {
      setFeedback(patientId, 'err', 'Network error.');
    }
    setBusyPatientId(null);
  };

  const requestRemoveDelegate = async (patientId, shareId) => {
    clearFeedback(patientId);
    setRemovingShareId(shareId);
    try {
      // Co-caretaker hataana — share_id backend se milta hai.
      const res = await fetch(
        `${API_BASE_URL}/dashboard/patient-delegations/${encodeURIComponent(shareId)}?email=${encodeURIComponent(email)}`,
        { method: 'DELETE' },
      );
      if (!res.ok && res.status !== 204) {
        const data = await res.json().catch(() => ({}));
        setFeedback(patientId, 'err', apiDetail(data) || `Could not remove (${res.status})`);
        setRemovingShareId(null);
        return;
      }
      setDelegations((prev) => prev.filter((d) => d.share_id !== shareId));
      setFeedback(patientId, 'ok', 'Co-caretaker removed.');
    } catch {
      setFeedback(patientId, 'err', 'Network error.');
    }
    setRemovingShareId(null);
  };

  return (
    <div className="mj-app-shell pshare-shell">
      <div className="pshare-inner">
        <header className="pshare-top">
          <button type="button" className="pshare-back mj-icon-btn" onClick={() => navigate('/home')} aria-label="Back">
            <IconBack />
          </button>
          <h1 className="pshare-title">Share access</h1>
          <span className="pshare-head-spacer" aria-hidden />
        </header>

        <p className="pshare-intro">
          Add another <strong>registered</strong> caretaker by email for each patient you own. That person logs in with
          their own account and gets the same access (memories, quiz pool, library) for that patient. Only the{' '}
          <strong>primary</strong> owner can invite or remove co-caretakers.
        </p>

        {loadErr ? (
          <p className="pshare-global-err" role="alert">
            {loadErr}
          </p>
        ) : null}

        {delegationLoadWarn ? (
          <p className="pshare-global-warn" role="status">
            {delegationLoadWarn}
          </p>
        ) : null}

        {loading ? <p className="pshare-muted">Loading…</p> : null}

        {!loading && ownedPatients.length === 0 && sharedPatients.length === 0 ? (
          <div className="pshare-empty">
            <p className="pshare-muted">No patients on your roster yet.</p>
            <button type="button" className="mj-btn-primary pshare-empty-btn" onClick={() => navigate('/add-patient')}>
              Add a patient
            </button>
          </div>
        ) : null}

        {!loading && ownedPatients.length > 0 ? (
          <section className="pshare-section" aria-labelledby="pshare-owned-heading">
            <h2 id="pshare-owned-heading" className="pshare-section-title">
              Your patients
            </h2>
            <p className="pshare-section-hint">
              Backend requires the invitee’s email to already exist as a caretaker account (sign up first if needed).
            </p>
            <ul className="pshare-card-list">
              {ownedPatients.map((p) => {
                const pid = Number(p.id);
                const drafts = draftByPatientId[pid] ?? '';
                const feed = feedbackByPid[pid];
                const dels = delegatesForPatient(pid);

                return (
                  <li key={p.id} className="pshare-card">
                    <div className="pshare-card-head">
                      <h3 className="pshare-patient-name">{p.name || `Patient ${p.id}`}</h3>
                      <span className="pshare-patient-meta">{p.login_id || `PT-${p.id}`}</span>
                    </div>

                    {dels.length > 0 ? (
                      <ul className="pshare-delegate-list">
                        {dels.map((d) => (
                          <li key={d.share_id} className="pshare-delegate-row">
                            <span className="pshare-delegate-email">{d.delegate_email}</span>
                            <button
                              type="button"
                              className="pshare-remove"
                              disabled={removingShareId === d.share_id}
                              onClick={() => requestRemoveDelegate(pid, d.share_id)}
                            >
                              {removingShareId === d.share_id ? '…' : 'Remove'}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="pshare-muted pshare-none">No co-caretakers yet.</p>
                    )}

                    <label className="pshare-field">
                      <span className="pshare-field-label">Co-caretaker email</span>
                      <input
                        type="email"
                        className="pshare-input"
                        value={drafts}
                        onChange={(e) =>
                          setDraftByPatientId((prev) => ({ ...prev, [pid]: e.target.value }))
                        }
                        placeholder="name@example.com"
                        disabled={busyPatientId === pid}
                        autoComplete="email"
                      />
                    </label>
                    <button
                      type="button"
                      className="mj-btn-primary pshare-add"
                      disabled={busyPatientId === pid}
                      onClick={() => requestAddDelegate(pid)}
                    >
                      {busyPatientId === pid ? 'Adding…' : 'Add co-caretaker'}
                    </button>
                    {feed ? (
                      <p
                        className={
                          feed.type === 'err' ? 'pshare-feedback pshare-feedback--err' : 'pshare-feedback'
                        }
                        role={feed.type === 'err' ? 'alert' : 'status'}
                      >
                        {feed.text}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {!loading && sharedPatients.length > 0 ? (
          <section className="pshare-section pshare-section--muted" aria-labelledby="pshare-shared-heading">
            <h2 id="pshare-shared-heading" className="pshare-section-title">
              Shared with you
            </h2>
            <p className="pshare-section-hint">
              These profiles were shared by another caretaker. You cannot add co-caretakers for them — only the primary
              owner can.
            </p>
            <ul className="pshare-readonly-list">
              {sharedPatients.map((p) => (
                <li key={p.id} className="pshare-readonly-item">
                  <span className="pshare-readonly-name">{p.name || `Patient ${p.id}`}</span>
                  <span className="pshare-readonly-meta">{p.login_id || `PT-${p.id}`}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
