import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import './PatientHubScreen.css';
import { API_BASE_URL } from '../apiConfig';
import UploadMemoryModal from './UploadMemoryModal';
import EditPatientModal from './EditPatientModal';

function IconImages(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}

function IconLayers(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
    </svg>
  );
}

function IconChevron(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

function IconPlus(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function IconBack(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

function IconHeart(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
    </svg>
  );
}

function IconUser(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function IconStore(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 9l1-6h16l1 6M5 9v12h14V9M9 13h6" />
    </svg>
  );
}

function IconBookmark(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
    </svg>
  );
}

function PatientHubScreen() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const email = (localStorage.getItem('userEmail') || '').trim();
  const [patient, setPatient] = useState(null);
  const [bundles, setBundles] = useState([]);
  const [personalCount, setPersonalCount] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const loadHub = useCallback(async () => {
    if (!email || !patientId) return;
    try {
      const pr = await fetch(
        // Hub header: dashboard se patient naam/profile match.
        `${API_BASE_URL}/dashboard/patients?email=${encodeURIComponent(email)}`
      );
      if (pr.ok) {
        const list = await pr.json();
        const p = list.find((x) => String(x.id) === String(patientId));
        setPatient(p || null);
      }
      const mem = await fetch(
        // Saari unlocked memories (topics/bundles count) hub UI ke liye.
        `${API_BASE_URL}/memory/personal/patient/${patientId}?email=${encodeURIComponent(email)}&include_eligible_generic=true`
      );
      if (mem.ok) {
        const rows = await mem.json();
        const personal = rows.filter((r) => r.library_type === 'personal');
        setPersonalCount(personal.length);
        const generic = rows.filter((r) => r.library_type === 'generic');
        const topicMap = {};
        generic.forEach((r) => {
          const t = r.library_topic || 'library';
          if (!topicMap[t]) topicMap[t] = new Set();
          if (r.library_collection_slug) topicMap[t].add(r.library_collection_slug);
        });
        const b = Object.entries(topicMap).map(([slug, set]) => ({
          topic: slug,
          n: set.size,
          cover: generic.find((g) => g.library_topic === slug)?.file_path || '',
        }));
        setBundles(b);
      }
    } catch { /* noop */ }
  }, [email, patientId]);

  useEffect(() => {
    if (!email || !patientId) {
      navigate('/login', { replace: true });
      return;
    }
    loadHub();
  }, [email, patientId, navigate, loadHub]);

  const interests = (() => {
    try {
      return patient?.interests ? JSON.parse(patient.interests) : [];
    } catch {
      return [];
    }
  })();

  if (!patient && patientId) {
    return (
      <div className="mj-app-shell hub-mj">
        <div className="hub-inner">
          <p className="hub-loading">Loading…</p>
        </div>
      </div>
    );
  }

  const displayName = patient?.name || 'Patient';
  const initial = (displayName.trim().charAt(0) || '?').toUpperCase();
  const totalMemories = personalCount + bundles.reduce((acc, b) => acc + (Number(b.n) || 0), 0);

  return (
    <div className="mj-app-shell hub-mj">
      <div className="hub-inner">
        {/* HERO */}
        <header className="hub-hero">
          <div className="hub-hero-noise" aria-hidden />
          <div className="hub-hero-content">
            <button
              type="button"
              className="hub-hero-back"
              onClick={() => navigate('/patients')}
            >
              <IconBack className="hub-hero-back-ico" />
              <span>Patients</span>
            </button>

            <div className="hub-hero-grid">
              <div className="hub-hero-identity">
                <div className="hub-hero-avatar" aria-hidden>
                  {initial}
                </div>
                <div className="hub-hero-text">
                  <p className="hub-hero-kicker">Memory library</p>
                  <h1 className="hub-hero-title">
                    {displayName}
                    <span className="hub-hero-title-sub">&apos;s memories</span>
                  </h1>
                  <div className="hub-hero-meta">
                    {patient?.age ? <span>{patient.age}</span> : null}
                    {patient?.relation ? (
                      <>
                        <span className="hub-hero-meta-dot" aria-hidden>·</span>
                        <span>{patient.relation}</span>
                      </>
                    ) : null}
                    {patient?.profession ? (
                      <>
                        <span className="hub-hero-meta-dot" aria-hidden>·</span>
                        <span>{patient.profession}</span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="hub-hero-cta"
                onClick={() => setUploadOpen(true)}
              >
                <IconPlus className="hub-hero-cta-ico" />
                Upload memory
              </button>
            </div>
          </div>
        </header>

        {/* MAIN LAYOUT */}
        <div className="hub-layout">
          {/* LEFT — patient summary card */}
          <aside className="hub-side" aria-label="Patient summary">
            <div className="hub-side-card">
              <div className="hub-side-card-head">
                <span className="hub-side-card-badge">
                  <IconUser className="hub-side-card-badge-ico" />
                  Profile
                </span>
              </div>
              <div className="hub-side-card-body">
                <p className="hub-side-name">{displayName}</p>
                <button
                  type="button"
                  className="hub-side-edit-link"
                  onClick={() => setEditOpen(true)}
                >
                  Edit patient
                </button>
                {patient?.location ? (
                  <p className="hub-side-line">{patient.location}</p>
                ) : null}

                <dl className="hub-side-grid">
                  <div className="hub-side-grid-cell">
                    <dt>Age</dt>
                    <dd>{patient?.age || '—'}</dd>
                  </div>
                  <div className="hub-side-grid-cell">
                    <dt>Relation</dt>
                    <dd>{patient?.relation || '—'}</dd>
                  </div>
                  <div className="hub-side-grid-cell">
                    <dt>Profession</dt>
                    <dd>{patient?.profession || '—'}</dd>
                  </div>
                  <div className="hub-side-grid-cell">
                    <dt>DOB</dt>
                    <dd>{patient?.dob || '—'}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="hub-side-card hub-side-card--interests">
              <div className="hub-side-card-head">
                <span className="hub-side-card-badge hub-side-card-badge--pink">
                  <IconHeart className="hub-side-card-badge-ico" />
                  Interests
                </span>
              </div>
              <div className="hub-side-card-body">
                {interests.length > 0 ? (
                  <div className="hub-pills">
                    {interests.map((tag) => (
                      <span key={tag} className="hub-pill">{tag}</span>
                    ))}
                  </div>
                ) : (
                  <p className="hub-side-empty">No interests added yet.</p>
                )}
              </div>
            </div>
          </aside>

          {/* RIGHT — content */}
          <main className="hub-main">
            {/* Stat strip */}
            <div className="hub-stats">
              <article className="hub-stat-card hub-stat-card--primary">
                <div className="hub-stat-ico-wrap">
                  <IconImages className="hub-stat-ico" />
                </div>
                <div className="hub-stat-body">
                  <p className="hub-stat-label">Personal photos</p>
                  <p className="hub-stat-value">{personalCount}</p>
                </div>
              </article>
              <article className="hub-stat-card hub-stat-card--teal">
                <div className="hub-stat-ico-wrap">
                  <IconLayers className="hub-stat-ico" />
                </div>
                <div className="hub-stat-body">
                  <p className="hub-stat-label">Library topics</p>
                  <p className="hub-stat-value">{bundles.length}</p>
                </div>
              </article>
              <article className="hub-stat-card hub-stat-card--violet">
                <div className="hub-stat-ico-wrap">
                  <IconBookmark className="hub-stat-ico" />
                </div>
                <div className="hub-stat-body">
                  <p className="hub-stat-label">Total memories</p>
                  <p className="hub-stat-value">{totalMemories}</p>
                </div>
              </article>
            </div>

            {/* Personal photos panel */}
            <section className="hub-panel" aria-labelledby="hub-personal-heading">
              <div className="hub-panel-head">
                <h2 id="hub-personal-heading" className="hub-panel-title">
                  Personal photos
                </h2>
                <p className="hub-panel-sub">
                  Family photos uploaded by you for {displayName}.
                </p>
              </div>
              <div className="hub-action-stack">
                <button
                  type="button"
                  className="hub-action-card"
                  onClick={() => navigate(`/patient/${patientId}/photos`)}
                >
                  <span className="hub-action-icon-wrap">
                    <IconImages className="hub-action-icon" />
                  </span>
                  <span className="hub-action-copy">
                    <strong className="hub-action-title">View &amp; manage uploads</strong>
                    <span className="hub-action-meta">
                      {personalCount} {personalCount === 1 ? 'memory' : 'memories'} · open gallery
                    </span>
                  </span>
                  <IconChevron className="hub-action-chev" />
                </button>
                <button
                  type="button"
                  className="hub-action-card"
                  onClick={() => navigate(`/patient/${patientId}/ten-question-quiz`)}
                >
                  <span className="hub-action-icon-wrap">
                    <IconBookmark className="hub-action-icon" />
                  </span>
                  <span className="hub-action-copy">
                    <strong className="hub-action-title">10-question quiz</strong>
                    <span className="hub-action-meta">
                      Build the fixed quiz (purchased + personal) for quiz mode
                    </span>
                  </span>
                  <IconChevron className="hub-action-chev" />
                </button>
              </div>
            </section>

            {/* Bundles panel */}
            <section className="hub-panel" aria-labelledby="hub-bundles-heading">
              <div className="hub-panel-head hub-panel-head--row">
                <div>
                  <h2 id="hub-bundles-heading" className="hub-panel-title">
                    Library bundles
                  </h2>
                  <p className="hub-panel-sub">
                    Unlocked generic topics grouped by category.
                  </p>
                </div>
                <button
                  type="button"
                  className="hub-panel-link"
                  onClick={() => navigate('/library-catalog')}
                >
                  <IconStore className="hub-panel-link-ico" />
                  Open library store
                </button>
              </div>

              {bundles.length === 0 ? (
                <div className="hub-empty">
                  <div className="hub-empty-ico-wrap">
                    <IconLayers className="hub-empty-ico" />
                  </div>
                  <p className="hub-empty-title">No bundles unlocked yet</p>
                  <p className="hub-empty-text">
                    Browse the catalog and unlock topical bundles — they will appear here grouped by topic for {displayName}.
                  </p>
                  <button
                    type="button"
                    className="hub-empty-btn"
                    onClick={() => navigate('/library-catalog')}
                  >
                    Open library catalog
                  </button>
                </div>
              ) : (
                <div className="hub-bundles-grid">
                  {bundles.map((b) => (
                    <article key={b.topic} className="hub-bundle-card">
                      <div className="hub-bundle-cover-wrap">
                        {b.cover ? (
                          <div
                            className="hub-bundle-cover"
                            /* Topic card cover: server static file URL (browser GET) */
                            style={{ backgroundImage: `url(${API_BASE_URL}/${b.cover})` }}
                            role="img"
                            aria-label=""
                          />
                        ) : (
                          <div className="hub-bundle-cover hub-bundle-cover--placeholder" aria-hidden>
                            <IconLayers className="hub-bundle-ph-ico" />
                          </div>
                        )}
                        <span className="hub-bundle-badge">
                          {b.n} {b.n === 1 ? 'bundle' : 'bundles'}
                        </span>
                      </div>
                      <div className="hub-bundle-body">
                        <p className="hub-bundle-topic">{b.topic.replace(/_/g, ' ')}</p>
                        <p className="hub-bundle-sub">Generic library</p>
                        <button
                          type="button"
                          className="hub-bundle-link"
                          onClick={() => navigate('/library-catalog')}
                        >
                          Browse catalog
                          <IconChevron className="hub-bundle-link-chev" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </main>
        </div>
      </div>

      <UploadMemoryModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        patientId={patientId}
        caretakerEmail={email}
        onUploaded={loadHub}
      />

      <EditPatientModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        patient={patient}
        caretakerEmail={email}
        patientId={patientId}
        onSaved={(updated) => setPatient(updated)}
      />
    </div>
  );
}

export default PatientHubScreen;
