import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import Alert from '../components/Alert';
import ModelSelector from '../components/ModelSelector';
import ResponsePanel from '../components/ResponsePanel';
import Spinner from '../components/Spinner';

export default function PlaygroundPage() {
  const [models, setModels] = useState([]);
  const [model, setModel] = useState('');
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState('');

  const [prompt, setPrompt] = useState('');
  const [streamMode, setStreamMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  // Streaming: text received so far, and whether it was stopped/failed midway
  const [partial, setPartial] = useState(null); // { model, response, status: 'streaming' | 'stopped' | 'failed' }
  const abortRef = useRef(null);

  const loadModels = useCallback(async () => {
    setModelsLoading(true);
    setModelsError('');
    try {
      const data = await api.getModels();
      setModels(data.models);
      setModel((current) => {
        if (current && data.models.some((m) => m.name === current)) return current;
        const preferred = data.models.find((m) => m.name === data.defaultModel);
        return preferred ? preferred.name : data.models[0]?.name || '';
      });
      if (!data.models.length) setModelsError('No local text-generation models are installed in Ollama.');
    } catch (err) {
      setModels([]);
      setModelsError(err.message);
    } finally {
      setModelsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  async function handleSubmit(e) {
    e?.preventDefault();
    if (!prompt.trim()) {
      setError('Please enter a question or some text before generating.');
      return;
    }
    if (!model) {
      setError('Please select a model.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    setPartial(null);

    if (!streamMode) {
      try {
        setResult(await api.generate(prompt, model));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    let text = '';
    try {
      const data = await api.generateStream(prompt, model, {
        signal: controller.signal,
        onStart: () => setPartial({ model, response: '', status: 'streaming' }),
        onChunk: (piece) => {
          text += piece;
          setPartial({ model, response: text, status: 'streaming' });
        },
      });
      setPartial(null);
      setResult(data);
    } catch (err) {
      if (err.name === 'AbortError') {
        setPartial(text ? { model, response: text, status: 'stopped' } : null);
        if (!text) setError('Generation stopped before any text was received.');
      } else {
        setPartial(text ? { model, response: text, status: 'failed' } : null);
        setError(err.message);
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  function handleClear() {
    setPrompt('');
    setResult(null);
    setPartial(null);
    setError('');
  }

  function handleKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !loading) handleSubmit();
  }

  return (
    <div className="page">
      <form className="card" onSubmit={handleSubmit}>
        <div className="card-header">
          <h2>AI Playground</h2>
          <button type="button" className="btn btn-link" onClick={loadModels} disabled={modelsLoading}>
            Refresh models
          </button>
        </div>

        {modelsError && (
          <Alert title="Could not load models">
            {modelsError}
          </Alert>
        )}

        <ModelSelector models={models} value={model} onChange={setModel} loading={modelsLoading} disabled={loading} />

        <label className="field">
          <span className="field-label">Prompt</span>
          <textarea
            rows={6}
            placeholder="Ask a question or paste some text… (Ctrl+Enter to send)"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
          />
          <span className="field-hint">{prompt.length.toLocaleString()} characters</span>
        </label>

        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={loading || !model}>
            {loading ? <Spinner label="Generating…" /> : 'Generate Response'}
          </button>
          {loading && streamMode ? (
            <button type="button" className="btn btn-danger" onClick={handleStop}>
              Stop
            </button>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={handleClear} disabled={loading}>
              Clear
            </button>
          )}
          <label className="toggle">
            <input type="checkbox" checked={streamMode} onChange={(e) => setStreamMode(e.target.checked)} disabled={loading} />
            Stream response
          </label>
        </div>
      </form>

      {error && (
        <Alert title="Request failed" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {loading && !partial && (
        <div className="card loading-card">
          <Spinner label={`Waiting for ${model}… the first request may take longer while the model loads.`} />
        </div>
      )}

      {partial && <ResponsePanel result={partial} status={partial.status} />}
      {result && <ResponsePanel result={result} />}
    </div>
  );
}
