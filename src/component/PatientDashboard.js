import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './PatientDashboard.css';
import { API_BASE_URL } from '../apiConfig';
import { fetchPatientTrainingProgress } from '../patientTrainingProgress';
import {
  patientCheckInEverKey,
  patientWellnessEverKey,
  preservePatientCheckInAcrossLogoutClear,
} from './PatientSessionCheckIn';
import {
  QUIZ_RECALL_WRONG_THRESHOLD,
  fetchQuizStruggleItems,
  postPatientMemoryTrainingComplete,
} from '../patientMemoryApi';

function PatientDashboard() {
  const navigate = useNavigate();
  const patientName = localStorage.getItem('userName') || 'Patient';
  const patientId = (localStorage.getItem('patientId') || '').trim();
  const qr = (localStorage.getItem('patientQrToken') || '').trim();
  const pass = (sessionStorage.getItem('patientPasscode') || '').trim();

  const photo = (() => {
    const saved = localStorage.getItem('patientPhoto');
    if (saved && saved !== 'null') {
      // Profile image path server se aya ho to pura URL banao (GET image, alag fetch nahi).
      return saved.startsWith('http') ? saved : `${API_BASE_URL}/${saved}`;
    }
    return null;
  })();

  const [prog, setProg] = useState(null);
  const [loadState, setLoadState] = useState('loading');
  const [completeBusy, setCompleteBusy] = useState(false);
  const [completeMsg, setCompleteMsg] = useState('');
  const [recallEscalatedCount, setRecallEscalatedCount] = useState(null);

  const loadProgress = useCallback(async () => {
    if (!patientId) {
      setLoadState('idle');
      return;
    }
    setLoadState('loading');
    // patientTrainingProgress.js — sessions, quiz lock, wellness flags UI ke liye.
    const data = await fetchPatientTrainingProgress(patientId, { qrToken: qr, passcode: pass });
    if (data) {
      setProg(data);
      setLoadState('ok');
      if (data.quiz_unlocked === true && (qr || pass)) {
        const st = await fetchQuizStruggleItems(patientId, { qrToken: qr, passcode: pass });
        if (st.ok) {
          const n = st.items.filter((it) => Number(it.wrong_count) >= QUIZ_RECALL_WRONG_THRESHOLD).length;
          setRecallEscalatedCount(n);
        } else {
          setRecallEscalatedCount(0);
        }
      } else {
        setRecallEscalatedCount(null);
      }
    } else {
      setProg(null);
      setLoadState('error');
      setRecallEscalatedCount(null);
    }
  }, [patientId, qr, pass]);

  useEffect(() => {
    if (!patientId) {
      navigate('/login', { replace: true });
      return;
    }
    loadProgress();
  }, [patientId, navigate, loadProgress]);

  useEffect(() => {
    const wellnessDoneHere = patientId && localStorage.getItem(patientWellnessEverKey(patientId)) === '1';
    if (!wellnessDoneHere && prog && prog.wellness_intro_completed === false) {
      navigate('/patient-wellness-intro', { replace: true });
    }
  }, [prog, navigate, patientId]);

  useEffect(() => {
    if (!patientId || !prog) return;
    const wellnessOk =
      localStorage.getItem(patientWellnessEverKey(patientId)) === '1' ||
      prog.wellness_intro_completed !== false;
    if (!wellnessOk) return;
    if (localStorage.getItem(patientCheckInEverKey(patientId)) !== '1') {
      navigate('/patient-check-in', { replace: true });
    }
  }, [patientId, prog, navigate]);

  const sessionsDone = prog?.training_sessions_completed ?? 0;
  const quizUnlocked = Boolean(prog?.quiz_unlocked);
  const memoryDone = Boolean(prog?.memory_training_completed);
  const nextSession = Math.min(sessionsDone + 1, 3);

  const logout = () => {
    preservePatientCheckInAcrossLogoutClear();
    sessionStorage.removeItem('patientPasscode');
    navigate('/');
  };

  const markGuidedTrainingDone = async () => {
    setCompleteMsg('');
    setCompleteBusy(true);
    // Guided “memory training” toggle — patientMemoryApi POST /memory/patient-training-complete
    const res = await postPatientMemoryTrainingComplete({ patientId, qrToken: qr, passcode: pass });
    setCompleteBusy(false);
    if (!res.ok) {
      setCompleteMsg(res.error || 'Could not update. Try again.');
      return;
    }
    await loadProgress();
  };

  return (
    <div className="mj-app-shell pdash-mj">
      <header className="pdash-top">
        <button type="button" className="pdash-refresh mj-btn-ghost" onClick={loadProgress} disabled={loadState === 'loading'}>
          {loadState === 'loading' ? '…' : 'Refresh'}
        </button>
        <button type="button" className="mj-icon-btn" onClick={logout} title="Logout">
          ⎋
        </button>
      </header>

      {loadState === 'error' && (
        <div className="pdash-banner pdash-banner-err mj-card" role="alert">
          <p>Progress could not be loaded. Check your connection.</p>
          <button type="button" className="mj-btn-primary" onClick={loadProgress}>
            Retry
          </button>
        </div>
      )}

      <div className="pdash-layout">
        <div className="pdash-col-intro">
          <section className="welcome-card mj-card">
            <div className="wc-ico">🏠</div>
            <p className="wc-line">Welcome back,</p>
            <h1>{patientName}</h1>
            <p className="wc-sub">
              Your home screen is tied to the server: finish up to three short training rounds here, then quiz
              unlocks automatically.
            </p>
          </section>

          <section className="prog-card mj-card">
            <h2>Training rounds</h2>
            <p className="prog-api-hint">Each round ends when you tap &quot;Finish this session&quot; in training.</p>
            <div className="circles">
              {[1, 2, 3].map((n) => (
                <div key={n} className={`circle ${sessionsDone >= n ? 'done' : ''}`}>
                  {n}
                </div>
              ))}
            </div>
            <p className="mj-subtitle">
              {loadState === 'loading' ? 'Loading progress…' : `${sessionsDone} of 3 rounds completed on the server`}
            </p>
            {sessionsDone < 3 && loadState === 'ok' && (
              <p className="prog-next">Next: start <strong>round {nextSession}</strong> in training mode.</p>
            )}
          </section>

          {quizUnlocked && !memoryDone && loadState === 'ok' && (
            <section className="pdash-onboard mj-card">
              <h2>Guided training</h2>
              <p className="mj-subtitle">
                When you feel finished with your first guided visits, confirm here so your care team sees you are settled
                in.
              </p>
              {completeMsg ? (
                <p className="pdash-small-err" role="alert">
                  {completeMsg}
                </p>
              ) : null}
              <button type="button" className="mj-btn-primary" disabled={completeBusy} onClick={markGuidedTrainingDone}>
                {completeBusy ? 'Saving…' : 'I have finished my guided training'}
              </button>
            </section>
          )}

          {memoryDone && loadState === 'ok' && (
            <p className="pdash-badge mj-card">Guided training marked complete ✓</p>
          )}

          {quizUnlocked &&
            recallEscalatedCount != null &&
            recallEscalatedCount > 0 &&
            loadState === 'ok' && (
              <section className="mj-card pdash-recall-strip" aria-label="Recall practice">
                <h2 className="pdash-recall-title">Recall</h2>
                <p className="prog-api-hint">
                  {recallEscalatedCount === 1
                    ? 'One photo needs extra gentle practice — it stepped out of the normal quiz after several misses.'
                    : `${recallEscalatedCount} photos need extra gentle practice — they stepped out of the normal quiz after several misses.`}
                </p>
                <div className="pdash-recall-actions">
                  <button type="button" className="mj-btn-primary" onClick={() => navigate('/patient-training?mode=recall')}>
                    Recall training
                  </button>
                  <button type="button" className="mj-btn-ghost" onClick={() => navigate('/patient-quiz?struggle_round=1')}>
                    Recall quiz
                  </button>
                </div>
              </section>
            )}

          {photo && (
            <div className="pdash-photo mj-card">
              <img src={photo} alt="" onError={(e) => { e.target.style.display = 'none'; }} />
            </div>
          )}
        </div>

        <div className="pdash-col-actions">
          <button type="button" className="mode-card mj-card active" onClick={() => navigate('/patient-training')}>
            <div className="mode-ico grad">🎓</div>
            <div className="mode-text">
              <strong>Training mode</strong>
              <span>
                Up to eight photos per round from your library. Star ratings on catalog photos are saved for your team.
              </span>
            </div>
            <span className="chev">&gt;</span>
          </button>

          <button
            type="button"
            className={`mode-card mj-card ${quizUnlocked ? 'active' : 'locked'}`}
            onClick={() => quizUnlocked && navigate('/patient-quiz')}
            disabled={!quizUnlocked}
          >
            <div className={`mode-ico ${quizUnlocked ? 'grad' : 'grey'}`}>{quizUnlocked ? '🎮' : '🔒'}</div>
            <div className="mode-text">
              <strong>Quiz mode</strong>
              <span>
                {quizUnlocked
                  ? 'Gentle multiple choice — same login as training; unlocked after three rounds on the server.'
                  : 'The server unlocks this after 3 completed training sessions.'}
              </span>
            </div>
            <span className="chev">{quizUnlocked ? '>' : '🔒'}</span>
          </button>

          <button type="button" className="library-link" onClick={() => navigate('/patient-library')}>
            <span className="stack-ico">☰</span>
            <span>Browse memory library</span>
            <span className="chev">&gt;</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default PatientDashboard;
