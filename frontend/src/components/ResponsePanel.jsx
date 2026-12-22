import { useState } from 'react';
import StatCard from './StatCard';
import Alert from './Alert';
import { formatCost, formatMs, formatNumber } from '../utils/format';

const STATUS_LABELS = {
  streaming: 'Generating…',
  stopped: 'Stopped – partial response',
  failed: 'Failed – partial response',
};

export default function ResponsePanel({ result, status }) {
  const [copied, setCopied] = useState(false);
  const { usage, timing, cost } = result;
  const isPartial = Boolean(status); // streaming in progress, or stopped/failed midway

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.response);
    } catch {
      // Fallback for non-secure contexts where the Clipboard API is unavailable
      const ta = document.createElement('textarea');
      ta.value = result.response;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2>
          Response
          {status && <span className={`status-pill status-${status}`}>{STATUS_LABELS[status]}</span>}
        </h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy} disabled={!result.response}>
          {copied ? 'Copied ✓' : 'Copy response'}
        </button>
      </div>

      {result.warnings?.map((w) => (
        <Alert key={w} type="warning">
          {w}
        </Alert>
      ))}

      <div className="response-text">
        {result.response || (status === 'streaming' ? '' : <em>(The model returned an empty response.)</em>)}
        {status === 'streaming' && <span className="cursor" aria-hidden="true" />}
      </div>

      {isPartial ? (
        <p className="muted">
          {status === 'streaming'
            ? 'Token usage and timing will appear when the response is complete.'
            : 'Token usage is not available for an incomplete response. The request is recorded in the logs.'}
        </p>
      ) : (
        <ResponseMetrics result={result} usage={usage} timing={timing} cost={cost} />
      )}
    </section>
  );
}

function ResponseMetrics({ result, usage, timing, cost }) {
  const tokenHint = usage.usageAvailable ? undefined : 'Usage data unavailable';
  return (
    <>
      <div className="stats-grid stats-grid-compact">
        <StatCard label="Model" value={result.model} />
        <StatCard label="Input tokens" value={formatNumber(usage.inputTokens)} hint={tokenHint} />
        <StatCard label="Output tokens" value={formatNumber(usage.outputTokens)} hint={tokenHint} />
        <StatCard label="Total tokens" value={formatNumber(usage.totalTokens)} hint={tokenHint} />
        <StatCard
          label="Response time"
          value={formatMs(timing.responseTimeMs)}
          hint={timing.loadDurationMs > 1000 ? `incl. ${formatMs(timing.loadDurationMs)} model load` : undefined}
        />
        <StatCard
          label="Estimated API cost"
          value={formatCost(cost.apiCost, cost.currency)}
          hint={cost.pricingProvider === 'ollama-local' ? 'Local model – no API charge' : cost.pricingProvider}
        />
      </div>

      <details className="details">
        <summary>Ollama timing breakdown</summary>
        <dl className="kv">
          <dt>Total duration</dt><dd>{formatMs(timing.totalDurationMs)}</dd>
          <dt>Model load</dt><dd>{formatMs(timing.loadDurationMs)}</dd>
          <dt>Prompt evaluation</dt><dd>{formatMs(timing.promptEvalDurationMs)}</dd>
          <dt>Generation (eval)</dt><dd>{formatMs(timing.evalDurationMs)}</dd>
          <dt>Infra cost estimate</dt>
          <dd>{cost.infraCostEstimate === null ? 'Not configured' : formatCost(cost.infraCostEstimate, cost.currency)}</dd>
          <dt>Mode</dt><dd>{result.streamed ? 'Streamed' : 'Single response'}</dd>
          {result.streamed && (
            <>
              <dt>Time to first token</dt><dd>{formatMs(timing.timeToFirstTokenMs)}</dd>
            </>
          )}
          <dt>Request ID</dt><dd className="mono">{result.requestId}</dd>
        </dl>
      </details>
    </>
  );
}
