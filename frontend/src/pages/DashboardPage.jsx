import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import Alert from '../components/Alert';
import Spinner from '../components/Spinner';
import StatCard from '../components/StatCard';
import { formatCost, formatMs, formatNumber } from '../utils/format';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStats(await api.getUsage());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="page">
      <div className="card">
        <div className="card-header">
          <h2>Usage Dashboard</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
            {loading ? <Spinner /> : 'Refresh'}
          </button>
        </div>

        {error && <Alert title="Could not load usage statistics">{error}</Alert>}
        {loading && !stats && <Spinner label="Loading statistics…" />}

        {stats && (
          <>
            <h3 className="section-title">Requests</h3>
            <div className="stats-grid">
              <StatCard label="Total AI requests" value={formatNumber(stats.totalRequests)} />
              <StatCard label="Successful requests" value={formatNumber(stats.successfulRequests)} tone="success" />
              <StatCard label="Failed requests" value={formatNumber(stats.failedRequests)} tone="error" />
              <StatCard label="Average response time" value={formatMs(stats.averageResponseTimeMs)} hint="Successful requests only" />
            </div>

            <h3 className="section-title">Tokens</h3>
            <div className="stats-grid">
              <StatCard label="Total input tokens" value={formatNumber(stats.totalInputTokens)} />
              <StatCard label="Total output tokens" value={formatNumber(stats.totalOutputTokens)} />
              <StatCard label="Total tokens" value={formatNumber(stats.totalTokens)} />
              <StatCard
                label="Requests without usage data"
                value={formatNumber(stats.usageUnavailableRequests)}
                hint="Not counted in token totals"
              />
            </div>

            <h3 className="section-title">Cost</h3>
            <div className="stats-grid">
              <StatCard
                label="Total estimated API cost"
                value={formatCost(stats.totalEstimatedCost, stats.currency)}
                hint="Local Ollama models have no per-token charge"
              />
              <StatCard label="Total model execution time" value={formatMs(stats.totalModelExecutionMs)} hint="Sum of Ollama total_duration" />
              <StatCard
                label="Local infrastructure estimate"
                value={stats.infrastructure.configured ? formatCost(stats.infrastructure.totalEstimate, stats.currency) : 'Not configured'}
                hint={
                  stats.infrastructure.configured
                    ? `${formatCost(stats.infrastructure.costPerHour, stats.currency)} per hour of execution`
                    : 'Set INFRA_COST_PER_HOUR in backend/.env'
                }
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
