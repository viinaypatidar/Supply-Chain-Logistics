export const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'All') {
      qs.set(key, String(val));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(options.body && typeof options.body === 'string' && !options.isCsv
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options.headers || {})
    },
    ...options
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  getHealth: () => request('/health'),
  getFilters: () => request('/shipments/filters'),
  getDashboard: (filters) => request(`/analytics/dashboard${buildQuery(filters)}`),
  getShipments: (params) => request(`/shipments${buildQuery(params)}`),
  createShipment: (payload) =>
    request('/shipments', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateShipment: (id, payload) =>
    request(`/shipments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  deleteShipment: (id) =>
    request(`/shipments/${id}`, {
      method: 'DELETE'
    }),
  importCsv: (csvText) =>
    request('/shipments/import', {
      method: 'POST',
      isCsv: true,
      headers: { 'Content-Type': 'text/csv' },
      body: csvText
    }),
  reseedDatabase: (count = 600) =>
    request('/analytics/seed', {
      method: 'POST',
      body: JSON.stringify({ count })
    }),
  getExportUrl: (filters, format = 'csv') =>
    `${API_BASE}/shipments/export${buildQuery({ ...filters, format })}`,
  getPowerBiPreview: (endpoint) => request(`/powerbi/${endpoint}`)
};

export function formatCurrency(value, compact = false) {
  if (value === null || value === undefined) return '$0';
  if (compact && Math.abs(value) >= 1000000) {
    return `$${(value / 1000000).toFixed(2)}M`;
  }
  if (compact && Math.abs(value) >= 1000) {
    return `$${(value / 1000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value < 10 ? 2 : 0
  }).format(value);
}

export function formatNumber(value, decimals = 0) {
  if (value === null || value === undefined) return '0';
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals
  }).format(value);
}
