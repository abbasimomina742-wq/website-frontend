import React, { useState } from 'react';
import './TestMemory.css';
import { API_BASE_URL } from '../apiConfig';

function VideoMemory() {
    const [video, setVideo] = useState(null);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleVideoUpload = async () => {
        if (!video) return alert("Pehle video select karein!");
        setLoading(true);
        setResult(null); // Purana result clear karein

        const formData = new FormData();
        formData.append("file", video);

        try {
            // Video clip par recognition test — ai router experimental endpoint.
            const response = await fetch(`${API_BASE_URL}/ai/test-video`, {
                method: 'POST',
                body: formData,
            });
            const data = await response.json();
            setResult(data);
        } catch (error) {
            console.error("Error:", error);
            alert("Video processing failed! Check server connection.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="test-container">
            <h2>Video Recognition</h2>
            <p>Upload a video to see who is inside.</p>

            <div className="upload-box">
                {/* Video preview dikhane ke liye agar aap chahen */}
                <input type="file" accept="video/*" onChange={(e) => setVideo(e.target.files[0])} />
                {video && <p style={{fontSize: '12px', color: '#666'}}>Selected: {video.name}</p>}
            </div>

            <button className="identify-btn" onClick={handleVideoUpload} disabled={loading}>
                {loading ? "AI Analyzing Video... Please wait" : "Analyze Video"}
            </button>

            {/* Result Display Section */}
            {result && (
                <div className="result-card">
                    <h3>
                        Summary: {result.summary && result.summary.length > 0 
                            ? result.summary.join(", ") 
                            : "No one recognized"}
                    </h3>
                    
                    <div style={{ textAlign: 'left', marginTop: '15px' }}>
                        {/* Safe mapping: check if details exist */}
                        {result.details && result.details.length > 0 ? (
                            result.details.map((item, index) => (
                                <div key={index} className="success-result" style={{ marginBottom: '8px', borderLeft: '4px solid #4CAF50', paddingLeft: '10px' }}>
                                    🕒 <strong>{item.time}</strong>: {item.name} <span style={{color: '#888', fontSize: '12px'}}>({item.confidence}%)</span>
                                </div>
                            ))
                        ) : (
                            <p style={{textAlign: 'center', color: '#999'}}>No specific timestamps found.</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default VideoMemory;