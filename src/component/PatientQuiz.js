import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import './PatientQuiz.css';
import { API_BASE_URL } from '../apiConfig';
import { fetchPatientTrainingProgress } from '../patientTrainingProgress';
import { postQuizStruggleCorrect, postQuizStruggleWrong, QUIZ_RECALL_WRONG_THRESHOLD } from '../patientMemoryApi';
import { getByPlaceholderText } from '@testing-library/dom';

/** Wrong taps allowed on the *same* normal-quiz photo before we advance & hand off to Recall (matches server threshold). */
const NORMAL_QUIZ_SAME_QUESTION_WRONG_MAX = QUIZ_RECALL_WRONG_THRESHOLD;

/** Match backend routers.memory._norm_quiz_label (ASCII names). */
function normQuizLabel(s) {
  return String(s || '')
    .trim()
    .split(/\s+/)
    .join(' ')
    .toLowerCase();
}

function correctCaption(question) {
  if (!question) return '';
  const a = question.quiz_answer ?? question.quizAnswer;
  if (a != null && String(a).trim()) return String(a).trim();
  return String(question.title || '').trim();
}

function imgSrc(filePath) {
  if (!filePath) return '';
  // Quiz photo server se — relative path ko poore backend URL me jorna.
  return filePath.startsWith('http') ? filePath : `${API_BASE_URL}/${filePath}`;
}

