import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import './AddPatientPage.css';
import { API_BASE_URL } from '../apiConfig';

const PRESETS = [
  { key: 'Family', icon: '🏠' },
  { key: 'Cricket', icon: '🏏' },
  { key: 'History', icon: '📚' },
  { key: 'Movies', icon: '🎬' },
  { key: 'Music', icon: '🎵' },
  { key: 'Art', icon: '🎨' },
];

function AddPatientPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState('form');
  const [form, setForm] = useState({
    name: '',
    relation: '',
    age: '',
    profession: '',
    dob: '',
    location: '',
    passcode: '',
    medicalInfo: '',
    loginId: '',
  });
  const [picked, setPicked] = useState(['Family', 'Cricket']);
  const [customInterest, setCustomInterest] = useState('');
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(null);
  const [qrToken, setQrToken] = useState('');
  const [loading, setLoading] = useState(false);

  const toggleInterest = (k) => {
    setPicked((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  };

  const addCustom = () => {
    const t = customInterest.trim();
    if (!t || picked.includes(t)) return;
    setPicked((p) => [...p, t]);
    setCustomInterest('');
  };

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPhoto(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async (e) => {
    e.preventDefault();
    const caretakerEmail = (localStorage.getItem('userEmail') || '').trim();
    if (!caretakerEmail) {
      alert('Log in as a caretaker first.');
      navigate('/login');
      return;
    }
    if ((form.passcode || '').length < 4) {
      alert('Passcode must be at least 4 characters');
      return;
    }
    setLoading(true);
    const data = new FormData();
    data.append('name', form.name);
    data.append('relation', form.relation);
    data.append('age', String(parseInt(form.age, 10) || 0));
    data.append('profession', form.profession || '');
    data.append('dob', form.dob || '');
    data.append('location', form.location || '');
    if (form.loginId.trim()) data.append('login_id', form.loginId.trim());
    data.append('passcode', form.passcode);
    data.append('medicalInfo', (form.medicalInfo || '').slice(0, 240));
    data.append('interests', JSON.stringify(picked));
    data.append('caretaker_email', caretakerEmail);
    if (photo) data.append('profile_photo', photo);

    try {
      // Caretaker form se naya patient profile + optional photo — server QR token wapas bhejta hai.
      const res = await fetch(`${API_BASE_URL}/auth/signup-patient`, { method: 'POST', body: data });
      const result = await res.json();
      if (res.ok) {
        const token = (result.patient && result.patient.qr_token) || result.qr_token || '';
        setQrToken(token);
        setStep('qr');
      } else {
        alert(result.detail || 'Could not save');
      }
    } catch {
      alert('Server error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mj-app-shell addpt-mj">
      <header className="addpt-head">
        <span className="mj-header-spacer" aria-hidden="true" />
        <div>
          <h1>Add Patient</h1>
          <p className="mj-subtitle">New profile setup</p>
        </div>
        <span style={{ width: 42 }} />
      </header>

      {step === 'form' ? (
        <form className="addpt-form" onSubmit={submit}>
          <div className="addpt-layout">
            <div className="addpt-col-photo">
          <div className="photo-hero mj-card">
            <div className="photo-circle" onClick={() => document.getElementById('pt-photo').click()}>
              {preview ? <img src={preview} alt="" /> : <span className="ph-ico">👤</span>}
              <span className="cam-badge">📷</span>
            </div>
            <input id="pt-photo" type="file" accept="image/*" hidden onChange={onFile} />
            <strong>New Patient</strong>
            <p className="mj-subtitle">Tap to add a profile photo</p>
          </div>
            </div>

            <div className="addpt-col-fields">
          <div className="mj-card addpt-block">
            <h3 className="block-title"><span className="dot purple" /> Basic Information</h3>
            <label className="mj-label">Patient Name</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">👤</span>
              <input className="mj-input" placeholder="John" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <label className="mj-label">Relation</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">❤</span>
              <select className="mj-input" style={{ paddingLeft: '2.5rem' }} value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })} required>
                <option value="">Select</option>
                <option>Father</option>
                <option>Mother</option>
                <option>Sister</option>
                <option>Brother</option>
                <option>Friend</option>
                <option>Grandparent</option>
                <option>Employee</option>
              </select>
            </div>
            <label className="mj-label">Age</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">📅</span>
              <input className="mj-input" type="number" min="0" placeholder="e.g. 68" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
            </div>
            <label className="mj-label">Profession</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">💼</span>
              <input className="mj-input" placeholder="Retired" value={form.profession} onChange={(e) => setForm({ ...form, profession: e.target.value })} />
            </div>
            <label className="mj-label">Location</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">📍</span>
              <input className="mj-input" placeholder="City" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <label className="mj-label">Patient passcode</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">🔒</span>
              <input className="mj-input" type="password" placeholder="4+ digits" value={form.passcode} onChange={(e) => setForm({ ...form, passcode: e.target.value })} required />
            </div>
            <label className="mj-label">Login ID (optional)</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">✏</span>
              <input className="mj-input" placeholder="Unique username for patient" value={form.loginId} onChange={(e) => setForm({ ...form, loginId: e.target.value })} />
            </div>
          </div>

          <div className="mj-card addpt-block interests-block">
            <h3 className="block-title">
              <span className="dot pink" /> Interests
              <span className="int-badge">{picked.length}</span>
            </h3>
            <p className="mj-subtitle">Pick the topics that bring back fond memories.</p>
            <div className="preset-grid">
              {PRESETS.map(({ key, icon }) => (
                <button
                  key={key}
                  type="button"
                  className={`preset-chip ${picked.includes(key) ? 'on' : ''}`}
                  onClick={() => toggleInterest(key)}
                >
                  {icon} {key}
                  {picked.includes(key) ? ' ✓' : ''}
                </button>
              ))}
            </div>
            <div className="custom-row">
              <div className="mj-input-wrap flex1">
                <span className="mj-input-icon">+</span>
                <input
                  className="mj-input"
                  placeholder="Add another interest..."
                  value={customInterest}
                  onChange={(e) => setCustomInterest(e.target.value)}
                />
              </div>
              <button type="button" className="plus-gradient" onClick={addCustom}>+</button>
            </div>
          </div>

          <div className="mj-card addpt-block">
            <h3 className="block-title">
              <span className="dot green" /> Medical Info
              <span className="opt-badge">Optional</span>
            </h3>
            <textarea
              className="med-ta"
              maxLength={240}
              placeholder="Conditions, medications, allergies..."
              value={form.medicalInfo}
              onChange={(e) => setForm({ ...form, medicalInfo: e.target.value })}
            />
            <div className="ta-count">{(form.medicalInfo || '').length}/240</div>
          </div>

          <button type="submit" className="mj-btn-primary addpt-submit" disabled={loading}>
            👤 Add Patient →
          </button>
          <p className="qr-note">A unique QR code is generated automatically for the patient.</p>
            </div>
          </div>
        </form>
      ) : (
        <div className="qr-done mj-card">
          <div className="ok">✅</div>
          <h2>Profile Created!</h2>
          <p>QR for <strong>{form.name}</strong></p>
          <div className="qr-wrap">
            <QRCodeCanvas value={qrToken} size={220} includeMargin />
          </div>
          <button type="button" className="mj-btn-primary" onClick={() => navigate('/patients')}>Done</button>
        </div>
      )}
    </div>
  );
}

export default AddPatientPage;
