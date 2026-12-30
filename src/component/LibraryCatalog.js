import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import './LibraryCatalog.css';
import { API_BASE_URL } from '../apiConfig';

function IconLayers(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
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

function IconSearch(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

function IconHome(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 11l9-8 9 8M5 10v10a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V10" />
    </svg>
  );
}

function IconLock(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0110 0v4" />
    </svg>
  );
}

function IconImage(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}

function IconClose(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function IconStar(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.62L12 2 9.19 8.62 2 9.24l5.46 4.73L5.82 21z" />
    </svg>
  );
}

function LibraryCatalog() {
  const navigate = useNavigate();
  const { topicSlug: topicSlugParam } = useParams();
  const email = (localStorage.getItem('userEmail') || '').trim();

  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [topics, setTopics] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [loadingTopics, setLoadingTopics] = useState(true);
  const [loadingBundles, setLoadingBundles] = useState(false);
  const [msg, setMsg] = useState('');
  const [search, setSearch] = useState('');
  const [previewBundle, setPreviewBundle] = useState(null);
  const [previewItems, setPreviewItems] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  const topicSlug = topicSlugParam || '';

  useEffect(() => {
    if (!email) {
      navigate('/login', { replace: true });
      return;
    }
    (async () => {
      try {
        const res = await fetch(
          // Library store: konsa patient bundle purchase karega — picker & default patient id.
          `${API_BASE_URL}/dashboard/patients?email=${encodeURIComponent(email)}`
        );
        if (res.ok) {
          const data = await res.json();
          setPatients(Array.isArray(data) ? data : []);
          if (data?.length) setPatientId(String(data[0].id));
          else setPatientId('');
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [email, navigate]);

  useEffect(() => {
    if (!email) return;
    let cancelled = false;
    (async () => {
      setLoadingTopics(true);
      try {
        // Generic library: saare topics ki list (sidebar) — public-style catalog index.
        const res = await fetch(`${API_BASE_URL}/memory/catalog/topics`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setTopics(Array.isArray(data) ? data : []);
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoadingTopics(false);
      }
    })();
    return () => { cancelled = true; };
  }, [email]);

  useEffect(() => {
    if (!topicSlugParam || loadingTopics) return;
    if (topics.length > 0 && !topics.some((t) => t.slug === topicSlugParam)) {
      navigate('/library-catalog', { replace: true });
    }
  }, [topicSlugParam, topics, loadingTopics, navigate]);

  useEffect(() => {
    if (!email || !topicSlug || !patientId) {
      setBundles([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingBundles(true);
      setMsg('');
      try {
        const q = new URLSearchParams({
          email,
          patient_id: String(patientId),
        });
        const res = await fetch(
          // Chune hue topic + patient ke liye bundles + lock/owned state (match scores optional).
          `${API_BASE_URL}/memory/catalog/topics/${encodeURIComponent(topicSlug)}/bundles?${q}`
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          if (!cancelled) setMsg(err.detail || 'Could not load bundles');
          return;
        }
        const data = await res.json();
        if (!cancelled) setBundles(Array.isArray(data) ? data : []);
      } catch (e) {
        if (!cancelled) setMsg('Network error');
      } finally {
        if (!cancelled) setLoadingBundles(false);
      }
    })();
    return () => { cancelled = true; };
  }, [email, topicSlug, patientId]);

  const purchase = async (bundle) => {
    if (bundle.is_free) {
      setMsg('This bundle is free — no purchase needed.');
      return;
    }
    setMsg('');
    try {
      // Paid bundle unlock request admin queue me — ya already owned confirmation.
      const res = await fetch(`${API_BASE_URL}/memory/catalog/bundles/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caretaker_email: email,
          patient_id: Number(patientId),
          topic_slug: topicSlug,
          bundle_slug: bundle.bundle_slug,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMsg(
          data.already_owned
            ? (data.locked
                ? 'Unlock request is still waiting for admin approval. The patient will get access once an admin confirms.'
                : 'This bundle is already unlocked for the selected patient.')
            : 'Unlock request sent to the admin. The patient will not see these images until an admin confirms your payment.'
        );
        const q = new URLSearchParams({ email, patient_id: String(patientId) });
        // Purchase ke baad bundle cards refresh — updated lock flags ke liye dobara GET.
        const r2 = await fetch(
          `${API_BASE_URL}/memory/catalog/topics/${encodeURIComponent(topicSlug)}/bundles?${q}`
        );
        if (r2.ok) setBundles(await r2.json());
      } else {
        setMsg(data.detail || 'Purchase failed');
      }
    } catch (e) {
      setMsg('Network error');
    }
  };

  const openPreview = async (bundle) => {
    setPreviewBundle(bundle);
    setPreviewItems([]);
    setPreviewLoading(true);
    try {
      const res = await fetch(
        // Preview modal: ek bundle ki sample memories list (browse before buy).
        `${API_BASE_URL}/memory/catalog/topics/${encodeURIComponent(topicSlug)}/bundles/${encodeURIComponent(bundle.bundle_slug)}/memories`
      );
      if (res.ok) {
        const data = await res.json();
        setPreviewItems(Array.isArray(data) ? data : []);
      }
    } catch {
      setPreviewItems([]);
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    setPreviewBundle(null);
    setPreviewItems([]);
  };

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter((t) =>
      (t.label || '').toLowerCase().includes(q) ||
      (t.slug || '').toLowerCase().includes(q) ||
      (t.blurb || '').toLowerCase().includes(q)
    );
  }, [topics, search]);

  const currentTopic = topics.find((t) => t.slug === topicSlug);
  const topicLabel = currentTopic?.label || (topicSlug ? topicSlug.replace(/_/g, ' ') : '');
  const totalApprox = topics.reduce((acc, t) => acc + (t.approx_count || 0), 0);

  return (
    <div className="mj-app-shell cat-mj">
      {/* TOP BAR */}
      <header className="cat-topbar">
        <div className="cat-topbar-inner">
          <button
            type="button"
            className="cat-brand"
            onClick={() => navigate('/home')}
            aria-label="Go to dashboard"
          >
            <span className="cat-brand-mark">
              <IconStore className="cat-brand-mark-ico" />
            </span>
            <span className="cat-brand-text">
              <span className="cat-brand-name">Memory Jogger</span>
              <span className="cat-brand-sub">Library store</span>
            </span>
          </button>

          <nav className="cat-breadcrumb" aria-label="Breadcrumb">
            <button type="button" className="cat-crumb" onClick={() => navigate('/home')}>
              <IconHome className="cat-crumb-ico" />
              <span>Dashboard</span>
            </button>
            <span className="cat-crumb-sep" aria-hidden>/</span>
            <button
              type="button"
              className={`cat-crumb ${!topicSlug ? 'cat-crumb--active' : ''}`}
              onClick={() => navigate('/library-catalog')}
            >
              Library
            </button>
            {topicSlug && (
              <>
                <span className="cat-crumb-sep" aria-hidden>/</span>
                <span className="cat-crumb cat-crumb--active" aria-current="page">
                  {topicLabel}
                </span>
              </>
            )}
          </nav>

          <div className="cat-topbar-search">
            <IconSearch className="cat-topbar-search-ico" aria-hidden />
            <input
              type="search"
              placeholder="Search topics"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search topics"
            />
          </div>
        </div>
      </header>

      {/* MAIN LAYOUT */}
      <div className="cat-shell">
        {/* SIDEBAR — topic list */}
        <aside className="cat-sidebar" aria-label="Topics">
          <div className="cat-sidebar-head">
            <p className="cat-sidebar-title">Topics</p>
            <span className="cat-sidebar-count">{topics.length}</span>
          </div>
          {loadingTopics ? (
            <p className="cat-sidebar-loading">Loading…</p>
          ) : filteredTopics.length === 0 ? (
            <p className="cat-sidebar-empty">No topics match “{search}”.</p>
          ) : (
            <ul className="cat-sidebar-list">
              {filteredTopics.map((t) => {
                const isActive = t.slug === topicSlug;
                return (
                  <li key={t.slug}>
                    <button
                      type="button"
                      className={`cat-sidebar-item ${isActive ? 'cat-sidebar-item--active' : ''}`}
                      onClick={() => navigate(`/library-catalog/${encodeURIComponent(t.slug)}`)}
                    >
                      <span className="cat-sidebar-item-icon">
                        <IconLayers className="cat-sidebar-item-ico" />
                      </span>
                      <span className="cat-sidebar-item-text">
                        <span className="cat-sidebar-item-name">{t.label || t.slug}</span>
                        <span className="cat-sidebar-item-meta">~{t.approx_count || 0} images</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* MAIN */}
        <main className="cat-main">
          {!topicSlug ? (
            <>
              {/* OVERVIEW */}
              <section className="cat-hero" aria-label="Library overview">
                <div className="cat-hero-text">
                  <p className="cat-hero-kicker">Memory library</p>
                  <h1 className="cat-hero-title">Browse topics &amp; unlock bundles</h1>
                  <p className="cat-hero-desc">
                    Pick a topic on the left to see its bundles. Each bundle contains
                    curated photos that you can unlock for a specific patient.
                  </p>
                </div>
                <div className="cat-hero-stats" role="group" aria-label="Catalog stats">
                  <div className="cat-hero-stat">
                    <p className="cat-hero-stat-num">{topics.length}</p>
                    <p className="cat-hero-stat-label">Topics</p>
                  </div>
                  <div className="cat-hero-stat">
                    <p className="cat-hero-stat-num">{totalApprox}</p>
                    <p className="cat-hero-stat-label">Images indexed</p>
                  </div>
                  <div className="cat-hero-stat">
                    <p className="cat-hero-stat-num">{patients.length}</p>
                    <p className="cat-hero-stat-label">Patients</p>
                  </div>
                </div>
              </section>

              <section className="cat-section">
                <header className="cat-section-head">
                  <div>
                    <h2 className="cat-section-title">All topics</h2>
                    <p className="cat-section-sub">Click a topic card to view its bundles.</p>
                  </div>
                </header>

                {loadingTopics ? (
                  <p className="cat-loading">Loading topics…</p>
                ) : filteredTopics.length === 0 ? (
                  <div className="cat-empty">No topics match your search.</div>
                ) : (
                  <ul className="cat-topic-grid">
                    {filteredTopics.map((t) => (
                      <li key={t.slug}>
                        <button
                          type="button"
                          className="cat-topic-card"
                          onClick={() => navigate(`/library-catalog/${encodeURIComponent(t.slug)}`)}
                        >
                          <div className="cat-topic-cover">
                            <IconLayers className="cat-topic-cover-ico" />
                          </div>
                          <div className="cat-topic-body">
                            <p className="cat-topic-name">{t.label || t.slug}</p>
                            {t.blurb ? (
                              <p className="cat-topic-blurb">{t.blurb}</p>
                            ) : null}
                            <p className="cat-topic-meta">
                              <span>{t.approx_count || 0} images</span>
                              <span className="cat-topic-cta">View bundles →</span>
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : (
            <>
              {/* TOPIC DETAIL */}
              <section className="cat-topic-hero" aria-label={`${topicLabel} overview`}>
                <div className="cat-topic-hero-text">
                  <p className="cat-hero-kicker">Topic</p>
                  <h1 className="cat-topic-hero-title">{topicLabel}</h1>
                  <p className="cat-topic-hero-desc">
                    {currentTopic?.blurb || 'Pick a bundle to preview or unlock for a patient.'}
                  </p>
                </div>
                <div className="cat-patient-card" role="group" aria-label="Patient for purchase">
                  <p className="cat-patient-card-label">Patient for purchase</p>
                  {patients.length === 0 ? (
                    <p className="cat-patient-card-empty">
                      Add a patient first to unlock bundles.
                    </p>
                  ) : (
                    <select
                      className="cat-patient-select"
                      value={patientId}
                      onChange={(e) => setPatientId(e.target.value)}
                      aria-label="Patient for purchase"
                    >
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name || `Patient #${p.id}`}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </section>

              <aside className="cat-flow-note" aria-label="How unlocks work">
                <span className="cat-flow-note-step" aria-hidden>1</span>
                <p>
                  <strong>Unlock for patient</strong> sends an approval request to the admin.
                </p>
                <span className="cat-flow-note-step" aria-hidden>2</span>
                <p>
                  Admin confirms your payment and unlocks the bundle.
                </p>
                <span className="cat-flow-note-step" aria-hidden>3</span>
                <p>
                  The patient can now see these images in their library.
                </p>
              </aside>

              {msg && (
                <div className="cat-banner" role="status">{msg}</div>
              )}

              {loadingBundles ? (
                <p className="cat-loading">Loading bundles…</p>
              ) : bundles.length === 0 ? (
                <div className="cat-empty">No bundles found for this topic.</div>
              ) : (
                <ul className="cat-bundle-grid">
                  {bundles.map((b) => (
                    <li key={b.bundle_slug} className="cat-bundle-card">
                      <div className="cat-bundle-media">
                        {b.cover_file_path ? (
                          <img
                            src={`${API_BASE_URL}/${b.cover_file_path}`}
                            alt=""
                            className="cat-bundle-cover"
                          />
                        ) : (
                          <div className="cat-bundle-cover cat-bundle-cover--ph" aria-hidden>
                            <IconImage className="cat-bundle-ph-ico" />
                          </div>
                        )}
                        {!b.is_free && (
                          <span className="cat-bundle-paid">
                            <IconLock className="cat-bundle-paid-ico" aria-hidden />
                            Paid
                          </span>
                        )}
                        {b.is_purchased && !b.purchase_pending_admin && (
                          <span className="cat-bundle-state cat-bundle-state--ok">Unlocked</span>
                        )}
                        {b.purchase_pending_admin && (
                          <span className="cat-bundle-state cat-bundle-state--warn">Pending</span>
                        )}
                      </div>
                      <div className="cat-bundle-body">
                        <div className="cat-bundle-head">
                          <h3 className="cat-bundle-title">{b.display_name || b.bundle_slug}</h3>
                          <span className="cat-bundle-price">
                            {b.is_free ? (
                              <span className="cat-price-free">Free</span>
                            ) : (
                              <>
                                <span className="cat-price-num">{(b.price_cents / 100).toFixed(2)}</span>
                                <span className="cat-price-cur">{b.currency || 'USD'}</span>
                              </>
                            )}
                          </span>
                        </div>
                        <div className="cat-bundle-tags">
                          <span className="cat-tag">
                            <IconImage className="cat-tag-ico" />
                            {b.image_count} {b.image_count === 1 ? 'photo' : 'photos'}
                          </span>
                          <span className="cat-tag cat-tag--star">
                            <IconStar className="cat-tag-ico cat-tag-ico--star" />
                            {b.rating_count === 0
                              ? <em>New</em>
                              : <>{b.average_rating?.toFixed(1)} <small>({b.rating_count})</small></>}
                          </span>
                        </div>
                        <div className="cat-bundle-actions">
                          <button type="button" className="cat-btn-ghost" onClick={() => openPreview(b)}>
                            Preview photos
                          </button>
                          {!b.is_free && !b.is_purchased ? (
                            <button
                              type="button"
                              className="cat-btn-primary"
                              disabled={!patientId}
                              onClick={() => purchase(b)}
                            >
                              Unlock for patient
                            </button>
                          ) : b.purchase_pending_admin ? (
                            <span
                              className="cat-bundle-note cat-bundle-note--warn"
                              title="The patient cannot access these images until an admin approves the unlock request."
                            >
                              Waiting for admin approval
                            </span>
                          ) : (
                            <span className="cat-bundle-note">
                              {b.is_free ? 'Included free for every patient' : 'Already unlocked for this patient'}
                            </span>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </main>
      </div>

      {previewBundle && (
        <div
          className="cat-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-preview-title"
          onClick={closePreview}
        >
          <div className="cat-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cat-modal-head">
              <h2 id="cat-preview-title" className="cat-modal-title">
                {previewBundle.display_name || previewBundle.bundle_slug}
              </h2>
              <button type="button" className="cat-modal-close" onClick={closePreview} aria-label="Close preview">
                <IconClose className="cat-modal-close-ico" />
              </button>
            </div>
            <div className="cat-modal-body">
              {previewLoading ? (
                <p className="cat-loading">Loading preview…</p>
              ) : previewItems.length === 0 ? (
                <p className="cat-preview-empty">No images synced to the database for this bundle yet.</p>
              ) : (
                <ul className="cat-preview-grid">
                  {previewItems.slice(0, 24).map((item) => (
                    <li key={item.id} className="cat-preview-cell">
                      <img
                        src={`${API_BASE_URL}/${item.file_path}`}
                        alt={item.title || ''}
                        className="cat-preview-img"
                      />
                      {item.title ? (
                        <span className="cat-preview-cap">{item.title}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LibraryCatalog;