const PatientQuiz = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const struggleRound = searchParams.get('struggle_round') === '1';
  const [l,isl]=useState(true)
  

  const patientId = (localStorage.getItem('patientId') || '').trim();
  const qrToken = (localStorage.getItem('patientQrToken') || '').trim();
  const passcode = (sessionStorage.getItem('patientPasscode') || '').trim();

  const [quizAccess, setQuizAccess] = useState('checking');
  const [question, setQuestion] = useState(null);
  const [description, setDescription] = useState(null);
  const [options, setOptions] = useState([]);
  const [quizFormat, setQuizFormat] = useState(null);
  const [requiredTotal, setRequiredTotal] = useState(null);
  const [requiresFaceVerify, setRequiresFaceVerify] = useState(false);
  const [score, setScore] = useState(0);
  const [correctIds, setCorrectIds] = useState([]);
  const [wrongAnswers, setWrongAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('idle');
  const [isFinished, setIsFinished] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const authQueryParams = () => {
    const p = new URLSearchParams();
    if (qrToken) p.set('qr_token', qrToken);
    else if (passcode) p.set('passcode', passcode);
    return p;
  };

  const submitRoundRecord = useCallback(
    async (fmt, correctCount, wrongCount, targetScore) => {
      if (!patientId) return;
      const qp = authQueryParams();
      try {
        // Ek quiz round complete — score/analytics backend save + quiz pass par training rounds reset ho sakti hain.
        const res = await fetch(
          `${API_BASE_URL}/memory/quiz/${encodeURIComponent(patientId)}/record-attempt?${qp}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              quiz_format: fmt || 'legacy_pool',
              correct_count: Math.max(0, correctCount),
              wrong_count: Math.max(0, wrongCount),
              target_score: Math.max(1, targetScore || 10),
            }),
          },
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          console.warn('record-attempt', err.detail || res.status);
        }
      } catch (e) {
        console.warn('record-attempt failed', e);
      }
    },
    [patientId, qrToken, passcode],
  );

  const wrongAnswersRef = useRef([]);
  wrongAnswersRef.current = wrongAnswers;

  /** Same-question wrong taps this session (normal quiz only — reset when question id changes). */
  const sameQuestionWrongStreakRef = useRef(0);
  const [sameQuestionWrongStreakDisp, setSameQuestionWrongStreakDisp] = useState(0);

  const finalizeFinishedStable = useCallback(
    async (payload, excludedMemoryIdsSnapshot) => {
      const fmt =
        String(payload.quiz_format || payload.quizFormat || 'legacy_pool')
          .trim()
          .slice(0, 40) || 'legacy_pool';
      const tgtRaw = payload.required_correct_total ?? payload.requiredCorrectTotal;
      const tgt = tgtRaw != null ? Math.max(1, Number(tgtRaw)) : 10;
      const correctCount = excludedMemoryIdsSnapshot.length;
      const wrongN = wrongAnswersRef.current.length;
      await submitRoundRecord(fmt, correctCount, wrongN, tgt);
      setQuizFormat(fmt);
      if (tgtRaw != null) setRequiredTotal(tgt);
      setScore(correctCount);
      setCorrectIds(excludedMemoryIdsSnapshot);
      setIsFinished(true);
      setQuestion(null);
      setOptions([]);
    },
    [submitRoundRecord],
  );

  const fetchNewQuestion = useCallback(
    async (excludeList) => {
      if (!patientId) return;
      setLoading(true);
      setStatus('idle');
      setFetchError('');
      try {
        const qp = authQueryParams();
        qp.set('exclude_ids', (excludeList || []).join(','));
        if (struggleRound) qp.set('struggle_round', 'true');

        // Agla sawal ya "finished": exclude_ids = sahi jawab dei gai memories ki IDs (server pool/defined quiz ke hisaab se).
        const response = await fetch(
          `${API_BASE_URL}/memory/quiz/${encodeURIComponent(patientId)}?${qp}`,
        );
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          setQuestion(null);
          setOptions([]);
          setFetchError(data.detail || `Quiz error (${response.status})`);
          return;
        }

        if (data.required_correct_total != null) setRequiredTotal(Number(data.required_correct_total));
        if (data.quiz_format) setQuizFormat(data.quiz_format);

        if (data.status === 'finished') {
          await finalizeFinishedStable(data, excludeList || []);
          return;
        }

        const qi = data.question_item ?? data.questionItem;
        
        const opts = data.shuffled_options ?? data.shuffledOptions ?? [];

        setIsFinished(false);
        setQuestion(qi || null);
        setDescription(qi.description)
        setOptions(Array.isArray(opts) ? opts : []);
        const face = !!(data.requires_face_verify ?? data.requiresFaceVerify ?? false);
        setRequiresFaceVerify(face);
        sameQuestionWrongStreakRef.current = 0;
        setSameQuestionWrongStreakDisp(0);
      } catch (error) {
        console.error('Quiz Error:', error);
        setFetchError('Could not reach server.');
        setQuestion(null);
      } finally {
        setLoading(false);
      }
    },
    [patientId, qrToken, passcode, finalizeFinishedStable, struggleRound],
  );

  useEffect(() => {
    if (!patientId) {
      setLoading(false);
      setQuizAccess('checking');
      return;
    }

    setWrongAnswers([]);
    wrongAnswersRef.current = [];

    let cancelled = false;
    (async () => {
      const prog = await fetchPatientTrainingProgress(patientId, { qrToken, passcode }); // patientTrainingProgress.js — kya quiz unlocked hai.
      if (cancelled) return;

      if (prog && prog.quiz_unlocked === false) {
        setQuizAccess('locked');
        setLoading(false);
        return;
      }
      setQuizAccess('ok');
      await fetchNewQuestion([]);
    })();

    return () => {
      cancelled = true;
    };
  }, [patientId, qrToken, passcode, fetchNewQuestion, struggleRound]);

  const verifyPersonalFace = useCallback(
    async (selectedLabel) => {
      const qp = authQueryParams();
      const body = JSON.stringify({
        memory_item_id: Number(question.id),
        selected_label: selectedLabel,
      });
      // Personal photo quiz: naam select ke baad chehra verify karna (embedding match).
      const res = await fetch(
        `${API_BASE_URL}/memory/quiz/${encodeURIComponent(patientId)}/verify-personal-face?${qp}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        },
      );
      const out = await res.json().catch(() => ({}));
      return out;
    },
    [patientId, question, qrToken, passcode],
  );

  const handleAnswerSelection = async (selectedOption) => {
    if (!question || status !== 'idle') return;
    const canon = normQuizLabel(correctCaption(question));
    const picked = normQuizLabel(selectedOption);

    const bumpStruggleCorrect = async () => {
      if (!struggleRound) return;
      await postQuizStruggleCorrect({
        patientId,
        memoryItemId: question.id,
        qrToken,
        passcode,
      });
    };

    const notifyQuizWrongRecorded = async () => {
      const wr = await postQuizStruggleWrong({
        patientId,
        memoryItemId: question.id,
        qrToken,
        passcode,
      });
      if (!wr.ok) {
        console.warn('quiz struggle/wrong failed', wr.error || wr);
      }
    };

    const handleWrongGuess = async (reviewExtra) => {
      await notifyQuizWrongRecorded();
      setWrongAnswers((prev) => [
        ...prev,
        {
          image: question.file_path,
          correctTitle: correctCaption(question),
          userGuessed: selectedOption,
          ...(reviewExtra || {}),
        },
      ]);
      /** Recall quiz: advance after each miss (timed practice). Normal: stay on photo until recall threshold wrong taps. */
      if (struggleRound) {
        setStatus('wrong');
        sameQuestionWrongStreakRef.current = 0;
        setSameQuestionWrongStreakDisp(0);
        setTimeout(() => fetchNewQuestion(correctIds), 1200);
        return;
      }
      sameQuestionWrongStreakRef.current += 1;
      const s = sameQuestionWrongStreakRef.current;
      setSameQuestionWrongStreakDisp(s);
      setStatus('wrong');
      if (s < NORMAL_QUIZ_SAME_QUESTION_WRONG_MAX) {
        setTimeout(() => setStatus('idle'), 1150);
        return;
      }
      sameQuestionWrongStreakRef.current = 0;
      setSameQuestionWrongStreakDisp(0);
      setTimeout(() => fetchNewQuestion(correctIds), 1200);
    };

    const afterCorrectGuess = async () => {
      sameQuestionWrongStreakRef.current = 0;
      setSameQuestionWrongStreakDisp(0);
      await bumpStruggleCorrect();
      const nextIds = [...correctIds, question.id];
      setScore((s) => s + 1);
      setCorrectIds(nextIds);
      setStatus('correct');
      setTimeout(() => fetchNewQuestion(nextIds), 1200);
    };

    if (requiresFaceVerify) {
      if (picked !== canon) {
        await handleWrongGuess();
        return;
      }
      setStatus('checking');
      try {
        const v = await verifyPersonalFace(selectedOption);
        if (v.ok) {
          await afterCorrectGuess();
          return;
        }
        await handleWrongGuess({ hint: v.detail || null });
      } catch {
        await handleWrongGuess({ hint: 'Could not verify. Try again.' });
      }
      return;
    }

    if (picked === canon) {
      await afterCorrectGuess();
    } else {
      await handleWrongGuess();
    }
  };

  const titleHint =
    quizFormat === 'caretaker_defined'
      ? 'Which answer fits this photo?'
      : quizFormat === 'struggle_recall'
        ? 'Recall round — same photos you found harder in quiz.'
        : 'Identify this item:';

  if (!patientId) {
    return (
      <div className="quiz-status-message">
        Patient session missing. Log in with your QR code.
        <button type="button" className="identify-btn" style={{ marginTop: 16 }} onClick={() => navigate('/')}>
          Home
        </button>
      </div>
    );
  }

  if (quizAccess === 'checking') {
    return <div className="quiz-status-message">Checking quiz access…</div>;
  }

  if (quizAccess === 'locked') {
    return (
      <div className="quiz-main-container quiz-lock-mj">
        <div className="quiz-card-wrapper">
          <h2 className="quiz-prompt">Quiz is locked</h2>
          <p className="quiz-lock-text">
            Finish three gentle training rounds in Training mode, then quiz unlocks automatically.
          </p>
          <button type="button" className="identify-btn" onClick={() => navigate('/patient-dashboard')}>
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  if (isFinished) {
    return (
      <div className="quiz-main-container">
        <div className="quiz-card-wrapper">
          <h2 className="quiz-prompt">Round complete</h2>
          <div className="quiz-score-badge" style={{ marginBottom: '16px' }}>
            Correct answers: {score}
          </div>
          {requiredTotal ? (
            <p className="quiz-format-line">
              Goal this round was <strong>{requiredTotal}</strong> correct (
              {(quizFormat || 'legacy_pool').replace(/_/g, ' ')}
              ).
            </p>
          ) : null}

          <div className="results-summary-list">
            <h3>Review</h3>
            {wrongAnswers.length > 0 ? (
              wrongAnswers.map((item, index) => (
                <div key={index} className="summary-item">
                  <img src={imgSrc(item.image)} alt="" />
                  <p>
                    Correct:{' '}
                    <strong>{item.correctTitle}</strong>
                    <br />
                    You chose: <span style={{ color: '#dc2626' }}>{item.userGuessed}</span>
                    {item.hint ? (
                      <>
                        <br />
                        <span style={{ fontSize: '0.85rem', color: '#64748b' }}>{item.hint}</span>
                      </>
                    ) : null}
                  </p>
                </div>
              ))
            ) : (
              <p>Perfect — nothing to review.</p>
            )}
          </div>

          {(quizFormat === 'legacy_pool' || quizFormat === 'caretaker_defined') && wrongAnswers.length > 0 ? (
            <p className="quiz-recall-hint">
              After three wrong taps on the same photo in normal quiz, it moves to <strong>Recall training</strong> on your
              home screen — practice there, then try <strong>Recall quiz</strong> for just those items.
            </p>
          ) : null}

          <button type="button" className="identify-btn quiz-done-btn" onClick={() => navigate('/patient-dashboard')}>
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  if (loading && !question) {
    return <div className="quiz-status-message">{fetchError || 'Loading quiz…'}</div>;
  }

  if (fetchError && !question) {
    return (
      <div className="quiz-main-container">
        <div className="quiz-card-wrapper">
          <p>{fetchError}</p>
          <button type="button" className="identify-btn" onClick={() => fetchNewQuestion(correctIds)}>
            Retry
          </button>
          <button type="button" className="exit-quiz-btn" style={{ marginLeft: 8 }} onClick={() => navigate('/patient-dashboard')}>
            Back
          </button>
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="quiz-status-message">
        No question loaded.
        <button type="button" className="identify-btn" style={{ marginTop: 16 }} onClick={() => navigate('/patient-dashboard')}>
          Dashboard
        </button>
      </div>
    );
  }

  const progressSuffix =
    requiredTotal != null && Number.isFinite(requiredTotal) ? ` · ${correctIds.length} / ${requiredTotal}` : '';

  const busyChoosing = status === 'checking' || status === 'correct' || status === 'wrong';

  return (
    <div className="quiz-main-container mj-app-shell">
      <header className="quiz-top-bar">
        <div className="quiz-score-badge">
          Correct: {score}
          {progressSuffix}
        </div>
        <button type="button" className="exit-quiz-btn" onClick={() => navigate('/patient-dashboard')}>
          Exit
        </button>
        <button type="button" className='Hints' >Hint
   
        </button>
        <text className='Hint'>{description}</text>
      </header>


      <section className="quiz-card-wrapper">
        <p className="quiz-format-tag">
          {(quizFormat || '').replace(/_/g, ' ') || 'quiz'}
          {requiresFaceVerify ? ' · Face check after you tap an answer' : ''}
        </p>
        <h2 className="quiz-prompt quiz-prompt--sm">{status === 'checking' ? 'Checking…' : titleHint}</h2>
        {!struggleRound &&
        quizFormat !== 'struggle_recall' &&
        sameQuestionWrongStreakDisp > 0 &&
        sameQuestionWrongStreakDisp < NORMAL_QUIZ_SAME_QUESTION_WRONG_MAX ? (
          <p className="quiz-same-question-hint" role="status">
            Wrong taps on this photo:{' '}
            <strong>
              {sameQuestionWrongStreakDisp} / {NORMAL_QUIZ_SAME_QUESTION_WRONG_MAX}
            </strong>
            . After{' '}
            <strong>{NORMAL_QUIZ_SAME_QUESTION_WRONG_MAX}</strong>
            {' '}
            wrong taps on this photo we move ahead — then this image only appears in Recall practice until you revisit it there.
          </p>
        ) : null}

        <div className={`quiz-image-display ${status === 'correct' ? 'correct' : ''} ${status === 'wrong' ? 'wrong' : ''}`}>
          <img src={imgSrc(question.file_path)} alt="" />
        </div>

        <div className="quiz-options-layout">
          {options.map((name, index) => (
            <button
              key={index}
              type="button"
              className="quiz-option-item"
              disabled={busyChoosing || status === 'checking'}
              onClick={() => handleAnswerSelection(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
export default PatientQuiz;

