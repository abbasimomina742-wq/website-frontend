import React, { useState, useCallback } from 'react';
import './LoginScreen.css';
import { Link, useNavigate } from 'react-router-dom';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { API_BASE_URL } from '../apiConfig';
import { fetchPatientTrainingProgress } from '../patientTrainingProgress';
import { patientCheckInEverKey, patientWellnessEverKey } from './PatientSessionCheckIn';
import {
  normalizeQrTokenForLogin,
  qrLoginWrongFormatMessage,
  qrLoginPngUrlMessage,
  qrLoginJsonIdsOnlyMessage,
  tryParseJsonManualLogin,
} from '../qrLoginNormalize';

/** Always in DOM when Patient tab is shown; html5-qrcode requires this for `scanFile`. */
const QR_FILE_HOST_ID = 'mj-qr-file-host';

const html5FileScannerConfig = {
  verbose: false,
  formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
  useBarCodeDetectorIfSupported: true,
};

function LoginScreen() {
  const navigate = useNavigate();
  const [role, setRole] = useState('caretaker');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [patientName, setPatientName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [adminEmail, setAdminEmail] = useState(() => localStorage.getItem('lastAdminEmail') || '');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState('');

  const handleQRLogin = useCallback(async (decoded) => {
    const { token: qrToken, raw, source } = normalizeQrTokenForLogin(decoded);
    if (!qrToken) {
      if (source === 'qr-png-url') {
        alert(qrLoginPngUrlMessage(raw));
        return;
      }
      if (source === 'json-no-token') {
        const manual = tryParseJsonManualLogin(raw);
        if (manual) {
          setPatientName(manual.patientName);
          setPasscode(manual.passcode);
          setRole('patient');
          alert(
            'This QR filled patient name and passcode from the code. Scroll down and tap “Patient login”, or edit the fields if needed.',
          );
          return;
        }
        alert(qrLoginJsonIdsOnlyMessage(raw));
        return;
      }
      alert(raw ? qrLoginWrongFormatMessage(raw) : 'Empty QR payload.');
      return;
    }
    try {
      // Patient QR code se login — token verify, profile id/name wapas.
      const response = await fetch(`${API_BASE_URL}/auth/patient-qr-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qr_token: qrToken }),
      });
      const result = await response.json();
      if (response.ok) {
        localStorage.setItem('userRole', 'patient');
        localStorage.setItem('userName', result.userName || result.name || '');
        localStorage.setItem('patientId', String(result.patientId || result.patient_id || ''));
        localStorage.setItem('patientPhoto', result.patientPhoto || '');
        localStorage.setItem('patientQrToken', qrToken);
        sessionStorage.removeItem('patientPasscode');
        const pid = String(result.patientId || result.patient_id || '');
        const progress = await fetchPatientTrainingProgress(pid, { qrToken });
        const wellnessDoneHere = localStorage.getItem(patientWellnessEverKey(pid)) === '1';
        const needsWellness =
          !wellnessDoneHere && progress && progress.wellness_intro_completed === false;
        if (needsWellness) {
          navigate('/patient-wellness-intro', { replace: true });
        } else if (localStorage.getItem(patientCheckInEverKey(pid)) !== '1') {
          navigate('/patient-check-in', { replace: true });
        } else {
          navigate('/patient-dashboard', { replace: true });
        }
      } else {
        alert(result.detail || 'Invalid QR code');
      }
    } catch {
      alert('Server connection failed.');
    }
  }, [navigate, setPatientName, setPasscode, setRole]);

  const startCameraScan = async () => {
    setScannerError('');
    setScanning(true);
    const rid = 'mj-qr-live';
    let inst;
    try {
      await new Promise((r) => setTimeout(r, 100));
      inst = new Html5Qrcode(rid, {
        verbose: false,
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        useBarCodeDetectorIfSupported: true,
      });
      await inst.start(
        { facingMode: 'environment' },
        {
          fps: 8,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const min = Math.min(viewfinderWidth, viewfinderHeight);
            const edge = Math.floor(Math.max(min * 0.72, 200));
            return { width: edge, height: edge };
          },
          aspectRatio: 1,
        },
        async (decodedText) => {
          await inst.stop().catch(() => {});
          try {
            inst.clear();
          } catch {
            /* noop */
          }
          setScanning(false);
          handleQRLogin(decodedText);
        },
        () => {}
      );
    } catch (e) {
      setScanning(false);
      setScannerError(e?.message || 'Camera failed. Try uploading a QR image.');
      if (inst) {
        try { await inst.stop(); } catch { /* noop */ }
      }
    }
  };

  const onQrFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!document.getElementById(QR_FILE_HOST_ID)) {
      alert('Scanner is not ready. Open the Patient tab and try again.');
      return;
    }
    let scanner;
    try {
      scanner = new Html5Qrcode(QR_FILE_HOST_ID, html5FileScannerConfig);
      const decoded = await scanner.scanFile(f, true);
      try {
        scanner.clear();
      } catch {
        /* noop */
      }
      await handleQRLogin(decoded);
    } catch (err) {
      if (scanner) {
        try {
          scanner.clear();
        } catch {
          /* noop */
        }
      }
      const msg = err?.message || err?.toString?.() || '';
      alert(msg ? `Could not read QR from image: ${msg}` : 'Could not read QR from image.');
    }
  };

  const submitCaretaker = async (ev) => {
    ev.preventDefault();
    try {
      // Caretaker email/password authenticate karke dashboard access.
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, userType: 'caretaker' }),
      });
      const data = await res.json();
      if (res.ok) {
        // Must match DB `Caretaker.email` exactly — backend uses strict equality, not casefold.
        const storedEmail = (data.UserEmail || email || '').trim();
        localStorage.setItem('userRole', 'caretaker');
        localStorage.setItem('token', data.access_token || '');
        localStorage.setItem('userName', data.userName || '');
        localStorage.setItem('userEmail', storedEmail);
        sessionStorage.removeItem('patientPasscode');
        navigate('/home', { replace: true });
      } else {
        alert(data.detail || 'Login failed');
      }
    } catch {
      alert('Server connection failed.');
    }
  };

  const submitPatientManual = async (ev) => {
    ev.preventDefault();
    try {
      // Patient manual login (naam + passcode) — same /auth/login, alag body.
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: patientName,
          password: passcode,
          userType: 'patient',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('userRole', 'patient');
        localStorage.setItem('userName', data.userName || '');
        localStorage.setItem('patientId', String(data.patientId || ''));
        localStorage.setItem('patientPhoto', data.patientPhoto || '');
        localStorage.removeItem('patientQrToken');
        sessionStorage.setItem('patientPasscode', passcode);
        const pid = String(data.patientId || '');
        const progress = await fetchPatientTrainingProgress(pid, { passcode });
        const wellnessDoneHere = localStorage.getItem(patientWellnessEverKey(pid)) === '1';
        const needsWellness =
          !wellnessDoneHere && progress && progress.wellness_intro_completed === false;
        if (needsWellness) {
          navigate('/patient-wellness-intro', { replace: true });
        } else if (localStorage.getItem(patientCheckInEverKey(pid)) !== '1') {
          navigate('/patient-check-in', { replace: true });
        } else {
          navigate('/patient-dashboard', { replace: true });
        }
      } else {
        alert(data.detail || 'Invalid name or passcode');
      }
    } catch {
      alert('Server connection failed.');
    }
  };

  const submitAdmin = async (ev) => {
    ev.preventDefault();
    setAdminError('');
    const em = (adminEmail || '').trim();
    const pw = (adminPassword || '').trim();
    if (!em || !pw) {
      setAdminError('Enter the admin email and password configured in the server .env.');
      return;
    }
    setAdminBusy(true);
    try {
      // Admin panel — `.env` wala admin user; baad me admin API Authorization header ke liye token milta hai.
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em, password: pw, userType: 'admin' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.access_token) {
        localStorage.setItem('userRole', 'admin');
        localStorage.setItem('adminToken', data.access_token);
        localStorage.setItem('userName', data.UserEmail || em);
        localStorage.setItem('lastAdminEmail', em);
        sessionStorage.setItem('adminToken', data.access_token);
        sessionStorage.removeItem('patientPasscode');
        navigate('/admin', { replace: true });
      } else if (res.status === 401) {
        setAdminError('Invalid admin email or password. Use the ADMIN_EMAIL / ADMIN_PASSWORD set in the server .env.');
      } else if (res.status === 503) {
        setAdminError('Server has no admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env and restart the API.');
      } else {
        setAdminError(data.detail || `Login failed (HTTP ${res.status}).`);
      }
    } catch {
      setAdminError('Server connection failed. Is the backend running?');
    } finally {
      setAdminBusy(false);
    }
  };

  return (
    <div className="mj-app-shell login-mj">
      <header className="login-mj-brand-bar">
        <Link to="/" className="login-mj-brand-link">
          Memory Jogger
        </Link>
      </header>
      <div className="login-mj-split">
        <aside className="login-mj-aside">
          <span className="login-kicker">Sign in</span>
          <h1>Welcome Back</h1>
          <p className="mj-subtitle">Sign in to continue your wellness journey</p>
        </aside>
        <div className="login-mj-panel">
          <header className="login-mj-head">
            <span className="login-kicker">Sign in</span>
            <h1>Welcome Back</h1>
            <p className="mj-subtitle">Sign in to continue your wellness journey</p>
          </header>

          <div className="login-mj-card mj-card">
        <div className="role-tabs" role="tablist">
          {[
            ['caretaker', 'CareTaker'],
            ['patient', 'Patient'],
            ['admin', 'Admin'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`role-tab ${role === id ? 'active' : ''}`}
              onClick={() => setRole(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {role === 'caretaker' && (
          <form onSubmit={submitCaretaker} className="login-mj-form">
            <label className="mj-label">Email</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">✉</span>
              <input
                className="mj-input"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <label className="mj-label">Password</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">🔒</span>
              <input
                className="mj-input"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="mj-btn-primary">Login</button>
          </form>
        )}

        {role === 'patient' && (
          <div className="login-mj-form patient-block">
            <div id={QR_FILE_HOST_ID} className="qr-file-host" aria-hidden="true" />
            <h3 className="patient-scan-title">Scan your login QR code</h3>
            <p className="patient-qr-hint">
              Use the QR <strong>picture</strong> from your care team (black and white blocks). It should encode a short code starting with{' '}
              <code>PAT_LOGIN_</code> — not a JSON blob with only long IDs, and not a web address. Same Wi‑Fi as the server if your team uses a local network IP. You can always use name + passcode below.
            </p>
            <div className="qr-frame">⬚</div>
            <button type="button" className="mj-btn-primary" onClick={startCameraScan}>
              Scan Qr code
            </button>
            <label className="upload-qr">
              <input type="file" accept="image/*" className="hidden-file" onChange={onQrFile} />
              <span className="mj-link">Upload an Image file</span>
            </label>
            {scanning && (
              <div className="qr-live-wrap">
                <div id="mj-qr-live" className="qr-live" />
                <button
                  type="button"
                  className="mj-btn-ghost mj-btn-primary"
                  style={{ marginTop: 8 }}
                  onClick={() => window.location.reload()}
                >
                  Cancel scan
                </button>
              </div>
            )}
            {scannerError && <p className="scan-err">{scannerError}</p>}

            <p className="or-divider">or sign in with name</p>

            <form onSubmit={submitPatientManual}>
              <label className="mj-label">Patient name</label>
              <div className="mj-input-wrap">
                <span className="mj-input-icon">👤</span>
                <input
                  className="mj-input"
                  placeholder="Exact name from your profile"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  required
                />
              </div>
              <label className="mj-label">Passcode</label>
              <div className="mj-input-wrap">
                <span className="mj-input-icon">🔒</span>
                <input
                  className="mj-input"
                  type="password"
                  placeholder="Passcode"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="mj-btn-primary">Patient login</button>
            </form>
          </div>
        )}

        {role === 'admin' && (
          <form onSubmit={submitAdmin} className="login-mj-form">
            <p className="admin-hint">
              Sign in with the <strong>ADMIN_EMAIL</strong> and <strong>ADMIN_PASSWORD</strong>{' '}
              configured in the backend <code>.env</code> file.
            </p>
            <label className="mj-label">Email</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">✉</span>
              <input
                className="mj-input"
                type="email"
                placeholder="Admin email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
            <label className="mj-label">Password</label>
            <div className="mj-input-wrap">
              <span className="mj-input-icon">🔒</span>
              <input
                className="mj-input"
                type="password"
                placeholder="Admin password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {adminError ? (
              <p className="admin-err" role="alert">{adminError}</p>
            ) : null}
            <button type="submit" className="mj-btn-primary" disabled={adminBusy}>
              {adminBusy ? 'Verifying…' : 'Admin login'}
            </button>
          </form>
        )}

        {role === 'caretaker' && (
          <p className="login-footer">
            Don&apos;t have an account? <Link to="/signup">Signup</Link>
          </p>
        )}
      </div>
        </div>
      </div>

    </div>
  );
}

export default LoginScreen;
