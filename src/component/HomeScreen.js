import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './HomeScreen.css';
import { API_BASE_URL } from '../apiConfig';

function IconUsers(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </svg>
  );
}

function IconBrain(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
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

function IconPulse(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}

function IconSettings(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
    </svg>
  );
}

function IconUserPlus(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M19 8v6M22 11h-6" />
    </svg>
  );
}

function IconBook(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
    </svg>
  );
}

function IconSharePatients(props) {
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

function IconChevron(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

function IconShield(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function IconFlagHeart(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <line x1="5" x2="5" y1="21" y2="4" />
      <polyline fill="none" points="5 5 21 12 5 17" />
    </svg>
  );
}

function IconSignOut(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}

function greetingLine() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function HomeScreen() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const role = localStorage.getItem('userRole');
    const email = (localStorage.getItem('userEmail') || '').trim();
    if (role !== 'caretaker' || !email) {
      navigate('/login', { replace: true });
      return;
    }
    (async () => {
      try {
        // Caretaker home: stats, profile, recent sessions — ek hi call me poore overview ke liye.
        const res = await fetch(
          `${API_BASE_URL}/dashboard/overview?email=${encodeURIComponent(email)}`
        );
        if (res.ok) setOverview(await res.json());
        else {
          const j = await res.json().catch(() => ({}));
          setErr(j.detail || 'Could not load dashboard');
        }
      } catch {
        setErr('Offline');
      }
    })();
  }, [navigate]);

  const stats = overview?.stats;
  const profile = overview?.profile;
  const sessions = overview?.recentSessions || [];
  const email = (localStorage.getItem('userEmail') || '').trim();
  const displayName = localStorage.getItem('userName') || profile?.userName || 'Caretaker';
  const displayEmail = email.length > 28 ? `${email.slice(0, 26)}…` : email;

  const logout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const quickActions = [
    {
      id: 'patients',
      title: 'Patients',
      desc: 'Profiles, memories & activity',
      icon: IconUsers,
      tone: 'indigo',
      onClick: () => navigate('/patients'),
    },
    {
      id: 'sharing',
      title: 'Share access',
      desc: 'Add co-caretakers by email',
      icon: IconSharePatients,
      tone: 'teal',
      onClick: () => navigate('/patient-sharing'),
    },
    {
      id: 'add',
      title: 'Add patient',
      desc: 'New profile & QR setup',
      icon: IconUserPlus,
      tone: 'violet',
      onClick: () => navigate('/add-patient'),
    },
    {
      id: 'library',
      title: 'Library catalog',
      desc: 'Browse & unlock bundles',
      icon: IconBook,
      tone: 'cyan',
      onClick: () => navigate('/library-catalog'),
    },
    {
      id: 'comfort',
      title: 'Comfort & safety flags',
      desc: 'Review patient distress flags',
      icon: IconFlagHeart,
      tone: 'rose',
      onClick: () => navigate('/comfort-safety-flags'),
    },
    {
      id: 'settings',
      title: 'Settings',
      desc: 'Account & preferences',
      icon: IconSettings,
      tone: 'slate',
      onClick: () => navigate('/settings'),
    },
  ];

  const metrics = [
    {
      key: 'patients',
      label: 'Patients',
      value: stats?.totalPatients ?? '—',
      sub: 'in your care',
      icon: IconUsers,
      tone: 'indigo',
    },
    {
      key: 'memories',
      label: 'Memories',
      value: stats?.totalMemories ?? '—',
      sub: 'stored total',
      icon: IconBrain,
      tone: 'emerald',
    },
    {
      key: 'week',
      label: 'This week',
      value: stats?.sessionsThisWeek ?? '—',
      sub: 'sessions',
      icon: IconCalendar,
      tone: 'amber',
    },
    {
      key: 'today',
      label: 'Active today',
      value: stats?.activeToday ?? '—',
      sub: 'engagements',
      icon: IconPulse,
      tone: 'rose',
    },
  ];

  return (
    <div className="mj-app-shell home-mj home-dash">
      <header className="home-dash-top">
        <span className="mj-header-spacer" aria-hidden="true" />
        <div className="home-dash-brand">
          <span className="home-dash-brand-mark" aria-hidden>
            <IconShield className="home-dash-brand-ico" />
          </span>
          <div>
            <h1 className="home-dash-brand-title">Memory Jogger</h1>
            <p className="home-dash-brand-sub">Caretaker workspace</p>
          </div>
        </div>
        <button
          type="button"
          className="home-dash-signout mj-icon-btn"
          onClick={logout}
          title="Sign out"
          aria-label="Sign out"
        >
          <IconSignOut className="home-dash-signout-ico" />
        </button>
      </header>

      {err && (
        <div className="home-dash-alert" role="status">
          <span className="home-dash-alert-dot" aria-hidden />
          {err}
        </div>
      )}

      <section className="home-dash-hero" aria-labelledby="home-dash-welcome-title">
        <div className="home-dash-hero-noise" aria-hidden />
        <div className="home-dash-hero-grid">
          <div className="home-dash-hero-inner">
            <p className="home-dash-hello">{greetingLine()}</p>
            <h2 id="home-dash-welcome-title" className="home-dash-name">
              {displayName}
            </h2>
            <p className="home-dash-email">{displayEmail}</p>
            <span className="home-dash-role-pill">
              <IconShield className="home-dash-role-ico" />
              Caretaker
            </span>
          </div>
        </div>
      </section>

      <div className="home-dash-body">
        <div className="home-dash-metrics" role="list">
          {metrics.map((m) => {
            const Ico = m.icon;
            return (
              <article key={m.key} className={`home-metric home-metric--${m.tone}`} role="listitem">
                <div className={`home-metric-icon-wrap home-metric-icon-wrap--${m.tone}`}>
                  <Ico className="home-metric-icon" />
                </div>
                <div className="home-metric-copy">
                  <p className="home-metric-label">{m.label}</p>
                  <p className="home-metric-value">{m.value}</p>
                  <p className="home-metric-sub">{m.sub}</p>
                </div>
              </article>
            );
          })}
        </div>

        <div className="home-dash-columns">
          <div className="home-dash-main home-dash-panel">
            <div className="home-dash-section-head">
              <h3 className="home-dash-section-title">Shortcuts</h3>
              <p className="home-dash-section-desc">Jump to your most-used tools</p>
            </div>

            <div className="home-dash-actions">
              {quickActions.map((a) => {
                const Ico = a.icon;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={`home-action home-action--${a.tone}`}
                    onClick={a.onClick}
                  >
                    <span className={`home-action-icon-wrap home-action-icon-wrap--${a.tone}`}>
                      <Ico className="home-action-icon" />
                    </span>
                    <span className="home-action-text">
                      <span className="home-action-title">{a.title}</span>
                      <span className="home-action-desc">{a.desc}</span>
                    </span>
                    <IconChevron className="home-action-chevron" />
                  </button>
                );
              })}
            </div>
          </div>

          <section
            id="recent-sessions"
            className="home-dash-recent"
            aria-label="Recent sessions"
          >
            <div className="home-dash-recent-head">
              <div>
                <h3 className="home-dash-recent-title">Recent sessions</h3>
                <p className="home-dash-recent-sub">Latest patient activity</p>
              </div>
              <button
                type="button"
                className="home-dash-recent-link"
                onClick={() => navigate('/patients')}
              >
                All patients
              </button>
            </div>

            {sessions.length === 0 ? (
              <div className="home-dash-empty">
                <div className="home-dash-empty-icon" aria-hidden>
                  <IconCalendar className="home-dash-empty-ico" />
                </div>
                <p className="home-dash-empty-title">No sessions yet</p>
                <p className="home-dash-empty-text">When patients train or take quizzes, summaries will show up here.</p>
              </div>
            ) : (
              <ul className="home-dash-session-list">
                {sessions.map((s) => {
                  const initial = (s.patientName || '?').trim().charAt(0).toUpperCase() || '?';
                  return (
                    <li key={s.id} className="home-session-row">
                      <span className="home-session-avatar" aria-hidden>{initial}</span>
                      <div className="home-session-body">
                        <span className="home-session-name">{s.patientName}</span>
                        <span className="home-session-meta">
                          {s.mode}
                          {s.minutes ? ` · ${s.minutes} min` : ''}
                        </span>
                      </div>
                      <span className="home-session-pill">{s.mode || 'Session'}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default HomeScreen;
