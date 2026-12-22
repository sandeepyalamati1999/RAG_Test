// Small display helpers. `null` means "data unavailable", which is shown as N/A, never 0.
export const NA = 'N/A';

export function formatNumber(value) {
  return value === null || value === undefined ? NA : Number(value).toLocaleString();
}

export function formatMs(value) {
  if (value === null || value === undefined) return NA;
  return `${Number(value).toLocaleString()} ms`;
}

export function formatCost(value, currency = 'INR') {
  if (value === null || value === undefined) return NA;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: value !== 0 && Math.abs(value) < 0.01 ? 6 : 2,
    }).format(value);
  } catch {
    return `${value} ${currency}`;
  }
}

export function formatDate(value) {
  return value ? new Date(value).toLocaleString() : NA;
}

export function formatBytes(bytes) {
  if (!bytes) return '';
  const gb = bytes / 1024 ** 3;
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(0)} MB`;
}

export function truncate(text, max = 60) {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
