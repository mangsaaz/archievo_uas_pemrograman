/* Klien API bersama untuk semua halaman Archievo. */
(function (global) {
  'use strict';

  const API_BASE = global.ARCHIEVO_API || 'http://localhost:8000';
  const TOKEN_KEY = 'archievo_token';
  const USER_KEY = 'archievo_user';

  const auth = {
    get token() {
      return localStorage.getItem(TOKEN_KEY);
    },
    get user() {
      try {
        return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      } catch {
        return null;
      }
    },
    save(result) {
      localStorage.setItem(TOKEN_KEY, result.access_token);
      localStorage.setItem(USER_KEY, JSON.stringify(result.user));
      return result.user;
    },
    clear() {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    },
  };

  function readError(payload, status) {
    const detail = payload && payload.detail;
    if (Array.isArray(detail)) {
      return detail.map((item) => item.message || item).join(', ');
    }
    if (typeof detail === 'string') return detail;
    return `Permintaan gagal (${status})`;
  }

  async function request(path, options = {}) {
    const headers = Object.assign({}, options.headers);
    const isForm = options.body instanceof FormData;
    if (!isForm && options.body) headers['Content-Type'] = 'application/json';
    if (options.auth !== false && auth.token) {
      headers.Authorization = `Bearer ${auth.token}`;
    }

    let response;
    try {
      response = await fetch(API_BASE + path, Object.assign({}, options, { headers }));
    } catch {
      throw new Error('Tidak dapat terhubung ke server. Pastikan backend sudah berjalan.');
    }

    if (response.status === 401 && options.auth !== false && auth.token) {
      auth.clear();
      if (!/index\.html$|\/$/.test(location.pathname)) {
        location.href = 'index.html';
      }
    }

    if (response.status === 204) return null;

    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(readError(payload, response.status));
    return payload;
  }

  const api = {
    get: (path, options) => request(path, Object.assign({ method: 'GET' }, options)),
    post: (path, body, options) =>
      request(path, Object.assign({ method: 'POST', body: body ? JSON.stringify(body) : undefined }, options)),
    put: (path, body, options) =>
      request(path, Object.assign({ method: 'PUT', body: JSON.stringify(body) }, options)),
    patch: (path, body, options) =>
      request(path, Object.assign({ method: 'PATCH', body: JSON.stringify(body || {}) }, options)),
    del: (path, options) => request(path, Object.assign({ method: 'DELETE' }, options)),
    upload: (path, file) => {
      const form = new FormData();
      form.append('file', file);
      return request(path, { method: 'POST', body: form });
    },
    fileUrl: (relativePath, isPublic = false) => {
      if (!relativePath) return '';
      if (isPublic) return `${API_BASE}/uploads/${relativePath}`;
      const [folder, ...parts] = relativePath.split('/');
      return `${API_BASE}/api/files/${folder}/${parts.join('/')}`;
    },
    baseUrl: API_BASE,
  };

  function guard(role) {
    const user = auth.user;
    if (!auth.token || !user) {
      location.href = 'index.html';
      return null;
    }
    if (role && user.role !== role) {
      location.href = user.role === 'admin' ? 'admin.html' : 'mahasiswa.html';
      return null;
    }
    return user;
  }

  const statusLabel = {
    pending: 'Menunggu Verifikasi',
    verified: 'Terverifikasi',
    rejected: 'Ditolak',
  };

  function statusBadge(status) {
    return `<span class="badge badge-${status}">${statusLabel[status] || status}</span>`;
  }

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(message, type = 'info') {
    let host = document.getElementById('toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toast-host';
      host.className = 'toast-host';
      document.body.appendChild(host);
    }
    const item = document.createElement('div');
    item.className = `toast toast-${type}`;
    item.textContent = message;
    host.appendChild(item);
    requestAnimationFrame(() => item.classList.add('show'));
    setTimeout(() => {
      item.classList.remove('show');
      setTimeout(() => item.remove(), 300);
    }, 3200);
  }

  function confirmAction(message) {
    return window.confirm(message);
  }

  global.Archievo = {
    api, auth, guard, statusBadge, statusLabel,
    formatDate, escapeHtml, toast, confirmAction,
  };
})(window);
