import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './PatientLibraryScreen.css';
import { API_BASE_URL } from '../apiConfig';

function PatientLibraryScreen() {
  const navigate = useNavigate();
  const patientId = (localStorage.getItem('patientId') || '').trim();
  const qr = (localStorage.getItem('patientQrToken') || '').trim();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!patientId) {
      navigate('/');
      return;
    }
    const q = new URLSearchParams();
    if (qr) q.set('qr_token', qr);
    (async () => {
      try {
        // Patient "Memory library" read-only gallery — training-compatible images QR se.
        const res = await fetch(
          `${API_BASE_URL}/memory/patient-training-gallery/${patientId}?${q}`
        );
        if (res.ok) setItems(await res.json());
      } catch { /* noop */ }
    })();
  }, [patientId, qr, navigate]);

  return (
    <div className="mj-app-shell plib-mj">
      <header className="plib-head">
        <span className="mj-header-spacer" aria-hidden="true" />
        <h1>Memory library</h1>
        <span style={{ width: 42 }} />
      </header>
      <div className="plib-grid">
        {items.map((m) => (
          <div key={m.id} className="plib-item mj-card">
            {m.file_path ? (
              <>
                {/* Thumbnail GET: API_BASE_URL + stored relative file_path */}
                <img src={`${API_BASE_URL}/${m.file_path}`} alt="" />
              </>
            ) : (
              <div className="ph">📷</div>
            )}
            <span>{m.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default PatientLibraryScreen;
