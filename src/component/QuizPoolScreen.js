import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import './QuizPoolScreen.v2.css';
import { API_BASE_URL } from '../apiConfig';
import UploadMemoryModal from './UploadMemoryModal';

const QUIZ_ROUNDS = 8;

function IconBack() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function prettyTopic(slug) {
  if (!slug) return 'Library';
  return String(slug)
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Normalize API casing (FastAPI snake_case vs any proxy camelCase). */
function libraryTypeOf(c) {
  const v = c?.library_type ?? c?.libraryType;
  return String(v ?? '')
    .trim()
    .toLowerCase();
}

function splitCandidates(candidates) {
  const list = Array.isArray(candidates) ? candidates : [];
  const personal = [];
  const generic = [];
  list.forEach((c) => {
    const lt = libraryTypeOf(c);
    if (lt === 'personal') personal.push(c);
    else generic.push(c);
  });
  return { personal, generic };
}

function QuizPoolScreen() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const email = (localStorage.getItem('userEmail') || '').trim();

  const [patientName, setPatientName] = useState('');
  const [personal, setPersonal] = useState([]);
  const [generic, setGeneric] = useState([]);
  const [savedPoolIds, setSavedPoolIds] = useState(() => new Set());
  const [selected, setSelected] = useState(() => new Set());
  const [tab, setTab] = useState('generic');
  const [personalSub, setPersonalSub] = useState('library');
  const [bundleFilter, setBundleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saveBusy, setSaveBusy] = useState(false);
  const [error, setError] = useState('');
  const [sheetMem, setSheetMem] = useState(null);
  /** From defined-quiz editor: total purchased generic images (may exceed training-eligible subset). */
  const [purchasedGenericCatalogCount, setPurchasedGenericCatalogCount] = useState(null);

  const candidateMap = useMemo(() => {
    const m = new Map();
    [...personal, ...generic].forEach((c) => m.set(Number(c.id), c));
    return m;
  }, [personal, generic]);

  const refresh = useCallback(async () => {
    if (!email || !patientId) return;
    setLoading(true);
    setError('');
    const qEmail = encodeURIComponent(email);
    const poolUrl = `${API_BASE_URL}/memory/caretaker/patient/${patientId}/quiz-pool?email=${qEmail}`;
    const hubUrl = `${API_BASE_URL}/memory/personal/patient/${patientId}?email=${qEmail}&include_eligible_generic=true`;
    const editorUrl = `${API_BASE_URL}/memory/caretaker/patient/${patientId}/defined-quiz/editor?email=${qEmail}`;

    try {
      // Pool: konsi IDs save hain | Hub: saari memories (generic+personal) picker ke liye | Editor: catalogue counts.
      const [poolRes, hubRes, editorRes] = await Promise.all([
        fetch(poolUrl),
        fetch(hubUrl),
        fetch(editorUrl),
      ]);

      let poolData = null;
      if (poolRes.ok) {
        poolData = await poolRes.json();
      }

      let rows = [];
      if (hubRes.ok) {
        rows = await hubRes.json();
        if (!Array.isArray(rows)) rows = [];
      } else if (poolData?.candidates) {
        rows = poolData.candidates;
      }

      if (!poolRes.ok && !hubRes.ok) {
        const err = await poolRes.json().catch(() => ({}));
        const hubErr = hubRes.ok ? '' : ` memories (${hubRes.status})`;
        throw new Error(err.detail || (hubRes.status === 404 ? 'Could not load memories' : `Could not load quiz pool${hubErr}`));
      }

      const { personal: p, generic: g } = splitCandidates(rows);
      setPersonal(p);
      setGeneric(g);

      if (editorRes.ok) {
        const ed = await editorRes.json();
        const n = ed?.generic_purchased_memories;
        setPurchasedGenericCatalogCount(Array.isArray(n) ? n.length : null);
      } else {
        setPurchasedGenericCatalogCount(null);
      }

      const allowed = new Set([...p, ...g].map((x) => Number(x.id)));
      const idsOnServer = (poolData && poolData.pool_memory_ids) || [];
      const fromServer = new Set(idsOnServer.map(Number).filter((id) => allowed.has(id)));
      setSavedPoolIds(fromServer);
      setSelected(fromServer);

      if (!poolRes.ok && hubRes.ok) {
        setError('Quiz pool endpoint failed; showing memories list. Saving the pool may not work until the server responds.');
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
    let cancelled = false;
    (async () => {
      try {
        // Patient display naam — roster se.
        const pr = await fetch(`${API_BASE_URL}/dashboard/patients?email=${encodeURIComponent(email)}`);
        if (pr.ok && !cancelled) {
          const list = await pr.json();
          const pt = list.find((x) => String(x.id) === String(patientId));
          setPatientName((pt?.name || '').trim() || 'Patient');
        }
        if (!cancelled) await refresh();
      } catch {
        if (!cancelled) setError('Failed to load');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [email, patientId, navigate, refresh]);

  const isDirty = useMemo(() => {
    if (selected.size !== savedPoolIds.size) return true;
    for (const id of selected) {
      if (!savedPoolIds.has(id)) return true;
    }
    return false;
  }, [selected, savedPoolIds]);

  const bundles = useMemo(() => {
    const map = new Map();
    generic.forEach((m) => {
      const key = `${m.library_topic || 'library'}::${m.library_collection_slug || ''}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          topic: m.library_topic || 'library',
          slug: m.library_collection_slug || '',
          count: 0,
        });
      }
      map.get(key).count += 1;
    });
    return [...map.values()].sort((a, b) => a.topic.localeCompare(b.topic));
  }, [generic]);

  const filteredGeneric = useMemo(() => {
    const q = search.trim().toLowerCase();
    return generic.filter((m) => {
      if (bundleFilter !== 'all') {
        const key = `${m.library_topic || 'library'}::${m.library_collection_slug || ''}`;
        if (key !== bundleFilter) return false;
      }
      if (!q) return true;
      return [m.title, m.library_topic, m.library_collection_slug, m.location, m.related_person_name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [generic, bundleFilter, search]);

  const filteredPersonal = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return personal;
    return personal.filter((m) =>
      [m.title, m.related_person_name, m.related_person_relation, m.location]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [personal, search]);

  const visibleItems = tab === 'generic' ? filteredGeneric : filteredPersonal;

  const stats = useMemo(() => {
    let p = 0;
    let g = 0;
    [...selected].forEach((id) => {
      const it = candidateMap.get(id);
      if (!it) return;
      if (libraryTypeOf(it) === 'personal') p += 1;
      else g += 1;
    });
    return { personal: p, generic: g, total: p + g };
  }, [selected, candidateMap]);

  const toggle = (id) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const selectAllVisible = () => {
    setSelected((prev) => {
      const n = new Set(prev);
      visibleItems.forEach((m) => n.add(m.id));
      return n;
    });
  };

  const clearAll = () => {
    if (!window.confirm('Clear the quiz pool list? Tap Save quiz pool to update the server.')) return;
    setSelected(new Set());
  };


  const savePool = async () => {
    setSaveBusy(true);
    setError('');
    try {
      const allowedIds = new Set([...candidateMap.keys()]);
      const cleanIds = [...selected].filter((id) => allowedIds.has(Number(id))).map(Number);

      if (cleanIds.length > 0 && cleanIds.length < QUIZ_ROUNDS) {
        const ok = window.confirm(
          `Random pool quizzes use about ${QUIZ_ROUNDS} questions. You chose ${cleanIds.length}. Variety may suffer — save anyway?`,
        );
        if (!ok) {
          setSaveBusy(false);
          return;
        }
      }

      // Caretaker ne jo images select ki hain un IDs ko server par save — patient random quiz inhi se chunti hai.
      const res = await fetch(
        `${API_BASE_URL}/memory/caretaker/patient/${patientId}/quiz-pool?email=${encodeURIComponent(email)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memory_ids: cleanIds }),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Save failed (${res.status})`);
      }
      await refresh();
      alert('Quiz pool saved.');
    } catch (e) {
      setError(e.message || 'Save failed');
    } finally {
      setSaveBusy(false);
    }
  };

  // Card thumbnails ke liye relative file path → backend base URL.
  const imgUrl = (path) => (path && path.startsWith('http') ? path : `${API_BASE_URL}/${path}`);

  const onUploaded = async (payload) => {
    await refresh();
    const newId = payload && (payload.id ?? payload.memory_id ?? payload.memory_item_id);
    if (newId != null) {
      setSelected((prev) => new Set(prev).add(Number(newId)));
    }
  };

  const openSheet = (m) => setSheetMem(m);

  const sheetInPool = sheetMem ? selected.has(sheetMem.id) : false;
  const isPersonalSheet = sheetMem ? libraryTypeOf(sheetMem) === 'personal' : false;

  const showHiddenGenericHint =
    !loading && generic.length === 0 && typeof purchasedGenericCatalogCount === 'number' && purchasedGenericCatalogCount > 0;
  const tenQuizPath = `/patient/${patientId}/ten-question-quiz`;

  return (
    <div className="mj-app-shell qpp-shell">
      <div className="qpp-inner">
        <header className="qpp-top">
          <button type="button" className="qpp-back" onClick={() => navigate(`/patient/${patientId}/hub`)} aria-label="Back">
            <IconBack />
          </button>
          <div className="qpp-head">
            <h1 className="qpp-title">Quiz pool</h1>
            <p className="qpp-sub">{patientName}</p>
          </div>
        </header>

        <p className="qpp-instruct">
          Choose <strong>library</strong> and <strong>personal</strong> items the patient can still see in&nbsp;
          <strong>Memories / training</strong>—those are the only ones the server allows in the random pool quiz. Wrong answers are mixed
          from other labels in the pool. For fixed captions per image, use the{' '}
          <Link to={tenQuizPath}>10-question quiz</Link>.
        </p>

        {error ? (
          <p className="qpp-err" role="alert">
            {error}
          </p>
        ) : null}

        <p className="qpp-count">
          Pool · {stats.total} selected ({stats.generic} generic · {stats.personal} personal)
          {!loading && stats.total > 0 && stats.total < QUIZ_ROUNDS ? ` · pick ≥${QUIZ_ROUNDS} for smoother rounds` : ''}
        </p>

        {isDirty ? <p className="qpp-dirty">Unsaved pool changes.</p> : null}

        <div className="qpp-toggle-row">
          <button type="button" className={`qpp-pill ${tab === 'generic' ? 'qpp-pill--on' : ''}`} onClick={() => setTab('generic')}>
            Purchased generic
          </button>
          <button type="button" className={`qpp-pill ${tab === 'personal' ? 'qpp-pill--on' : ''}`} onClick={() => setTab('personal')}>
            Personal
          </button>
        </div>

        {tab === 'personal' ? (
          <div className="qpp-toggle-row">
            <button
              type="button"
              className={`qpp-pill qpp-pill--blue ${personalSub === 'library' ? 'qpp-pill--on' : ''}`}
              onClick={() => setPersonalSub('library')}
            >
              From library
            </button>
            <button
              type="button"
              className={`qpp-pill qpp-pill--blue ${personalSub === 'upload' ? 'qpp-pill--on' : ''}`}
              onClick={() => setPersonalSub('upload')}
            >
              New photo
            </button>
          </div>
        ) : null}

        <div className="qpp-search-wrap">
          <input
            type="search"
            className="qpp-search"
            placeholder={tab === 'generic' ? 'Search purchased library images…' : 'Search personal memories…'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="qpp-empty">Loading quiz pool…</p>
        ) : tab === 'generic' ? (
          <>
            {showHiddenGenericHint ? (
              <aside className="qpp-hint-banner" role="note">
                You have&nbsp;<strong>{purchasedGenericCatalogCount}</strong> purchased bundle photo
                {purchasedGenericCatalogCount === 1 ? '' : 's'} in your library, but{' '}
                <strong>none are selectable for this quiz pool</strong>. Usually that means:&nbsp;(1) bundles are&nbsp;
                <strong>still locked</strong> pending admin approval, (2) the patient dismissed those library slides during&nbsp;
                <strong>training</strong>, or (3) the patient flagged them for review. Quiz pool follows the&nbsp;
                <strong>patient-visible</strong>&nbsp; Memories list.&nbsp;<Link to={tenQuizPath}>The 10-question quiz</Link>&nbsp;composer may
                still list purchases even when pool mode hides them — check eligibility there vs training.
              </aside>
            ) : null}
            {bundles.length > 0 ? (
              <div className="qpp-chips">
                <button type="button" className={`qpp-chip ${bundleFilter === 'all' ? 'qpp-chip--on' : ''}`} onClick={() => setBundleFilter('all')}>
                  All · {generic.length}
                </button>
                {bundles.map((b) => (
                  <button key={b.key} type="button" className={`qpp-chip ${bundleFilter === b.key ? 'qpp-chip--on' : ''}`} onClick={() => setBundleFilter(b.key)}>
                    {prettyTopic(b.topic)}
                    {b.slug ? ` · ${prettyTopic(b.slug)}` : ''} ({b.count})
                  </button>
                ))}
              </div>
            ) : null}
            {filteredGeneric.length === 0 ? (
              <div className="qpp-empty">
                <p>No eligible library images for the pool right now.</p>
                <p className="qpp-empty-sub">
                  Unlock bundles in the catalog (admin must approve), or check whether the patient hid library images during training.
                </p>
                <button type="button" className="qpp-btn-upload" style={{ marginTop: 12 }} onClick={() => navigate('/library-catalog')}>
                  Browse library catalog
                </button>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 8 }}>
                  <button type="button" className="qpp-chip qpp-chip--on" onClick={selectAllVisible}>
                    Select all visible
                  </button>
                  {stats.total > 0 ? (
                    <button type="button" className="qpp-chip" style={{ marginLeft: 6 }} onClick={clearAll}>
                      Clear list
                    </button>
                  ) : null}
                </div>
                <div className="qpp-img-grid">
                  {filteredGeneric.map((m) => (
                    <button key={m.id} type="button" className={`qpp-cell ${selected.has(m.id) ? 'qpp-cell--in' : ''}`} onClick={() => openSheet(m)}>
                      <img src={imgUrl(m.file_path)} alt="" loading="lazy" />
                      <span className="qpp-cap">{m.title || prettyTopic(m.library_topic) || 'Image'}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        ) : personalSub === 'upload' ? (
          <div className="qpp-upload-zone">
            <p>Upload faces with names via the caretaker upload form. Afterwards switch to From library and add into the pool.</p>
            <button type="button" className="qpp-btn-upload" onClick={() => setUploadOpen(true)}>
              Upload personal memory
            </button>
          </div>
        ) : filteredPersonal.length === 0 ? (
          <div className="qpp-empty">
            <p>No personal memories yet.</p>
            <button type="button" className="qpp-btn-upload" style={{ marginTop: 12 }} onClick={() => setPersonalSub('upload')}>
              Upload photo
            </button>
          </div>
        ) : (
          <>
            <div style={{ marginBottom: 8 }}>
              <button type="button" className="qpp-chip qpp-chip--on" onClick={selectAllVisible}>
                Select all visible
              </button>
              {stats.total > 0 ? (
                <button type="button" className="qpp-chip" style={{ marginLeft: 6 }} onClick={clearAll}>
                  Clear list
                </button>
              ) : null}
            </div>
            <div className="qpp-img-grid">
              {filteredPersonal.map((m) => (
                <button key={m.id} type="button" className={`qpp-cell ${selected.has(m.id) ? 'qpp-cell--in' : ''}`} onClick={() => openSheet(m)}>
                  <img src={imgUrl(m.file_path)} alt="" loading="lazy" />
                  <span className="qpp-cap">{m.title || m.related_person_name || 'Personal'}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <footer className="qpp-footer">
        <p className="qpp-footer-meta">Server-synced pool · {!loading && `${stats.total} IDs`}</p>
        <button type="button" className="qpp-save" disabled={saveBusy} onClick={savePool}>
          {saveBusy ? 'Saving…' : 'Save quiz pool'}
        </button>
      </footer>

      <UploadMemoryModal open={uploadOpen} onClose={() => setUploadOpen(false)} patientId={patientId} caretakerEmail={email} onUploaded={onUploaded} />

      {sheetMem ? (
        <div className="qpp-overlay" role="presentation" onClick={(ev) => ev.target === ev.currentTarget && setSheetMem(null)}>
          <div className="qpp-sheet" role="dialog" aria-modal aria-labelledby="qpp-sh">
            <div className="qpp-sheet-head">
              <h2 id="qpp-sh" className="qpp-sheet-title">
                {sheetMem.title || sheetMem.related_person_name || 'Memory'}
              </h2>
              <button type="button" className="qpp-sheet-x" onClick={() => setSheetMem(null)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="qpp-sheet-body">
              <img className="qpp-sheet-img" src={imgUrl(sheetMem.file_path)} alt="" />
              {isPersonalSheet ? (
                <p className="qpp-sheet-note">
                  Quiz answer ties to&nbsp;<strong>{sheetMem.related_person_name || sheetMem.title || 'name in profile'}</strong>. Pool quizzes
                  auto-mix distractors.&nbsp;
                  <Link to={tenQuizPath}>10-question quiz</Link>&nbsp;for four options + marked correct answer.
                </p>
              ) : (
                <p className="qpp-sheet-note">
                  Correct caption:&nbsp;<strong>{sheetMem.title || 'shown title'}</strong>. Wrong labels in random mode come from the pool.&nbsp;
                  <Link to={tenQuizPath}>10-question quiz</Link>&nbsp;for three custom wrong captions.
                </p>
              )}
              <div className="qpp-sheet-actions">
                <button
                  type="button"
                  className={sheetInPool ? 'qpp-sheet-btn qpp-sheet-btn--ghost' : 'qpp-sheet-btn qpp-sheet-btn--primary'}
                  onClick={() => {
                    toggle(sheetMem.id);
                    setSheetMem(null);
                  }}
                >
                  {sheetInPool ? 'Remove from pool' : 'Add to quiz pool'}
                </button>
                <button type="button" className="qpp-sheet-btn qpp-sheet-btn--ghost" onClick={() => navigate(tenQuizPath)}>
                  Open 10-question quiz
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default QuizPoolScreen;
