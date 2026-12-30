import React, { useEffect, useState, useRef } from 'react';
import { API_BASE_URL } from '../apiConfig';
import './PersonalPhotosScreen.css';

const FILE_INPUT_ID = 'upmem-files';

function mergeUniqueFiles(existing, incoming) {
  const prev = existing || [];
  const seen = new Set(prev.map((f) => `${f.name}\0${f.size}\0${f.lastModified}`));
  const out = [...prev];
  for (const f of incoming) {
    const k = `${f.name}\0${f.size}\0${f.lastModified}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(f);
    }
  }
  return out;
}

function UploadMemoryModal({ open, onClose, patientId, caretakerEmail, onUploaded }) {
  const [title, setTitle] = useState('');
  const [files, setFiles] = useState(null);
  const [previews, setPreviews] = useState([]);
  const filesRef = useRef(null);
  const mergeNextPickRef = useRef(false);
  const [year, setYear] = useState('');
  const [loc, setLoc] = useState('');
  const [desc, setDesc] = useState('');
  const [relName, setRelName] = useState('');
  const [relRel, setRelRel] = useState('');
  const [hint, sethint]=useState('');
  const [memoryType, setMemoryType] = useState('specific');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setTitle('');
    setFiles(null);
    filesRef.current = null;
    mergeNextPickRef.current = false;
    previews.forEach((p) => URL.revokeObjectURL(p.url));
    setPreviews([]);
    setYear('');
    setLoc('');
    setDesc('');
    setRelName('');
    setRelRel('');
    setMemoryType('specific');
    setError('');
  };

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  useEffect(() => {
    if (!open) reset();
    // reset on close handled via close handler too; this guards back-nav.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleFileInputChange = (e) => {
    const input = e.target;
    const list = input.files;
    if (!list || !list.length) return;
    previews.forEach((p) => URL.revokeObjectURL(p.url));
    const incoming = Array.from(list);
    const merge = mergeNextPickRef.current;
    mergeNextPickRef.current = false;
    const prev = filesRef.current;
    const next = merge && prev?.length ? mergeUniqueFiles(prev, incoming) : incoming;
    filesRef.current = next.length ? next : null;
    setFiles(next.length ? next : null);
    setPreviews(next.map((f) => ({ url: URL.createObjectURL(f), name: f.name })));
    input.value = '';
  };

  const requestAddMorePhotos = () => {
    mergeNextPickRef.current = true;
    document.getElementById(FILE_INPUT_ID)?.click();
  };

  const close = () => {
    reset();
    onClose?.();
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    const chosen = filesRef.current?.length ? filesRef.current : files;
    if (!chosen?.length) {
      setError('Please add at least one photo.');
      return;
    }
    if (memoryType === 'specific' && !relName.trim()) {
      setError('Specific memories need the person\u2019s name.');
      return;
    }
    if (!patientId || !caretakerEmail) {
      setError('Missing patient or caretaker information.');
      return;
    }
    setSubmitting(true);

    const fd = new FormData();
    fd.append('title', title.trim() || 'Memory');
    fd.append('patient_id', String(patientId));
    fd.append('caretaker_email', caretakerEmail);
    fd.append('memory_type', memoryType);
    fd.append('category', 'image');
    if (year) fd.append('year', String(year));
    if (loc) fd.append('location', loc.trim());
    if (desc) fd.append('description', desc.trim());
    
    if (relName) fd.append('related_person_name', relName.trim());
    if (relRel) fd.append('related_person_relation', relRel.trim());
    chosen.forEach((f) => fd.append('files', f, f.name));



    try {
      // Caretaker personal photos multipart upload — patient ki album me nayi memories.
      const res = await fetch(`${API_BASE_URL}/memory/personal/upload`, {
        method: 'POST',
        body: fd,
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        onUploaded?.(data);
        close();
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || 'Upload failed');
      }
    } catch {
      setError('Network error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;
  return (
    <div
      className="upmem-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upmem-title"
      onClick={close}
    >
      <div className="upmem-modal" onClick={(e) => e.stopPropagation()}>
        <header className="upmem-head">
          <div>
            <h3 id="upmem-title" className="upmem-title">Upload memory</h3>
            <p className="upmem-sub">
              Add one or more photos. Specific memories help train face recognition for this patient.
            </p>
          </div>
          <button type="button" className="upmem-close" onClick={close} aria-label="Close">
            
          </button>
        </header>

        <form onSubmit={submit} className="upmem-form">
          <div className="upmem-files-block">
            <label
              className={`upmem-drop ${previews.length > 0 ? 'upmem-drop--filled' : ''}`}
              htmlFor={FILE_INPUT_ID}
            >
              <input
                id={FILE_INPUT_ID}
                type="file"
                accept="image/*,.heic,.heif"
                multiple
                onChange={handleFileInputChange}
                className="upmem-file-input"
              />
              {previews.length === 0 ? (
                <>
                  <span className="upmem-drop-ico" aria-hidden>⤴</span>
                  <strong className="upmem-drop-title">Tap to pick photos</strong>
                  <span className="upmem-drop-hint">Select one or more in the dialog (Ctrl/Cmd+click on desktop)</span>
                </>
              ) : (
                <>
                  <div className="upmem-thumbs">
                    {previews.slice(0, 6).map((p) => (
                      <img key={p.url} src={p.url} alt={p.name} className="upmem-thumb" />
                    ))}
                    {previews.length > 6 && (
                      <div className="upmem-thumb upmem-thumb--more">
                        +{previews.length - 6}
                      </div>
                    )}
                  </div>
                  <span className="upmem-drop-hint">
                    {previews.length} photo{previews.length === 1 ? '' : 's'} selected · tap area to replace all
                  </span>
                </>
              )}
            </label>
            {previews.length > 0 ? (
              <button type="button" className="upmem-add-more-btn" onClick={requestAddMorePhotos}>
                + Add more photos
              </button>
            ) : null}
          </div>

          <div className="upmem-field">
            <label htmlFor="upmem-title-input" className="upmem-label">Title</label>
            <input
              id="upmem-title-input"
              className="upmem-input"
              placeholder="e.g. College Farewell 2002"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <fieldset className="upmem-section">
            <legend className="upmem-legend">Person in the photo</legend>

            <div className="upmem-field">
              <label htmlFor="upmem-relname" className="upmem-label">
                Name {memoryType === 'specific' && <span className="upmem-req">*</span>}
              </label>
              <input
                id="upmem-relname"
                className="upmem-input"
                placeholder="e.g. Ahmed Ali"
                value={relName}
                onChange={(e) => setRelName(e.target.value)}
                required={memoryType === 'specific'}
              />
            </div>
            {/* <div className="upmem-field">
              <label htmlFor="upmem-relrel" className="upmem-label">Hint</label>
              <input
                id="upmem-relrel"
                className="upmem-input"
                placeholder="e.g. Grandson, Sister, Friend"
                value={relRel}
                onChange={(e) => setRelRel(e.target.value)}
              />
             
            </div> */}

            <div className="upmem-field">
              <label htmlFor="upmem-relrel" className="upmem-label">Relation to patient</label>
              <input
                id="upmem-relrel"
                className="upmem-input"
                placeholder="e.g. Grandson, Sister, Friend"
                value={relRel}
                onChange={(e) => setRelRel(e.target.value)}
              />
            </div>
          </fieldset>

          <div className="upmem-field">
            <label htmlFor="upmem-desc" className="upmem-label"> hint </label>
            <textarea
            
              id="upmem-desc"
              className="upmem-input upmem-textarea"
              placeholder="please enter your hints  here"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>

          <div className="upmem-row">
            <div className="upmem-field">
              <label htmlFor="upmem-year" className="upmem-label">Year</label>
              <input
                id="upmem-year"
                className="upmem-input"
                type="number"
                placeholder="2002"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>
            <div className="upmem-field">
              <label htmlFor="upmem-loc" className="upmem-label">Location</label>
              <input
                id="upmem-loc"
                className="upmem-input"
                placeholder="Lahore"
                value={loc}
                onChange={(e) => setLoc(e.target.value)}
              />
            </div>
          </div>

          <div className="upmem-field">
            <span className="upmem-label">Memory Type</span>
            <div className="upmem-toggle" role="radiogroup" aria-label="Memory type">
              <button
                type="button"
                role="radio"
                aria-checked={memoryType === 'specific'}
                className={`upmem-toggle-btn ${memoryType === 'specific' ? 'upmem-toggle-btn--on' : ''}`}
                onClick={() => setMemoryType('specific')}
              >
                <span aria-hidden>★</span> Specific
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={memoryType === 'general'}
                className={`upmem-toggle-btn ${memoryType === 'general' ? 'upmem-toggle-btn--on' : ''}`}
                onClick={() => setMemoryType('general')}
              >
                <span aria-hidden>◯</span> General
              </button>
            </div>
            <p className="upmem-hint">
              {memoryType === 'specific'
                ? 'Used to train the model to recognise this person in future quizzes.'
                : 'A non-specific memory — no face training, just a recall prompt.'}
            </p>
          </div>

          {error && <div className="upmem-error" role="alert">{error}</div>}

          <button type="submit" className="upmem-submit" disabled={submitting}>
            <span aria-hidden>⤒</span>
            {submitting
              ? 'Uploading…'
              : (files?.length || previews.length) > 1
                ? `Upload memory (${files?.length || previews.length} photos)`
                : 'Upload Memory'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default UploadMemoryModal;
