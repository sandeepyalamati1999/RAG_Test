import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import Alert from '../components/Alert';
import LogDetailModal from '../components/LogDetailModal';
import LogsTable from '../components/LogsTable';
import Pagination from '../components/Pagination';
import Spinner from '../components/Spinner';

const PAGE_SIZES = [10, 25, 50];

export default function LogsPage() {
  const [filters, setFilters] = useState({ model: '', status: '' });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api.getLogs({ page, limit, ...filters }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, limit, filters]);

  useEffect(() => {
    load();
  }, [load]);

  function updateFilter(name, value) {
    setFilters((f) => ({ ...f, [name]: value }));
    setPage(1);
  }

  return (
    <div className="page">
      <div className="card">
        <div className="card-header">
          <h2>Request Logs</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
            {loading ? <Spinner /> : 'Refresh'}
          </button>
        </div>

        <div className="filters">
          <label className="field field-inline">
            <span className="field-label">Model</span>
            <select value={filters.model} onChange={(e) => updateFilter('model', e.target.value)}>
              <option value="">All models</option>
              {(data?.availableModels || []).map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="field field-inline">
            <span className="field-label">Status</span>
            <select value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
              <option value="">All statuses</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
            </select>
          </label>
          <label className="field field-inline">
            <span className="field-label">Per page</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>

        {error && <Alert title="Could not load logs">{error}</Alert>}
        {loading && !data && <Spinner label="Loading logs…" />}

        {data && (
          <>
            <LogsTable logs={data.logs} onView={setSelectedId} />
            <Pagination pagination={data.pagination} onPageChange={setPage} disabled={loading} />
          </>
        )}
      </div>

      {selectedId && <LogDetailModal requestId={selectedId} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
