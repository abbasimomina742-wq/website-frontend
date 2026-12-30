import React, { useEffect, useState } from 'react';
import './EditPatientModal.css';
import { API_BASE_URL } from '../apiConfig';

function csvFromStoredJson(raw) {
  if (raw == null || raw === '') return '';
  if (typeof raw !== 'string') return '';
  const t = raw.trim();
  try {
    const a = JSON.parse(t);
    if (Array.isArray(a)) return a.map((x) => String(x).trim()).filter(Boolean).join(', ');
  } catch {
    /* treat as literal */
  }
  return t;
}

function commaToJsonArray(csv) {
  const parts = String(csv || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return JSON.stringify(parts);
}

function IconClose(props) {
  return (
    <svg className={props.className} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
    </svg>
  );
}

export default function EditPatientModal({
  open,
  onClose,
  patient,
  caretakerEmail,
  patientId,
  onSaved,
}) {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [relation, setRelation] = useState('');
  const [profession, setProfession] = useState('');
  const [dob, setDob] = useState('');
  const [location, setLocation] = useState('');
  const [loginId, setLoginId] = useState('');
  const [medicalInfo, setMedicalInfo] = useState('');
  const [interestsCsv, setInterestsCsv] = useState('');
  const [subInterestsCsv, setSubInterestsCsv] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !patient) return;
    setName(patient.name || '');
    setAge(patient.age != null && patient.age !== '' ? String(patient.age) : '');
    setGender(patient.gender || '');
    setRelation(patient.relation || '');
    setProfession(patient.profession || '');
    setDob((patient.dob || '').slice(0, 10));
    setLocation(patient.location || '');
    setLoginId(patient.login_id || '');
    setMedicalInfo(patient.medical_info || '');
    setInterestsCsv(csvFromStoredJson(patient.interests));
    setSubInterestsCsv(csvFromStoredJson(patient.sub_interests));
    setError('');
  }, [open, patient]);

  if (!open || !patient) return null;

  const formatErr = (detail) => {
    if (!detail) return 'Save failed';
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) return detail.map((x) => x.msg || '').filter(Boolean).join(' ');
    return String(detail);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    const em = (caretakerEmail || '').trim();
    if (!em) {
      setError('Caretaker session missing.');
      return;
    }
    const pid = Number(patientId);
    if (!Number.isFinite(pid) || pid <= 0) {
      setError('Invalid patient.');
      return;
    }

    const trimmedLogin = loginId.trim();
    const trimmedMed = medicalInfo.trim();

    const body = {
      name: name.trim(),
      gender: gender.trim().slice(0, 64) || null,
      relation: relation.trim(),
      profession: profession.trim(),
      dob: dob.trim(),
      location: location.trim(),
      login_id: trimmedLogin === '' ? null : trimmedLogin,
      medical_info: trimmedMed === '' ? null : trimmedMed,
      interests: commaToJsonArray(interestsCsv),
      sub_interests: commaToJsonArray(subInterestsCsv),
    };

    const ageParsed = parseInt(String(age).replace(/\s/g, ''), 10);
    if (age !== '' && Number.isFinite(ageParsed)) {
      body.age = Math.max(0, ageParsed);
    }

    setSaving(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/dashboard/patients/${pid}?email=${encodeURIComponent(em)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(formatErr(data.detail));
        return;
      }
      if (typeof onSaved === 'function') onSaved(data);
      onClose();
    } catch {
      setError('Network error. Is the API running?');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="editpt-overlay" role="presentation" onClick={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="editpt-sheet" role="dialog" aria-labelledby="editpt-heading" aria-modal="true">
        <div className="editpt-head">
          <h2 id="editpt-heading" className="editpt-title">Edit patient</h2>
          <button type="button" className="editpt-close" onClick={onClose} aria-label="Close">
            <IconClose />
          </button>
        </div>

        <form className="editpt-form" onSubmit={handleSubmit}>
          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-name">Name</label>
            <input id="editpt-name" className="editpt-input" value={name} onChange={(ev) => setName(ev.target.value)} />
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-age">Age</label>
            <input
              id="editpt-age"
              className="editpt-input"
              inputMode="numeric"
              value={age}
              onChange={(ev) => setAge(ev.target.value)}
            />
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-gender">Gender</label>
            <select
              id="editpt-gender"
              className="editpt-select"
              value={gender}
              onChange={(ev) => setGender(ev.target.value)}
            >
              <option value="">Prefer not to say</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-relation">Relation to you</label>
            <input
              id="editpt-relation"
              className="editpt-input"
              value={relation}
              onChange={(ev) => setRelation(ev.target.value)}
            />
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-profession">Profession</label>
            <input
              id="editpt-profession"
              className="editpt-input"
              value={profession}
              onChange={(ev) => setProfession(ev.target.value)}
            />
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-dob">Date of birth</label>
            <input
              id="editpt-dob"
              type="text"
              className="editpt-input"
              placeholder="YYYY-MM-DD"
              autoComplete="bday"
              value={dob}
              onChange={(ev) => setDob(ev.target.value)}
            />
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-location">Location</label>
            <input
              id="editpt-location"
              className="editpt-input"
              value={location}
              onChange={(ev) => setLocation(ev.target.value)}
            />
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-ref">Reference ID</label>
            <input
              id="editpt-ref"
              className="editpt-input"
              placeholder="caretaker-visible ID"
              value={loginId}
              onChange={(ev) => setLoginId(ev.target.value)}
            />
            <span className="editpt-hint">Unique across all patients — used as a label, not QR login.</span>
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-medical">Medical notes</label>
            <textarea
              id="editpt-medical"
              className="editpt-textarea"
              value={medicalInfo}
              onChange={(ev) => setMedicalInfo(ev.target.value)}
            />
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-interest">Interests (comma-separated)</label>
            <input
              id="editpt-interest"
              className="editpt-input"
              placeholder="e.g. Bike, Cricket"
              value={interestsCsv}
              onChange={(ev) => setInterestsCsv(ev.target.value)}
            />
          </div>

          <div className="editpt-field">
            <label className="editpt-label" htmlFor="editpt-sub">Sub-interests (comma-separated)</label>
            <input
              id="editpt-sub"
              className="editpt-input"
              placeholder="e.g. Naked bikes, test cricket"
              value={subInterestsCsv}
              onChange={(ev) => setSubInterestsCsv(ev.target.value)}
            />
          </div>

          {error ? <p className="editpt-error" role="alert">{error}</p> : null}

          <button type="submit" className="editpt-save" disabled={saving}>
            {saving ? 'Saving…' : 'Save patient'}
          </button>
        </form>
      </div>
    </div>
  );
}
