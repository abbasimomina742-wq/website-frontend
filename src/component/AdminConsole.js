import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import './AdminConsole.css';
import { API_BASE_URL } from '../apiConfig';

function IconLogout(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}

function IconRefresh(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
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

function IconWallet(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 12V7H5a2 2 0 010-4h14v4" />
      <path d="M3 5v14a2 2 0 002 2h16v-5" />
      <path d="M18 12a2 2 0 100 4 2 2 0 000-4z" />
    </svg>
  );
}

function IconHourglass(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 00-.586-1.414L12 11l-4.414 4.414A2 2 0 007 16.828V22M7 2v4.172a2 2 0 00.586 1.414L12 12l4.414-4.414A2 2 0 0017 6.172V2" />
    </svg>
  );
}

function IconMail(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <path d="M22 6l-10 7L2 6" />
    </svg>
  );
}

function IconClipboard(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M12 11v6M9 14h6" />
    </svg>
  );
}

function IconBell(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" />
    </svg>
  );
}

function IconChart(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M18 20V10M12 20V4M6 20v-6" />
    </svg>
  );
}

function IconTrendUp(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M23 6l-9.5 9.5-5-5L1 18" />
      <path d="M17 6h6v6" />
    </svg>
  );
}

function AdminConsole() {
  const navigate = useNavigate();
  const [notifTab, setNotifTab] = useState('unread');
  const [wallet, setWallet] = useState(null);
  const [pending, setPending] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [allNotifications, setAllNotifications] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyNotifId, setBusyNotifId] = useState(null);

  const hdr = useCallback(() => {
    const token = (
      localStorage.getItem('adminToken') ||
      sessionStorage.getItem('adminToken') ||
      ''
    ).trim();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const refresh = useCallback(async () => {
    setError('');
    const token = hdr().Authorization;
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }
    setRefreshing(true);
    try {
      // Admin dashboard: wallet balance, pending library purchases, notifications, ledger — sab parallel load.
      const [w, p, nAll, l] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/wallet`, { headers: hdr() }),
        fetch(`${API_BASE_URL}/admin/purchases/pending`, { headers: hdr() }),
        fetch(`${API_BASE_URL}/admin/notifications?unread_only=false`, { headers: hdr() }),
        fetch(`${API_BASE_URL}/admin/wallet/ledger?limit=50`, { headers: hdr() }),
      ]);
      if (w.ok) setWallet(await w.json());
      else setError((await w.json().catch(() => ({}))).detail || 'Wallet error');
      if (p.ok) setPending(await p.json());
      if (nAll.ok) setAllNotifications(await nAll.json());
      if (l.ok) setLedger(await l.json());
      else setLedger([]);
    } catch {
      setError('Network error');
    } finally {
      setRefreshing(false);
    }
  }, [navigate, hdr]);

  useEffect(() => {
    if (localStorage.getItem('userRole') !== 'admin') {
      navigate('/login', { replace: true });
      return;
    }
    refresh();
  }, [navigate, refresh]);

  const notifications = notifTab === 'unread'
    ? allNotifications.filter((n) => !n.read_at)
    : allNotifications;

  const unreadCount = allNotifications.filter((n) => !n.read_at).length;

  const approve = async (id) => {
    setBusyId(id);
    try {
      // Caretaker ki pending bundle unlock request approve karna (wallet/catalog flow).
      const res = await fetch(`${API_BASE_URL}/admin/purchases/${id}/approve`, {
        method: 'POST',
        headers: hdr(),
      });
      if (res.ok) await refresh();
      else setError((await res.json().catch(() => ({}))).detail);
    } finally {
      setBusyId(null);
    }
  };

  const markNotificationRead = async (id) => {
    setBusyNotifId(id);
    try {
      // Notification ko read mark karna (admin inbox).
      const res = await fetch(`${API_BASE_URL}/admin/notifications/${id}/read`, {
        method: 'POST',
        headers: hdr(),
      });
      if (res.ok) await refresh();
      else setError((await res.json().catch(() => ({}))).detail);
    } finally {
      setBusyNotifId(null);
    }
  };

  const logout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminApiKey');
    localStorage.removeItem('userRole');
    sessionStorage.removeItem('adminToken');
    sessionStorage.removeItem('adminApiKey');
    navigate('/login');
  };

  const usdBal = wallet?.balances?.find((b) => b.currency === 'USD');
  const totalUsd = usdBal ? (usdBal.balance_cents / 100).toFixed(2) : '0.00';

  const displayName = localStorage.getItem('userName') || 'Administrator';

  const formatDt = (iso) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return '';
    }
  };

  return (
    <div className="mj-app-shell admin-mj adm-web">
      <div className="adm-bg-orbs" aria-hidden>
        <span className="adm-orb adm-orb--1" />
        <span className="adm-orb adm-orb--2" />
        <span className="adm-orb adm-orb--3" />
      </div>

      <div className="adm-inner">
        <header className="adm-topbar">
          <button type="button" className="adm-icon-btn" onClick={logout} aria-label="Log out">
            <IconLogout className="adm-icon-btn-ico" />
          </button>
          <div className="adm-brand">
            <h1 className="adm-brand-title">Memory Jogger</h1>
            <p className="adm-brand-sub">Admin console</p>
          </div>
          <button
            type="button"
            className={`adm-icon-btn ${refreshing ? 'adm-icon-btn--spin' : ''}`}
            onClick={() => refresh()}
            aria-label="Refresh data"
            disabled={refreshing}
          >
            <IconRefresh className="adm-icon-btn-ico" />
          </button>
        </header>

        <p className="adm-date">
          {new Date().toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </p>

        <section className="adm-control-card">
          <span className="adm-badge-full">✦ Full admin</span>
          <div className="adm-control-row">
            <div className="adm-shield" aria-hidden>
              <IconShield className="adm-shield-ico" />
            </div>
            <div className="adm-control-text">
              <span className="adm-role-label">Administrator</span>
              <strong className="adm-control-heading">Control center</strong>
              <span className="adm-email">{displayName}</span>
            </div>
          </div>
        </section>

        <div className="adm-glance">
          <article className="adm-glance-card adm-glance-card--purple">
            <span className="adm-glance-ico-wrap adm-glance-ico--purple">
              <IconWallet className="adm-glance-ico" />
            </span>
            <span className="adm-glance-label">Platform total</span>
            <strong className="adm-glance-value">{totalUsd} USD</strong>
          </article>
          <article className="adm-glance-card adm-glance-card--amber">
            <span className="adm-glance-ico-wrap adm-glance-ico--amber">
              <IconHourglass className="adm-glance-ico" />
            </span>
            <span className="adm-glance-label">Queue</span>
            <strong className="adm-glance-value">{pending.length}</strong>
          </article>
          <article className="adm-glance-card adm-glance-card--teal">
            <span className="adm-glance-ico-wrap adm-glance-ico--teal">
              <IconMail className="adm-glance-ico" />
            </span>
            <span className="adm-glance-label">Inbox</span>
            <strong className="adm-glance-value">{unreadCount}</strong>
          </article>
        </div>

        {error ? (
          <div className="adm-err" role="alert">
            {error}
          </div>
        ) : null}

        <div className="adm-dashboard-grid">
          <div className="adm-panel-stack adm-panel-stack--ops">
            <section className="adm-panel">
              <div className="adm-panel-head adm-panel-head--queue">
                <span className="adm-panel-ico-box">
                  <IconClipboard className="adm-panel-ico" />
                </span>
                <div className="adm-panel-titles">
                  <h2 className="adm-panel-title">Approval queue</h2>
                  <p className="adm-panel-sub">Paid bundles awaiting unlock</p>
                </div>
              </div>
              <div className="adm-panel-body adm-panel-body--queue">
                {pending.length === 0 ? (
                  <div className="adm-empty">
                    <div className="adm-empty-ico" aria-hidden>🏅</div>
                    <strong className="adm-empty-title">Queue is pristine</strong>
                    <p className="adm-empty-text">
                      Every purchase has been reviewed. New items land here automatically.
                    </p>
                  </div>
                ) : (
                  <ul className="adm-queue-list">
                    {pending.map((r) => (
                      <li key={r.id} className="adm-queue-item">
                        <div className="adm-queue-main">
                          <strong className="adm-queue-topic">
                            {r.library_topic}/{r.library_collection_slug}
                          </strong>
                          <span className="adm-queue-meta">
                            {r.patient_name || `Patient #${r.patient_id}`} · {r.caretaker_email}
                          </span>
                          {r.price_cents != null ? (
                            <span className="adm-queue-price">
                              {(r.price_cents / 100).toFixed(2)} {r.currency || 'USD'}
                            </span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          className="adm-btn-approve"
                          disabled={busyId === r.id}
                          onClick={() => approve(r.id)}
                        >
                          {busyId === r.id ? '…' : 'Approve'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <section className="adm-panel">
              <div className="adm-panel-head adm-panel-head--notif">
                <span className="adm-panel-ico-box">
                  <IconBell className="adm-panel-ico" />
                </span>
                <div className="adm-panel-titles">
                  <h2 className="adm-panel-title">Notifications</h2>
                  <p className="adm-panel-sub">Unread operational alerts</p>
                </div>
              </div>
              <div className="adm-panel-body adm-panel-body--notif">
                <div className="adm-notif-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={notifTab === 'unread'}
                    className={`adm-notif-tab ${notifTab === 'unread' ? 'adm-notif-tab--on' : ''}`}
                    onClick={() => setNotifTab('unread')}
                  >
                    Unread
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={notifTab === 'all'}
                    className={`adm-notif-tab ${notifTab === 'all' ? 'adm-notif-tab--on' : ''}`}
                    onClick={() => setNotifTab('all')}
                  >
                    All
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <div className="adm-empty adm-empty--compact">
                    <div className="adm-empty-ico" aria-hidden>🔕</div>
                    <strong className="adm-empty-title">
                      {notifTab === 'unread' ? 'Nothing unread' : 'No notifications'}
                    </strong>
                    <p className="adm-empty-text">
                      {notifTab === 'unread'
                        ? 'Payment and approval alerts will surface here. Switch to All to see history.'
                        : 'No notification history yet.'}
                    </p>
                  </div>
                ) : (
                  <ul className="adm-notif-list">
                    {notifications.map((n) => (
                      <li key={n.id} className={`adm-notif-row ${n.read_at ? 'adm-notif-row--read' : ''}`}>
                        <div className="adm-notif-body">
                          <p className="adm-notif-msg">{n.message}</p>
                          <span className="adm-notif-time">{formatDt(n.created_at)}</span>
                        </div>
                        {!n.read_at ? (
                          <button
                            type="button"
                            className="adm-notif-read"
                            disabled={busyNotifId === n.id}
                            onClick={() => markNotificationRead(n.id)}
                          >
                            {busyNotifId === n.id ? '…' : 'Mark read'}
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>

          <div className="adm-panel-stack adm-panel-stack--fin">
            <section className="adm-panel">
              <div className="adm-panel-head adm-panel-head--treas">
                <span className="adm-panel-ico-box">
                  <IconWallet className="adm-panel-ico" />
                </span>
                <div className="adm-panel-titles">
                  <h2 className="adm-panel-title">Treasury</h2>
                  <p className="adm-panel-sub">Balances by currency</p>
                </div>
                <span className="adm-count-badge" aria-label={`${wallet?.balances?.length || 0} currencies`}>
                  {wallet?.balances?.length || 0}
                </span>
              </div>
              <div className="adm-panel-body adm-panel-body--treas">
                <div className="adm-treas-main">
                  <span className="adm-treas-caps">Combined platform balance</span>
                  <strong className="adm-treas-big">{totalUsd} USD</strong>
                </div>
                <div className="adm-treas-line" aria-hidden />
                <div className="adm-treas-rows">
                  {(wallet?.balances || []).length === 0 ? (
                    <p className="adm-treas-empty">No ledger credits yet — balances appear after bundle purchases.</p>
                  ) : (
                    (wallet?.balances || []).map((b) => (
                      <div key={b.currency} className="adm-cur-row">
                        <span>{b.currency}</span>
                        <strong>
                          {(b.balance_cents / 100).toFixed(2)} {b.currency}
                        </strong>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            <section className="adm-panel">
              <div className="adm-panel-head adm-panel-head--ledger">
                <span className="adm-panel-ico-box">
                  <IconChart className="adm-panel-ico" />
                </span>
                <div className="adm-panel-titles">
                  <h2 className="adm-panel-title">Ledger</h2>
                  <p className="adm-panel-sub">Latest platform credits</p>
                </div>
                <span className="adm-count-badge">{ledger.length}</span>
              </div>
              <div className="adm-panel-body adm-panel-body--ledger">
                {ledger.length === 0 ? (
                  <div className="adm-empty adm-empty--compact">
                    <strong className="adm-empty-title">No entries yet</strong>
                    <p className="adm-empty-text">
                      Credits appear when caretakers purchase paid bundles (pending your approval).
                    </p>
                  </div>
                ) : (
                  <ul className="adm-ledger-list">
                    {ledger.map((row) => (
                      <li key={row.id} className="adm-ledger-item">
                        <span className="adm-ledger-ico-wrap">
                          <IconTrendUp className="adm-ledger-trend" />
                        </span>
                        <div className="adm-ledger-main">
                          <strong className="adm-ledger-amt">
                            +{(row.amount_cents / 100).toFixed(2)} {row.currency || 'USD'}
                          </strong>
                          <p className="adm-ledger-desc">{row.description || 'Ledger credit'}</p>
                          <span className="adm-ledger-time">{formatDt(row.created_at)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminConsole;
