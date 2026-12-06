/* Dashboard mahasiswa: dashboard, profil, prestasi, organisasi, pelatihan, portofolio, notifikasi. */
(function () {
  'use strict';
  const { api, auth, guard, statusBadge, statusLabel, formatDate, escapeHtml, toast, confirmAction } = window.Archievo;

  const user = guard('student');
  if (!user) return;

  const titles = {
    dashboard: 'Dashboard', profil: 'Profil Saya', prestasi: 'Prestasi',
    organisasi: 'Organisasi', pelatihan: 'Pelatihan & Seminar',
    portofolio: 'Portofolio Saya', notifikasi: 'Notifikasi',
  };

  const CATEGORIES = ['Akademik', 'Nonakademik', 'Penelitian', 'Kompetisi', 'Organisasi', 'Pelatihan', 'Pengabdian Masyarakat', 'Seminar', 'Lainnya'];
  const LEVELS = ['Internasional', 'Nasional', 'Regional', 'Provinsi', 'Kabupaten/Kota', 'Universitas', 'Fakultas', 'Program Studi'];
  const TRAINING_TYPES = ['Pelatihan', 'Workshop', 'Seminar', 'Webinar', 'Kursus', 'Sertifikasi'];

  const host = document.getElementById('view-host');
  const pageTitle = document.getElementById('page-title');
  const greeting = document.getElementById('greeting');
  const quickActions = document.getElementById('quick-actions');
  const notifCount = document.getElementById('notif-count');

  /* ---------- util UI ---------- */
  const options = (list, selected) =>
    list.map((item) => `<option value="${escapeHtml(item)}"${item === selected ? ' selected' : ''}>${escapeHtml(item)}</option>`).join('');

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

  function closeModal() {
    const existing = document.getElementById('modal-backdrop');
    if (existing) existing.remove();
  }

  function pagination(meta) {
    return `<div class="pagination">
      <span>${meta.total} data · hal ${meta.page}/${meta.pages || 1}</span>
      <button type="button" data-page="${meta.page - 1}" ${meta.has_prev ? '' : 'disabled'}>‹</button>
      <button type="button" data-page="${meta.page + 1}" ${meta.has_next ? '' : 'disabled'}>›</button>
    </div>`;
  }

  function bindPagination(root, meta, onChange) {
    root.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => onChange(Number(btn.dataset.page)));
    });
  }

  async function refreshNotifCount() {
    try {
      const data = await api.get('/api/notifications?per_page=1');
      notifCount.textContent = data.unread;
      notifCount.classList.toggle('hidden', !data.unread);
    } catch { /* diamkan */ }
  }

  /* ---------- router hash ---------- */
  const routes = {};

  function render(view) {
    if (!routes[view]) view = 'dashboard';
    pageTitle.textContent = titles[view];
    quickActions.innerHTML = '';
    document.querySelectorAll('#side-nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
    host.innerHTML = '<div class="section card empty">Memuat…</div>';
    routes[view]().catch((error) => {
      host.innerHTML = `<div class="card section empty">${escapeHtml(error.message)}</div>`;
    });
  }

  window.addEventListener('hashchange', () => render(location.hash.replace('#', '') || 'dashboard'));

  /* ---------- DASHBOARD ---------- */
  routes.dashboard = async () => {
    const [dash, profile] = await Promise.all([api.get('/api/dashboard/student'), api.get('/api/profile')]);
    const c = dash.counters;
    greeting.textContent = `Selamat datang, ${profile.full_name}. Terakhir diperiksa hari ini.`;
    quickActions.innerHTML = `
      <button class="btn ghost small" data-go="portofolio">Lihat Portofolio</button>
      <button class="btn small" data-add="prestasi">+ Prestasi</button>
      <button class="btn small" data-add="organisasi">+ Organisasi</button>
      <button class="btn small" data-add="pelatihan">+ Pelatihan</button>`;
    quickActions.querySelector('[data-go]').addEventListener('click', () => { location.hash = '#portofolio'; });
    quickActions.querySelectorAll('[data-add]').forEach((btn) =>
      btn.addEventListener('click', () => { location.hash = '#' + btn.dataset.add; }));

    host.innerHTML = `
      <div class="stats">
        <div class="stat"><b>${c.achievements}</b><span>Total Prestasi</span></div>
        <div class="stat accent"><b>${c.verified}</b><span>Terverifikasi</span></div>
        <div class="stat warn"><b>${c.pending}</b><span>Menunggu Verifikasi</span></div>
        <div class="stat danger"><b>${c.rejected}</b><span>Ditolak</span></div>
      </div>
      <div class="grid-2">
        <div class="card section">
          <h2>Prestasi terbaru</h2>
          <div id="latest"></div>
        </div>
        <div class="card section">
          <h2>Kelengkapan profil</h2>
          <p class="muted">${profile.completeness}% lengkap</p>
          <div class="progress"><i style="width:${profile.completeness}%"></i></div>
          <p class="muted" style="margin-top:14px">Organisasi: ${c.organizations} · Pelatihan: ${c.trainings}</p>
          <button class="btn ghost small" data-go="profil" style="margin-top:10px">Lengkapi profil</button>
        </div>
      </div>`;

    host.querySelector('[data-go="profil"]').addEventListener('click', () => { location.hash = '#profil'; });

    const latest = document.getElementById('latest');
    latest.innerHTML = dash.latest_achievements.length
      ? dash.latest_achievements.map((row) => `
          <div class="list-item">
            <div><b>${escapeHtml(row.title)}</b><div class="muted">${formatDate(row.creation_alias)}</div></div>
            ${statusBadge(row.verification_status)}
          </div>`).join('')
      : '<div class="empty">Belum ada prestasi. Tambahkan prestasi pertamamu.</div>';
  };

  /* ---------- PROFIL ---------- */
  routes.profil = async () => {
    const p = await api.get('/api/profile');
    greeting.textContent = 'Kelola identitas akademik dan tautan profesionalmu.';

    host.innerHTML = `
      <div class="card section">
        <h2>Data profil <span class="badge badge-verified">${p.completeness}% lengkap</span></h2>
        <form id="profile-form" class="form-grid">
          <div class="field"><label class="field-label">Nama lengkap</label><input name="full_name" value="${escapeHtml(p.full_name)}" required></div>
          <div class="field"><label class="field-label">NIM</label><input name="nim" value="${escapeHtml(p.nim)}" disabled></div>
          <div class="field"><label class="field-label">Nomor telepon</label><input name="phone" value="${escapeHtml(p.phone || '')}" placeholder="08xx" /></div>
          <div class="field"><label class="field-label">Program studi</label><input name="study_program" value="${escapeHtml(p.study_program || '')}" /></div>
          <div class="field"><label class="field-label">Fakultas</label><input name="faculty" value="${escapeHtml(p.faculty || '')}" /></div>
          <div class="field"><label class="field-label">Angkatan</label><input name="generation" type="number" min="1900" max="2100" value="${p.generation || ''}" /></div>
          <div class="field full"><label class="field-label">Bio singkat</label><textarea name="bio" maxlength="1000">${escapeHtml(p.bio || '')}</textarea></div>
          <div class="field"><label class="field-label">Motto</label><input name="motto" value="${escapeHtml(p.motto || '')}" /></div>
          <div class="field"><label class="field-label">Alamat</label><input name="address" value="${escapeHtml(p.address || '')}" /></div>
          <div class="field"><label class="field-label">LinkedIn</label><input name="linkedin_url" value="${escapeHtml(p.linkedin_url || '')}" placeholder="https://linkedin.com/in/..." /></div>
          <div class="field"><label class="field-label">GitHub</label><input name="github_url" value="${escapeHtml(p.github_url || '')}" placeholder="https://github.com/..." /></div>
          <div class="field"><label class="field-label">Website / Instagram</label><input name="website_url" value="${escapeHtml(p.website_url || '')}" placeholder="https://..." /></div>
          <div class="field"><label class="field-label">Keahlian (pisahkan dengan koma)</label><input name="skills" value="${escapeHtml((p.skills || []).join(', '))}" /></div>
          <div class="field"><label class="field-label">Bahasa dikuasai</label><input name="languages" value="${escapeHtml((p.languages || []).join(', '))}" /></div>
          <div class="field"><label class="field-label">Publikasi portofolio</label>
            <select name="is_public"><option value="1"${p.is_public ? ' selected' : ''}>Publik</option><option value="0"${p.is_public ? '' : ' selected'}>Privat</option></select></div>
          <div class="field"><label class="field-label">Tampilkan kontak di portofolio</label>
            <select name="show_contact"><option value="0"${p.show_contact ? '' : ' selected'}>Sembunyikan</option><option value="1"${p.show_contact ? ' selected' : ''}>Tampilkan</option></select></div>
          <div class="full actions" style="margin-top:6px">
            <button class="btn" type="submit">Simpan perubahan</button>
            <label class="btn ghost small" style="cursor:pointer">Unggah foto<input type="file" id="photo-input" accept="image/png,image/jpeg" hidden></label>
            <label class="btn ghost small" style="cursor:pointer">Unggah CV (PDF)<input type="file" id="cv-input" accept="application/pdf" hidden></label>
          </div>
        </form>
      </div>`;

    const form = document.getElementById('profile-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const payload = {
        full_name: data.get('full_name'), phone: data.get('phone') || null,
        study_program: data.get('study_program') || null, faculty: data.get('faculty') || null,
        generation: data.get('generation') ? Number(data.get('generation')) : null,
        bio: data.get('bio') || null, motto: data.get('motto') || null, address: data.get('address') || null,
        linkedin_url: data.get('linkedin_url') || null, github_url: data.get('github_url') || null,
        website_url: data.get('website_url') || null,
        skills: (data.get('skills') || '').split(',').map((s) => s.trim()).filter(Boolean),
        languages: (data.get('languages') || '').split(',').map((s) => s.trim()).filter(Boolean),
        is_public: data.get('is_public') === '1', show_contact: data.get('show_contact') === '1',
      };
      try {
        await api.put('/api/profile', payload);
        toast('Profil tersimpan.', 'success');
        render('profil');
      } catch (error) { toast(error.message, 'error'); }
    });

    document.getElementById('photo-input').addEventListener('change', async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      try { await api.upload('/api/profile/photo', file); toast('Foto profil diperbarui.', 'success'); render('profil'); }
      catch (error) { toast(error.message, 'error'); }
    });

    document.getElementById('cv-input').addEventListener('change', async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      try { await api.upload('/api/profile/cv', file); toast('CV diperbarui.', 'success'); }
      catch (error) { toast(error.message, 'error'); }
    });
  };

  /* ---------- helper tabel generik ---------- */
  function listView(config) {
    return async function renderList() {
      const state = { page: 1, search: '', status: '', extra: '' };
      greeting.textContent = config.subtitle;

      host.innerHTML = `
        <div class="card section">
          <div class="filters">
            <input type="text" id="f-search" placeholder="Cari ${config.searchLabel}…" style="max-width:260px" />
            <select id="f-status" style="max-width:190px">
              <option value="">Semua status</option>
              <option value="pending">Menunggu Verifikasi</option>
              <option value="verified">Terverifikasi</option>
              <option value="rejected">Ditolak</option>
            </select>
            ${config.extraFilter || ''}
            <button class="btn small" id="btn-add" type="button" style="margin-left:auto">+ Tambah ${config.noun}</button>
          </div>
          <div id="list-body"></div>
        </div>`;

      const body = document.getElementById('list-body');
      const extraSelect = document.getElementById('f-extra');

      async function load() {
        body.innerHTML = '<div class="empty">Memuat…</div>';
        const params = new URLSearchParams({ page: state.page, per_page: 8 });
        if (state.search) params.set('search', state.search);
        if (state.status) params.set('status', state.status);
        if (state.extra && config.extraParam) params.set(config.extraParam, state.extra);
        try {
          const data = await api.get(`/api/${config.endpoint}?${params}`);
          if (!data.items.length) {
            body.innerHTML = `<div class="empty">Belum ada ${config.noun.toLowerCase()}. Klik “Tambah ${config.noun}”.</div>`;
            return;
          }
          body.innerHTML = `
            <table>
              <thead><tr><th>${config.titleHeader}</th><th>Detail</th><th>Status</th><th></th></tr></thead>
              <tbody>${data.items.map(config.row).join('')}</tbody>
            </table>
            ${pagination(data.meta)}`;
          bindPagination(body, data.meta, (page) => { state.page = page; load(); });
          body.querySelectorAll('[data-edit]').forEach((btn) =>
            btn.addEventListener('click', () => config.openForm(Number(btn.dataset.edit), load)));
          body.querySelectorAll('[data-del]').forEach((btn) =>
            btn.addEventListener('click', async () => {
              if (!confirmAction('Yakin ingin menghapus data ini? Tindakan tidak dapat dibatalkan.')) return;
              try { await api.del(`/api/${config.endpoint}/${btn.dataset.del}`); toast('Data dihapus.', 'success'); load(); refreshNotifCount(); }
              catch (error) { toast(error.message, 'error'); }
            }));
          config.afterRender?.(body, data.items, load);
        } catch (error) {
          body.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
        }
      }

      document.getElementById('f-search').addEventListener('input', (event) => {
        state.search = event.target.value.trim(); state.page = 1;
        clearTimeout(renderList._timer); renderList._timer = setTimeout(load, 350);
      });
      document.getElementById('f-status').addEventListener('change', (event) => {
        state.status = event.target.value; state.page = 1; load();
      });
      if (extraSelect) {
        extraSelect.addEventListener('change', (event) => {
          state.extra = event.target.value; state.page = 1; load();
        });
      }
      document.getElementById('btn-add').addEventListener('click', () => config.openForm(null, load));
      load();
    };
  }

  /* ---------- PRESTASI ---------- */
  const achievementRow = (row) => `
    <tr>
      <td><b>${escapeHtml(row.title)}</b>${row.rejection_reason ? `<div class="muted">Alasan: ${escapeHtml(row.rejection_reason)}</div>` : ''}</td>
      <td class="muted">${escapeHtml(row.category || '—')} · ${escapeHtml(row.competition_level || '—')} · ${row.year || '—'}</td>
      <td>${statusBadge(row.verification_status)}</td>
      <td><div class="actions">
        <button class="btn ghost small" data-edit="${row.id}" type="button">Edit</button>
        <button class="btn danger small" data-del="${row.id}" type="button">Hapus</button>
      </div></td>
    </tr>`;

  function achievementForm(item, done) {
    const value = (key, fallback = '') => escapeHtml(item?.[key] ?? fallback);
    const modal = openModal(`
      <h2>${item ? 'Edit' : 'Tambah'} prestasi</h2>
      <p class="muted">Data akan berstatus Menunggu Verifikasi setelah disimpan.</p>
      <form id="ach-form" class="form-grid" style="margin-top:16px">
        <div class="field full"><label class="field-label">Nama prestasi</label><input name="title" value="${value('title')}" required minlength="2" /></div>
        <div class="field"><label class="field-label">Kategori</label><select name="category">${options(CATEGORIES, item?.category)}</select></div>
        <div class="field"><label class="field-label">Tingkat</label><select name="competition_level">${options(LEVELS, item?.competition_level)}</select></div>
        <div class="field"><label class="field-label">Penyelenggara</label><input name="organizer" value="${value('organizer')}" /></div>
        <div class="field"><label class="field-label">Tanggal</label><input name="achievement_date" type="date" value="${value('achievement_date')}" /></div>
        <div class="field"><label class="field-label">Peringkat / pencapaian</label><input name="rank" value="${value('rank')}" /></div>
        <div class="field"><label class="field-label">Lokasi</label><input name="location" value="${value('location')}" /></div>
        <div class="field full"><label class="field-label">Deskripsi</label><textarea name="description">${value('description')}</textarea></div>
        <div class="field full"><label class="field-label">Unggah bukti (PDF/JPG/PNG, maks 5 MB)</label>
          <input type="file" id="ach-file" accept="application/pdf,image/png,image/jpeg" multiple /></div>
        <div class="modal-actions full">
          <button class="btn ghost" type="button" data-cancel>Batal</button>
          <button class="btn" type="submit">Simpan</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
    modal.querySelector('#ach-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      const payload = {
        title: data.get('title'), description: data.get('description') || null,
        category: data.get('category'), competition_level: data.get('competition_level'),
        organizer: data.get('organizer') || null, achievement_date: data.get('achievement_date') || null,
        rank: data.get('rank') || null, location: data.get('location') || null,
      };
      try {
        const saved = item
          ? await api.put(`/api/achievements/${item.id}`, payload)
          : await api.post('/api/achievements', payload);
        const files = document.getElementById('ach-file').files;
        for (const file of files) {
          await api.upload(`/api/achievements/${saved.id}/documents?document_type=certificate`, file);
        }
        toast('Prestasi tersimpan.', 'success');
        closeModal(); done();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  routes.prestasi = listView({
    endpoint: 'achievements', noun: 'Prestasi', titleHeader: 'Prestasi',
    searchLabel: 'nama prestasi', subtitle: 'Semua prestasi beserta status verifikasinya.',
    row: achievementRow,
    openForm: async (id, done) => {
      if (!id) return achievementForm(null, done);
      try { achievementForm(await api.get(`/api/achievements/${id}`), done); }
      catch (error) { toast(error.message, 'error'); }
    },
  });

  /* ---------- ORGANISASI ---------- */
  const organizationRow = (row) => `
    <tr>
      <td><b>${escapeHtml(row.organization_name)}</b>${row.rejection_reason ? `<div class="muted">Alasan: ${escapeHtml(row.rejection_reason)}</div>` : ''}</td>
      <td class="muted">${escapeHtml(row.position || '—')} · ${formatDate(row.start_date)} – ${formatDate(row.end_date)}</td>
      <td>${statusBadge(row.verification_status)}</td>
      <td><div class="actions">
        <button class="btn ghost small" data-edit="${row.id}" type="button">Edit</button>
        <button class="btn danger small" data-del="${row.id}" type="button">Hapus</button>
      </div></td>
    </tr>`;

  function organizationForm(item, done) {
    const value = (key) => escapeHtml(item?.[key] ?? '');
    const modal = openModal(`
      <h2>${item ? 'Edit' : 'Tambah'} organisasi</h2>
      <form id="org-form" class="form-grid" style="margin-top:16px">
        <div class="field full"><label class="field-label">Nama organisasi</label><input name="organization_name" value="${value('organization_name')}" required /></div>
        <div class="field"><label class="field-label">Jabatan</label><input name="position" value="${value('position')}" /></div>
        <div class="field"><label class="field-label">Periode mulai</label><input name="start_date" type="date" value="${value('start_date')}" /></div>
        <div class="field"><label class="field-label">Periode selesai</label><input name="end_date" type="date" value="${value('end_date')}" /></div>
        <div class="field full"><label class="field-label">Deskripsi kontribusi</label><textarea name="description">${value('description')}</textarea></div>
        <div class="field full"><label class="field-label">Foto / dokumen pendukung</label><input type="file" id="org-file" accept="application/pdf,image/png,image/jpeg" /></div>
        <div class="modal-actions full">
          <button class="btn ghost" type="button" data-cancel>Batal</button>
          <button class="btn" type="submit">Simpan</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
    modal.querySelector('#org-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      const payload = {
        organization_name: data.get('organization_name'), position: data.get('position') || null,
        start_date: data.get('start_date') || null, end_date: data.get('end_date') || null,
        description: data.get('description') || null,
      };
      try {
        const saved = item ? await api.put(`/api/organizations/${item.id}`, payload)
                           : await api.post('/api/organizations', payload);
        const file = document.getElementById('org-file').files[0];
        if (file) await api.upload(`/api/organizations/${saved.id}/document`, file);
        toast('Organisasi tersimpan.', 'success');
        closeModal(); done();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  routes.organisasi = listView({
    endpoint: 'organizations', noun: 'Organisasi', titleHeader: 'Organisasi',
    searchLabel: 'nama organisasi', subtitle: 'Pengalaman organisasi kemahasiswaan.',
    row: organizationRow,
    openForm: async (id, done) => {
      if (!id) return organizationForm(null, done);
      try { organizationForm(await api.get(`/api/organizations/${id}`), done); }
      catch (error) { toast(error.message, 'error'); }
    },
  });

  /* ---------- PELATIHAN ---------- */
  const trainingRow = (row) => `
    <tr>
      <td><b>${escapeHtml(row.title)}</b>${row.rejection_reason ? `<div class="muted">Alasan: ${escapeHtml(row.rejection_reason)}</div>` : ''}</td>
      <td class="muted">${escapeHtml(row.type || '—')} · ${escapeHtml(row.organizer || '—')} · ${formatDate(row.event_date)}</td>
      <td>${statusBadge(row.verification_status)}</td>
      <td><div class="actions">
        <button class="btn ghost small" data-edit="${row.id}" type="button">Edit</button>
        <button class="btn danger small" data-del="${row.id}" type="button">Hapus</button>
      </div></td>
    </tr>`;

  function trainingForm(item, done) {
    const value = (key) => escapeHtml(item?.[key] ?? '');
    const modal = openModal(`
      <h2>${item ? 'Edit' : 'Tambah'} pelatihan / seminar</h2>
      <form id="trn-form" class="form-grid" style="margin-top:16px">
        <div class="field full"><label class="field-label">Nama kegiatan</label><input name="title" value="${value('title')}" required /></div>
        <div class="field"><label class="field-label">Jenis</label><select name="type">${options(TRAINING_TYPES, item?.type)}</select></div>
        <div class="field"><label class="field-label">Penyelenggara</label><input name="organizer" value="${value('organizer')}" /></div>
        <div class="field"><label class="field-label">Tanggal</label><input name="event_date" type="date" value="${value('event_date')}" /></div>
        <div class="field"><label class="field-label">Durasi</label><input name="duration" value="${value('duration')}" placeholder="40 jam" /></div>
        <div class="field full"><label class="field-label">Deskripsi</label><textarea name="description">${value('description')}</textarea></div>
        <div class="field full"><label class="field-label">Sertifikat (PDF/JPG/PNG)</label><input type="file" id="trn-file" accept="application/pdf,image/png,image/jpeg" /></div>
        <div class="modal-actions full">
          <button class="btn ghost" type="button" data-cancel>Batal</button>
          <button class="btn" type="submit">Simpan</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
    modal.querySelector('#trn-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      const payload = {
        title: data.get('title'), type: data.get('type'), organizer: data.get('organizer') || null,
        event_date: data.get('event_date') || null, duration: data.get('duration') || null,
        description: data.get('description') || null,
      };
      try {
        const saved = item ? await api.put(`/api/trainings/${item.id}`, payload)
                           : await api.post('/api/trainings', payload);
        const file = document.getElementById('trn-file').files[0];
        if (file) await api.upload(`/api/trainings/${saved.id}/certificate`, file);
        toast('Pelatihan tersimpan.', 'success');
        closeModal(); done();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  routes.pelatihan = listView({
    endpoint: 'trainings', noun: 'Pelatihan', titleHeader: 'Kegiatan',
    searchLabel: 'nama kegiatan', subtitle: 'Pelatihan, workshop, seminar, dan sertifikasi.',
    row: trainingRow,
    extraFilter: `<select id="f-extra" style="max-width:170px"><option value="">Semua jenis</option>${options(TRAINING_TYPES)}</select>`,
    extraParam: 'kind',
    openForm: async (id, done) => {
      if (!id) return trainingForm(null, done);
      try { trainingForm(await api.get(`/api/trainings/${id}`), done); }
      catch (error) { toast(error.message, 'error'); }
    },
  });

  /* ---------- PORTOFOLIO ---------- */
  routes.portofolio = async () => {
    const profile = await api.get('/api/profile');
    greeting.textContent = 'Ini tampilan portofolio publik yang dapat dibagikan.';
    const url = `${location.origin}${location.pathname.replace('mahasiswa.html', '')}portfolio.html?u=${encodeURIComponent(profile.slug)}`;
    const qr = `${api.baseUrl}/api/portfolio/${profile.slug}/qr?base_url=${encodeURIComponent(location.origin + location.pathname.replace('mahasiswa.html', ''))}`;

    host.innerHTML = `
      <div class="grid-2">
        <div class="card section">
          <h2>Bagikan portofolio <span class="badge badge-${profile.is_public ? 'verified' : 'rejected'}">${profile.is_public ? 'Publik' : 'Privat'}</span></h2>
          <p class="muted">Hanya data terverifikasi yang tampil di halaman publik.</p>
          <div class="field" style="margin-top:14px">
            <label class="field-label">Tautan portofolio</label>
            <input type="text" id="portfolio-url" value="${escapeHtml(url)}" readonly />
          </div>
          <div class="actions">
            <button class="btn" id="open-portfolio" type="button">Buka portofolio</button>
            <button class="btn ghost" id="copy-link" type="button">Salin tautan</button>
          </div>
          ${profile.is_public ? '' : '<p class="muted" style="margin-top:12px">Portofolio sedang privat. Ubah di halaman Profil Saya untuk membagikannya.</p>'}
        </div>
        <div class="card section">
          <h2>QR Code</h2>
          <p class="muted">Pindai untuk membuka portofolio di perangkat lain.</p>
          <img src="${qr}" alt="QR Code portofolio" style="width:180px;height:180px;margin-top:12px;border-radius:10px;border:1px solid var(--line)" />
        </div>
      </div>`;

    document.getElementById('open-portfolio').addEventListener('click', () => window.open(url, '_blank'));
    document.getElementById('copy-link').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(url); toast('Tautan disalin.', 'success'); }
      catch { toast('Gagal menyalin. Salin manual dari kolom tautan.', 'error'); }
    });
  };

  /* ---------- NOTIFIKASI ---------- */
  routes.notifikasi = async () => {
    greeting.textContent = 'Status terbaru pengajuanmu.';
    const data = await api.get('/api/notifications?per_page=20');
    host.innerHTML = `
      <div class="card section">
        <h2>Notifikasi <button class="btn ghost small" id="read-all" type="button">Tandai semua dibaca</button></h2>
        <div id="notif-list"></div>
      </div>`;
    const list = document.getElementById('notif-list');
    const draw = (items) => {
      list.innerHTML = items.length ? items.map((n) => `
        <div class="list-item">
          <div><b>${escapeHtml(n.title)}</b><div class="muted">${escapeHtml(n.message)}</div>
            <div class="muted">${formatDate(n.created_at)}</div></div>
          ${n.is_read ? '<span class="badge badge-verified">Dibaca</span>' : '<span class="badge badge-pending">Baru</span>'}
        </div>`).join('') : '<div class="empty">Belum ada notifikasi.</div>';
    };
    draw(data.items);
    document.getElementById('read-all').addEventListener('click', async () => {
      try {
        await api.post('/api/notifications/read-all');
        toast('Semua notifikasi ditandai dibaca.', 'success');
        refreshNotifCount(); render('notifikasi');
      } catch (error) { toast(error.message, 'error'); }
    });
  };

  /* ---------- init ---------- */
  document.getElementById('logout-btn').addEventListener('click', () => {
    auth.clear();
    location.href = 'index.html';
  });

  greeting.textContent = `Halo, ${user.name}.`;
  refreshNotifCount();
  render(location.hash.replace('#', '') || 'dashboard');
})();
