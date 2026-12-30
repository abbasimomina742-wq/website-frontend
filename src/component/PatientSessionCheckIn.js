import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './PatientSessionCheckIn.css';
import { fetchPatientTrainingProgress } from '../patientTrainingProgress';

/** Persisted once per patient on this device — repeat logins skip this flow. */
export function patientCheckInEverKey(patientId) {
  const id = String(patientId || '').trim();
  return `mj_patient_checkin_completed_${id}`;
}

/** First-time wellness questions; same persistence idea as check-in. */
export function patientWellnessEverKey(patientId) {
  const id = String(patientId || '').trim();
  return `mj_patient_wellness_completed_${id}`;
}

/**
 * Patient logout wipes localStorage; re-store onboarding flags so repeat logins skip question flows.
 */
export function preservePatientCheckInAcrossLogoutClear() {
  const pid = (localStorage.getItem('patientId') || '').trim();
  const checkDone = !!(pid && localStorage.getItem(patientCheckInEverKey(pid)) === '1');
  const wellnessDone = !!(pid && localStorage.getItem(patientWellnessEverKey(pid)) === '1');
  localStorage.clear();
  if (pid) {
    if (checkDone) localStorage.setItem(patientCheckInEverKey(pid), '1');
    if (wellnessDone) localStorage.setItem(patientWellnessEverKey(pid), '1');
  }
}

/** Two-option steps after wellness; first time only per device (see patientCheckInEverKey). */
const STEPS = [
  {
    title: 'A calm moment',
    lead:
      'There is no timer. Take a breath. When you are ready, tap the choice that feels right for you right now.',
    options: [
      { id: 'calm', label: 'I feel calm enough to continue' },
      { id: 'time', label: 'I need a little more time — that is OK too' },
    ],
  },
  {
    title: 'How is your energy today?',
    lead: 'Choose what feels closest. You can change your mind anytime.',
    options: [
      { id: 'gentle', label: 'Gentle — I prefer things soft and simple' },
      { id: 'steady', label: 'Steady — I can follow along at a normal pace' },
    ],
  },
  {
    title: 'What feels welcoming next?',
    lead: 'We will keep the home screen kind to whatever you pick.',
    options: [
      { id: 'memories', label: 'Quiet time with photos and memories' },
      { id: 'browse', label: 'Looking around on my own first' },
    ],
  },
  {
    title: 'One last check-in',
    lead: 'When you continue, your personal dashboard opens.',
    options: [
      { id: 'ready', label: 'I am ready to see my dashboard' },
      { id: 'pause', label: 'I would like a slower start — that is fine' },
    ],
  },
];

function MindHeartIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <circle cx="24" cy="20" r="11" stroke="currentColor" strokeWidth="2.2" fill="rgba(255,255,255,0.18)" />
      <path
        d="M24 30c-4.5-3.2-7.5-5.8-7.5-9.5 0-2.6 2-4.5 4.5-4.5 1.4 0 2.7.6 3.5 1.7.8-1 2.1-1.7 3.5-1.7 2.5 0 4.5 1.9 4.5 4.5 0 3.7-3 6.3-7.5 9.5z"
        fill="currentColor"
      />
    </svg>
  );
}

function PatientSessionCheckIn() {
  const navigate = useNavigate();
  const patientId = (localStorage.getItem('patientId') || '').trim();
  const qr = (localStorage.getItem('patientQrToken') || '').trim();
  const pass = (sessionStorage.getItem('patientPasscode') || '').trim();
  const patientName = localStorage.getItem('userName') || 'friend';

  const [stepIndex, setStepIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [gateReady, setGateReady] = useState(false);

  const total = STEPS.length;
  const step = STEPS[stepIndex];

  const boot = useCallback(async () => {
    if (!patientId) {
      navigate('/login', { replace: true });
      return;
    }
    if (localStorage.getItem(patientCheckInEverKey(patientId)) === '1') {
      navigate('/patient-dashboard', { replace: true });
      return;
    }
    const d = await fetchPatientTrainingProgress(patientId, { qrToken: qr, passcode: pass });
    const wellnessDoneLocal = localStorage.getItem(patientWellnessEverKey(patientId)) === '1';
    if (!wellnessDoneLocal && d && d.wellness_intro_completed === false) {
      navigate('/patient-wellness-intro', { replace: true });
      return;
    }
    setGateReady(true);
  }, [patientId, qr, pass, navigate]);

  useEffect(() => {
    boot();
  }, [boot]);

  const goNext = () => {
    if (stepIndex < total - 1) {
      setStepIndex((i) => i + 1);
    } else {
      localStorage.setItem(patientCheckInEverKey(patientId), '1');
      navigate('/patient-dashboard', { replace: true });
    }
  };

  const onPick = () => {
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      goNext();
    }, 120);
  };

  if (!gateReady) {
    return (
      <div className="mj-app-shell checkin-mj">
        <div className="checkin-mj-inner" />
      </div>
    );
  }

  return (
    <div className="mj-app-shell checkin-mj">
      <div className="checkin-mj-inner">
        <header className="checkin-top">
          <button
            type="button"
            className="mj-icon-btn"
            title="Logout"
            onClick={() => {
              preservePatientCheckInAcrossLogoutClear();
              sessionStorage.removeItem('patientPasscode');
              navigate('/');
            }}
          >
            ⎋
          </button>
        </header>

        <div className="checkin-progress" aria-hidden>
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`seg${i < stepIndex ? ' done' : ''}${i === stepIndex ? ' current' : ''}`}
            />
          ))}
        </div>

        <div className="checkin-hero-icon" aria-hidden>
          <MindHeartIcon />
        </div>

        <p className="checkin-greet">Hello, {patientName}</p>
        <h1>{step.title}</h1>
        <p className="checkin-lead">{step.lead}</p>

        <div className="checkin-choices" role="group" aria-label="Your choice">
          {step.options.map((o) => (
            <button
              key={o.id}
              type="button"
              className="checkin-choice"
              disabled={busy}
              onClick={onPick}
            >
              <span>{o.label}</span>
              <span className="chev" aria-hidden>
                ›
              </span>
            </button>
          ))}
        </div>

        <div className="checkin-footer-spacer" />
      </div>
    </div>
  );
}

export default PatientSessionCheckIn;
