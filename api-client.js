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

  function formatDateTime(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('id-ID', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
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

  /* Dialog konfirmasi kustom (menggantikan window.confirm).
     Selalu tampil di tengah layar, memakai bahasa visual panel Archievo. */
  const CONFIRM_DEFAULTS = {
    title: 'Konfirmasi',
    confirmText: 'Ya, lanjutkan',
    cancelText: 'Batal',
    tone: 'danger', // 'danger' | 'primary'
  };

  const CONFIRM_ICONS = {
    danger: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 8v5"/><circle cx="12" cy="16.5" r=".6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="9"/></svg>',
    primary: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 8 6 12l4 4M6 12h8"/></svg>',
  };

  let confirmSeq = 0;
  let activeConfirm = null; // { node, dismiss } — dialog yang sedang terbuka

  function confirmAction(message, options = {}) {
    const config = Object.assign({}, CONFIRM_DEFAULTS, options);
    const tone = config.tone === 'primary' ? 'primary' : 'danger';
    const seq = ++confirmSeq;

    // Hanya satu dialog sekaligus: dialog lama ditutup tanpa melanjutkan aksinya.
    if (activeConfirm) activeConfirm.dismiss();

    return new Promise((resolve) => {
      const previousFocus = document.activeElement;
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop modal-backdrop-confirm';
      backdrop.innerHTML = `
        <div class="modal modal-confirm" role="alertdialog" aria-modal="true"
             aria-labelledby="confirm-dialog-title-${seq}" aria-describedby="confirm-dialog-text-${seq}">
          <span class="confirm-icon confirm-icon-${tone}" aria-hidden="true">${CONFIRM_ICONS[tone]}</span>
          <h2 id="confirm-dialog-title-${seq}">${escapeHtml(config.title)}</h2>
          <p class="confirm-text" id="confirm-dialog-text-${seq}">${escapeHtml(message)}</p>
          <div class="modal-actions">
            <button class="btn ghost" type="button" data-confirm="cancel">${escapeHtml(config.cancelText)}</button>
            <button class="btn confirm-${tone}" type="button" data-confirm="ok">${escapeHtml(config.confirmText)}</button>
          </div>
        </div>`;
      document.body.appendChild(backdrop);
      requestAnimationFrame(() => {
        if (backdrop.isConnected) backdrop.classList.add('open');
      });

      const cancelButton = backdrop.querySelector('[data-confirm="cancel"]');
      const okButton = backdrop.querySelector('[data-confirm="ok"]');
      let settled = false;

      function close(result) {
        if (settled) return;
        settled = true;
        if (activeConfirm && activeConfirm.node === backdrop) activeConfirm = null;
        document.removeEventListener('keydown', onKeydown, true);
        backdrop.classList.remove('open');
        setTimeout(() => backdrop.remove(), 180);
        if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
          previousFocus.focus();
        }
        resolve(result);
      }

      function onKeydown(event) {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close(false);
        }
      }

      activeConfirm = { node: backdrop, dismiss: () => close(false) };

      // Fokus awal di tombol batal supaya Enter tidak langsung mengeksekusi aksi.
      cancelButton.focus();
      document.addEventListener('keydown', onKeydown, true);

      cancelButton.addEventListener('click', () => close(false));
      okButton.addEventListener('click', () => close(true));
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) close(false);
      });
    });
  }

  /* ---------- Dokumentasi tambahan (banyak berkas per pengajuan) ----------
     Dipakai form tambah/edit prestasi, organisasi, dan pelatihan (mahasiswa
     maupun admin). Berkas dipilih dulu (bisa banyak), lalu diunggah setelah
     record tersimpan lewat `upload(recordId)`. */
  const DOC_TEXT = {
    title: 'Dokumentasi',
    hint: 'Unggah beberapa foto pendukung (JPG, PNG · maks. 5 MB per berkas).',
    add: 'Tambah dokumentasi',
    pending: 'Siap diunggah',
    remove: 'Hapus',
    confirmDelete: 'Hapus berkas dokumentasi ini?',
    deleted: 'Dokumentasi dihapus.',
    typeError: 'Berkas dokumentasi harus berupa JPG atau PNG.',
    sizeError: 'Ukuran berkas maksimum 5 MB.',
    uploadFail: 'Berkas gagal diunggah.',
    saved: 'Dokumentasi tersimpan.',
    openFail: 'Berkas tidak dapat dibuka.',
  };
  const DOC_TYPES = ['image/jpeg', 'image/png'];
  const DOC_MAX_BYTES = 5 * 1024 * 1024;
  const DOC_PATH = (kind, id) => `/api/documentation/${kind}/${id}`;

  function docSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  /* ---------- Kolom unggah berkas (dropzone "Pilih berkas atau seret") ----------
     Dipakai form tambah/edit prestasi, organisasi, dan pelatihan mahasiswa.
     Mendukung satu berkas atau banyak berkas (options.multiple). */
  const FILE_FIELD_TEXT = {
    placeholder: 'Pilih berkas atau seret ke sini',
    hint: 'PDF, JPG, atau PNG · maks. 5 MB',
    clear: 'Batalkan berkas',
    remove: 'Hapus',
    typeError: 'Berkas harus berupa PDF, JPG, atau PNG.',
    sizeError: 'Ukuran berkas maksimum 5 MB.',
    count: (total) => `${total} berkas dipilih`,
  };
  const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
  const FILE_MAX_BYTES = 5 * 1024 * 1024;

  function fileFieldHtml(options = {}) {
    const text = Object.assign({}, FILE_FIELD_TEXT, options.text);
    const accept = options.accept || '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
    return `
      <div class="field full file-field" data-file-field>
        <span class="field-label">${escapeHtml(options.label || '')}</span>
        <label class="file-drop" data-file-drop>
          <svg class="ico" aria-hidden="true"><use href="#i-upload"/></svg>
          <span class="file-drop-text"><b data-file-name>${escapeHtml(text.placeholder)}</b><small>${escapeHtml(text.hint)}</small></span>
          <input class="file-input" type="file" accept="${escapeHtml(accept)}"${options.multiple ? ' multiple' : ''} data-file-input />
        </label>
        <div class="file-meta">
          <p class="file-hint" data-file-hint role="status" aria-live="polite"></p>
          <button class="file-clear" type="button" data-file-clear hidden>${escapeHtml(text.clear)}</button>
        </div>
        <ul class="file-queue" data-file-queue hidden></ul>
      </div>`;
  }

  function bindFileField(scope, options = {}) {
    const root = options.root || scope.querySelector('[data-file-field]');
    const text = Object.assign({}, FILE_FIELD_TEXT, options.text);
    if (!root) return { files: () => [], file: () => null, clear: () => {} };

    const drop = root.querySelector('[data-file-drop]');
    const input = root.querySelector('[data-file-input]');
    const nameNode = root.querySelector('[data-file-name]');
    const hint = root.querySelector('[data-file-hint]');
    const clear = root.querySelector('[data-file-clear]');
    const queue = root.querySelector('[data-file-queue]');
    const multiple = Boolean(options.multiple);
    const allowed = options.types || FILE_TYPES;
    let selected = [];

    function setHint(message, isError = false) {
      hint.textContent = message;
      hint.classList.toggle('is-error', isError);
    }

    function updateLabel() {
      if (!selected.length) nameNode.textContent = text.placeholder;
      else if (multiple && selected.length > 1) nameNode.textContent = text.count(selected.length);
      else nameNode.textContent = selected[0].name;
      drop.classList.toggle('has-file', selected.length > 0);
      clear.hidden = selected.length === 0;
    }

    function renderQueue() {
      if (!multiple) { queue.hidden = true; queue.innerHTML = ''; return; }
      queue.innerHTML = selected.map((file, index) => `<li class="doc-item is-pending">
          <span class="doc-open is-static">${escapeHtml(file.name)}</span>
          <span class="doc-size">${escapeHtml(docSize(file.size))}</span>
          <button class="doc-remove" type="button" data-file-remove="${index}" aria-label="${escapeHtml(text.remove)}: ${escapeHtml(file.name)}"><svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg> <span>${escapeHtml(text.remove)}</span></button>
        </li>`).join('');
      queue.hidden = selected.length === 0;
      queue.querySelectorAll('[data-file-remove]').forEach((button) => {
        button.addEventListener('click', () => {
          selected.splice(Number(button.dataset.fileRemove), 1);
          if (!selected.length) return reset();
          updateLabel();
          renderQueue();
        });
      });
    }

    function choose(fileList) {
      let rejected = '';
      const accepted = [];
      [...fileList].forEach((file) => {
        if (!allowed.includes((file.type || '').toLowerCase())) { rejected = text.typeError; return; }
        if (file.size > FILE_MAX_BYTES) { rejected = text.sizeError; return; }
        accepted.push(file);
      });
      selected = multiple ? [...selected, ...accepted] : accepted.slice(0, 1);
      if (rejected) setHint(rejected, true);
      else if (accepted.length) setHint('');
      updateLabel();
      renderQueue();
    }

    function reset() {
      selected = [];
      input.value = '';
      setHint('');
      updateLabel();
      renderQueue();
    }

    input.addEventListener('change', () => {
      if (input.files?.length) choose(input.files);
      input.value = '';
    });
    clear.addEventListener('click', reset);
    drop.addEventListener('dragover', (event) => { event.preventDefault(); drop.classList.add('is-drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
    drop.addEventListener('drop', (event) => {
      event.preventDefault();
      drop.classList.remove('is-drag');
      if (event.dataTransfer?.files?.length) choose(event.dataTransfer.files);
    });

    reset();

    return {
      files: () => [...selected],
      file: () => selected[0] || null,
      clear: reset,
    };
  }

  function documentationFieldHtml(options = {}) {
    const text = Object.assign({}, DOC_TEXT, options.text);
    return `
      <div class="field full doc-field" data-doc-field>
        <span class="field-label">${escapeHtml(text.title)}</span>
        <p class="doc-hint">${escapeHtml(text.hint)}</p>
        <ul class="doc-list" data-doc-list hidden></ul>
        <div class="doc-actions">
          <button class="doc-add" type="button" data-doc-add><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg> <span>${escapeHtml(text.add)}</span></button>
          <input class="file-input" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" multiple data-doc-input />
        </div>
        <p class="doc-hint" data-doc-message role="status" aria-live="polite"></p>
      </div>`;
  }

  function bindDocumentationField(scope, options = {}) {
    const root = options.root || scope.querySelector('[data-doc-field]');
    const text = Object.assign({}, DOC_TEXT, options.text);
    if (!root) return { upload: async () => ({ ok: 0, failed: 0 }), count: () => 0 };

    const list = root.querySelector('[data-doc-list]');
    const input = root.querySelector('[data-doc-input]');
    const addButton = root.querySelector('[data-doc-add]');
    const message = root.querySelector('[data-doc-message]');
    const kind = options.kind;
    let recordId = options.recordId || null;
    let existing = Array.isArray(options.existing) ? [...options.existing] : [];
    let queued = [];

    function setMessage(value, isError = false) {
      message.textContent = value;
      message.classList.toggle('is-error', isError);
    }

    function render() {
      const stored = existing.map((doc) => `<li class="doc-item">
          <button class="doc-open" type="button" data-doc-open="${escapeHtml(doc.file_path || '')}">${escapeHtml(doc.file_name)}</button>
          <span class="doc-size">${escapeHtml(docSize(Number(doc.file_size)))}</span>
          <button class="doc-remove" type="button" data-doc-delete="${escapeHtml(String(doc.id))}" aria-label="${escapeHtml(text.remove)}: ${escapeHtml(doc.file_name)}"><svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg> <span>${escapeHtml(text.remove)}</span></button>
        </li>`);
      const pending = queued.map((file, index) => `<li class="doc-item is-pending">
          <span class="doc-open is-static">${escapeHtml(file.name)}</span>
          <span class="doc-size">${escapeHtml(docSize(file.size))}</span>
          <span class="doc-pending">${escapeHtml(text.pending)}</span>
          <button class="doc-remove" type="button" data-doc-cancel="${index}" aria-label="${escapeHtml(text.remove)}: ${escapeHtml(file.name)}"><svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg> <span>${escapeHtml(text.remove)}</span></button>
        </li>`);
      list.innerHTML = [...stored, ...pending].join('');
      list.hidden = stored.length + pending.length === 0;
      list.querySelectorAll('[data-doc-open]').forEach((button) => {
        if (!button.dataset.docOpen) return;
        button.addEventListener('click', () => openFile(button.dataset.docOpen));
      });
      list.querySelectorAll('[data-doc-delete]').forEach((button) => {
        button.addEventListener('click', () => removeExisting(button));
      });
      list.querySelectorAll('[data-doc-cancel]').forEach((button) => {
        button.addEventListener('click', () => {
          queued.splice(Number(button.dataset.docCancel), 1);
          render();
        });
      });
    }

    async function openFile(path) {
      try {
        const response = await fetch(api.fileUrl(path), {
          headers: { Authorization: `Bearer ${auth.token}` },
        });
        if (!response.ok) throw new Error(text.openFail);
        const url = URL.createObjectURL(await response.blob());
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (error) {
        toast(error.message || text.openFail, 'error');
      }
    }

    async function removeExisting(button) {
      if (!recordId) return;
      if (!(await confirmAction(text.confirmDelete))) return;
      button.disabled = true;
      try {
        await api.del(`${DOC_PATH(kind, recordId)}/${button.dataset.docDelete}`);
        existing = existing.filter((doc) => String(doc.id) !== button.dataset.docDelete);
        toast(text.deleted, 'success');
        render();
      } catch (error) {
        button.disabled = false;
        toast(error.message, 'error');
      }
    }

    function queueFiles(fileList) {
      let rejected = '';
      [...fileList].forEach((file) => {
        if (!DOC_TYPES.includes((file.type || '').toLowerCase())) { rejected = text.typeError; return; }
        if (file.size > DOC_MAX_BYTES) { rejected = text.sizeError; return; }
        queued.push(file);
      });
      setMessage(rejected, Boolean(rejected));
      render();
    }

    async function loadExisting() {
      if (!recordId || !kind) return;
      try {
        const docs = await api.get(DOC_PATH(kind, recordId));
        existing = Array.isArray(docs) ? docs : [];
        render();
      } catch { /* daftar dokumentasi bersifat opsional */ }
    }

    async function upload(targetId) {
      const id = targetId || recordId;
      if (!queued.length) return { ok: 0, failed: 0 };
      if (!id) {
        toast(text.uploadFail, 'error');
        return { ok: 0, failed: queued.length };
      }
      recordId = id;
      let ok = 0;
      let failed = 0;
      for (const file of [...queued]) {
        try {
          const saved = await api.upload(DOC_PATH(kind, id), file);
          existing.push(saved);
          queued = queued.filter((item) => item !== file);
          ok += 1;
          render();
        } catch (error) {
          failed += 1;
          toast(`${text.uploadFail} ${file.name}. ${error.message}`, 'error');
        }
      }
      setMessage('');
      return { ok, failed };
    }

    addButton.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      if (input.files?.length) queueFiles(input.files);
      input.value = '';
    });

    render();
    if (recordId) loadExisting();

    return {
      upload,
      count: () => queued.length,
      existing: () => existing,
      reload: loadExisting,
    };
  }

  global.Archievo = {
    api, auth, guard, statusBadge, statusLabel,
    formatDate, escapeHtml, toast, confirmAction,
    fileFieldHtml, bindFileField,
    documentationFieldHtml, bindDocumentationField,
  };
})(window);
