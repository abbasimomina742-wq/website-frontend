import React from 'react';
import './StartedScreen.css';
import { useNavigate } from 'react-router-dom';

function StartedScreen() {
  const navigate = useNavigate();

  return (
    <div className="mj-app-shell home-screen started-mj">
      <div className="started-mj-bg" aria-hidden>
        <span className="started-orb started-orb-a" />
        <span className="started-orb started-orb-b" />
        <span className="started-orb started-orb-c" />
      </div>

      <div className="started-mj-inner">
        <div className="started-mj-copy">
          <div className="started-brand" aria-hidden>
            <svg className="started-brand-icon" viewBox="0 0 64 64" role="img" aria-label="">
              <defs>
                <linearGradient id="started-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#7c3aed" />
                  <stop offset="50%" stopColor="#4f46e5" />
                  <stop offset="100%" stopColor="#0891b2" />
                </linearGradient>
              </defs>
              <path
                fill="url(#started-grad)"
                d="M32 8c-4 8-12 10-16 18-2 4-2 9 0 14 2 6 8 10 14 12 2-1 4-2 6-4 5 4 11 6 18 6 2-8-2-16-8-20 2-6 2-13-2-18C56 12 44 8 32 8zm-6 20a4 4 0 110 8 4 4 0 010-8zm12 0a4 4 0 110 8 4 4 0 010-8zm-6 12c4 0 8 2 10 6-3 4-8 6-14 6-4 0-8-1-11-3 1-5 5-9 15-9z"
              />
            </svg>
          </div>

          <p className="started-eyebrow">AI Memory Assistant</p>
          <div className="app-title">
            <h1>
              <span className="app-title-line">AI Memory</span>
              <span className="app-title-line app-title-accent">Jogger</span>
            </h1>
          </div>

          <div className="subtitle-section">
            <p className="started-tagline">Your mental wellness companion</p>
            <p className="subtitle-lead">
              Support recall, comfort, and routine — with gentle training and shared memories.
            </p>
            <ul className="started-pill-row">
              <li>Caregiver tools</li>
              <li>Patient-friendly</li>
              <li>Privacy-minded</li>
            </ul>
          </div>
        </div>

        <div className="started-mj-actions">
          <div className="button-container">
            <button type="button" className="get-started-button" onClick={() => navigate('/login')}>
              Get started
            </button>
            <button
              type="button"
              className="started-secondary-btn"
              onClick={() => navigate('/login')}
            >
              I already have an account
            </button>
          </div>

          <button
            type="button"
            className="started-grow-library"
            onClick={() => navigate('/contribute')}
          >
            Help grow the memory library <span aria-hidden>→</span>
          </button>

          <div className="disclaimer">
            <p>
              Supportive conversations and wellness resources — not emergency care. If someone is in crisis, contact
              local emergency services right away.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default StartedScreen;
