import StatusBadge from './StatusBadge';
import { formatCost, formatDate, formatMs, formatNumber, truncate } from '../utils/format';

export default function LogsTable({ logs, onView }) {
  if (!logs.length) {
    return <p className="empty">No requests found. Generate a response in the Playground to create logs.</p>;
  }
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Request ID</th>
            <th>Model</th>
            <th>Prompt</th>
            <th className="num">Input</th>
            <th className="num">Output</th>
            <th className="num">Total</th>
            <th className="num">Response time</th>
            <th className="num">Est. cost</th>
            <th>Status</th>
            <th>Created</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.requestId}>
              <td className="mono" title={log.requestId}>{log.requestId.slice(0, 8)}</td>
              <td className="nowrap">{log.modelName}</td>
              <td title={log.prompt}>{truncate(log.prompt, 50)}</td>
              <td className="num">{formatNumber(log.inputTokens)}</td>
              <td className="num">{formatNumber(log.outputTokens)}</td>
              <td className="num">{formatNumber(log.totalTokens)}</td>
              <td className="num">{formatMs(log.responseTimeMs)}</td>
              <td className="num">{formatCost(log.estimatedCost, log.currency)}</td>
              <td><StatusBadge status={log.status} /></td>
              <td className="nowrap">{formatDate(log.createdAt)}</td>
              <td>
                <button type="button" className="btn btn-link" onClick={() => onView(log.requestId)}>
                  View
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
