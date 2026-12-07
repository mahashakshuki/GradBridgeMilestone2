import { useRef, useState } from 'react';
import { api } from '../services/api';
import { useAsync } from '../utils/useAsync';
import CampusPhoto from './CampusPhoto';
import { ErrorState, FormAlert } from './StatusViews';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export default function SchoolPhotoForm() {
  const { data: user, error: loadError, reload } = useAsync(() => api.me(), []);
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(null);
  const [hasPhoto, setHasPhoto] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const savedPhoto = hasPhoto ?? user?.hasSchoolPhoto;

  async function save(remove = false) {
    setError(null);
    setMessage('');
    if (!remove && (!file || !imageTypes.includes(file.type) || file.size > 2 * 1024 * 1024)) {
      setError(new Error('Choose a JPEG, PNG or WebP image up to 2 MB.'));
      return;
    }
    setBusy(true);
    try {
      if (remove) await api.deleteSchoolPhoto();
      else await api.uploadSchoolPhoto(file);
      setHasPhoto(!remove);
      setRevision(Date.now());
      setFile(null);
      if (input.current) input.current.value = '';
      setMessage(remove ? 'Campus photo removed.' : 'Campus photo saved for all your program listings.');
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="card mb-4">
      <summary className="card-body fw-semibold">Campus photo</summary>
      <div className="card-body pt-0">
        {loadError && <ErrorState error={loadError} onRetry={reload} />}
        {error && <ErrorState error={error} />}
        <FormAlert type="success">{message}</FormAlert>
        <div className="row g-3 align-items-center">
          <div className="col-12 col-md-4">
            <CampusPhoto school={{ id: user?.schoolId, name: user?.schoolName, hasPhoto: savedPhoto }}
              variant="preview" revision={revision} />
          </div>
          <form className="col-12 col-md-8" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <label htmlFor="campus-photo" className="form-label">Upload a campus photo</label>
            <input ref={input} id="campus-photo" type="file" className="form-control" accept={imageTypes.join(',')}
              aria-describedby="campus-photo-hint" disabled={!user || busy} onChange={(event) => setFile(event.target.files[0] ?? null)} />
            <p className="form-text mb-2" id="campus-photo-hint">
              JPEG, PNG or WebP, up to 2 MB. Your photo will appear on all your public listings.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <button className="btn btn-primary btn-sm" disabled={!file || busy}>Save photo</button>
              {savedPhoto && <button type="button" className="btn btn-outline-secondary btn-sm" disabled={busy}
                onClick={() => save(true)}>Remove photo</button>}
            </div>
          </form>
        </div>
      </div>
    </details>
  );
}
