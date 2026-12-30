import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './PatientsListScreen.css';
import { API_BASE_URL } from '../apiConfig';

function IconPlus(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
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

function IconBriefcase(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
      <path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16" />
    </svg>
  );
}

function IconImages(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}

function IconChevron(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function IconUsers(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </svg>
  );
}

function IconHash(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <line x1="4" y1="9" x2="20" y2="9" />
      <line x1="4" y1="15" x2="20" y2="15" />
      <line x1="10" y1="3" x2="8" y2="21" />
      <line x1="16" y1="3" x2="14" y2="21" />
    </svg>
  );
}

function IconKey(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="7.5" cy="15.5" r="3.5" />
      <path d="M10 13L21 2M18 5l2 2M15 8l2 2" />
    </svg>
  );
}

function IconCalendar(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function IconPin(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function IconDownload(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <path d="M7 10l5 5 5-5M12 15V3" />
    </svg>
  );
}

function IconShare(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function parseInterests(raw) {
  if (!raw) return [];
  try {
    const j = JSON.parse(raw);
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
}

function isDelegatedPatient(p) {
  return Boolean(p?.delegate_access ?? p?.delegateAccess ?? false);
}

function PatientsListScreen() {
  const navigate = useNavigate();
  const email = (localStorage.getItem('userEmail') || '').trim();
  const [patients, setPatients] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [shareNoticeId, setShareNoticeId] = useState(null);

  const reloadPatients = useCallback(async () => {
    if (!email) return;
    try {
      // Caretaker roster: apne + shared patients list yahan load hoti hai.
      const pr = await fetch(
        `${API_BASE_URL}/dashboard/patients?email=${encodeURIComponent(email)}`,
      );
      if (pr.ok) setPatients(await pr.json());
    } catch {
      /* noop */
    }
  }, [email]);

  useEffect(() => {
    if (!email || localStorage.getItem('userRole') !== 'caretaker') {
      navigate('/login', { replace: true });
      return;
    }
    reloadPatients();
  }, [email, navigate, reloadPatients]);

  const goAdd = () => navigate('/add-patient');

  // Patient QR image URL (server embedded token) — <img src> ya download ke liye GET.
  const qrUrl = (id) => `${API_BASE_URL}/patients/${id}/qr.png`;

  const downloadQr = async (p) => {
    try {
      // QR PNG file binary download karne ke liye (same URL as preview).
      const res = await fetch(qrUrl(p.id), { cache: 'no-store' });
      if (!res.ok) throw new Error('qr fetch failed');
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const safeName = (p.name || `patient-${p.id}`)
        .toString()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || `patient-${p.id}`;
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `${safeName}-qr.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    } catch {
      alert('Could not download QR code. Please try again.');
    }
  };

  const shareQr = async (p) => {
    const url = qrUrl(p.id);
    const shareData = {
      title: `${p.name || 'Patient'} - Memory Jogger login`,
      text: `This link opens the login QR picture for ${p.name || 'the patient'} — open it and upload the image on patient login, or print the picture to scan.`,
      url,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch { /* user cancelled */ }
    try {
      await navigator.clipboard.writeText(url);
      setShareNoticeId(p.id);
      setTimeout(() => {
        setShareNoticeId((cur) => (cur === p.id ? null : cur));
      }, 1800);
    } catch {
      alert(`Share link:\n${url}`);
    }
  };

  return (
    <div className="mj-app-shell patients-mj patients-pl">
      <header className="pl-shell-header">
        <div className="pl-shell-header-text">
          <h1 className="pl-title">Patients</h1>
          <p className="pl-subtitle">Manage profiles &amp; memories</p>
        </div>
        <div className="pl-shell-header-actions">
          <div className="pl-stat-chip" aria-live="polite">
            <IconUsers className="pl-stat-chip-ico" aria-hidden />
            <span className="pl-stat-chip-num">{patients.length}</span>
            <span className="pl-stat-chip-label">in roster</span>
          </div>
          <button type="button" className="pl-quick-add" onClick={goAdd}>
            <IconPlus className="pl-quick-add-ico" aria-hidden />
            <span className="pl-quick-add-text">Add</span>
          </button>
        </div>
      </header>

      <div className="pl-shell">
        <aside className="pl-aside" aria-label="Getting started">
          <div className="pl-spotlight">
            <div className="pl-spotlight-head">
              <span className="pl-spotlight-badge">Caretaker</span>
            </div>
            <div className="pl-spotlight-ico-wrap">
              <IconHeart className="pl-spotlight-ico" aria-hidden />
            </div>
            <p className="pl-spotlight-title">Patients &amp; memories</p>
            <p className="pl-spotlight-desc">
              Add profiles, upload personal memories, and share QR codes so patients can sign in on their own devices.
            </p>
            <button type="button" className="mj-btn-primary pl-aside-cta" onClick={goAdd}>
              <IconPlus className="pl-btn-ico" />
              New patient
            </button>
          </div>

          <ul className="pl-tips">
            <li>Each profile gets its own memory library and quiz pool.</li>
            <li>Use the hub to open photos, training, and quizzes in one place.</li>
            <li>
              <button type="button" className="pl-tip-link" onClick={() => navigate('/patient-sharing')}>
                Share access — add co-caretakers by email
              </button>
            </li>
          </ul>
        </aside>

        <main className="pl-main">
          {patients.length === 0 ? (
            <div className="pl-empty">
              <div className="pl-empty-inner">
                <div className="pl-empty-ico" aria-hidden>
                  <IconUsers className="pl-empty-ico-svg" />
                </div>
                <p className="pl-empty-title">No patients yet</p>
                <p className="pl-empty-text">
                  When you add someone, they will appear here as a row in your roster.
                </p>
                <button type="button" className="mj-btn-primary pl-gradient pl-empty-cta" onClick={goAdd}>
                  <IconPlus className="pl-btn-ico" />
                  Add your first patient
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="pl-main-head">
                <h2 className="pl-main-heading">Roster</h2>
                <span className="pl-main-meta">{patients.length} total</span>
              </div>
              <ul className="pl-roster" aria-label="Patient roster">
                {patients.map((p) => {
                  const tags = parseInterests(p.interests);
                  const expanded = openId === p.id;
                  return (
                    <li key={p.id} className="pl-roster-item">
                      <article className={`pl-row ${expanded ? 'pl-row--open' : ''}`}>
                        <div className="pl-row-top">
                          <button
                            type="button"
                            className="pl-row-toggle"
                            onClick={() => setOpenId(expanded ? null : p.id)}
                            aria-expanded={expanded}
                            aria-controls={`pl-panel-${p.id}`}
                            id={`pl-trigger-${p.id}`}
                          >
                            <div className="pl-av" aria-hidden>
                              {((p.name || '?')[0] || '?').toUpperCase()}
                            </div>
                            <div className="pl-meta">
                              <h3 className="pl-name">{p.name || 'Patient'}</h3>
                              <p className="pl-line">
                                {p.age || '—'}
                                <span className="pl-dot" aria-hidden> · </span>
                                {p.relation || '—'}
                                <span className="pl-meta-sep" aria-hidden> · </span>
                                <span className="pl-line-job">
                                  <IconBriefcase className="pl-job-ico" aria-hidden />
                                  {p.profession || '—'}
                                </span>
                              </p>
                              {tags.length > 0 && (
                                <div className="pl-tags">
                                  {tags.slice(0, 5).map((t) => (
                                    <span key={t} className="pl-tag">{t}</span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <span className={`pl-chev-wrap ${expanded ? 'pl-chev-wrap--open' : ''}`}>
                              <IconChevron className="pl-chev" />
                            </span>
                          </button>
                          <button
                            type="button"
                            className="pl-mem-chip"
                            onClick={() => navigate(`/patient/${p.id}/hub`)}
                          >
                            <IconImages className="pl-mem-chip-ico" aria-hidden />
                            <span>Memories</span>
                          </button>
                        </div>

                        {expanded && (
                          <div
                            className="pl-row-panel"
                            id={`pl-panel-${p.id}`}
                            role="region"
                            aria-labelledby={`pl-trigger-${p.id}`}
                          >
                            <section className="pl-section">
                              <p className="pl-section-label pl-section-label--violet">
                                <span className="pl-section-dot" aria-hidden />
                                Details
                              </p>
                              <div className="pl-detail-card">
                                <div className="pl-detail-row">
                                  <span className="pl-detail-ico-wrap pl-detail-ico-wrap--violet">
                                    <IconHash className="pl-detail-ico" />
                                  </span>
                                  <span className="pl-detail-label">Patient ID</span>
                                  <span className="pl-detail-value">
                                    {p.login_id || `PT-${p.id}`}
                                  </span>
                                </div>
                                <div className="pl-detail-row">
                                  <span className="pl-detail-ico-wrap pl-detail-ico-wrap--violet">
                                    <IconKey className="pl-detail-ico" />
                                  </span>
                                  <span className="pl-detail-label">Passcode</span>
                                  <span className="pl-detail-value pl-detail-value--mono">
                                    {p.passcode || '—'}
                                  </span>
                                </div>
                                <div className="pl-detail-row">
                                  <span className="pl-detail-ico-wrap pl-detail-ico-wrap--violet">
                                    <IconCalendar className="pl-detail-ico" />
                                  </span>
                                  <span className="pl-detail-label">Date of Birth</span>
                                  <span className="pl-detail-value">
                                    {p.dob || '—'}
                                  </span>
                                </div>
                                <div className="pl-detail-row pl-detail-row--last">
                                  <span className="pl-detail-ico-wrap pl-detail-ico-wrap--violet">
                                    <IconPin className="pl-detail-ico" />
                                  </span>
                                  <span className="pl-detail-label">Location</span>
                                  <span className="pl-detail-value">
                                    {p.location || '—'}
                                  </span>
                                </div>
                              </div>
                            </section>

                            <section className="pl-section">
                              <p className="pl-section-label pl-section-label--pink">
                                <span className="pl-section-dot" aria-hidden />
                                Interests
                              </p>
                              {tags.length > 0 ? (
                                <div className="pl-tags pl-tags--big">
                                  {tags.map((t) => (
                                    <span key={t} className="pl-tag pl-tag--big">{t}</span>
                                  ))}
                                </div>
                              ) : (
                                <p className="pl-section-empty">No interests added yet.</p>
                              )}
                            </section>

                            <section className="pl-section">
                              <p className="pl-section-label pl-section-label--teal">
                                <span className="pl-section-dot" aria-hidden />
                                Medical Info
                              </p>
                              <div className="pl-medical-card">
                                {p.medical_info && p.medical_info.trim()
                                  ? p.medical_info
                                  : 'No medical notes recorded.'}
                              </div>
                            </section>

                            <section className="pl-section">
                              <p className="pl-section-label pl-section-label--violet">
                                <span className="pl-section-dot" aria-hidden />
                                Sharing &amp; co-caretakers
                              </p>
                              {isDelegatedPatient(p) ? (
                                <p className="pl-share-note">
                                  This patient is shared with you by the primary caretaker. You cannot invite other
                                  co-caretakers for this profile.
                                </p>
                              ) : (
                                <>
                                  <p className="pl-share-note">
                                    Invite another caretaker so they see this patient on their own account. Manage all
                                    sharing from one place — add or remove emails there.
                                  </p>
                                  <button
                                    type="button"
                                    className="mj-btn-primary pl-share-open-btn"
                                    onClick={() => navigate('/patient-sharing')}
                                  >
                                    Open Share access
                                  </button>
                                </>
                              )}
                            </section>

                            <section className="pl-section">
                              <p className="pl-section-label pl-section-label--cyan">
                                <span className="pl-section-dot" aria-hidden />
                                Login QR code
                              </p>
                              <div className="pl-qr-card">
                                <div className="pl-qr-frame">
                                  <img
                                    src={qrUrl(p.id)}
                                    alt={`${p.name || 'Patient'} login QR code`}
                                    className="pl-qr-img"
                                    loading="lazy"
                                  />
                                </div>
                                <p className="pl-qr-desc">
                                  The server embeds a <strong>private code</strong> inside this picture — not a website URL.
                                  Patient should scan this <strong>image</strong> (camera) or use <strong>Upload an image</strong> on patient login.
                                  Do not generate a separate QR that only links to this page; that will not log in.
                                </p>
                              </div>
                              <div className="pl-qr-actions">
                                <button
                                  type="button"
                                  className="pl-qr-btn pl-qr-btn--outline"
                                  onClick={() => downloadQr(p)}
                                >
                                  <IconDownload className="pl-qr-btn-ico" />
                                  Download
                                </button>
                                <button
                                  type="button"
                                  className="pl-qr-btn pl-qr-btn--primary"
                                  onClick={() => shareQr(p)}
                                >
                                  <IconShare className="pl-qr-btn-ico" />
                                  Copy image link
                                </button>
                              </div>
                              {shareNoticeId === p.id && (
                                <p className="pl-qr-notice" role="status">
                                  Link copied to clipboard
                                </p>
                              )}
                            </section>

                            <div className="pl-actions">
                              <button type="button" className="pl-mini pl-mini--violet" onClick={() => navigate('/library-catalog')}>
                                Library
                              </button>
                              <button type="button" className="pl-mini pl-mini--teal" onClick={() => navigate(`/patient/${p.id}/quiz-pool`)}>
                                Quiz pool
                              </button>
                              <button type="button" className="pl-mini pl-mini--slate" onClick={() => navigate(`/patient/${p.id}/hub`)}>
                                Open hub
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default PatientsListScreen;
