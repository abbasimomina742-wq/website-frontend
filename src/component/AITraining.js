import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './AITraining.css';
import { API_BASE_URL } from '../apiConfig';

function AITraining() {
  const [personName, setPersonName] = useState('');
  const [relation, setRelation] = useState('');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleFileChange = (e) => {
    setImages([...e.target.files]);
  };

 const handleSubmit = async (e) => {
    e.preventDefault();
    if (images.length === 0) {
      alert("Kam se kam ek photo select karein!");
      return;
    }
    
    setLoading(true);

    const formData = new FormData();
    // Backend ke names se match karna zaroori hai:
    formData.append('name', personName); // 'person_name' ki jagah 'name'
    formData.append('relationship', relation); // 'relation' ki jagah 'relationship'
    
    // Multiple images
    for (let i = 0; i < images.length; i++) {
      formData.append('files', images[i]);
    }

    try {
      // Face / person model training (legacy AI route) — photos se embeddings save hoti hain backend par.
      const response = await fetch(`${API_BASE_URL}/ai/train`, {
        method: 'POST',
        // Note: FormData bhejte waqt headers khud set ho jate hain, 
        // manually 'Content-Type' likhne ki zaroorat nahi hoti.
        body: formData,
      });

      const result = await response.json();

      if (response.ok) {
        alert("AI Training Successful: " + result.message);
        navigate('/home');
      } else {
        console.error("Backend Error:", result);
        alert("Training failed: " + (result.detail || "Unknown error"));
      }
    } catch (error) {
      console.error("Network Error:", error);
      alert("Server se connection nahi ho saka.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ai-training-page">
      <div className="sidebar-simple">
        <h2>MindCare AI</h2>
        <button onClick={() => navigate('/home')}>Dashboard</button>
      </div>

      <div className="training-content">
        <h1>AI Memory <span>Training</span></h1>
        <p>Yahan un logon ki photos upload karein jinhein Patient ne pehchanna hai.</p>

        <form className="training-form" onSubmit={handleSubmit}>
          <label>Person Name</label>
          <input 
            type="text" 
            placeholder="e.g. Sherry / Ahmed" 
            value={personName}
            onChange={(e) => setPersonName(e.target.value)}
            required 
          />

          <label>Relation with Patient</label>
          <input 
            type="text" 
            placeholder="e.g. Son / Grandson" 
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            required 
          />

          <label>Upload Photos (Kam az kam 5-10)</label>
          <div className="upload-zone">
            <input type="file" multiple onChange={handleFileChange} accept="image/*" required />
            <p>{images.length} files selected</p>
          </div>

          <button type="submit" className="train-btn" disabled={loading}>
            {loading ? "Training in Progress..." : "Start AI Training"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AITraining;