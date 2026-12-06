/* Dashboard admin: statistik, verifikasi pengajuan, data mahasiswa, laporan, activity log. */
(function () {
  'use strict';
  const { api, auth, guard, statusBadge, statusLabel, formatDate, escapeHtml, toast, confirmAction } = window.Archievo;

  const user = guard('admin');
  if (!user) return;

  const titles = {
    dashboard: 'Dashboard', verifikasi: 'Verifikasi Dokumen', mahasiswa: 'Data Mahasiswa',
    laporan: 'Laporan Prestasi', aktivitas: 'Aktivitas Sistem',
  };
  const KIND_LABEL = { achievement: 'Prestasi', organization: 'Organisasi', training: 'Pelatihan' };

  const host = document.getElementById('view-host');
  const pageTitle = document.getElementById('page-title');
  const greeting = document.getElementById('greeting');
  const quickActions = document.getElementById('quick-actions');
  const pendingCount = document.getElementById('pending-count');

  function closeModal() {
    document.getElementById('modal-backdrop')?.remove();
  }

  function openModal(html) {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.id = 'modal-backdrop';
    backdrop.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(backdrop);
    requestAnimationFrame(() => backdrop.classList.add('open'));
    backdrop.addEventListener('click', (event) => { if (event.target === backdrop) closeModal(); });
    return backdrop;
  }

  function bars(rows, labelKey) {
    if (!rows || !rows.length) return '<div class="empty">Belum ada data.</div>';
    const max = Math.max(...rows.map((r) => Number(r.total) || 0), 1);
    return `<div class="chart">${rows.map((r) => `
      <div class="bar" title="${escapeHtml(r[labelKey] ?? 'Tanpa label')}: ${r.total}">
        <i style="height:${Math.max(4, (Number(r.total) / max) * 100)}%"></i>
        <span>${escapeHtml(String(r[labelKey] ?? '—'))}</span>
      </div>`).join('')}</div>`;
  }

  async function refreshPending() {
    try {
      const data = await api.get('/api/admin/submissions?status=pending&per_page=1');
      pendingCount.textContent = data.meta.total;
      pendingCount.classList.toggle('hidden', !data.meta.total);
    } catch { /* diamkan */ }
  }

  const routes = {};

  function render(view) {
    if (!routes[view]) view = 'dashboard';
    pageTitle.textContent = titles[view];
    quickActions.innerHTML = '';
    document.querySelectorAll('#side-nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
    host.innerHTML = '<div class="card section empty">Memuat…</div>';
    routes[view]().catch((error) => {
      host.innerHTML = `<div class="card section empty">${escapeHtml(error.message)}</div>`;
    });
  }

  window.addEventListener('hashchange', () => render(location.hash.replace('#', '') || 'dashboard'));

  /* ---------- DASHBOARD ---------- */
  routes.dashboard = async () => {
    const stats = await api.get('/api/admin/stats');
    const latest = await api.get('/api/admin/submissions?per_page=5');
    greeting.textContent = `Halo, ${user.name}. Berikut ringkasan sistem hari ini.`;
    quickActions.innerHTML = '<button class="btn small" data-go="verifikasi" type="button">Tinjau pengajuan</button>';
    quickActions.querySelector('[data-go]').addEventListener('click', () => { location.hash = '#verifikasi'; });

    host.innerHTML = `
      <div class="stats">
        <div class="stat"><b>${stats.students}</b><span>Mahasiswa</span></div>
        <div class="stat"><b>${stats.achievements}</b><span>Prestasi</span></div>
        <div class="stat warn"><b>${stats.pending}</b><span>Menunggu</span></div>
        <div class="stat accent"><b>${stats.verified}</b><span>Terverifikasi</span></div>
        <div class="stat danger"><b>${stats.rejected}</b><span>Ditolak</span></div>
      </div>
      <div class="card section" style="margin-bottom:18px">
        <h2>Prestasi per kategori</h2>
        ${bars(stats.achievements_by_category, 'category')}
      </div>
      <div class="grid-2">
        <div class="card section">
          <h2>Prestasi per tahun</h2>
          ${bars(stats.achievements_by_year, 'year')}
        </div>
        <div class="card section">
          <h2>Mahasiswa per program studi</h2>
          ${(stats.students_by_program || []).length
            ? stats.students_by_program.map((row) => `
              <div class="list-item"><span>${escapeHtml(row.study_program || 'Belum diisi')}</span><b>${row.total}</b></div>`).join('')
            : '<div class="empty">Belum ada data.</div>'}
        </div>
      </div>
      <div class="card section" style="margin-top:18px">
        <h2>Pengajuan terbaru</h2>
        <div id="recent"></div>
      </div>`;

    const recent = document.getElementById('recent');
    recent.innerHTML = latest.items.length
      ? `<table><thead><tr><th>Jenis</th><th>Judul</th><th>Mahasiswa</th><th>Status</th></tr></thead><tbody>
        ${latest.items.map((row) => `<tr>
          <td class="muted">${KIND_LABEL[row.kind] || row.kind}</td>
          <td><b>${escapeHtml(row.title)}</b></td>
          <td class="muted">${escapeHtml(row.student_name)} · ${escapeHtml(row.nim || '—')}</td>
          <td>${statusBadge(row.verification_status)}</td>
        </tr>`).join('')}</tbody></table>`
      : '<div class="empty">Belum ada pengajuan.</div>';
  };

  /* ---------- VERIFIKASI ---------- */
  routes.verifikasi = async () => {
    const state = { page: 1, status: 'pending', kind: '', search: '' };
    greeting.textContent = 'Tinjau bukti, lalu verifikasi atau tolak dengan alasan.';

    host.innerHTML = `
      <div class="card section">
        <div class="filters">
          <input type="text" id="v-search" placeholder="Cari judul…" style="max-width:240px" />
          <select id="v-kind" style="max-width:180px">
            <option value="">Semua jenis</option>
            <option value="achievement">Prestasi</option>
            <option value="organization">Organisasi</option>
            <option value="training">Pelatihan</option>
          </select>
          <select id="v-status" style="max-width:190px">
            <option value="pending">Menunggu Verifikasi</option>
            <option value="verified">Terverifikasi</option>
            <option value="rejected">Ditolak</option>
            <option value="">Semua status</option>
          </select>
        </div>
        <div id="v-body"></div>
      </div>`;

    const body = document.getElementById('v-body');

    async function load() {
      body.innerHTML = '<div class="empty">Memuat…</div>';
      const params = new URLSearchParams({ page: state.page, per_page: 10 });
      if (state.status) params.set('status', state.status);
      if (state.kind) params.set('kind', state.kind);
      if (state.search) params.set('search', state.search);
      try {
        const data = await api.get(`/api/admin/submissions?${params}`);
        if (!data.items.length) {
          body.innerHTML = '<div class="empty">Tidak ada pengajuan pada filter ini.</div>';
          return;
        }
        body.innerHTML = `
          <table>
            <thead><tr><th>Judul</th><th>Jenis</th><th>Mahasiswa</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>${data.items.map((row) => `
              <tr>
                <td><b>${escapeHtml(row.title)}</b>${row.rejection_reason ? `<div class="muted">${escapeHtml(row.rejection_reason)}</div>` : ''}</td>
                <td class="muted">${KIND_LABEL[row.kind] || row.kind}</td>
                <td class="muted">${escapeHtml(row.student_name)}<br>${escapeHtml(row.nim || '—')}</td>
                <td>${statusBadge(row.verification_status)}</td>
                <td><div class="actions">
                  <button class="btn ghost small" data-review="${row.kind}:${row.id}" type="button">Tinjau</button>
                  <button class="btn danger small" data-remove="${row.kind}:${row.id}" type="button">Hapus</button>
                </div></td>
              </tr>`).join('')}</tbody>
          </table>
          <div class="pagination">
            <span>${data.meta.total} pengajuan · hal ${data.meta.page}/${data.meta.pages || 1}</span>
            <button type="button" data-page="${data.meta.page - 1}" ${data.meta.page > 1 ? '' : 'disabled'}>‹</button>
            <button type="button" data-page="${data.meta.page + 1}" ${data.meta.page < data.meta.pages ? '' : 'disabled'}>›</button>
          </div>`;

        body.querySelectorAll('[data-page]').forEach((btn) =>
          btn.addEventListener('click', () => { state.page = Number(btn.dataset.page); load(); }));
        body.querySelectorAll('[data-review]').forEach((btn) =>
          btn.addEventListener('click', () => {
            const [kind, id] = btn.dataset.review.split(':');
            openReview(kind, Number(id), load);
          }));
        body.querySelectorAll('[data-remove]').forEach((btn) =>
          btn.addEventListener('click', async () => {
            if (!confirmAction('Hapus data ini secara permanen?')) return;
            const [kind, id] = btn.dataset.remove.split(':');
            try { await api.del(`/api/admin/submissions/${kind}/${id}`); toast('Data dihapus.', 'success'); load(); refreshPending(); }
            catch (error) { toast(error.message, 'error'); }
          }));
      } catch (error) {
        body.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
      }
    }

    document.getElementById('v-search').addEventListener('input', (event) => {
      state.search = event.target.value.trim(); state.page = 1;
      clearTimeout(load._t); load._t = setTimeout(load, 350);
    });
    document.getElementById('v-kind').addEventListener('change', (event) => {
      state.kind = event.target.value; state.page = 1; load();
    });
    document.getElementById('v-status').addEventListener('change', (event) => {
      state.status = event.target.value; state.page = 1; load();
    });
    load();
  };

  async function openReview(kind, id, done) {
    let item;
    try { item = await api.get(`/api/admin/submissions/${kind}/${id}`); }
    catch (error) { return toast(error.message, 'error'); }

    const detailRows = {
      achievement: [
        ['Kategori', item.category], ['Tingkat', item.competition_level], ['Penyelenggara', item.organizer],
        ['Tanggal', item.achievement_date], ['Peringkat', item.rank], ['Lokasi', item.location],
      ],
      organization: [
        ['Jabatan', item.position], ['Mulai', item.start_date], ['Selesai', item.end_date],
      ],
      training: [
        ['Jenis', item.type], ['Penyelenggara', item.organizer], ['Tanggal', item.event_date], ['Durasi', item.duration],
      ],
    }[kind] || [];

    const docs = (item.documents || []).map((doc) => `
        <div class="list-item">
          <span>${escapeHtml(doc.file_name)} <span class="muted">(${escapeHtml(doc.document_type)} · ${escapeHtml(doc.file_type || '')} · ${Math.round((doc.file_size || 0) / 1024)} KB)</span></span>
          <button type="button" class="btn ghost small" data-open-doc="${doc.id}" data-kind="${kind}">Buka</button>
        </div>`).join('') || '<div class="muted">Tidak ada dokumen.</div>';

    const modal = openModal(`
      <h2>Tinjau ${KIND_LABEL[kind] || kind}</h2>
      <p class="muted">${escapeHtml(item.title || item.organization_name)} · ${escapeHtml(item.student_name)} (${escapeHtml(item.nim || '—')})</p>
      <div style="margin-top:16px">
        ${detailRows.map(([label, value]) => `<div class="list-item"><span class="muted">${label}</span><span>${escapeHtml(value || '—')}</span></div>`).join('')}
        <div class="list-item"><span class="muted">Status</span><span>${statusBadge(item.verification_status)}</span></div>
        ${item.description ? `<div style="margin-top:12px"><label class="field-label">Deskripsi</label><p class="muted">${escapeHtml(item.description)}</p></div>` : ''}
        <div style="margin-top:16px"><label class="field-label">Dokumen bukti</label>${docs}</div>
      </div>
      <form id="review-form" style="margin-top:18px">
        <div class="field"><label class="field-label">Alasan penolakan (wajib bila menolak)</label>
          <textarea name="rejection_reason" maxlength="2000">${escapeHtml(item.rejection_reason || '')}</textarea></div>
        <div class="modal-actions">
          <button class="btn ghost" type="button" data-cancel>Batal</button>
          <button class="btn danger" type="button" data-reject>Tolak</button>
          <button class="btn emerald" type="button" data-approve>Verifikasi</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
    modal.querySelectorAll('[data-open-doc]').forEach((button) => {
      button.addEventListener('click', async () => {
        try {
          const kind = button.dataset.kind;
          const detailPath = kind === 'achievement'
            ? `${api.baseUrl}/api/achievements/documents/${button.dataset.openDoc}/file`
            : `${api.baseUrl}/api/files/admin/${kind}/${button.dataset.openDoc}`;
          const response = await fetch(detailPath, {
            headers: { Authorization: `Bearer ${auth.token}` },
          });
          const detail = await response.json();
          if (!response.ok) throw new Error(detail.detail || 'Gagal membuka file.');
          const fileResponse = kind === 'achievement'
            ? await fetch(`${api.baseUrl}/api/files/achievements/${detail.stored_name}`, {
                headers: { Authorization: `Bearer ${auth.token}` },
              })
            : await fetch(`${api.baseUrl}/api/files/${detail.path}`, {
                headers: { Authorization: `Bearer ${auth.token}` },
              });
          if (!fileResponse.ok) throw new Error('Tidak dapat mengambil file.');
          const blob = await fileResponse.blob();
          const url = URL.createObjectURL(blob);
          window.open(url, '_blank', 'noopener');
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (error) { toast(error.message, 'error'); }
      });
    });

    async function submit(status) {
      const reason = modal.querySelector('textarea[name="rejection_reason"]').value.trim();
      if (status === 'rejected' && !reason) {
        return toast('Alasan penolakan wajib diisi.', 'error');
      }
      try {
        await api.post(`/api/admin/submissions/${kind}/${id}/review`, {
          status, rejection_reason: status === 'rejected' ? reason : null,
        });
        toast(status === 'verified' ? 'Pengajuan diverifikasi.' : 'Pengajuan ditolak.', 'success');
        closeModal(); done(); refreshPending();
      } catch (error) { toast(error.message, 'error'); }
    }

    modal.querySelector('[data-approve]').addEventListener('click', () => submit('verified'));
    modal.querySelector('[data-reject]').addEventListener('click', () => submit('rejected'));
  }

  /* ---------- DATA MAHASISWA ---------- */
  routes.mahasiswa = async () => {
    const state = { page: 1, search: '' };
    greeting.textContent = 'Daftar seluruh mahasiswa terdaftar.';

    host.innerHTML = `
      <div class="card section">
        <div class="filters">
          <input type="text" id="m-search" placeholder="Cari nama, email, atau NIM…" style="max-width:300px" />
        </div>
        <div id="m-body"></div>
      </div>`;

    const body = document.getElementById('m-body');
    async function load() {
      body.innerHTML = '<div class="empty">Memuat…</div>';
      const params = new URLSearchParams({ page: state.page, per_page: 15 });
      if (state.search) params.set('search', state.search);
      try {
        const data = await api.get(`/api/admin/students?${params}`);
        if (!data.items.length) { body.innerHTML = '<div class="empty">Tidak ada mahasiswa.</div>'; return; }
        body.innerHTML = `
          <table>
            <thead><tr><th>Nama</th><th>NIM</th><th>Program Studi</th><th>Angkatan</th><th></th></tr></thead>
            <tbody>${data.items.map((row) => `<tr>
              <td><b>${escapeHtml(row.name)}</b><div class="muted">${escapeHtml(row.email)}</div></td>
              <td>${escapeHtml(row.nim)}</td>
              <td class="muted">${escapeHtml(row.study_program || '—')}</td>
              <td class="muted">${row.generation || '—'}</td>
              <td><a class="btn ghost small" href="portfolio.html?u=${encodeURIComponent(row.slug)}" target="_blank" rel="noopener">Portofolio</a></td>
            </tr>`).join('')}</tbody>
          </table>
          <div class="pagination">
            <span>${data.meta.total} mahasiswa · hal ${data.meta.page}/${data.meta.pages || 1}</span>
            <button type="button" data-page="${data.meta.page - 1}" ${data.meta.page > 1 ? '' : 'disabled'}>‹</button>
            <button type="button" data-page="${data.meta.page + 1}" ${data.meta.page < data.meta.pages ? '' : 'disabled'}>›</button>
          </div>`;
        body.querySelectorAll('[data-page]').forEach((btn) =>
          btn.addEventListener('click', () => { state.page = Number(btn.dataset.page); load(); }));
      } catch (error) { body.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`; }
    }

    document.getElementById('m-search').addEventListener('input', (event) => {
      state.search = event.target.value.trim(); state.page = 1;
      clearTimeout(load._t); load._t = setTimeout(load, 350);
    });
    load();
  };

  /* ---------- LAPORAN ---------- */
  routes.laporan = async () => {
    greeting.textContent = 'Rekap prestasi berdasarkan periode.';
    host.innerHTML = `
      <div class="card section">
        <h2>Laporan prestasi</h2>
        <div class="filters">
          <select id="r-year" style="max-width:160px"><option value="">Semua tahun</option></select>
          <select id="r-status" style="max-width:190px">
            <option value="">Semua status</option>
            <option value="verified">Terverifikasi</option>
            <option value="pending">Menunggu</option>
            <option value="rejected">Ditolak</option>
          </select>
          <button class="btn ghost small" id="r-export" type="button" style="margin-left:auto">Ekspor CSV</button>
        </div>
        <div id="r-body"></div>
      </div>`;

    const stats = await api.get('/api/admin/stats');
    const yearSelect = document.getElementById('r-year');
    (stats.achievements_by_year || []).forEach((row) => {
      yearSelect.insertAdjacentHTML('beforeend',
        `<option value="${row.year}">${row.year || 'Tidak diketahui'} (${row.total})</option>`);
    });

    const body = document.getElementById('r-body');
    async function load() {
      body.innerHTML = '<div class="empty">Memuat…</div>';
      const status = document.getElementById('r-status').value;
      try {
        const data = await api.get(`/api/admin/reports/achievements?per_page=50${yearSelect.value ? `&year=${yearSelect.value}` : ''}${status ? `&status=${status}` : ''}`);
        const rows = data.items;
        body.innerHTML = rows.length ? `
          <table>
            <thead><tr><th>Prestasi</th><th>Mahasiswa</th><th>Status</th><th>Diverifikasi</th></tr></thead>
            <tbody>${rows.map((row) => `<tr>
              <td><b>${escapeHtml(row.title)}</b></td>
              <td class="muted">${escapeHtml(row.student_name)} · ${escapeHtml(row.nim || '—')}</td>
              <td>${statusBadge(row.verification_status)}</td>
              <td class="muted">${formatDate(row.verified_at)}</td>
            </tr>`).join('')}</tbody>
          </table>
          <p class="muted" style="margin-top:12px">Total ${data.meta.total} prestasi · menampilkan ${rows.length}, halaman ${data.meta.page}/${data.meta.pages || 1}.</p>
          <div class="pagination">
            <button type="button" data-page="${data.meta.page - 1}" ${data.meta.has_prev ? '' : 'disabled'}>‹ Sebelumnya</button>
            <button type="button" data-page="${data.meta.page + 1}" ${data.meta.has_next ? '' : 'disabled'}>Berikutnya ›</button>
          </div>`
          : '<div class="empty">Tidak ada data pada filter ini.</div>';
      } catch (error) { body.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`; }
    }

    yearSelect.addEventListener('change', load);
    document.getElementById('r-status').addEventListener('change', load);
    document.getElementById('r-export').addEventListener('click', () => {
      const status = document.getElementById('r-status').value;
      const query = `${yearSelect.value ? `?year=${yearSelect.value}` : (status ? '?' : '')}${status ? `${yearSelect.value ? '&' : ''}status=${status}` : ''}`;
      window.open(`${api.baseUrl}/api/admin/reports/achievements.csv${query}`, '_blank');
    });
    load();
  };

  /* ---------- AKTIVITAS ---------- */
  routes.aktivitas = async () => {
    greeting.textContent = 'Jejak aksi penting di dalam sistem.';
    const data = await api.get('/api/admin/activity-logs?per_page=40');
    host.innerHTML = `
      <div class="card section">
        <h2>Activity log</h2>
        <div id="log-body"></div>
      </div>`;
    document.getElementById('log-body').innerHTML = data.items.length ? `
      <table>
        <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Keterangan</th></tr></thead>
        <tbody>${data.items.map((row) => `<tr>
          <td class="muted">${formatDate(row.created_at)}</td>
          <td>${escapeHtml(row.user_name || '—')}</td>
          <td><span class="badge badge-pending">${escapeHtml(row.action)}</span></td>
          <td class="muted">${escapeHtml(row.description || '')}</td>
        </tr>`).join('')}</tbody>
      </table>` : '<div class="empty">Belum ada aktivitas tercatat.</div>';
  };

  document.getElementById('logout-btn').addEventListener('click', () => {
    auth.clear();
    location.href = 'index.html';
  });

  greeting.textContent = `Halo, ${user.name}.`;
  refreshPending();
  render(location.hash.replace('#', '') || 'dashboard');
})();
