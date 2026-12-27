function resolveApiBase() {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (!raw) return '/api';
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
}

const API_BASE = resolveApiBase();

let csrfToken = '';

export function setCsrfToken(token) {
  if (token) csrfToken = token;
}

export function getCsrfToken() {
  return csrfToken;
}

async function ensureCsrf() {
  if (csrfToken) return csrfToken;
  try {
    const res = await fetch(`${API_BASE}/auth/csrf`, { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      if (data.csrf_token) csrfToken = data.csrf_token;
    }
  } catch {
    // Allow main request to surface connectivity error
  }
  return csrfToken;
}

export class ApiError extends Error {
  constructor(message, status, fields = null, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    this.data = data;
  }
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isFormData = options.body instanceof FormData;
  const headers = { ...(options.headers || {}) };

  if (!isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const token = await ensureCsrf();
    if (token) headers['X-CSRF-Token'] = token;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    method,
    headers,
    credentials: 'include',
    body: isFormData
      ? options.body
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  if (options.rawResponse) {
    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      try {
        const errData = await res.json();
        msg = errData.error || msg;
      } catch {
        // ignore
      }
      throw new ApiError(msg, res.status);
    }
    return res;
  }

  let data = null;
  if (contentType.includes('application/json')) {
    data = await res.json();
    if (data && data.csrf_token) {
      setCsrfToken(data.csrf_token);
    }
  }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status, data?.fields || null, data);
  }

  return data;
}

export const api = {
  // Auth
  me: () => request('/auth/me'),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  forgotPassword: (email) =>
    request('/auth/forgot-password', { method: 'POST', body: { email } }),

  // Dashboard
  dashboardStats: () => request('/dashboard/stats'),

  // Analysis
  analyzeEmail: (payload) => request('/analyze-email', { method: 'POST', body: payload }),
  parseEmailFile: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/analyze-email/parse-file', { method: 'POST', body: fd });
  },
  analysisHistory: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/analysis-history${qs ? `?${qs}` : ''}`);
  },
  getAnalysis: (id) => request(`/analysis/${id}`),

  // Suppliers
  suppliers: (q = '') => request(`/suppliers${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  getSupplier: (id) => request(`/suppliers/${id}`),
  createSupplier: (payload) => request('/suppliers', { method: 'POST', body: payload }),
  updateSupplier: (id, payload) =>
    request(`/suppliers/${id}`, { method: 'PUT', body: payload }),
  deleteSupplier: (id) => request(`/suppliers/${id}`, { method: 'DELETE' }),

  // Alerts
  alerts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/alerts${qs ? `?${qs}` : ''}`);
  },
  getAlert: (id) => request(`/alerts/${id}`),
  updateAlertStatus: (id, payload) =>
    request(`/alerts/${id}/status`, { method: 'PUT', body: payload }),

  // Reports
  reports: (month = '') =>
    request(`/reports${month ? `?month=${encodeURIComponent(month)}` : ''}`),
  exportReportsCsv: async (month = '') => {
    const res = await request(
      `/reports/export${month ? `?month=${encodeURIComponent(month)}` : ''}`,
      { rawResponse: true }
    );
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trustshift-report-${month || 'all'}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  // ML status
  mlStatus: () => request('/ml/status'),
};
