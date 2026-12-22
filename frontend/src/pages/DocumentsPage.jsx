import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import Alert from '../components/Alert';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';
import { formatDate } from '../utils/format';

export default function DocumentsPage() {
  const [file, setFile] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    api.getDocuments().then(setDocuments).catch((err) => setError(err.message));
  }, []);

  // While a document is being processed, check again every 2 seconds.
  useEffect(() => {
    if (!documents?.some((doc) => doc.status === 'processing')) return;
    const id = setTimeout(() => {
      api.getDocuments().then(setDocuments).catch((err) => setError(err.message));
    }, 2000);
    return () => clearTimeout(id);
  }, [documents]);

  function handleDrop(e) {
    e.preventDefault();
    if (!uploading && e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
  }

  async function handleUpload(e) {
    e.preventDefault();
    setUploading(true);
    setError('');
    try {
      const uploaded = await api.uploadDocument(file);
      setDocuments((docs) => [uploaded, ...(docs || [])]);
      setFile(null);
      inputRef.current.value = '';
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="page">
      <form className="card" onSubmit={handleUpload}>
        <div className="card-header">
          <h2>Document Upload</h2>
        </div>
        {error && <Alert onClose={() => setError('')}>{error}</Alert>}
        <label className="dropzone" onDragOver={(e) => e.preventDefault()} onDrop={handleDrop}>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt"
            disabled={uploading}
            onChange={(e) => setFile(e.target.files[0] || null)}
          />
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2" />
            <path d="M12 12v9M8 16l4-4 4 4" />
          </svg>
          <strong>{file ? file.name : 'Upload your documents'}</strong>
          <span className="dropzone-hint">PDF, DOCX, TXT</span>
        </label>
        <div className="actions upload-actions">
          <button type="submit" className="btn btn-primary" disabled={!file || uploading}>
            {uploading ? <Spinner label="Uploading…" /> : 'Upload'}
          </button>
        </div>
      </form>

      <div className="card">
        <div className="card-header">
          <h2>Uploaded Documents</h2>
        </div>
        {!documents && !error && <Spinner label="Loading documents…" />}
        {documents?.length === 0 && <p className="empty">No documents uploaded yet.</p>}
        {documents?.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="num">Size</th>
                  <th>Status</th>
                  <th className="num">Chunks</th>
                  <th>Uploaded</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc._id}>
                    <td>{doc.originalName}</td>
                    <td className="num">{(doc.size / 1024).toFixed(1)} KB</td>
                    <td title={doc.errorMessage || ''}>{doc.status && <StatusBadge status={doc.status} />}</td>
                    <td className="num">{doc.chunkCount ?? ''}</td>
                    <td className="nowrap">{formatDate(doc.createdAt)}</td>
                    <td>
                      <a className="btn btn-link" href={api.getDocumentUrl(doc._id)} target="_blank" rel="noreferrer">
                        View
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
