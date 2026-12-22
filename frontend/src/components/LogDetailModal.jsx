import { useEffect, useState } from 'react';
import { api } from '../services/api';
import Alert from './Alert';
import Spinner from './Spinner';
import StatusBadge from './StatusBadge';
import { formatCost, formatDate, formatMs, formatNumber, NA } from '../utils/format';

const nsToMs = (ns) => (ns === null || ns === undefined ? null : Math.round(ns / 1e6));

export default function LogDetailModal({ requestId, onClose }) {
  const [log, setLog] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .getLog(requestId)
      .then((data) => !cancelled && setLog(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [requestId]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <h2>Request details</h2>
          <button type="button" className="alert-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        {error && <Alert>{error}</Alert>}
        {!log && !error && <Spinner label="Loading…" />}

        {log && (
          <>
            <dl className="kv">
              <dt>Request ID</dt><dd className="mono">{log.requestId}</dd>
              <dt>Status</dt><dd><StatusBadge status={log.status} /></dd>
              <dt>Model</dt><dd>{log.modelName}</dd>
              <dt>Created</dt><dd>{formatDate(log.createdAt)}</dd>
              <dt>Input tokens</dt><dd>{formatNumber(log.inputTokens)}</dd>
              <dt>Output tokens</dt><dd>{formatNumber(log.outputTokens)}</dd>
              <dt>Total tokens</dt>
              <dd>{formatNumber(log.totalTokens)}{log.status === 'success' && !log.usageAvailable && ' (usage data unavailable)'}</dd>
              <dt>Response time</dt><dd>{formatMs(log.responseTimeMs)}</dd>
              <dt>Mode</dt><dd>{log.streamed ? 'Streamed' : 'Single response'}</dd>
              {log.streamed && (
                <>
                  <dt>Time to first token</dt><dd>{formatMs(log.timeToFirstTokenMs)}</dd>
                </>
              )}
              <dt>Model load / prompt eval / generation</dt>
              <dd>
                {formatMs(nsToMs(log.ollamaMetrics?.loadDuration))} / {formatMs(nsToMs(log.ollamaMetrics?.promptEvalDuration))} /{' '}
                {formatMs(nsToMs(log.ollamaMetrics?.evalDuration))}
              </dd>
              <dt>Estimated API cost</dt><dd>{formatCost(log.estimatedCost, log.currency)}</dd>
              <dt>Infra cost estimate</dt>
              <dd>{log.infraCostEstimate === null ? 'Not configured' : formatCost(log.infraCostEstimate, log.currency)}</dd>
              {log.errorMessage && (
                <>
                  <dt>Error</dt>
                  <dd className="text-error">{log.errorCode ? `[${log.errorCode}] ` : ''}{log.errorMessage}</dd>
                </>
              )}
            </dl>
            <h3>Prompt</h3>
            <pre className="pre">{log.prompt}</pre>
            <h3>Response{log.status === 'failed' && log.response ? ' (partial)' : ''}</h3>
            <pre className="pre">{log.response ?? NA}</pre>
          </>
        )}
      </div>
    </div>
  );
}
