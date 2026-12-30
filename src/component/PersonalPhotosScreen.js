import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import './PersonalPhotosScreen.css';
import { API_BASE_URL } from '../apiConfig';
import UploadMemoryModal from './UploadMemoryModal';

function IconBack(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 12H5M12 19l-7-7 7-7" />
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

function IconShare(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98" />
    </svg>
  );
}

function IconTrash(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2M10 11v6M14 11v6" />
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

function IconImages(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}

function IconStar(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

function IconCircle(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

function IconClock(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}

function IconSparkle(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3l1.9 5.5L19 10l-5.1 1.5L12 17l-1.9-5.5L5 10l5.1-1.5L12 3z" />
      <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
    </svg>
  );
}

function IconPin(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function memoryTypeLabel(memoryType) {
  const t = (memoryType || '').toLowerCase();
  if (t === 'specific') return 'Specific';
  if (t === 'general') return 'General';
  return 'Memory';
}

/** Paths for tile media: API returns `file_paths` (primary + extras) for multi-photo memories. */
function memoryMediaPaths(m) {
  const raw = m?.file_paths;
  if (Array.isArray(raw) && raw.length) {
    return raw.filter((p) => typeof p === 'string' && p.trim());
  }
  const fp = m?.file_path;
  return fp && String(fp).trim() ? [String(fp).trim()] : [];
}

function PersonalPhotosScreen() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const email = (localStorage.getItem('userEmail') || '').trim();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [patientName, setPatientName] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('');
  const [shareMem, setShareMem] = useState(null);
  const [shareable, setShareable] = useState([]);
  const [selectedShare, setSelectedShare] = useState(new Set());
  const [uploadOpen, setUploadOpen] = useState(false);

  const loadMemories = useCallback(async () => {
    const res = await fetch(
      // Sirf THIS patient ki personal uploads list (catalog generic mix nahi) — Photos grid ke liye.
      `${API_BASE_URL}/memory/personal/patient/${patientId}?email=${encodeURIComponent(email)}&include_eligible_generic=false`
    );
    if (res.ok) {
      const rows = await res.json();
      setItems(rows.filter((r) => r.library_type === 'personal'));
    }
  }, [email, patientId]);

  useEffect(() => {
    if (!email || !patientId) {
      navigate('/login');
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const pr = await fetch(
          // Header me patient naam dikhaane ke liye caretaker roster.
          `${API_BASE_URL}/dashboard/patients?email=${encodeURIComponent(email)}`
        );
        if (pr.ok && !cancelled) {
          const list = await pr.json();
          const p = list.find((x) => String(x.id) === String(patientId));
          setPatientName(p?.name || null);
        }
        await loadMemories();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [email, patientId, navigate, loadMemories]);

  const stats = useMemo(() => {
    const specific = items.filter((m) => (m.memory_type || '') === 'specific').length;
    const general = items.filter((m) => (m.memory_type || '') === 'general').length;
    const ys = [...new Set(items.map((m) => m.year).filter(Boolean))];
    const newest = items
      .map((m) => new Date(m.created_at || m.uploaded_at || 0).getTime())
      .filter(Boolean);
    return {
      total: items.length,
      specific,
      general,
      years: ys.length,
      lastUpload: newest.length ? new Date(Math.max(...newest)) : null,
    };
  }, [items]);

  const years = useMemo(
    () => [...new Set(items.map((m) => m.year).filter(Boolean))].sort((a, b) => b - a),
    [items]
  );

  const filtered = useMemo(() => {
    let list = items;
    if (typeFilter === 'specific') list = list.filter((m) => (m.memory_type || '') === 'specific');
    if (typeFilter === 'general') list = list.filter((m) => (m.memory_type || '') === 'general');
    if (yearFilter) list = list.filter((m) => String(m.year || '') === yearFilter);
    return list;
  }, [items, typeFilter, yearFilter]);

  const openShare = async (mem) => {
    setShareMem(mem);
    setSelectedShare(new Set(mem.shared_with_ids || []));
    const res = await fetch(
      // Share sheet: kaun kaun se doosre patients par yeh memory bhejni allowed hai.
      `${API_BASE_URL}/memory/personal/${mem.id}/shareable-patients?email=${encodeURIComponent(email)}`
    );
    if (res.ok) setShareable(await res.json());
  };

  const saveShare = async () => {
    if (!shareMem) return;
    const res = await fetch(
      // Multi-patient share selection save — kaun IDs ko access milega.
      `${API_BASE_URL}/memory/personal/${shareMem.id}/share?email=${encodeURIComponent(email)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_ids: [...selectedShare] }),
      }
    );
    if (res.ok) {
      setShareMem(null);
      loadMemories();
    } else alert('Could not save sharing');
  };

  const del = async (id) => {
    if (!window.confirm('Delete this memory?')) return;
    const res = await fetch(
      // Memory row delete — album se hata dena.
      `${API_BASE_URL}/memory/personal/${id}?email=${encodeURIComponent(email)}`,
      { method: 'DELETE' }
    );
    if (res.ok) loadMemories();
    else alert('Delete failed');
  };

  const resetFilters = () => {
    setTypeFilter('all');
    setYearFilter('');
  };

  const formatLastUpload = (d) => {
    if (!d) return '—';
    try {
      return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return '—';
    }
  };

  return (
    <div className="mj-app-shell photos-mj photos-web">
      <div className="pp-bg-orbs" aria-hidden>
        <span className="pp-orb pp-orb--1" />
        <span className="pp-orb pp-orb--2" />
        <span className="pp-orb pp-orb--3" />
      </div>

      <div className="pp-inner">
        <nav className="pp-crumbs" aria-label="Breadcrumb">
          <button
            type="button"
            className="pp-crumb-link"
            onClick={() => navigate(`/patient/${patientId}/hub`)}
          >
            <IconBack className="pp-crumb-ico" />
            <span>Patient hub</span>
          </button>
          <span className="pp-crumb-sep" aria-hidden>/</span>
          <span className="pp-crumb-current">Personal photos</span>
        </nav>

        <section className="pp-hero">
          <div className="pp-hero-grain" aria-hidden />
          <div className="pp-hero-grid">
            <div className="pp-hero-text">
              <span className="pp-hero-kicker">
                <IconImages className="pp-hero-kicker-ico" />
                Private gallery
              </span>
              <h1 className="pp-hero-title">
                <span className="pp-hero-title-line">Personal photos</span>
                {patientName ? (
                  <span className="pp-hero-title-sub">for {patientName}</span>
                ) : null}
              </h1>
              <p className="pp-hero-desc">
                Curate the moments that mean the most. Specific memories help train face recognition, while general
                ones become gentle recall prompts during quizzes.
              </p>
              <div className="pp-hero-cta-row">
                <button type="button" className="pp-cta pp-cta--primary" onClick={() => setUploadOpen(true)}>
                  <IconPlus className="pp-cta-ico" />
                  Upload memory
                </button>
                <button type="button" className="pp-cta pp-cta--ghost" onClick={() => navigate(`/patient/${patientId}/hub`)}>
                  Back to hub
                </button>
              </div>
            </div>

            <div className="pp-hero-stats" role="list" aria-label="Memory statistics">
              <div className="pp-stat" role="listitem">
                <span className="pp-stat-ico pp-stat-ico--violet"><IconImages /></span>
                <div className="pp-stat-body">
                  <span className="pp-stat-num">{stats.total}</span>
                  <span className="pp-stat-label">Total memories</span>
                </div>
              </div>
              <div className="pp-stat" role="listitem">
                <span className="pp-stat-ico pp-stat-ico--pink"><IconStar /></span>
                <div className="pp-stat-body">
                  <span className="pp-stat-num">{stats.specific}</span>
                  <span className="pp-stat-label">Specific</span>
                </div>
              </div>
              <div className="pp-stat" role="listitem">
                <span className="pp-stat-ico pp-stat-ico--teal"><IconCircle /></span>
                <div className="pp-stat-body">
                  <span className="pp-stat-num">{stats.general}</span>
                  <span className="pp-stat-label">General</span>
                </div>
              </div>
              <div className="pp-stat" role="listitem">
                <span className="pp-stat-ico pp-stat-ico--amber"><IconClock /></span>
                <div className="pp-stat-body">
                  <span className="pp-stat-num pp-stat-num--sm">{formatLastUpload(stats.lastUpload)}</span>
                  <span className="pp-stat-label">Last upload</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="pp-layout">
          <aside className="pp-sidebar">
            <div className="pp-side-card">
              <div className="pp-side-card-head">
                <h3 className="pp-side-title">Filters</h3>
                {(typeFilter !== 'all' || yearFilter) ? (
                  <button type="button" className="pp-side-clear" onClick={resetFilters}>
                    Clear
                  </button>
                ) : null}
              </div>

              <div className="pp-side-block">
                <span className="pp-side-label">Type</span>
                <div className="pp-chips" role="group" aria-label="Filter by memory type">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'specific', label: 'Specific' },
                    { id: 'general', label: 'General' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`pp-chip ${typeFilter === t.id ? 'pp-chip--on' : ''}`}
                      onClick={() => setTypeFilter(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pp-side-block">
                <span className="pp-side-label">Year</span>
                <div className="pp-chips" role="group" aria-label="Filter by year">
                  <button
                    type="button"
                    className={`pp-chip ${yearFilter === '' ? 'pp-chip--on' : ''}`}
                    onClick={() => setYearFilter('')}
                  >
                    Any
                  </button>
                  {years.map((y) => (
                    <button
                      key={y}
                      type="button"
                      className={`pp-chip ${yearFilter === String(y) ? 'pp-chip--on' : ''}`}
                      onClick={() => setYearFilter(String(y))}
                    >
                      {y}
                    </button>
                  ))}
                  {years.length === 0 ? (
                    <span className="pp-side-hint">No years recorded yet</span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="pp-tip-card">
              <span className="pp-tip-ico" aria-hidden><IconSparkle /></span>
              <h4 className="pp-tip-title">Tip for better recall</h4>
              <p className="pp-tip-text">
                Add the person&apos;s name and relation on specific memories — it boosts face-recognition accuracy and
                personalises the quiz prompts.
              </p>
              <button type="button" className="pp-tip-cta" onClick={() => setUploadOpen(true)}>
                <IconPlus className="pp-tip-cta-ico" />
                Add a memory
              </button>
            </div>
          </aside>

          <main className="pp-main">
            <header className="pp-main-head">
              <div>
                <h2 className="pp-main-title">All memories</h2>
                <p className="pp-main-sub">
                  {loading
                    ? 'Loading…'
                    : `Showing ${filtered.length} of ${stats.total}${typeFilter !== 'all' ? ` · ${typeFilter}` : ''}${yearFilter ? ` · ${yearFilter}` : ''}`}
                </p>
              </div>
            </header>

            {loading ? (
              <div className="pp-skeleton-grid" aria-busy="true" aria-label="Loading memories">
                {[1, 2, 3, 4, 5, 6].map((k) => (
                  <div key={k} className={`pp-skel-card pp-skel-card--${(k % 3) + 1}`}>
                    <div className="pp-skel-thumb" />
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="pp-empty pp-empty--hero">
                <div className="pp-empty-art" aria-hidden>
                  <span className="pp-empty-frame pp-empty-frame--1" />
                  <span className="pp-empty-frame pp-empty-frame--2" />
                  <span className="pp-empty-frame pp-empty-frame--3" />
                </div>
                <h3 className="pp-empty-title">Start this patient&apos;s memory book</h3>
                <p className="pp-empty-text">
                  Upload photos of family, friends, and meaningful moments. Tag people on specific memories so the
                  assistant learns who they are.
                </p>
                <div className="pp-empty-actions">
                  <button type="button" className="pp-cta pp-cta--primary" onClick={() => setUploadOpen(true)}>
                    <IconPlus className="pp-cta-ico" />
                    Upload your first memory
                  </button>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="pp-empty pp-empty--soft">
                <h3 className="pp-empty-title">No memories match these filters</h3>
                <p className="pp-empty-text">Try a different type or clear the year filter.</p>
                <button type="button" className="pp-cta pp-cta--ghost" onClick={resetFilters}>
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="pp-mosaic">
                {filtered.map((m, idx) => {
                  const isSpecific = (m.memory_type || '').toLowerCase() === 'specific';
                  const accent = isSpecific ? 'pp-tile--specific' : 'pp-tile--general';
                  const sizeMod =
                    idx % 7 === 0
                      ? 'pp-tile--tall'
                      : idx % 5 === 0
                      ? 'pp-tile--wide'
                      : '';
                  const mediaPaths = memoryMediaPaths(m);
                  const mediaUrls = mediaPaths.map((p) => `${API_BASE_URL}/${p}`); // Tile images CDN-style paths → browser GET same origin as API.
                  return (
                    <article key={m.id} className={`pp-tile ${accent} ${sizeMod}`}>
                      <div className="pp-tile-media">
                        {mediaUrls.length > 1 ? (
                          <div className="pp-tile-collage" aria-label={`${mediaUrls.length} photos`}>
                            {mediaUrls.slice(0, 4).map((src, i) => (
                              <img
                                key={`${m.id}-c-${i}`}
                                src={src}
                                alt=""
                                className="pp-tile-collage-cell"
                                loading="lazy"
                              />
                            ))}
                            {mediaUrls.length > 4 ? (
                              <div className="pp-tile-collage-more" aria-hidden>
                                +{mediaUrls.length - 4}
                              </div>
                            ) : null}
                          </div>
                        ) : mediaUrls.length === 1 ? (
                          <img
                            src={mediaUrls[0]}
                            alt=""
                            className="pp-tile-img"
                            loading="lazy"
                          />
                        ) : (
                          <div className="pp-tile-img pp-tile-img--ph" aria-hidden>
                            📷
                          </div>
                        )}
                        <div className="pp-tile-grad" aria-hidden />
                        <span className={`pp-tile-badge pp-tile-badge--${isSpecific ? 'specific' : 'general'}`}>
                          {isSpecific ? <IconStar className="pp-tile-badge-ico" /> : <IconCircle className="pp-tile-badge-ico" />}
                          {memoryTypeLabel(m.memory_type)}
                        </span>
                      </div>

                      <div className="pp-tile-body">
                        <h3 className="pp-tile-title">{m.title}</h3>
                        <p className="pp-tile-meta">
                          {m.year ? (
                            <span className="pp-tile-meta-item">
                              <IconClock className="pp-tile-meta-ico" />
                              {m.year}
                            </span>
                          ) : null}
                          {m.location ? (
                            <span className="pp-tile-meta-item">
                              <IconPin className="pp-tile-meta-ico" />
                              {m.location}
                            </span>
                          ) : null}
                        </p>

                        {(m.related_person_name || m.related_person_relation) && (
                          <span className="pp-rel-pill">
                            <IconUser className="pp-rel-ico" aria-hidden />
                            <span className="pp-rel-text">
                              {m.related_person_name}
                              {m.related_person_name && m.related_person_relation ? ' · ' : ''}
                              {m.related_person_relation}
                            </span>
                          </span>
                        )}

                        {m.description ? <p className="pp-tile-desc">{m.description}</p> : null}

                        <div className="pp-tile-actions">
                          <button type="button" className="pp-btn pp-btn--share" onClick={() => openShare(m)}>
                            <IconShare className="pp-btn-ico" />
                            Share
                          </button>
                          <button type="button" className="pp-btn pp-btn--del" onClick={() => del(m.id)} aria-label={`Delete ${m.title}`}>
                            <IconTrash className="pp-btn-ico" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>

      <UploadMemoryModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        patientId={patientId}
        caretakerEmail={email}
        onUploaded={loadMemories}
      />

      {shareMem && (
        <div className="pp-share-overlay" role="presentation" onClick={() => setShareMem(null)}>
          <div
            className="pp-share-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pp-share-title"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="pp-share-head">
              <h3 id="pp-share-title" className="pp-share-title">Share memory</h3>
              <button type="button" className="pp-share-close" onClick={() => setShareMem(null)} aria-label="Close">
                ×
              </button>
            </header>
            <p className="pp-share-sub">Choose other patients who should also see this memory.</p>
            <ul className="pp-share-list">
              {shareable.map((p) => (
                <li key={p.id}>
                  <div className="pp-share-av">{((p.name || '?')[0]).toUpperCase()}</div>
                  <div className="pp-share-info">
                    <strong>{p.name}</strong>
                    <span className="pp-share-rel">{p.relation || ''}</span>
                  </div>
                  <input
                    type="checkbox"
                    className="pp-share-check"
                    checked={selectedShare.has(p.id)}
                    onChange={() => {
                      const n = new Set(selectedShare);
                      if (n.has(p.id)) n.delete(p.id);
                      else n.add(p.id);
                      setSelectedShare(n);
                    }}
                  />
                </li>
              ))}
            </ul>
            {shareable.length === 0 ? (
              <p className="pp-share-empty">No other patients available to share with.</p>
            ) : null}
            <button type="button" className="pp-share-save" onClick={saveShare}>
              Save sharing
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default PersonalPhotosScreen;
