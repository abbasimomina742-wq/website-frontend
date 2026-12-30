import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import './DefinedQuizBuilderScreen.css';
import { API_BASE_URL } from '../apiConfig';

const QUIZ_SLOTS = 10;

/** Match backend MemoryItem-ish JSON (some proxies use camelCase). */
function libraryTypeOf(c) {
  return String(c?.library_type ?? c?.libraryType ?? '')
    .trim()
    .toLowerCase();
}

/**
 * `defined-quiz/editor` lists only unlocked *purchased* generics.
 * `quiz-pool` candidates include FREE + eligible library images (same eligibility as Memories).
 * PUT `/defined-quiz` still validates against purchased generics only — show pool previews but gate picks.
 */
function mergeGenericListsForQuizEditor(editorGenerics, poolCandidates) {
  const merged = new Map();
  const list = Array.isArray(editorGenerics) ? editorGenerics : [];

  list.forEach((row) => {
    const id = Number(row?.id);
    if (!Number.isFinite(id)) return;
    merged.set(id, {
      ...row,
      library_type: row.library_type || 'generic',
      definedQuizEligible: true,
    });
  });

  (Array.isArray(poolCandidates) ? poolCandidates : []).forEach((c) => {
    if (libraryTypeOf(c) === 'personal') return;
    const id = Number(c?.id);
    if (!Number.isFinite(id) || merged.has(id)) return;
    merged.set(id, {
      id,
      title: (c.title || '').trim() || 'Image',
      file_path: c.file_path || '',
      library_type: 'generic',
      library_topic: c.library_topic ?? c.libraryTopic,
      library_collection_slug: c.library_collection_slug ?? c.libraryCollectionSlug,
      definedQuizEligible: false,
    });
  });

  return [...merged.values()].sort((a, b) => {
    const ta = `${a.library_topic || ''}:${a.library_collection_slug || ''}:${a.title || ''}`;
    const tb = `${b.library_topic || ''}:${b.library_collection_slug || ''}:${b.title || ''}`;
    return ta.localeCompare(tb);
  });
}

function IconBack() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function slotFromServer(s) {
  if (!s.memory_item_id) return null;
  const lt = (s.library_type || '').toLowerCase();
  const isPersonal = lt === 'personal';
  const hasFour = Array.isArray(s.four_options) && s.four_options.length === 4 && s.correct_option_index != null;
  if (isPersonal && hasFour) {
    return {
      memory_item_id: s.memory_item_id,
      library_type: 'personal',
      file_path: s.file_path || '',
      four_options: [...s.four_options],
      correct_option_index: Number(s.correct_option_index),
      correct_title: (s.correct_title || '').trim(),
    };
  }
  return {
    memory_item_id: s.memory_item_id,
    library_type: lt === 'generic' ? 'generic' : 'personal',
    file_path: s.file_path || '',
    wrong_option_1: s.wrong_option_1 || '',
    wrong_option_2: s.wrong_option_2 || '',
    wrong_option_3: s.wrong_option_3 || '',
    correct_title: (s.correct_title || '').trim(),
  };
}

function buildPutQuestions(slots) {
  return slots.map((draft, i) => {
    const slot = i + 1;
    if (!draft) {
      throw new Error(`Missing slot ${slot}`);
    }
    const isPersonal = (draft.library_type || '').toLowerCase() === 'personal';
    const useFour = isPersonal && draft.four_options && draft.four_options.length === 4;
    if (useFour) {
      return {
        slot,
        memory_item_id: draft.memory_item_id,
        four_options: draft.four_options.map((x) => (x || '').trim()),
        correct_option_index: draft.correct_option_index,
        wrong_option_1: null,
        wrong_option_2: null,
        wrong_option_3: null,
      };
    }
    return {
      slot,
      memory_item_id: draft.memory_item_id,
      wrong_option_1: (draft.wrong_option_1 || '').trim(),
      wrong_option_2: (draft.wrong_option_2 || '').trim(),
      wrong_option_3: (draft.wrong_option_3 || '').trim(),
      four_options: null,
      correct_option_index: null,
    };
  });
}

