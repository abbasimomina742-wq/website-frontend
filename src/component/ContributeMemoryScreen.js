import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './ContributeMemoryScreen.css';
import { API_BASE_URL } from '../apiConfig';

/** Match `routers/memory.py` contributor limits. */
const CONTRIB_TITLE_MAX = 200;
const CONTRIB_LOCATION_MAX = 200;
const CONTRIB_DESC_MAX = 4000;
const CONTRIB_MAX_BYTES = 12 * 1024 * 1024;

function fmtFileSize(n) {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

function IconBack(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

function IconPhotos(props) {
  return (
    <svg className={props.className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="5" width="8" height="10" rx="1" ry="1" />
      <rect x="13" y="4" width="7" height="8" rx="1" ry="1" opacity="0.85" />
    </svg>
  );
}

function ContributeMemoryScreen() {
  const navigate = useNavigate();
  const [topics, setTopics] = useState([]);
  const [defaultBundleSlug, setDefaultBundleSlug] = useState('community');
  const [topicHint, setTopicHint] = useState('');
  const [loadingTopics, setLoadingTopics] = useState(true);

  const [email, setEmail] = useState('');
  const [libraryTopic, setLibraryTopic] = useState('');
  const [bundle, setBundle] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  /** Backend accepts one file per `POST /memory/contribute`; we upload each in sequence. */
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null); // [done, total] or null
  const fileInputRef = useRef(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      /** Disk bundle folders from `GET /memory/contribute/topics` + labels from `GET /memory/generic/topics` (backend-aligned). */
      try {
        const [genRes, ctRes] = await Promise.all([
          fetch(`${API_BASE_URL}/memory/generic/topics`),
          fetch(`${API_BASE_URL}/memory/contribute/topics`),
        ]);
        let gen = [];
        if (genRes.ok) {
          const raw = await genRes.json();
          gen = Array.isArray(raw) ? raw : [];
        }
        let ct = { topics: [], default_bundle_slug: 'community' };
        if (ctRes.ok) {
          ct = await ctRes.json();
        }
        if (cancelled) return;
        const defB =
          typeof ct.default_bundle_slug === 'string' && ct.default_bundle_slug.trim()
            ? ct.default_bundle_slug.trim()
            : 'community';
        setDefaultBundleSlug(defB);
        const bundleMap = {};
        (Array.isArray(ct.topics) ? ct.topics : []).forEach((row) => {
          if (row?.slug) {
            bundleMap[String(row.slug).toLowerCase()] = Array.isArray(row.bundles) ? row.bundles : [];
          }
        });
        const seen = new Set();
        const merged = [];
        for (const g of gen) {
          const slug = String(g.slug || '').trim();
          if (!slug) continue;
          const key = slug.toLowerCase();
          seen.add(key);
          merged.push({
            slug,
            label: (g.label || slug).trim() || slug,
            blurb: String(g.blurb || '').trim(),
            approx_count: Number.isFinite(Number(g.approx_count)) ? Number(g.approx_count) : 0,
            default_bundle_slug: String(g.default_bundle_slug || '').trim(),
            bundles: bundleMap[key] || [],
          });
        }
        for (const row of Array.isArray(ct.topics) ? ct.topics : []) {
          const slug = String(row.slug || '').trim();
          if (!slug) continue;
          const key = slug.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          merged.push({
            slug,
            label: slug.replace(/_/g, ' '),
            blurb: '',
            approx_count: 0,
            default_bundle_slug: '',
            bundles: Array.isArray(row.bundles) ? row.bundles : [],
          });
        }
        merged.sort((a, b) => a.slug.localeCompare(b.slug));
        setTopics(merged);
      } catch {
        if (!cancelled) setTopics([]);
      } finally {
        if (!cancelled) setLoadingTopics(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyTopicPick = useCallback((slug) => {
    const t = (slug || '').trim();
    if (!t) return;
    const row = topics.find((x) => x.slug?.toLowerCase() === t.toLowerCase());
    setLibraryTopic(row ? row.slug : t);
    const parts = [];
    if (row?.bundles?.length) {
      parts.push(
        `${row.bundles.length} bundle folder(s) under “${row.slug.replace(/_/g, ' ')}”: ${row.bundles.join(', ')}`,
      );
    } else {
      parts.push('New text becomes a topic folder — names are matched case-insensitively to existing topics.');
    }
    if (row?.approx_count != null && row.approx_count > 0) {
      parts.push(`~${row.approx_count} image(s) already in the catalog for this topic.`);
    }
    if (row?.blurb) {
      parts.push(row.blurb);
    }
    setTopicHint(parts.filter(Boolean).join(' '));

    setBundle((prev) => {
      if (prev.trim()) return prev;
      if (row?.bundles?.length === 1) return row.bundles[0];
      return row?.default_bundle_slug || '';
    });
  }, [topics]);

  const bundlesForTopic = useMemo(() => {
    const row = topics.find(
      (x) => x.slug?.toLowerCase() === libraryTopic.trim().toLowerCase(),
    );
    return row?.bundles?.length ? row.bundles : null;
  }, [topics, libraryTopic]);

  const formatDetail = (detail) => {
    if (!detail) return '';
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) return detail.map((x) => x.msg || x.type || '').filter(Boolean).join(' ');
    try {
      return JSON.stringify(detail);
    } catch {
      return 'Request failed';
    }
  };

  const ACCEPT_EXT = /\.(jpe?g|png|webp)$/i;

  const onPickFiles = (ev) => {
    const incoming = [...(ev.target.files || [])].filter(Boolean);
    const rejectedExt = incoming.filter((f) => !ACCEPT_EXT.test(f.name));
    if (rejectedExt.length) {
      setError('Some files were skipped — only JPG, PNG and WEBP are allowed.');
    }
    const incomingOk = incoming.filter((f) => ACCEPT_EXT.test(f.name));
    const merged = [...selectedFiles, ...incomingOk];
    const withinSize = merged.filter((f) => f.size > 0 && f.size <= CONTRIB_MAX_BYTES);
    if (withinSize.length !== merged.length) {
      setError(`Each photo must be 12 MB or smaller. Oversized entries were removed from the queue.`);
    }
    setSelectedFiles(withinSize);
    if (!rejectedExt.length && withinSize.length === merged.length) {
      setError('');
    }
    ev.target.value = '';
  };

  const titleForIndex = useCallback((baseTitle, idx, total) => {
    if (total <= 1) return baseTitle.slice(0, CONTRIB_TITLE_MAX);
    const suffix = ` (${idx + 1} of ${total})`;
    const maxMain = CONTRIB_TITLE_MAX - suffix.length;
    if (maxMain < 1) return suffix.slice(0, CONTRIB_TITLE_MAX);
    let main =
      baseTitle.length <= maxMain ? baseTitle : `${baseTitle.slice(0, Math.max(1, maxMain - 1)).replace(/\s+$/, '')}…`;
    main = main.slice(0, maxMain);
    return `${main}${suffix}`;
  }, []);

  const removeFileAt = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setUploadProgress(null);

    if (!selectedFiles.length) {
      setError('Choose at least one JPG, PNG, or WEBP photo.');
      return;
    }
    const badSize = selectedFiles.find((f) => f.size > CONTRIB_MAX_BYTES || f.size <= 0);
    if (badSize) {
      setError(`“${badSize.name}” must be non-empty and 12 MB or smaller.`);
      return;
    }

    const baseTitle = title.trim();
    if (!baseTitle) {
      setError('Photo title is required.');
      return;
    }
    if (baseTitle.length > CONTRIB_TITLE_MAX) {
      setError(`Photo title must be at most ${CONTRIB_TITLE_MAX} characters.`);
      return;
    }

    const loc = location.trim();
    if (loc.length > CONTRIB_LOCATION_MAX) {
      setError(`Location must be at most ${CONTRIB_LOCATION_MAX} characters.`);
      return;
    }

    const desc = description.trim();
    if (desc.length > CONTRIB_DESC_MAX) {
      setError(`Description must be at most ${CONTRIB_DESC_MAX} characters.`);
      return;
    }

    const n = selectedFiles.length;

    /* Check title length after numbering suffix applied (worst case last item). */
    const lastTitle = titleForIndex(baseTitle, n - 1, n);
    if (lastTitle.length > CONTRIB_TITLE_MAX) {
      setError(`Use a shorter base title — with ${n} photos the numbered title must fit in ${CONTRIB_TITLE_MAX} characters.`);
      return;
    }

    const emailTrim = email.trim();
    const topicTrim = libraryTopic.trim();
    const bs = bundle.trim();
    let okCount = 0;
    /** @type {{ index: number, name: string, detail: string }[]} */
    const failures = [];
    let lastSuccessPayload = null;

    setSubmitting(true);
    try {
      const total = selectedFiles.length;
      for (let i = 0; i < total; i += 1) {
        const f = selectedFiles[i];
        setUploadProgress([i + 1, total]);
        const tPart = titleForIndex(baseTitle, i, total);
        const fd = new FormData();
        fd.append('contributor_email', emailTrim);
        fd.append('library_topic', topicTrim);
        fd.append('title', tPart);
        if (bs) fd.append('library_collection_slug', bs);
        if (desc) fd.append('description', desc);
        if (loc) fd.append('location', loc);
        fd.append('file', f);
        try {
          const res = await fetch(`${API_BASE_URL}/memory/contribute`, { method: 'POST', body: fd });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            failures.push({ index: i, name: f.name, detail: formatDetail(data.detail) || `HTTP ${res.status}` });
            continue;
          }
          okCount += 1;
          lastSuccessPayload = data;
        } catch (err) {
          failures.push({ index: i, name: f.name, detail: err?.message || 'Network error' });
        }
      }
      setUploadProgress(null);

      if (failures.length && okCount === 0) {
        setError(failures.map((x) => `“${x.name}”: ${x.detail}`).join(' · ') || 'All uploads failed.');
        return;
      }

      const failLine =
        failures.length === 1
          ? `One file failed (“${failures[0].name}”): ${failures[0].detail}`
          : failures.length > 1
            ? `${failures.length} file(s) failed: ${failures.map((x) => `“${x.name}” (${x.detail})`).join('; ')}`
            : '';

      if (failures.length === 0) {
        if (typeof lastSuccessPayload?.memory_id === 'number' && n === 1) {
          setMessage(
            `Thanks — saved (memory #${lastSuccessPayload.memory_id}). Topic “${lastSuccessPayload.library_topic}”, bundle “${lastSuccessPayload.library_collection_slug}”.`,
          );
        } else if (n > 1) {
          setMessage(`Thanks — all ${okCount} photos were uploaded to the shared library (same topic, bundle & description).`);
        } else {
          setMessage('Thanks — your contribution was submitted to the shared library.');
        }
        setTitle('');
        setDescription('');
        setLocation('');
        setBundle('');
        setSelectedFiles([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      /** Partial success: keep only failed files so Submit can retry without duplicating successes. */
      const failedIx = new Set(failures.map((x) => x.index));
      setSelectedFiles((prev) => prev.filter((_, idx) => failedIx.has(idx)));
      setMessage(`Uploaded ${okCount} of ${n} successfully. Tap submit again to retry the rest.`);
      setError(failLine);
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="mj-app-shell contrib-screen">
      <header className="contrib-header">
        <button type="button" className="contrib-back" onClick={() => navigate('/')}>
          <IconBack className="contrib-back-svg" aria-hidden />
        </button>
        <h1 className="contrib-title">Contribute a memory</h1>
      </header>

      <main className="contrib-main">
        <section className="contrib-info-card" aria-labelledby="contrib-info-h">
          <span className="contrib-info-icon-wrap" aria-hidden>
            <IconPhotos className="contrib-info-svg" />
          </span>
          <h2 id="contrib-info-h" className="contrib-info-heading">Help grow the memory library</h2>
          <p className="contrib-info-body">
            No account needed — we only use your email to credit the photos. JPG, PNG, or WEBP, up to 12&nbsp;MB each —
            choose <strong>one or several</strong> files (backend accepts one photo per submit; we send them in sequence).
            Topic names and friendly labels come from the server’s generic library list; bundle folders match what is on disk for
            each topic.
            {loadingTopics ? ' Loading topics…' : ''}
            {!loadingTopics && defaultBundleSlug ? (
              <>
                {' '}
                If “Bundle” is left empty, files go to the “
                <span className="contrib-mono">{defaultBundleSlug}</span>
                ” folder (same default as the API when <code className="contrib-inline-code">library_collection_slug</code> is
                omitted).
              </>
            ) : null}
          </p>
        </section>

        <form className="contrib-form" onSubmit={handleSubmit}>
          <label className="contrib-field">
            <span className="contrib-label">Your email</span>
            <input
              className="contrib-input"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
            />
            <span className="contrib-hint">We only use this to credit your contribution and contact you if needed.</span>
          </label>

          <label className="contrib-field">
            <span className="contrib-label">Topic</span>
            <input
              className="contrib-input"
              list="contrib-topic-options"
              required
              placeholder="Pick a topic slug or type a new one"
              value={libraryTopic}
              onChange={(ev) => {
                const v = ev.target.value;
                setLibraryTopic(v);
                const match = topics.find((x) => x.slug?.toLowerCase() === v.trim().toLowerCase());
                if (match?.bundles?.length === 1) {
                  setBundle((prev) => (prev.trim() ? prev : match.bundles[0]));
                }
              }}
              onBlur={() => libraryTopic.trim() && applyTopicPick(libraryTopic)}
            />
            <datalist id="contrib-topic-options">
              {topics.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.label}
                </option>
              ))}
            </datalist>
            {topicHint ? <span className="contrib-hint contrib-hint--topic">{topicHint}</span> : null}
          </label>

          <label className="contrib-field">
            <span className="contrib-label">Bundle (optional)</span>
            <input
              className="contrib-input"
              placeholder={`e.g. included — leave blank for “${defaultBundleSlug}” folder on server`}
              value={bundle}
              onChange={(ev) => setBundle(ev.target.value)}
              list={bundlesForTopic ? 'contrib-bundle-options' : undefined}
            />
            {bundlesForTopic ? (
              <datalist id="contrib-bundle-options">
                {bundlesForTopic.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            ) : null}
          </label>

          <label className="contrib-field">
            <span className="contrib-label">Photo title</span>
            <input
              className="contrib-input"
              required
              maxLength={CONTRIB_TITLE_MAX}
              placeholder="A short, descriptive name"
              value={title}
              onChange={(ev) => setTitle(ev.target.value)}
            />
            <span className="contrib-hint">
              Max {CONTRIB_TITLE_MAX} characters. Several photos at once share one base title; we add “(2 of 5)” so each
              library row stays unique.
            </span>
          </label>

          <label className="contrib-field">
            <span className="contrib-label">Description</span>
            <textarea
              className="contrib-textarea"
              rows={4}
              maxLength={CONTRIB_DESC_MAX}
              placeholder="What is happening in the photo? Why does it matter?"
              value={description}
              onChange={(ev) => setDescription(ev.target.value)}
            />
            <span className="contrib-hint">Optional — max {CONTRIB_DESC_MAX} characters.</span>
          </label>

          <label className="contrib-field">
            <span className="contrib-label">Location (optional)</span>
            <input
              className="contrib-input"
              maxLength={CONTRIB_LOCATION_MAX}
              placeholder="City, landmark, …"
              value={location}
              onChange={(ev) => setLocation(ev.target.value)}
            />
          </label>

          <label className="contrib-field contrib-field--file">
            <span className="contrib-label">Photos</span>
            <span className="contrib-hint">
              Add one or multiple images (Ctrl/Cmd+click). Use “Remove” next to any row before submitting.
            </span>
            <input
              ref={fileInputRef}
              className="contrib-file"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              onChange={onPickFiles}
            />
            {selectedFiles.length > 0 ? (
              <ul className="contrib-file-list">
                {selectedFiles.map((f, i) => (
                  <li key={`${f.name}-${i}-${f.lastModified}`} className="contrib-file-row">
                    <span className="contrib-file-name" title={f.name}>
                      {f.name}
                    </span>
                    <span className="contrib-file-size">{fmtFileSize(f.size)}</span>
                    <button
                      type="button"
                      className="contrib-file-remove"
                      onClick={() => removeFileAt(i)}
                      aria-label={`Remove ${f.name}`}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </label>

          {error ? <p className="contrib-error" role="alert">{error}</p> : null}
          {message ? <p className="contrib-success" role="status">{message}</p> : null}

          {submitting && uploadProgress ? (
            <p className="contrib-upload-progress" aria-live="polite">
              Uploading photo {uploadProgress[0]} / {uploadProgress[1]}…
            </p>
          ) : null}

          <button type="submit" className="contrib-submit" disabled={submitting || !selectedFiles.length}>
            {submitting
              ? uploadProgress
                ? `${uploadProgress[0]} / ${uploadProgress[1]}…`
                : 'Submitting…'
              : selectedFiles.length > 1
                ? `Submit ${selectedFiles.length} photos`
                : 'Submit contribution'}
          </button>
        </form>
      </main>
    </div>
  );
}

export default ContributeMemoryScreen;
