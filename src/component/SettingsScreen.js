import React from 'react';
import { useNavigate } from 'react-router-dom';
import './SettingsScreen.css';

function SettingsScreen() {
  const navigate = useNavigate();
  return (
    <div className="mj-app-shell settings-mj">
      <header className="set-head">
        <span className="mj-header-spacer" aria-hidden="true" />
        <h1>Settings</h1>
        <span style={{ width: 42 }} />
      </header>
      <div className="mj-card set-card">
        <p className="mj-subtitle">Caretaker preferences (UI only for now).</p>
        <button type="button" className="mj-btn-primary" onClick={() => { localStorage.clear(); navigate('/login'); }}>
          Log out
        </button>
      </div>
    </div>
  );
}

export default SettingsScreen;
