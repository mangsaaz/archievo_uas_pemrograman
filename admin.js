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
  const CATEGORIES = ['Akademik', 'Nonakademik', 'Penelitian', 'Kompetisi', 'Organisasi', 'Pelatihan', 'Pengabdian Masyarakat', 'Lainnya'];
  const LEVELS = ['Internasional', 'Nasional', 'Regional', 'Provinsi', 'Kabupaten/Kota', 'Universitas', 'Fakultas', 'Program Studi'];

  const options = (list, selected) =>
    list.map((item) => `<option value="${escapeHtml(item)}"${item === selected ? ' selected' : ''}>${escapeHtml(item)}</option>`).join('');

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
    return `<div class="chart">${rows.map((r) => {
      const total = Number(r.total) || 0;
      const pct = Math.max(4, (total / max) * 100).toFixed(2);
      const label = String(r[labelKey] ?? '—');
      return `
      <div class="bar" title="${escapeHtml(label)}: ${total}">
        <span class="bar-label">${escapeHtml(label)}</span>
        <span class="bar-track"><i style="width:${pct}%"></i></span>
        <b class="bar-value">${total}</b>
      </div>`;
    }).join('')}</div>`;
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
    // Sapaan kembali ke mode teks biasa sebelum route mengisi ulang.
    greeting.classList.remove('greeting-identity');
    quickActions.innerHTML = '';
    document.querySelectorAll('#side-nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
    positionNavIndicator(true);
    host.innerHTML = '<div class="panel empty">Memuat…</div>';
    routes[view]().catch((error) => {
      host.innerHTML = `<div class="panel empty">${escapeHtml(error.message)}</div>`;
    });
  }

  window.addEventListener('hashchange', () => render(location.hash.replace('#', '') || 'dashboard'));

  /* ---------- DASHBOARD ---------- */
  routes.dashboard = async () => {
    const stats = await api.get('/api/admin/stats');
    const latest = await api.get('/api/admin/submissions?per_page=5');
    greeting.classList.add('greeting-identity');
    greeting.innerHTML = `
      <span class="identity-avatar" aria-hidden="true">
        <span>${escapeHtml((user.name || 'A').trim().slice(0, 1).toUpperCase())}</span>
      </span>
      <span class="identity-copy">
        <span class="identity-line">
          <span class="identity-welcome">Selamat datang kembali,</span>
          <strong class="identity-name">${escapeHtml(user.name || 'Administrator')}</strong>
        </span>
        <span class="identity-meta">Administrator<span class="identity-dot" aria-hidden="true"></span>Panel verifikasi archievo</span>
      </span>
      <span class="identity-status"><i aria-hidden="true"></i>Akun admin</span>`;
    quickActions.innerHTML = `
      <button class="btn ghost" data-go="laporan" type="button"><svg class="ico" aria-hidden="true"><use href="#i-book"/></svg> Lihat laporan</button>
      <button class="btn" data-go="verifikasi" type="button"><svg class="ico" aria-hidden="true"><use href="#i-verified"/></svg> Tinjau pengajuan</button>`;
    quickActions.querySelectorAll('[data-go]').forEach((btn) =>
      btn.addEventListener('click', () => { location.hash = '#' + btn.dataset.go; }));

    host.innerHTML = `
      <div class="stats">
        <div class="stat">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-team"/></svg></span>
          <b>${stats.students}</b><span>Mahasiswa</span>
        </div>
        <div class="stat">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-trophy"/></svg></span>
          <b>${stats.achievements}</b><span>Prestasi</span>
        </div>
        <div class="stat warn">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-clock"/></svg></span>
          <b>${stats.pending}</b><span>Menunggu</span>
        </div>
        <div class="stat accent">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-verified"/></svg></span>
          <b>${stats.verified}</b><span>Terverifikasi</span>
        </div>
        <div class="stat danger">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-x"/></svg></span>
          <b>${stats.rejected}</b><span>Ditolak</span>
        </div>
      </div>
      <section class="panel accent" style="margin-bottom:18px">
        <div class="panel-head">
          <div><h2>Prestasi per kategori</h2><p class="muted">Sebaran pengajuan berdasarkan kategori.</p></div>
        </div>
        ${bars(stats.achievements_by_category, 'category')}
      </section>
      <div class="grid-2">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Prestasi per tahun</h2><p class="muted">Tren pencapaian dari tahun ke tahun.</p></div>
          </div>
          ${bars(stats.achievements_by_year, 'year')}
        </section>
        <section class="panel">
          <div class="panel-head">
            <div><h2>Mahasiswa per program studi</h2><p class="muted">Distribusi mahasiswa terdaftar.</p></div>
          </div>
          ${(stats.students_by_program || []).length
            ? stats.students_by_program.map((row) => `
              <div class="list-item"><span>${escapeHtml(row.study_program || 'Belum diisi')}</span><b>${row.total}</b></div>`).join('')
            : '<div class="empty">Belum ada data.</div>'}
        </section>
      </div>
      <section class="panel" style="margin-top:18px">
        <div class="panel-head">
          <div><h2>Pengajuan terbaru</h2><p class="muted">Lima pengajuan terakhir yang masuk.</p></div>
          <button class="btn ghost small" data-go="verifikasi" type="button">Lihat semua <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>
        </div>
        <div id="recent"></div>
      </section>`;

    host.querySelectorAll('[data-go]').forEach((btn) =>
      btn.addEventListener('click', () => { location.hash = '#' + btn.dataset.go; }));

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
      <section class="panel accent">
        <div class="panel-head">
          <div><h2>Antrean verifikasi</h2><p class="muted">Tinjau bukti, lalu verifikasi atau tolak dengan alasan.</p></div>
        </div>
        <div class="filters">
          <div class="search-wrap">
            <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
            <input type="text" id="v-search" placeholder="Cari judul…" aria-label="Cari judul pengajuan" />
          </div>
          <select id="v-kind" aria-label="Filter jenis">
            <option value="">Semua jenis</option>
            <option value="achievement">Prestasi</option>
            <option value="organization">Organisasi</option>
            <option value="training">Pelatihan</option>
          </select>
          <select id="v-status" aria-label="Filter status">
            <option value="pending">Menunggu Verifikasi</option>
            <option value="verified">Terverifikasi</option>
            <option value="rejected">Ditolak</option>
            <option value="">Semua status</option>
          </select>
        </div>
        <div id="v-body"></div>
      </section>`;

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
            if (!(await confirmAction('Hapus data ini secara permanen?'))) return;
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
          <span>${escapeHtml(doc.file_name)} <span class="muted">(${escapeHtml(doc.document_type)}${doc.file_type ? ` · ${escapeHtml(doc.file_type)}` : ''}${doc.file_size ? ` · ${Math.round(doc.file_size / 1024)} KB` : ''})</span></span>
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
      <section class="panel accent">
        <div class="panel-head">
          <div><h2>Data mahasiswa</h2><p class="muted">Daftar seluruh mahasiswa terdaftar.</p></div>
        </div>
        <div class="filters">
          <div class="search-wrap">
            <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
            <input type="text" id="m-search" placeholder="Cari nama, email, atau NIM…" aria-label="Cari mahasiswa" />
          </div>
        </div>
        <div id="m-body"></div>
      </section>`;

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

  /* ---------- LAPORAN (CRUD prestasi) ---------- */
  async function openReportForm(item, done) {
    const isEdit = Boolean(item);
    const value = (key) => escapeHtml(item?.[key] ?? '');
    const statusOptions = [
      ['pending', 'Menunggu Verifikasi'],
      ['verified', 'Terverifikasi'],
      ['rejected', 'Ditolak'],
    ].map(([val, label]) =>
      `<option value="${val}"${item?.verification_status === val ? ' selected' : ''}>${label}</option>`).join('');

    const modal = openModal(`
      <h2>${isEdit ? 'Edit' : 'Tambah'} prestasi</h2>
      <p class="muted">${isEdit ? 'Perubahan langsung tersimpan ke laporan prestasi.' : 'Prestasi baru akan tercatat pada laporan dan portofolio mahasiswa.'}</p>
      <form id="report-form" class="form-grid" style="margin-top:16px">
        <div class="field full"><label class="field-label" for="report-user">Mahasiswa</label>
          <select id="report-user" name="user_id" ${isEdit ? 'disabled' : ''}><option value="">Memuat…</option></select></div>
        <div class="field full"><label class="field-label" for="report-title">Nama prestasi</label><input id="report-title" name="title" value="${value('title')}" required minlength="2" /></div>
        <div class="field"><label class="field-label">Kategori</label><select name="category">${options(CATEGORIES, item?.category)}</select></div>
        <div class="field"><label class="field-label">Tingkat</label><select name="competition_level">${options(LEVELS, item?.competition_level)}</select></div>
        <div class="field"><label class="field-label">Penyelenggara</label><input name="organizer" value="${value('organizer')}" /></div>
        <div class="field"><label class="field-label">Tanggal</label><input name="achievement_date" type="date" value="${value('achievement_date')}" /></div>
        <div class="field"><label class="field-label">Tahun</label><input name="year" type="number" min="1900" max="2100" value="${value('year')}" /></div>
        <div class="field"><label class="field-label">Peringkat / pencapaian</label><input name="rank" value="${value('rank')}" /></div>
        <div class="field full"><label class="field-label">Lokasi</label><input name="location" value="${value('location')}" /></div>
        <div class="field full"><label class="field-label">Deskripsi</label><textarea name="description">${value('description')}</textarea></div>
        <div class="field full"><label class="field-label">Status verifikasi</label><select name="verification_status">${statusOptions}</select></div>
        <div class="modal-actions full">
          <button class="btn ghost" type="button" data-cancel>Batal</button>
          <button class="btn" type="submit">Simpan</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);

    const userSelect = modal.querySelector('#report-user');
    if (isEdit) {
      userSelect.innerHTML = `<option value="${item.user_id}" selected>${escapeHtml(item.student_name || 'Mahasiswa')} (${escapeHtml(item.nim || '—')})</option>`;
    } else {
      try {
        const students = await api.get('/api/admin/students?per_page=100');
        if (!userSelect.isConnected) return;
        userSelect.innerHTML = '<option value="">Pilih mahasiswa…</option>' + students.items.map((s) =>
          `<option value="${s.id}">${escapeHtml(s.name)} — ${escapeHtml(s.nim || '—')}</option>`).join('');
      } catch (error) {
        userSelect.innerHTML = '<option value="">Gagal memuat mahasiswa</option>';
        toast(error.message, 'error');
      }
    }

    modal.querySelector('#report-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      const payload = {
        user_id: isEdit ? item.user_id : Number(data.get('user_id') || 0),
        title: data.get('title'),
        description: data.get('description') || null,
        category: data.get('category'),
        competition_level: data.get('competition_level'),
        organizer: data.get('organizer') || null,
        achievement_date: data.get('achievement_date') || null,
        year: data.get('year') ? Number(data.get('year')) : null,
        rank: data.get('rank') || null,
        location: data.get('location') || null,
        verification_status: data.get('verification_status'),
      };
      if (!isEdit && !payload.user_id) return toast('Pilih mahasiswa terlebih dahulu.', 'error');
      try {
        if (isEdit) await api.put(`/api/admin/reports/achievements/${item.id}`, payload);
        else await api.post('/api/admin/reports/achievements', payload);
        toast(isEdit ? 'Prestasi diperbarui.' : 'Prestasi ditambahkan.', 'success');
        closeModal(); done(); refreshPending();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  routes.laporan = async () => {
    const state = { page: 1 };
    greeting.textContent = 'Kelola dan rekap prestasi seluruh mahasiswa.';

    host.innerHTML = `
      <section class="panel accent">
        <div class="panel-head">
          <div><h2>Laporan prestasi</h2><p class="muted">Kelola dan rekap prestasi berdasarkan periode.</p></div>
        </div>
        <div class="filters">
          <div class="search-wrap">
            <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
            <input type="text" id="r-search" placeholder="Cari prestasi…" aria-label="Cari prestasi" />
          </div>
          <select id="r-year" aria-label="Filter tahun"><option value="">Semua tahun</option></select>
          <select id="r-status" aria-label="Filter status">
            <option value="">Semua status</option>
            <option value="verified">Terverifikasi</option>
            <option value="pending">Menunggu</option>
            <option value="rejected">Ditolak</option>
          </select>
          <div class="actions">
            <button class="btn ghost small" id="r-export" type="button"><svg class="ico" aria-hidden="true"><use href="#i-download"/></svg> Ekspor CSV</button>
            <button class="btn" id="r-add" type="button"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg> Tambah prestasi</button>
          </div>
        </div>
        <div id="r-body"></div>
      </section>`;

    const stats = await api.get('/api/admin/stats');
    const yearSelect = document.getElementById('r-year');
    const statusSelect = document.getElementById('r-status');
    const searchInput = document.getElementById('r-search');
    (stats.achievements_by_year || []).forEach((row) => {
      yearSelect.insertAdjacentHTML('beforeend',
        `<option value="${row.year}">${row.year || 'Tidak diketahui'} (${row.total})</option>`);
    });

    const body = document.getElementById('r-body');

    function currentQuery(perPage) {
      const params = new URLSearchParams({ page: state.page, per_page: perPage });
      const search = searchInput.value.trim();
      if (search) params.set('search', search);
      if (yearSelect.value) params.set('year', yearSelect.value);
      if (statusSelect.value) params.set('status', statusSelect.value);
      return params;
    }

    async function load() {
      body.innerHTML = '<div class="empty">Memuat…</div>';
      try {
        const data = await api.get(`/api/admin/reports/achievements?${currentQuery(20)}`);
        const rows = data.items;
        if (!rows.length) {
          if (state.page > 1 && (data.meta.pages || 1) < state.page) {
            state.page = Math.max(1, data.meta.pages || 1);
            return load();
          }
          body.innerHTML = '<div class="empty">Tidak ada data pada filter ini.</div>';
          return;
        }
        body.innerHTML = `
          <table>
            <thead><tr><th>Prestasi</th><th>Mahasiswa</th><th>Status</th><th>Diverifikasi</th><th>Aksi</th></tr></thead>
            <tbody>${rows.map((row) => `<tr>
              <td><b>${escapeHtml(row.title)}</b>${row.category ? `<div class="muted">${escapeHtml(row.category)} · ${escapeHtml(row.competition_level || '—')} · ${row.year || '—'}</div>` : ''}</td>
              <td class="muted">${escapeHtml(row.student_name)} · ${escapeHtml(row.nim || '—')}</td>
              <td>${statusBadge(row.verification_status)}</td>
              <td class="muted">${formatDate(row.verified_at)}</td>
              <td><div class="actions">
                <button class="btn ghost small" type="button" data-edit="${row.id}">Edit</button>
                <button class="btn danger small" type="button" data-del="${row.id}">Hapus</button>
              </div></td>
            </tr>`).join('')}</tbody>
          </table>
          <div class="pagination">
            <span>${data.meta.total} prestasi · hal ${data.meta.page}/${data.meta.pages || 1}</span>
            <button type="button" data-page="${data.meta.page - 1}" ${data.meta.has_prev ? '' : 'disabled'}>‹ Sebelumnya</button>
            <button type="button" data-page="${data.meta.page + 1}" ${data.meta.has_next ? '' : 'disabled'}>Berikutnya ›</button>
          </div>`;

        body.querySelectorAll('[data-page]').forEach((btn) =>
          btn.addEventListener('click', () => {
            const next = Number(btn.dataset.page);
            if (next < 1) return;
            state.page = next;
            load();
          }));
        body.querySelectorAll('[data-edit]').forEach((btn) =>
          btn.addEventListener('click', () => {
            const row = rows.find((r) => r.id === Number(btn.dataset.edit));
            openReportForm(row, load);
          }));
        body.querySelectorAll('[data-del]').forEach((btn) =>
          btn.addEventListener('click', async () => {
            if (!(await confirmAction('Hapus prestasi ini secara permanen?'))) return;
            try {
              await api.del(`/api/admin/reports/achievements/${btn.dataset.del}`);
              toast('Prestasi dihapus.', 'success');
              load(); refreshPending();
            } catch (error) { toast(error.message, 'error'); }
          }));
      } catch (error) {
        body.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
      }
    }

    searchInput.addEventListener('input', () => {
      clearTimeout(load._t);
      load._t = setTimeout(() => { state.page = 1; load(); }, 350);
    });
    yearSelect.addEventListener('change', () => { state.page = 1; load(); });
    statusSelect.addEventListener('change', () => { state.page = 1; load(); });
    document.getElementById('r-add').addEventListener('click', () => openReportForm(null, load));
    document.getElementById('r-export').addEventListener('click', async () => {
      const params = currentQuery(100);
      params.delete('page');
      params.delete('per_page');
      const qs = params.toString();
      try {
        const response = await fetch(`${api.baseUrl}/api/admin/reports/achievements.csv${qs ? `?${qs}` : ''}`, {
          headers: { Authorization: `Bearer ${auth.token}` },
        });
        if (!response.ok) throw new Error('Gagal mengunduh laporan.');
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'archievo-achievements.csv';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (error) { toast(error.message, 'error'); }
    });
    load();
  };

  /* ---------- AKTIVITAS ---------- */
  routes.aktivitas = async () => {
    greeting.textContent = 'Jejak aksi penting di dalam sistem.';
    const data = await api.get('/api/admin/activity-logs?per_page=40');
    host.innerHTML = `
      <section class="panel accent">
        <div class="panel-head">
          <div><h2>Activity log</h2><p class="muted">Jejak aksi penting di dalam sistem.</p></div>
        </div>
        <div id="log-body"></div>
      </section>`;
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

  /* ---------- init ---------- */
  /** Kunci penyimpanan preferensi sidebar. */
  const SIDEBAR_KEY = 'archievo_sidebar_collapsed';

  /** Mode rail (ikon saja) hanya masuk akal di desktop; di mobile nav jadi baris. */
  const desktopQuery = window.matchMedia('(min-width: 981px)');

  function readSidebarPref() {
    try { return localStorage.getItem(SIDEBAR_KEY) === '1'; } catch { return false; }
  }

  const navLinks = [...document.querySelectorAll('#side-nav a')];

  /* ---------- Indikator highlight geser di sidebar ---------- */
  const sideNav = document.getElementById('side-nav');
  let navIndicator = null;
  let navIndicatorInit = false;

  function ensureNavIndicator() {
    if (navIndicator || !sideNav) return navIndicator;
    navIndicator = document.createElement('span');
    navIndicator.className = 'nav-indicator';
    navIndicator.setAttribute('aria-hidden', 'true');
    sideNav.prepend(navIndicator);
    return navIndicator;
  }

  // animate=true -> geser mulus (pindah halaman); false -> ikuti layout langsung (resize/rail)
  function positionNavIndicator(animate) {
    if (!sideNav) return;
    const indicator = ensureNavIndicator();
    if (!indicator) return;
    const active = sideNav.querySelector('a.active');
    if (!active) { indicator.classList.remove('is-ready'); return; }
    const useAnim = animate && navIndicatorInit;
    if (!useAnim) indicator.style.transition = 'none';
    indicator.style.left = `${active.offsetLeft}px`;
    indicator.style.top = `${active.offsetTop}px`;
    indicator.style.width = `${active.offsetWidth}px`;
    indicator.style.height = `${active.offsetHeight}px`;
    indicator.classList.add('is-ready');
    navIndicatorInit = true;
    if (!useAnim) {
      void indicator.offsetWidth; // paksa reflow dengan transisi mati
      indicator.style.transition = '';
    }
  }

  if (sideNav && 'ResizeObserver' in window) {
    // Ikuti perubahan ukuran nav (mis. saat sidebar dianimasikan buka/tutup).
    new ResizeObserver(() => positionNavIndicator(false)).observe(sideNav);
  }
  positionNavIndicator(false);

  /** Tooltip rail: elemen tunggal di <body>, diposisikan dari rect link. */
  let navTip = null;

  function getNavTip() {
    if (!navTip) {
      navTip = document.createElement('div');
      navTip.className = 'nav-tip';
      navTip.setAttribute('role', 'presentation');
      document.body.appendChild(navTip);
    }
    return navTip;
  }

  function showNavTip(event) {
    const link = event.currentTarget;
    const label = link.dataset.label;
    if (!label) return;
    const tip = getNavTip();
    tip.textContent = label;
    tip.classList.add('show');
    const rect = link.getBoundingClientRect();
    const tipW = tip.offsetWidth;
    let x = rect.right + 10;
    if (x + tipW > window.innerWidth - 8) x = Math.max(8, window.innerWidth - tipW - 8);
    tip.style.left = `${Math.round(x)}px`;
    tip.style.top = `${Math.round(rect.top + rect.height / 2)}px`;
  }

  function hideNavTip() {
    if (navTip) navTip.classList.remove('show');
  }

  // Selama transisi collapse, posisi highlight harus ikut tiap frame.
  // rAF tracker ini menjamin kehalusan meski ResizeObserver telat menyala.
  function trackNavIndicator() {
    const start = performance.now();
    const step = () => {
      positionNavIndicator(false);
      if (performance.now() - start < 380) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function applySidebarState(collapsed) {
    const shell = document.getElementById('shell');
    const toggle = document.getElementById('sidebar-toggle');
    if (!shell || !toggle) return;

    const isRail = collapsed && desktopQuery.matches;
    shell.classList.toggle('sidebar-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.title = collapsed ? 'Tampilkan menu' : 'Sembunyikan menu';
    toggle.setAttribute('aria-label', toggle.title);

    navLinks.forEach((link) => {
      const labelEl = link.querySelector('.label');
      const label = link.dataset.label || (link.dataset.label = (labelEl || link).textContent.trim());
      if (isRail) {
        link.setAttribute('aria-label', label);
      } else {
        link.removeAttribute('aria-label');
      }
      link.removeEventListener('pointerenter', showNavTip);
      link.removeEventListener('focus', showNavTip);
      link.removeEventListener('pointerleave', hideNavTip);
      link.removeEventListener('blur', hideNavTip);
      if (isRail) {
        link.addEventListener('pointerenter', showNavTip);
        link.addEventListener('focus', showNavTip);
        link.addEventListener('pointerleave', hideNavTip);
        link.addEventListener('blur', hideNavTip);
      }
    });

    if (!isRail) hideNavTip();
  }

  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    const next = !document.getElementById('shell').classList.contains('sidebar-collapsed');
    applySidebarState(next);
    trackNavIndicator();
    hideNavTip();
    try { localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0'); } catch { /* diamkan */ }
  });

  window.addEventListener('scroll', hideNavTip, { passive: true });

  // Cegah animasi collapse berjalan saat halaman pertama dimuat.
  const shellEl = document.getElementById('shell');
  if (shellEl) shellEl.classList.add('no-anim');
  applySidebarState(readSidebarPref());
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (shellEl) shellEl.classList.remove('no-anim');
  }));
  desktopQuery.addEventListener('change', () => { applySidebarState(readSidebarPref()); trackNavIndicator(); });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    const keluar = await confirmAction('Apakah Anda yakin ingin logout?', {
      title: 'Keluar dari akun?',
      confirmText: 'Logout',
      cancelText: 'Batal',
      tone: 'primary',
    });
    if (!keluar) return;
    auth.clear();
    location.href = 'index.html';
  });

  greeting.textContent = `Halo, ${user.name}.`;
  refreshPending();
  render(location.hash.replace('#', '') || 'dashboard');
})();
