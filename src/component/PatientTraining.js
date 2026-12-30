import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import './PatientTraining.css';
import { API_BASE_URL } from '../apiConfig';
import {
  TRAINING_SESSION_IMAGE_TARGET,
  fetchPatientTrainingGallery,
  postPatientImageRating,
  postPatientTrainingMemoryFlag,
  postQuizStruggleCorrect,
  postTrainingSessionFinish,
  trainingExcludeStorageKey,
} from '../patientMemoryApi';

function isTrainingImage(item) {
  return (item?.category || '').toLowerCase() === 'image' && (item?.file_path || '').trim();
}

function imageUrl(filePath) {
  if (!filePath) return '';
  if (filePath.startsWith('http')) return filePath;
  // Training carousel image src — backend static file (GET), fetch() nahi.
  return `${API_BASE_URL}/${filePath}`;
}

function PatientTraining() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const recallMode = searchParams.get('mode') === 'recall';
  const patientId = (localStorage.getItem('patientId') || '').trim();
  const qrToken = (localStorage.getItem('patientQrToken') || '').trim();
  const passcode = (sessionStorage.getItem('patientPasscode') || '').trim();

  const patientFirstName = useMemo(() => {
    const n = (localStorage.getItem('userName') || 'friend').trim();
    const first = n.split(/\s+/).filter(Boolean)[0];
    return first || 'friend';
  }, []);

  const [deck, setDeck] = useState([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [starsById, setStarsById] = useState({});
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState('');
  const [sessionSaved, setSessionSaved] = useState(false);
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [flagBusy, setFlagBusy] = useState(false);
  const [flagBanner, setFlagBanner] = useState('');

  const excludeKey = useMemo(() => trainingExcludeStorageKey(patientId), [patientId]);

  const loadGallery = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    setLoadError('');
    setSessionSaved(false);
    setFlagBanner('');
    let excludeRaw = '';
    if (!recallMode) {
      try {
        excludeRaw = sessionStorage.getItem(excludeKey) || '';
      } catch {
        excludeRaw = '';
      }
    }
    const excludeIds = excludeRaw
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n));

    const { ok, items, error } = await fetchPatientTrainingGallery(patientId, {
      qrToken,
      passcode,
      excludeIds: recallMode ? [] : excludeIds,
      recallStruggle: recallMode,
    });

    if (!ok) {
      setDeck([]);
      setLoadError(
        error === 'auth_required_for_recall'
          ? 'Sign in with your QR code or passcode to open recall practice.'
          : error === 'auth_required_for_exclude'
          ? 'Sign in again to continue training with fresh photos.'
          : error === 'network'
            ? 'Could not reach the server.'
            : typeof error === 'string'
              ? error
              : 'Could not load your photo set.',
      );
      setLoading(false);
      return;
    }

    const images = items.filter(isTrainingImage);
    const slice = images.slice(0, TRAINING_SESSION_IMAGE_TARGET);
    setDeck(slice);
    setIndex(0);
    setStarsById({});
    if (slice.length === 0) {
      setLoadError(
        recallMode
          ? 'Nothing is on your recall list right now — that means quiz practice is caught up.'
          : 'No photos are ready for training yet. Your care team can add memories to your library.',
      );
    }
    setLoading(false);
  }, [patientId, qrToken, passcode, excludeKey, recallMode]);

  const markRecallSlideReviewed = useCallback(async (memoryItemId) => {
    if (!recallMode || !patientId || !memoryItemId) return { ok: true };
    const r = await postQuizStruggleCorrect({
      patientId,
      memoryItemId,
      qrToken,
      passcode,
    });
    return r;
  }, [recallMode, patientId, qrToken, passcode]);

  useEffect(() => {
    if (!patientId) {
      setLoading(false);
      return;
    }
    loadGallery();
  }, [patientId, loadGallery]);

  const current = deck[index] || null;
  const isGeneric = current && (current.library_type || '') === 'generic';
  const stars = current ? starsById[current.id] : undefined;

  const applyFlagConfirmed = async () => {
    if (!current) return;
    setFlagBusy(true);
    setFinishError('');
    const rid = current.id;
    // patientMemoryApi.js — distress flag POST; caretaker flags screen ko feed karta hai.
    const r = await postPatientTrainingMemoryFlag({
      patientId,
      memoryItemId: rid,
      patientNote: null,
      qrToken,
      passcode,
    });
    setFlagBusy(false);
    setFlagModalOpen(false);
    if (!r.ok) {
      setFinishError(typeof r.error === 'string' ? r.error : 'Could not flag this photo.');
      return;
    }
    const nextDeck = deck.filter((m) => Number(m.id) !== Number(rid));
    let nextIx = index;
    if (nextIx >= nextDeck.length) nextIx = Math.max(0, nextDeck.length - 1);
    setStarsById((prev) => {
      const next = { ...prev };
      delete next[rid];
      return next;
    });
    setDeck(nextDeck);
    setIndex(nextIx);
    setFlagBanner('Your care team was notified — this slide is hidden until they review.');
    if (!nextDeck.length) {
      await loadGallery();
    }
  };

  const goNext = async () => {
    if (!current) return;
    setFinishError('');
    if (isGeneric && stars) {
      // Generic library slide: stars save — backend analytics / personalization.
      const rRes = await postPatientImageRating({
        patientId,
        memoryItemId: current.id,
        stars,
        qrToken,
        passcode,
      });
      if (!rRes.ok) {
        setFinishError(rRes.error || 'Could not save your star tap. Try again.');
        return;
      }
    }
    setFinishError('');
    if (recallMode) {
      const rMark = await markRecallSlideReviewed(current.id);
      if (!rMark.ok) {
        setFinishError(typeof rMark.error === 'string' ? rMark.error : 'Could not save recall progress.');
        return;
      }
    }
    if (index < deck.length - 1) {
      setIndex((i) => i + 1);
    }
  };

  const finishSession = async () => {
    if (!current || deck.length === 0) return;
    if (isGeneric && stars) {
      // Session finish se pehle last generic card ki rating persist.
      const rRating = await postPatientImageRating({
        patientId,
        memoryItemId: current.id,
        stars,
        qrToken,
        passcode,
      });
      if (!rRating.ok) {
        setFinishError(rRating.error || 'Could not save your rating.');
        return;
      }
    }

    setFinishing(true);
    setFinishError('');
    if (recallMode) {
      const rMark = await markRecallSlideReviewed(current.id);
      setFinishing(false);
      if (!rMark.ok) {
        setFinishError(typeof rMark.error === 'string' ? rMark.error : 'Could not save recall progress.');
        return;
      }
      setSessionSaved(true);
      return;
    }

    const res = await postTrainingSessionFinish({ patientId, qrToken, passcode });
    setFinishing(false);
    if (!res.ok) {
      setFinishError(res.error || 'Could not record this session. Try again.');
      return;
    }

    const ids = deck.map((m) => m.id).filter((n) => Number.isFinite(n));
    try {
      sessionStorage.setItem(excludeKey, ids.join(','));
    } catch {
      /* noop */
    }
    setSessionSaved(true);
  };

  if (!patientId) {
    return (
      <div className="ptrain-shell mj-app-shell">
        <div className="ptrain-card mj-card">
          <h1 className="ptrain-title">Session missing</h1>
          <p className="ptrain-muted">Log in with your QR code or passcode.</p>
          <button type="button" className="mj-btn-primary" onClick={() => navigate('/login')}>
            Go to sign in
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="ptrain-shell mj-app-shell">
        <p className="ptrain-center ptrain-muted">Loading your gentle session…</p>
      </div>
    );
  }

  if (loadError || deck.length === 0) {
    return (
      <div className="ptrain-shell mj-app-shell">
        <div className="ptrain-card mj-card">
          <h1 className="ptrain-title">{recallMode ? 'Recall practice' : 'Training'}</h1>
          <p className="ptrain-muted">{loadError || 'No images in this round.'}</p>
          <div className="ptrain-actions">
            <button type="button" className="mj-btn-ghost" onClick={() => navigate('/patient-dashboard')}>
              Back to home
            </button>
            {loadError && (
              <button type="button" className="mj-btn-primary" onClick={loadGallery}>
                Try again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (sessionSaved) {
    return (
      <div className="ptrain-shell mj-app-shell">
        <div className="ptrain-card mj-card ptrain-success">
          <div className="ptrain-success-ico" aria-hidden>
            ✓
          </div>
          <h1 className="ptrain-title">{recallMode ? 'Recall practice finished' : 'Session complete'}</h1>
          <p className="ptrain-muted">
            {recallMode
              ? 'Nice work revisiting those photos. Try a recall quiz from your home screen when you are ready.'
              : 'Thank you. Your next visit can show different photos when you start training again.'}
          </p>
          <button type="button" className="mj-btn-primary" onClick={() => navigate('/patient-dashboard')}>
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  const atLast = index >= deck.length - 1;

  return (
    <div className="ptrain-shell mj-app-shell ptrain-shell--v2">
      <header className="ptrain-header-bar">
        <button
          type="button"
          className="ptrain-close"
          aria-label="Close training"
          onClick={() => navigate('/patient-dashboard')}
        >
          ×
        </button>
        <h1 className="ptrain-training-title">{recallMode ? 'Recall practice' : 'Training'}</h1>
        <span className="ptrain-progress-pill">
          {index + 1} / {deck.length}
        </span>
      </header>

      <p className="ptrain-greeting">
        {recallMode
          ? `${patientFirstName}, take a gentle look — these stayed on your recall list from quiz misses.`
          : `${patientFirstName}, how does this picture feel?`}
      </p>

      {flagBanner ? (
        <p className="ptrain-flag-banner" role="status">
          {flagBanner}
        </p>
      ) : null}

      <div className="ptrain-card mj-card ptrain-photo-card">
        <div className="ptrain-img-wrap ptrain-img-wrap--rounded">
          <img
            src={imageUrl(current.file_path)}
            alt={current.title || 'Memory'}
            className="ptrain-img"
          />
        </div>
        <div className="ptrain-body">
          <p className="ptrain-photo-caption">{current.title || 'Memory'}</p>
          {(current.related_person_name || current.description) && (
            <p className="ptrain-desc ptrain-caption-sub">
              {current.related_person_name
                ? `${current.related_person_name}${current.related_person_relation ? ` · ${current.related_person_relation}` : ''}`
                : current.description}
            </p>
          )}

          <button type="button" className="ptrain-flag-trigger" onClick={() => setFlagModalOpen(true)}>
            <span className="ptrain-flag-ico" aria-hidden>
              ⚑
            </span>
            Flag if upsetting
          </button>
          <p className="ptrain-flag-explainer">
            If a picture feels upsetting, triggering, or unsafe for you (including PTSD-related distress), flag it here.
            Your care team sees it — nothing is removed unless they choose to after talking with you.
          </p>

          {isGeneric ? (
            <div className="ptrain-stars-block">
              <p className="ptrain-stars-label">Your stars (1 is low, 5 is strong)</p>
              <div className="ptrain-stars" role="group" aria-label="Star rating 1 to 5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`ptrain-star ${(stars || 0) >= n ? 'on' : ''}`}
                    aria-pressed={(stars || 0) >= n}
                    onClick={() =>
                      setStarsById((prev) => ({
                        ...prev,
                        [current.id]: n,
                      }))
                    }
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="ptrain-hint">Personal memory — take your time.</p>
          )}

          {finishError ? (
            <p className="ptrain-err" role="alert">
              {finishError}
            </p>
          ) : null}

          {!atLast && (
            <button type="button" className="ptrain-next-cta" onClick={goNext}>
              Next photo
            </button>
          )}
          {atLast && (
            <button type="button" className="ptrain-next-cta" disabled={finishing} onClick={finishSession}>
              {finishing ? 'Saving…' : 'Finish this session'}
            </button>
          )}
        </div>
      </div>

      <div className="ptrain-dots" aria-hidden>
        {deck.map((_, i) => (
          <span key={i} className={`ptrain-dot ${i === index ? 'on' : ''}`} />
        ))}
      </div>

      {flagModalOpen ? (
        <div
          className="ptrain-modal-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !flagBusy) setFlagModalOpen(false);
          }}
        >
          <div className="ptrain-modal-sheet" role="dialog" aria-modal="true" aria-labelledby="ptrain-modal-title">
            <h2 id="ptrain-modal-title" className="ptrain-modal-title">
              Flag this photo for your care team?
            </h2>
            <p className="ptrain-modal-sub">{current.title || 'This image'}</p>
            <p className="ptrain-modal-copy">
              This does not delete the photo. It tells your care team this picture felt difficult or triggering for you
              (including PTSD-related distress). They will see the image so they can help. It stays hidden from your training
              until they clear the flag.
            </p>
            <div className="ptrain-modal-actions">
              <button type="button" className="ptrain-modal-cancel" disabled={flagBusy} onClick={() => setFlagModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="ptrain-modal-flag" disabled={flagBusy} onClick={applyFlagConfirmed}>
                {flagBusy ? '…' : 'Flag (keep me safe)'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default PatientTraining;
