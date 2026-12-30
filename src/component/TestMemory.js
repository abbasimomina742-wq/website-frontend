import React, { useState } from 'react';
import './TestMemory.css';
import { API_BASE_URL } from '../apiConfig';

function TestMemory() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
      setResults([]); 
    }
  };

  const handleIdentify = async () => {
    if (!selectedFile) {
      alert("Pehle photo select karein!");
      return;
    }
    
    setLoading(true);
    setResults([]); // Clear previous results
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      // Dev/test: uploaded image par face identify — training model ke against match.
      const response = await fetch(`${API_BASE_URL}/ai/test`, {
        method: 'POST',
        body: formData,
      });
      
      const data = await response.json();
      
      // Check for errors
      if (data.error) {
        alert(data.error);
        setResults([]);
        return;
      }
      
      // Backend se "people" ki list aayegi jo pehle se sorted hogi (left to right)
      if (data.people && Array.isArray(data.people)) {
        setResults(data.people);
      } else {
        alert("Koi chehra detect nahi hua. Clear photo upload karein.");
        setResults([]);
      }
    } catch (error) {
      console.error("Error:", error);
      alert("Server se connection nahi ho saka. Backend check karein.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="test-memory-container">
      <div className="identify-box">
        <h2>Group Photo Pehchaniye 👥</h2>
        <p>Photo upload karein, hum left se right tak sab ko pehchanenge.</p>

        <div className="upload-section">
          <h3>Group Photo Select Karein</h3>
          <div className="upload-wrapper">
            <input type="file" id="file-upload" onChange={handleFileChange} accept="image/*" hidden />
            <label htmlFor="file-upload" className="custom-file-upload">
              {preview ? "Photo Tabdeel Karein" : "Click here to upload photo"}
            </label>
          </div>
        </div>

        {preview && (
          <div className="image-preview-container">
            <img src={preview} alt="Preview" className="test-img-preview" />
          </div>
        )}

        <button className="identify-btn" onClick={handleIdentify} disabled={loading || !selectedFile}>
          {loading ? "Tafteesh jari hai..." : "Sab ko Pehchaniye"}
        </button>

        {/* Error Display */}
        {results.length === 0 && !loading && selectedFile && (
          <div className="error-message">
            Koi chehra nahi mila ya memory bank khali hai.
          </div>
        )}

        {/* --- RESULTS LIST (Left to Right) --- */}
        <div className="group-results">
          {results.length > 0 && (
            <div className="result-sequence">
              <h3>Tasveer mein mojud log (Baayein se Daayein):</h3>
              {results.map((person, index) => (
                <div key={index} className="person-row">
                  <span className="person-number">{index + 1}</span>
                  <div className="person-info">
                    {person.name && person.name !== "Unknown" && person.name !== "Duplicate Match" ? (
                      <>
                        <p className="p-name"><strong>{person.name}</strong></p>
                        <p className="p-relation">{person.relationship || "Relative"}</p>
                      </>
                    ) : (
                      <p className="p-unknown">Unknown Person</p>
                    )}
                  </div>
                  {person.confidence > 0 && (
                    <div className="confidence-badge">{person.confidence}%</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default TestMemory;