function DefinedQuizBuilderScreen() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const email = (localStorage.getItem('userEmail') || '').trim();

  const [patientName, setPatientName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [hasQuiz, setHasQuiz] = useState(false);
  const [genericList, setGenericList] = useState([]);
  const [personalList, setPersonalList] = useState([]);
  const [bySlot, setBySlot] = useState(() => Array(QUIZ_SLOTS).fill(null));

  const [modalSlot, setModalSlot] = useState(null);
  const [tabKind, setTabKind] = useState('generic');
  const [personalSub, setPersonalSub] = useState('library');
  const [selectedMemoryId, setSelectedMemoryId] = useState(null);
  const [correctTitleHint, setCorrectTitleHint] = useState('');
  const [wrong1, setWrong1] = useState('');
  const [wrong2, setWrong2] = useState('');
  const [wrong3, setWrong3] = useState('');
  const [fourOpts, setFourOpts] = useState(['', '', '', '']);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [newPhotoFile, setNewPhotoFile] = useState(null);
  const [newPhotoPreview, setNewPhotoPreview] = useState('');
  const newPhotoBlobRef = useRef(null);
  const fileInputRef = useRef(null);
  const [personDefaults, setPersonDefaults] = useState(null);
  const [addBusy, setAddBusy] = useState(false);

  const revokeNewPhotoBlob = useCallback(() => {
    if (newPhotoBlobRef.current) {
      URL.revokeObjectURL(newPhotoBlobRef.current);
      newPhotoBlobRef.current = null;
    }
    setNewPhotoPreview('');
    setNewPhotoFile(null);
  }, []);

  const usedMemoryIds = useMemo(() => {
    const ids = new Set();
    bySlot.forEach((d, idx) => {
      if (!d) return;
      const slotNum = idx + 1;
      if (modalSlot === slotNum) return;
      ids.add(d.memory_item_id);
    });
    return ids;
  }, [bySlot, modalSlot]);

  const filledCount = useMemo(() => bySlot.filter(Boolean).length, [bySlot]);

  const resetModalFields = useCallback(() => {
    revokeNewPhotoBlob();
    setTabKind('generic');
    setPersonalSub('library');
    setSelectedMemoryId(null);
    setCorrectTitleHint('');
    setWrong1('');
    setWrong2('');
    setWrong3('');
    setFourOpts(['', '', '', '']);
    setCorrectIdx(0);
  }, [revokeNewPhotoBlob]);

  const openModal = (slotNum) => {
    setError('');
    resetModalFields();
    const existing = bySlot[slotNum - 1];
    if (existing) {
      const isGen = (existing.library_type || '').toLowerCase() === 'generic';
      if (isGen) {
        setTabKind('generic');
        setSelectedMemoryId(existing.memory_item_id);
        setCorrectTitleHint(existing.correct_title || '');
        setWrong1(existing.wrong_option_1 || '');
        setWrong2(existing.wrong_option_2 || '');
        setWrong3(existing.wrong_option_3 || '');
      } else {
        setTabKind('personal');
        if (existing.four_options && existing.four_options.length === 4) {
          setPersonalSub('library');
          setFourOpts([...existing.four_options]);
          setCorrectIdx(Number(existing.correct_option_index) || 0);
        }
        setSelectedMemoryId(existing.memory_item_id);
        setCorrectTitleHint(existing.correct_title || '');
      }
    }
    setModalSlot(slotNum);
  };

  const closeModal = () => {
    revokeNewPhotoBlob();
    setModalSlot(null);
  };

  const loadAll = useCallback(async () => {
    if (!email || !patientId) return;
    setLoading(true);
    setError('');
    try {
      // 10-Q builder: ek saath (a) slots editor payload (b) random pool refs (c) patient naam — phir MC defaults.
      const qp = `${API_BASE_URL}/memory/caretaker/patient/${patientId}/quiz-pool?email=${encodeURIComponent(email)}`;

      const [edRes, poolRes, ptRes] = await Promise.all([
        fetch(`${API_BASE_URL}/memory/caretaker/patient/${patientId}/defined-quiz/editor?email=${encodeURIComponent(email)}`),
        fetch(qp),
        fetch(`${API_BASE_URL}/dashboard/patients?email=${encodeURIComponent(email)}`),
      ]);
      if (!edRes.ok) {
        const err = await edRes.json().catch(() => ({}));
        throw new Error(err.detail || `Could not load quiz editor (${edRes.status})`);
      }
      const ed = await edRes.json();
      let poolCandidates = [];
      if (poolRes.ok) {
        try {
          const pd = await poolRes.json();
          poolCandidates = Array.isArray(pd.candidates) ? pd.candidates : [];
        } catch {
          poolCandidates = [];
        }
      }
      setHasQuiz(Boolean(ed.has_quiz));
      setGenericList(mergeGenericListsForQuizEditor(ed.generic_purchased_memories || [], poolCandidates));
      setPersonalList(ed.personal_memories || []);

      const next = Array(QUIZ_SLOTS).fill(null);
      (ed.slots || []).forEach((s) => {
        const si = Number(s.slot);
        if (si >= 1 && si <= QUIZ_SLOTS) {
          next[si - 1] = slotFromServer(s);
        }
      });
      setBySlot(next);

      if (ptRes.ok) {
        const list = await ptRes.json();
        const p = list.find((x) => String(x.id) === String(patientId));
        setPatientName((p?.name || '').trim() || 'Patient');
      }

      const defRes = await fetch(
        // Personal quiz ke MC options ke liye default naam/relation hints (caretaker uploads se).
        `${API_BASE_URL}/memory/caretaker/patient/${patientId}/quiz-person-defaults?email=${encodeURIComponent(email)}`,
      );
      if (defRes.ok) {
        setPersonDefaults(await defRes.json());
      } else {
        setPersonDefaults(null);
      }
    } catch (e) {
      setError(e.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [email, patientId]);

  useEffect(() => {
    if (!email || !patientId) {
      navigate('/login', { replace: true });
      return;
    }
    loadAll();
  }, [email, patientId, navigate, loadAll]);

  const pickMemory = (m) => {
    setError('');
    setSelectedMemoryId(m.id);
    setCorrectTitleHint((m.title || '').trim());
    if (tabKind === 'personal' && personalSub === 'library') {
      const name = (m.title || '').trim();
      setFourOpts([name, '', '', '']);
      setCorrectIdx(0);
    }
    if (tabKind === 'generic') {
      setWrong1('');
      setWrong2('');
      setWrong3('');
    }
  };

  useEffect(() => {
    if (tabKind === 'personal' && personalSub === 'new' && personDefaults?.related_person_name) {
      const n = personDefaults.related_person_name.trim();
      setFourOpts((prev) => {
        const p = [...prev];
        if (!p[0] && !p[1] && !p[2] && !p[3]) {
          return [n, '', '', ''];
        }
        return p;
      });
      setCorrectTitleHint(n);
    }
  }, [tabKind, personalSub, personDefaults]);

  const onNewPhotoPick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (newPhotoBlobRef.current) URL.revokeObjectURL(newPhotoBlobRef.current);
    const url = URL.createObjectURL(f);
    newPhotoBlobRef.current = url;
    setNewPhotoFile(f);
    setNewPhotoPreview(url);
    setSelectedMemoryId(null);
  };

  const applyModal = async () => {
    if (!modalSlot) return;
    setAddBusy(true);
    setError('');

    try {
      let memoryId = selectedMemoryId;
      let filePath = '';
      let correctTitle = (correctTitleHint || '').trim();

      if (tabKind === 'generic') {
        if (!memoryId) {
          throw new Error('Pick a library image.');
        }
        const gPick = genericList.find((g) => Number(g.id) === Number(memoryId));
        if (!gPick?.definedQuizEligible) {
          throw new Error(
            'This library image appears in Quiz pool only. The fixed quiz API accepts unlocked purchased generics — use Quiz pool / pool quiz for free images.',
          );
        }
        const w1 = wrong1.trim();
        const w2 = wrong2.trim();
        const w3 = wrong3.trim();
        if (!w1 || !w2 || !w3) {
          throw new Error('Enter three wrong titles.');
        }
        const c = correctTitle.toLowerCase();
        if ([w1, w2, w3].some((w) => w.toLowerCase() === c)) {
          throw new Error('Wrong titles must all differ from the correct image title.');
        }
        const ws = new Set([w1.toLowerCase(), w2.toLowerCase(), w3.toLowerCase()]);
        if (ws.size < 3) {
          throw new Error('The three wrong titles must be different from each other.');
        }
        const draft = {
          memory_item_id: memoryId,
          library_type: 'generic',
          file_path: genericList.find((g) => g.id === memoryId)?.file_path || '',
          wrong_option_1: w1,
          wrong_option_2: w2,
          wrong_option_3: w3,
          correct_title: correctTitle,
        };
        setBySlot((prev) => {
          const n = [...prev];
          n[modalSlot - 1] = draft;
          return n;
        });
        closeModal();
        return;
      }

      if (personalSub === 'new') {
        if (!personDefaults?.related_person_name) {
          throw new Error('Add a personal photo for this patient first so the app knows the face name from your library.');
        }
        if (!newPhotoFile) {
          throw new Error('Choose a photo to upload.');
        }
        const fo = fourOpts.map((x) => (x || '').trim());
        if (fo.some((x) => !x)) {
          throw new Error('Fill all four answer choices.');
        }
        if (new Set(fo.map((x) => x.toLowerCase())).size < 4) {
          throw new Error('All four options must be different.');
        }
        const name = personDefaults.related_person_name.trim();
        if (fo[correctIdx].toLowerCase() !== name.toLowerCase()) {
          throw new Error(`Mark the correct answer as "${name}" (same as Library / first personal upload).`);
        }

        const fd = new FormData();
        fd.append('title', name);
        fd.append('patient_id', String(patientId));
        fd.append('caretaker_email', email);
        fd.append('memory_type', 'specific');
        fd.append('category', 'image');
        fd.append('related_person_name', name);
        if (personDefaults.related_person_relation) {
          fd.append('related_person_relation', personDefaults.related_person_relation);
        }
        fd.append('files', newPhotoFile, newPhotoFile.name);

        // Quiz slot ke liye nayi personal photo server par upload — baad me isi memory ko slot me jam karna.
        const up = await fetch(`${API_BASE_URL}/memory/personal/upload`, {
          method: 'POST',
          body: fd,
        });
        if (!up.ok) {
          const err = await up.json().catch(() => ({}));
          throw new Error(err.detail || 'Upload failed');
        }
        const created = await up.json();
        memoryId = Number(created.id);
        filePath = created.file_path || '';
        correctTitle = name;
      } else {
        if (!memoryId) {
          throw new Error('Pick a personal photo from the library.');
        }
        const fo = fourOpts.map((x) => (x || '').trim());
        if (fo.some((x) => !x)) {
          throw new Error('Fill all four answer choices.');
        }
        if (new Set(fo.map((x) => x.toLowerCase())).size < 4) {
          throw new Error('All four options must be different.');
        }
        if (fo[correctIdx].toLowerCase() !== correctTitle.toLowerCase()) {
          throw new Error('The selected correct answer must match the person name for this photo (Library).');
        }
        filePath = personalList.find((p) => p.id === memoryId)?.file_path || '';
      }

      const draft = {
        memory_item_id: memoryId,
        library_type: 'personal',
        file_path: filePath,
        four_options: fourOpts.map((x) => (x || '').trim()),
        correct_option_index: correctIdx,
        correct_title: correctTitle,
      };
      setBySlot((prev) => {
        const n = [...prev];
        n[modalSlot - 1] = draft;
        return n;
      });
      await loadAll();
      closeModal();
    } catch (e) {
      setError(e.message || 'Could not add question');
    } finally {
      setAddBusy(false);
    }
  };

  const saveFullQuiz = async () => {
    if (filledCount !== QUIZ_SLOTS) {
      setError(`Complete all ${QUIZ_SLOTS} questions before saving.`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const questions = buildPutQuestions(bySlot);
      // Poora 10-sawalon wala caretaker_defined quiz PUT — patient random quiz mode me yahi set use ho sakti hai.
      const res = await fetch(
        `${API_BASE_URL}/memory/caretaker/patient/${patientId}/defined-quiz?email=${encodeURIComponent(email)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questions }),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Save failed (${res.status})`);
      }
      await loadAll();
      setError('');
      alert('Quiz saved. Your patient can use this fixed quiz after training unlocks quiz mode.');
    } catch (e) {
      setError(e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  // Thumbnail/preview server static path → full URL (GET image, fetch nahi sirf <img>).
  const imgUrl = (path) => (path && path.startsWith('http') ? path : `${API_BASE_URL}/${path}`);

  const filteredGeneric = useMemo(
    () => genericList.filter((g) => !usedMemoryIds.has(g.id)),
    [genericList, usedMemoryIds],
  );
  const filteredPersonal = useMemo(
    () => personalList.filter((p) => !usedMemoryIds.has(p.id)),
    [personalList, usedMemoryIds],
  );
  const genericHasPoolOnlyPreview = useMemo(
    () => genericList.some((g) => g?.definedQuizEligible === false),
    [genericList],
  );
  const selectedGenericPick = useMemo(() => {
    if (tabKind !== 'generic' || selectedMemoryId == null) return null;
    return genericList.find((g) => Number(g.id) === Number(selectedMemoryId)) || null;
  }, [tabKind, selectedMemoryId, genericList]);
  const genericBlockedByPreviewOnly =
    tabKind === 'generic' &&
    !!(selectedGenericPick && selectedGenericPick.definedQuizEligible === false);

  return (
    <div className="mj-app-shell dqb-mj">
      <div className="dqb-inner">
        <div className="dqb-top">
          <button type="button" className="dqb-back" onClick={() => navigate(`/patient/${patientId}/hub`)} aria-label="Back">
            <IconBack />
          </button>
          <div className="dqb-head">
            <h1 className="dqb-title">10-question quiz</h1>
            <p className="dqb-sub">{patientName}</p>
          </div>
        </div>

        <p className="dqb-instruct">
          Build ten questions. For generics, pick photos that aren&apos;t labelled &quot;Quiz pool only&quot; (those previews
          come from Quiz pool/free eligibility APIs; saving this quiz still requires purchased + unlocked bundle items).
          For personal photos, use the card: upload one image, enter four choices, mark correct — face name matches your
          Library / first upload for this patient.
        </p>

        {hasQuiz ? <p className="dqb-has-quiz">A full quiz is already saved. Saving again replaces all 10 questions.</p> : null}

        {error ? (
          <p className="dqb-err" role="alert">
            {error}
          </p>
        ) : null}

        <p className="dqb-progress-label">
          Questions ({filledCount}/{QUIZ_SLOTS})
        </p>

        {loading ? (
          <p className="dqb-muted">Loading…</p>
        ) : (
          <>
            <div className="dqb-grid">
              {Array.from({ length: QUIZ_SLOTS }, (_, i) => {
                const n = i + 1;
                const d = bySlot[i];
                return (
                  <button
                    key={n}
                    type="button"
                    className={`dqb-slot ${d ? 'dqb-slot--filled' : ''}`}
                    onClick={() => openModal(n)}
                  >
                    {d?.file_path ? (
                      <span className="dqb-slot-thumb-wrap">
                        <img className="dqb-slot-thumb" src={imgUrl(d.file_path)} alt="" />
                      </span>
                    ) : null}
                    <span className="dqb-slot-num">{n}</span>
                    <span className="dqb-slot-ico">+</span>
                  </button>
                );
              })}
            </div>

            <button type="button" className="dqb-save" disabled={saving || filledCount !== QUIZ_SLOTS} onClick={saveFullQuiz}>
              {saving ? 'Saving…' : 'Save full quiz'}
            </button>
          </>
        )}
      </div>

      {modalSlot ? (
        <div
          className="dqb-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="dqb-sheet" role="dialog" aria-modal="true" aria-labelledby="dqb-sheet-title">
            <div className="dqb-sheet-head">
              <h2 id="dqb-sheet-title" className="dqb-sheet-title">
                Question {modalSlot}
              </h2>
              <button type="button" className="dqb-sheet-close" onClick={closeModal} aria-label="Close">
                ×
              </button>
            </div>
            <div className="dqb-sheet-stack">
              <div className="dqb-sheet-scroll">
              <div className="dqb-toggle-row">
                <button
                  type="button"
                  className={`dqb-pill ${tabKind === 'generic' ? 'dqb-pill--on' : ''}`}
                  onClick={() => {
                    revokeNewPhotoBlob();
                    setTabKind('generic');
                    setSelectedMemoryId(null);
                    setCorrectTitleHint('');
                  }}
                >
                  Purchased + pool preview
                </button>
                <button
                  type="button"
                  className={`dqb-pill ${tabKind === 'personal' ? 'dqb-pill--on' : ''}`}
                  onClick={() => {
                    revokeNewPhotoBlob();
                    setTabKind('personal');
                    setSelectedMemoryId(null);
                    setCorrectTitleHint('');
                    setWrong1('');
                    setWrong2('');
                    setWrong3('');
                  }}
                >
                  Personal
                </button>
              </div>

              {tabKind === 'personal' ? (
                <div className="dqb-toggle-row">
                  <button
                    type="button"
                    className={`dqb-pill ${personalSub === 'library' ? 'dqb-pill--on-blue' : ''}`}
                    onClick={() => {
                      revokeNewPhotoBlob();
                      setPersonalSub('library');
                    }}
                  >
                    From library
                  </button>
                  <button
                    type="button"
                    className={`dqb-pill ${personalSub === 'new' ? 'dqb-pill--on-blue' : ''}`}
                    onClick={() => {
                      if (!personDefaults) return;
                      setPersonalSub('new');
                      setSelectedMemoryId(null);
                      setCorrectTitleHint(personDefaults.related_person_name);
                    }}
                    disabled={!personDefaults}
                    title={!personDefaults ? 'Add at least one personal memory for this patient first.' : ''}
                  >
                    New photo
                  </button>
                </div>
              ) : null}

              {tabKind === 'personal' ? (
                <p className="dqb-face-line">
                  Face name (from Library):{' '}
                  <strong>{personDefaults?.related_person_name || '— add a personal upload first'}</strong>
                </p>
              ) : null}

              {tabKind === 'generic' ? (
                <>
                  {genericHasPoolOnlyPreview ? (
                    <p className="dqb-pool-hint">
                      Thumbnails labelled <strong>Quiz pool only</strong> match your free/eligible Quiz pool APIs — fixed 10‑question save still needs{' '}
                      <strong>purchased + unlocked</strong> generics.
                    </p>
                  ) : null}
                  <div className="dqb-img-grid">
                    {filteredGeneric.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={[
                          'dqb-img-cell',
                          selectedMemoryId === m.id ? 'dqb-img-cell--on' : '',
                          m?.definedQuizEligible === false ? 'dqb-img-cell--pool-only' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => pickMemory(m)}
                      >
                        <span className="dqb-img-cell-inner">
                          <img src={imgUrl(m.file_path)} alt="" />
                          {m?.definedQuizEligible === false ? <span className="dqb-pool-tag">Quiz pool only</span> : null}
                        </span>
                        <span className="dqb-img-cap">{m.title}</span>
                      </button>
                    ))}
                  </div>
                  {filteredGeneric.length === 0 ? (
                    <p className="dqb-muted">No eligible library images yet, or all are already used in another slot.</p>
                  ) : null}
                  <div className="dqb-field">
                    <label className="dqb-label">Wrong title 1</label>
                    <input className="dqb-input" value={wrong1} onChange={(e) => setWrong1(e.target.value)} placeholder="Wrong answer" />
                  </div>
                  <div className="dqb-field">
                    <label className="dqb-label">Wrong title 2</label>
                    <input className="dqb-input" value={wrong2} onChange={(e) => setWrong2(e.target.value)} placeholder="Wrong answer" />
                  </div>
                  <div className="dqb-field">
                    <label className="dqb-label">Wrong title 3</label>
                    <input className="dqb-input" value={wrong3} onChange={(e) => setWrong3(e.target.value)} placeholder="Wrong answer" />
                  </div>
                </>
              ) : null}

              {tabKind === 'personal' && personalSub === 'library' ? (
                <>
                  <div className="dqb-img-grid">
                    {filteredPersonal.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`dqb-img-cell ${selectedMemoryId === m.id ? 'dqb-img-cell--on' : ''}`}
                        onClick={() => pickMemory(m)}
                      >
                        <img src={imgUrl(m.file_path)} alt="" />
                        <span className="dqb-img-cap">{m.title}</span>
                      </button>
                    ))}
                  </div>
                  {filteredPersonal.length === 0 ? (
                    <p className="dqb-muted">No personal photos yet, or all are used in other slots.</p>
                  ) : null}
                </>
              ) : null}

              {tabKind === 'personal' && personalSub === 'new' ? (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    tabIndex={-1}
                    style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
                    onChange={onNewPhotoPick}
                  />
                  <button type="button" className="dqb-choose-file" onClick={() => fileInputRef.current?.click()}>
                    Choose photo
                  </button>
                  {newPhotoPreview ? <img className="dqb-preview" src={newPhotoPreview} alt="" /> : null}
                </>
              ) : null}

              {tabKind === 'personal' ? (
                <>
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="dqb-field">
                      <label className="dqb-label">Option {i + 1}</label>
                      <input
                        className="dqb-input"
                        value={fourOpts[i]}
                        onChange={(e) => {
                          const v = e.target.value;
                          setFourOpts((prev) => {
                            const n = [...prev];
                            n[i] = v;
                            return n;
                          });
                        }}
                        placeholder={`Answer ${i + 1}`}
                      />
                      <label className="dqb-radio-row">
                        <input
                          type="radio"
                          name={`dqb-correct-${modalSlot}`}
                          checked={correctIdx === i}
                          onChange={() => setCorrectIdx(i)}
                        />
                        Correct answer
                      </label>
                    </div>
                  ))}
                </>
              ) : null}
              </div>

              <div className="dqb-sheet-footer">
                {genericBlockedByPreviewOnly ? (
                  <p className="dqb-sheet-footer-note">
                    Quiz pool thumbnails can&apos;t be saved on this <strong>fixed 10‑question</strong> quiz — the API only
                    accepts <strong>purchased + unlocked</strong> generics. Use <strong>Open quiz pool</strong> below for
                    these images.
                  </p>
                ) : null}
                <button
                  type="button"
                  className={`dqb-add-btn ${genericBlockedByPreviewOnly ? 'dqb-add-btn--blocked' : ''}`}
                  disabled={addBusy || genericBlockedByPreviewOnly}
                  title={
                    genericBlockedByPreviewOnly
                      ? 'Fixed quiz: choose a thumbnail without “Quiz pool only”, or manage pool images from Quiz Pool.'
                      : ''
                  }
                  onClick={applyModal}
                >
                  {addBusy ? 'Working…' : genericBlockedByPreviewOnly ? `Can’t add to question ${modalSlot} (quiz pool)` : `Add to question ${modalSlot}`}
                </button>
                {genericBlockedByPreviewOnly ? (
                  <button
                    type="button"
                    className="dqb-quiz-pool-cta"
                    onClick={() => {
                      closeModal();
                      navigate(`/patient/${patientId}/quiz-pool`);
                    }}
                  >
                    Open quiz pool
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default DefinedQuizBuilderScreen;
