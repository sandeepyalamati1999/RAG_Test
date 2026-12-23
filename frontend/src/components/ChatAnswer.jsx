import { useState } from 'react';
import Alert from './Alert';

// message: { answer, status?: 'streaming' | 'stopped', error?, warnings?, sources? }
export default function ChatAnswer({ message }) {
  const { answer, status, error, warnings = [], sources = [] } = message;
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(answer);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="chat-answer">
      {answer}
      {status === 'streaming' && <span className="cursor" aria-hidden="true" />}
      {status === 'stopped' && <p className="muted">Stopped.</p>}
      {error && <Alert title="Request failed">{error}</Alert>}
      {warnings.map((warning) => (
        <Alert key={warning} type="warning">{warning}</Alert>
      ))}

      {answer && status !== 'streaming' && (
        <div>
          <button type="button" className="btn btn-link chat-copy" onClick={copy}>
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
        </div>
      )}

      {sources.length > 0 && (
        <details className="details">
          <summary>Document parts given to the AI</summary>
          <ul className="muted">
            {sources.map((source) => (
              <li key={`${source.documentName}-${source.chunkIndex}`}>
                {source.documentName}, chunk {source.chunkIndex} (match score {source.score.toFixed(2)})
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
