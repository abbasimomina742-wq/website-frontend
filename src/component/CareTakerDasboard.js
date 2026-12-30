import React, { useEffect, useState } from 'react';
import './Dashboard.css';
import { API_BASE_URL } from '../apiConfig';

const CaretakerDashboard = () => {
    const [stats, setStats] = useState({ memories: 0, patients: 0 });
    const [activeTab, setActiveTab] = useState('stats'); // Tabs handle karne ke liye

    useEffect(() => {
        // Purane caretaker dashboard widget: aggregated AI training stats counts.
        fetch(`${API_BASE_URL}/ai/stats`)
            .then(res => res.json())
            .then(data => setStats(data))
            .catch(err => console.log("Stats fetch error"));
    }, []);

    return (
        <div className="dashboard-wrapper">
            <header className="dashboard-header">
                <h1>Caretaker Control Panel</h1>
                <p>Monitor and manage patient cognitive training</p>
            </header>

            {/* Statistics Cards */}
            <div className="stats-container">
                <div className="stat-card purple">
                    <h3>{stats.patients}</h3>
                    <p>Total Patients</p>
                </div>
                <div className="stat-card blue">
                    <h3>{stats.memories}</h3>
                    <p>Memories in Library</p>
                </div>
                <div className="stat-card green">
                    <h3>85%</h3>
                    <p>Avg. Success Rate</p>
                </div>
            </div>

            <hr className="divider" />

            {/* --- NAYA SECTION: MEMORY MANAGEMENT --- */}
            <section className="memory-mgmt-section">
                <h2>Memory library</h2>
                <p className="upload-hint">
                    Use <strong>Cognitive Library</strong> from the main app to upload generic or personal memories, or open <strong>Library store</strong> to unlock bundles.
                </p>
            </section>

            {/* Quick Actions Footer */}
            <div className="quick-actions">
                <button className="primary-btn" onClick={() => window.location.href='/signup'}>
                    ➕ Register New Patient
                </button>
                <button type="button" className="secondary-btn" onClick={() => { window.location.href = '/contribute'; }}>
                    📷 Grow shared library (contribute)
                </button>
                <button type="button" className="secondary-btn" onClick={() => { window.location.href = '/library-catalog'; }}>
                    📚 Library store
                </button>
            </div>
        </div>
    );
};

export default CaretakerDashboard;