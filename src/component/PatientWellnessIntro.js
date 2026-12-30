import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './PatientWellnessIntro.css';
import { API_BASE_URL } from '../apiConfig';
import { fetchPatientTrainingProgress } from '../patientTrainingProgress';
import {
  preservePatientCheckInAcrossLogoutClear,
  patientCheckInEverKey,
  patientWellnessEverKey,
} from './PatientSessionCheckIn';

const STEPS = [
  {
    key: 'welcome',
    question: null,
    affirm: null,
    options: null,
    title: 'A quiet moment',
    lead: 'Before your home screen, pause for two gentle questions. There are no wrong answers—only what feels true for you right now.',
  },
  {
    key: 'body',
    question: 'How does your body feel at this moment?',
    affirm: (label) => `Noted: ${label}. However you feel is welcome here.`,
    options: [
      { id: 'steady', label: 'Comfortable and steady' },
      { id: 'restless', label: 'A little restless' },
      { id: 'tired', label: 'Sleepy or heavy' },
      { id: 'bright', label: 'Light and curious' },
    ],
  },
  {
    key: 'pace',
    question: 'Imagine one slow breath. What pace feels kindest today?',
    affirm: (label) =>
      label.includes('energy')
        ? 'A touch of sparkle — we will keep the rhythm bright but never rushed.'
        : 'We will keep things unhurried and clear for you.',
    options: [
      { id: 'soft', label: 'Soft and slow' },
      { id: 'steady', label: 'Steady and clear' },
      { id: 'spark', label: 'A touch of energy is nice' },
    ],
  },
  {
    key: 'support',
    question: 'What would feel supportive to start with?',
    affirm: (label) => `Thank you. "${label}" sounds like a gentle start.`,
    options: [
      { id: 'photos', label: 'Gentle photos and memories' },
      { id: 'browse', label: 'Quiet browsing on my own' },
      { id: 'short', label: 'A short, guided activity' },
      { id: 'surprise', label: 'Surprise me' },
    ],
  },
  {
    key: 'close',
    question: null,
    affirm: null,
    options: null,
    title: 'You are ready',
    lead: 'Carry this calm with you. Your dashboard is a soft landing whenever you return.',
  },
];

function PatientWellnessIntro() {
  const navigate = useNavigate();
  const patientId = (localStorage.getItem('patientId') || '').trim();
  const qr = (localStorage.getItem('patientQrToken') || '').trim();
  const pass = (sessionStorage.getItem('patientPasscode') || '').trim();
  const patientName = localStorage.getItem('userName') || 'friend';

  const [stepIndex, setStepIndex] = useState(0);
  const [choiceByStep, setChoiceByStep] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const step = STEPS[stepIndex];
  const isWelcome = step.key === 'welcome';
  const isClose = step.key === 'close';
  const isQuestion = Boolean(step.options);

  const dotActive = Math.min(stepIndex, 3);

  const checkAlreadyDone = useCallback(async () => {
    if (!patientId) return false;
    if (localStorage.getItem(patientWellnessEverKey(patientId)) === '1') {
      navigate(
        localStorage.getItem(patientCheckInEverKey(patientId)) === '1'
          ? '/patient-dashboard'
          : '/patient-check-in',
        { replace: true },
      );
      return true;
    }
    const d = await fetchPatientTrainingProgress(patientId, { qrToken: qr, passcode: pass }); // Dekho patientTrainingProgress.js — wellness pehle complete hai ya nahi (server truth).
    if (d && d.wellness_intro_completed) {
      navigate('/patient-check-in', { replace: true });
      return true;
    }
    return false;
  }, [patientId, qr, pass, navigate]);

  useEffect(() => {
    if (!patientId) {
      navigate('/login', { replace: true });
      return;
    }
    (async () => {
      await checkAlreadyDone();
    })();
  }, [patientId, navigate, checkAlreadyDone]);

  const selectedLabel = choiceByStep[step.key];

  const goNext = () => {
    setError('');
    if (stepIndex < STEPS.length - 1) setStepIndex((i) => i + 1);
  };

  const pickOption = (label) => {
    setChoiceByStep((prev) => ({ ...prev, [step.key]: label }));
  };

  const finish = async () => {
    setError('');
    setSubmitting(true);
    const body = {
      patient_id: parseInt(patientId, 10),
      ...(qr ? { qr_token: qr } : {}),
      ...(pass ? { passcode: pass } : {}),
    };
    try {
      // Pehli dafa wellness questions complete hone ke baad backend par flag save ho — taake dubara wellness na khule (server-side).
      const res = await fetch(`${API_BASE_URL}/memory/patient/wellness-intro-complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || 'Could not save. You can try again.');
        setSubmitting(false);
        return;
      }
      localStorage.setItem(patientWellnessEverKey(patientId), '1');
      navigate('/patient-check-in', { replace: true });
    } catch {
      setError('Connection problem. Check your network and try again.');
      setSubmitting(false);
    }
  };

  const affirmText =
    isQuestion && selectedLabel && step.affirm ? step.affirm(selectedLabel) : null;

  return (
    <div className="mj-app-shell wellness-mj">
      <div className="wellness-mj-inner">
        <header className="wellness-top">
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

        <div className="wellness-dots" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={i <= dotActive ? 'on' : ''} />
          ))}
        </div>

        <section className="wellness-card mj-card">
          {isWelcome && (
            <>
              <p className="wellness-kicker">Hello, {patientName}</p>
              <h1>{step.title}</h1>
              <p className="wellness-lead">{step.lead}</p>
            </>
          )}

          {isQuestion && (
            <>
              <p className="wellness-kicker">Check-in</p>
              <h1>{step.question}</h1>
              {affirmText ? <p className="wellness-affirm">{affirmText}</p> : <p className="wellness-affirm" />}
              <div className="wellness-options" role="group" aria-label="Your choice">
                {step.options.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`wellness-opt ${selectedLabel === o.label ? 'selected' : ''}`}
                    onClick={() => pickOption(o.label)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {isClose && (
            <>
              <p className="wellness-kicker">All set</p>
              <h1>{step.title}</h1>
              <p className="wellness-lead">{step.lead}</p>
            </>
          )}
        </section>

        {error ? <p className="wellness-err" role="alert">{error}</p> : null}

        <div className="wellness-footer">
          {isWelcome && (
            <button type="button" className="mj-btn-primary" onClick={goNext}>
              Begin softly
            </button>
          )}
          {isQuestion && (
            <button
              type="button"
              className="mj-btn-primary"
              disabled={!selectedLabel}
              onClick={goNext}
            >
              Continue
            </button>
          )}
          {isClose && (
            <button type="button" className="mj-btn-primary" disabled={submitting} onClick={finish}>
              {submitting ? 'Opening your space…' : 'Open my dashboard'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default PatientWellnessIntro;
