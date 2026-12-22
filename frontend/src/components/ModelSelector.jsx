import { formatBytes } from '../utils/format';

export default function ModelSelector({ models, value, onChange, disabled, loading }) {
  return (
    <label className="field">
      <span className="field-label">Model</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled || loading || !models.length}>
        {loading && <option value="">Loading models…</option>}
        {!loading && !models.length && <option value="">No models available</option>}
        {models.map((m) => (
          <option key={m.name} value={m.name}>
            {m.name}
            {m.parameterSize ? ` · ${m.parameterSize}` : ''}
            {m.size ? ` · ${formatBytes(m.size)}` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
