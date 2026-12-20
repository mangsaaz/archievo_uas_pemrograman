/* Dashboard mahasiswa: dashboard, profil, prestasi, organisasi, pelatihan, portofolio, notifikasi. */
(function () {
  'use strict';
  const { api, auth, guard, statusBadge, statusLabel, formatDate, escapeHtml, toast, confirmAction, fileFieldHtml, bindFileField, documentationFieldHtml, bindDocumentationField } = window.Archievo;
  const i18n = window.ArchievoI18n;
  const t = i18n.t;

  const user = guard('student');
  if (!user) return;
  if (user.language === 'id' || user.language === 'en') i18n.setLang(user.language);

  /* Versi aset halaman portofolio publik. Naikkan angka ini setiap portfolio.html/
     portfolio.js diubah, supaya tab portofolio yang dibuka dari dashboard tidak
     memakai cache lama. */
  const PORTFOLIO_BUILD = 'deck-8';
  const portfolioBase = () => `${location.origin}${location.pathname.replace('mahasiswa.html', '')}portfolio.html`;
  const portfolioPath = (slug) => `${portfolioBase()}?u=${encodeURIComponent(slug)}`;
  const portfolioPreviewUrl = (slug) => `${portfolioPath(slug)}&v=${PORTFOLIO_BUILD}`;

  const titles = {
    dashboard: 'title.dashboard', profil: 'title.profil', prestasi: 'title.prestasi',
    organisasi: 'title.organisasi', pelatihan: 'title.pelatihan',
    portofolio: 'title.portofolio', notifikasi: 'title.notifikasi', pengaturan: 'title.pengaturan',
    'portofolio-publik': 'title.portfolioPublic', 'portofolio-favorit': 'title.portfolioFavorite',
  };
  let currentView = 'dashboard';

  const CATEGORIES = ['Akademik', 'Nonakademik', 'Penelitian', 'Kompetisi', 'Organisasi', 'Pelatihan', 'Pengabdian Masyarakat', 'Lainnya'];
  const CATEGORY_LABELS = {
    'Akademik': 'Academic', 'Nonakademik': 'Non-academic', 'Penelitian': 'Research',
    'Kompetisi': 'Competition', 'Organisasi': 'Organization', 'Pelatihan': 'Training',
    'Pengabdian Masyarakat': 'Community Service', 'Lainnya': 'Other',
  };
  const LEVELS = ['Internasional', 'Nasional', 'Regional', 'Provinsi', 'Kabupaten/Kota', 'Universitas', 'Fakultas', 'Program Studi'];
  const LEVEL_LABELS = {
    'Internasional': 'International', 'Nasional': 'National', 'Regional': 'Regional',
    'Provinsi': 'Provincial', 'Kabupaten/Kota': 'Regency/City', 'Universitas': 'University',
    'Fakultas': 'Faculty', 'Program Studi': 'Study Program',
  };
  const TRAINING_TYPES = ['Pelatihan', 'Seminar'];

  /* Platform kontak pribadi. `prefix` dipakai untuk membentuk tautan dari username. */
  const CONTACT_PLATFORMS = [
    { key: 'linkedin', name: 'LinkedIn', mark: 'in', color: '#0a66c2', placeholder: 'kasandiika', example: 'kasandiika', prefix: 'https://www.linkedin.com/in/' },
    { key: 'instagram', name: 'Instagram', mark: 'IG', color: '#d62976', placeholder: '@kasandiika', example: '@kasandiika', prefix: 'https://instagram.com/' },
    { key: 'x', name: 'X (Twitter)', mark: 'X', color: '#0f1419', placeholder: '@kasandiika', example: '@kasandiika', prefix: 'https://x.com/' },
    { key: 'youtube', name: 'YouTube', mark: 'YT', color: '#ff0033', placeholder: '@kasandiika', example: '@kasandiika', prefix: 'https://youtube.com/@' },
    { key: 'tiktok', name: 'TikTok', mark: 'TT', color: '#010101', placeholder: '@kasandiika', example: '@kasandiika', prefix: 'https://tiktok.com/@' },
    { key: 'github', name: 'GitHub', mark: 'GH', color: '#24292f', placeholder: 'kasandiika', example: 'kasandiika', prefix: 'https://github.com/' },
    { key: 'facebook', name: 'Facebook', mark: 'FB', color: '#1877f2', placeholder: 'kasandiika', example: 'kasandiika', prefix: 'https://facebook.com/' },
    { key: 'threads', name: 'Threads', mark: '@', color: '#101010', placeholder: '@kasandiika', example: '@kasandiika', prefix: 'https://www.threads.net/@' },
    { key: 'telegram', name: 'Telegram', mark: 'TG', color: '#229ed9', placeholder: '@kasandiika', example: '@kasandiika', prefix: 'https://t.me/' },
    { key: 'whatsapp', name: 'WhatsApp', mark: 'WA', color: '#25d366', placeholder: '081234567890', example: '081234567890' },
    { key: 'website', name: 'Website', mark: 'Web', color: '#0f766e', labelKey: 'prof.contactWebsite', placeholder: 'kasandiika.com', example: 'kasandiika.com' },
    { key: 'other', name: 'Lainnya', mark: '＋', color: '#64748b', labelKey: 'prof.contactOther', placeholder: 'behance.net/kasandiika', example: 'behance.net/kasandiika' },
  ];

  const contactPlatform = (key) =>
    CONTACT_PLATFORMS.find((item) => item.key === key) || CONTACT_PLATFORMS[CONTACT_PLATFORMS.length - 1];

  function contactPlatformName(contact) {
    if (contact.platform === 'other' && contact.label) return contact.label;
    const meta = contactPlatform(contact.platform);
    return meta.labelKey ? t(meta.labelKey) : meta.name;
  }

  /* Ubah username menjadi tautan; terima juga URL lengkap yang sudah ditempel. */
  function contactUrl(platform, rawValue) {
    const value = (rawValue || '').trim();
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value;
    if (platform === 'whatsapp') {
      let digits = value.replace(/\D/g, '');
      if (digits.startsWith('0')) digits = '62' + digits.slice(1);
      return digits ? 'https://wa.me/' + digits : '';
    }
    const handle = value.replace(/^@+/, '').replace(/\/+$/, '').replace(/\s+/g, '');
    if (!handle) return '';
    const meta = contactPlatform(platform);
    if (meta.prefix) return meta.prefix + handle;
    return 'https://' + handle;
  }

  const host = document.getElementById('view-host');
  const pageTitle = document.getElementById('page-title');
  const greeting = document.getElementById('greeting');
  const quickActions = document.getElementById('quick-actions');
  const notifCount = document.getElementById('notif-count');

  /* ---------- util UI ---------- */
  const options = (list, selected) =>
    list.map((item) => {
      const label = i18n.lang === 'en' ? (CATEGORY_LABELS[item] || LEVEL_LABELS[item] || item) : item;
      return `<option value="${escapeHtml(item)}"${item === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('');

  /* Teks kolom unggah bukti (dropzone) untuk form pengajuan. */
  const fileFieldText = () => ({
    placeholder: t('form.filePlaceholder'),
    hint: t('form.fileHint'),
    clear: t('form.fileClear'),
    remove: t('common.delete'),
    count: (n) => t('form.filesChosen', { n }),
    typeError: t('form.proofTypeError'),
    sizeError: t('form.docSizeError'),
  });

  /* Teks field dokumentasi tambahan (banyak berkas) untuk form pengajuan. */
  const docText = () => ({
    title: t('form.documentation'),
    hint: t('form.documentationHint'),
    add: t('form.addDocumentation'),
    pending: t('form.docPending'),
    remove: t('common.delete'),
    confirmDelete: t('form.docDeleteConfirm'),
    deleted: t('form.documentationDeleted'),
    typeError: t('form.docTypeError'),
    sizeError: t('form.docSizeError'),
    uploadFail: t('form.docUploadFail'),
    saved: t('form.docSaved'),
    openFail: t('common.fileOpenFail'),
  });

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

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.getElementById('modal-backdrop')) closeModal();
  });

  function pagination(meta) {
    return `<div class="pagination">
      <span>${t('list.pagination', { total: meta.total, page: meta.page, pages: meta.pages || 1 })}</span>
      <button type="button" data-page="${meta.page - 1}" ${meta.has_prev ? '' : 'disabled'}>‹</button>
      <button type="button" data-page="${meta.page + 1}" ${meta.has_next ? '' : 'disabled'}>›</button>
    </div>`;
  }

  function bindPagination(root, meta, onChange) {
    root.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => onChange(Number(btn.dataset.page)));
    });
  }

  const fileName = (path) => (path ? String(path).split('/').pop() : '');

  // Berkas privat wajib token, jadi tidak bisa dipakai langsung sebagai href/img.
  async function openPrivateFile(path) {
    const response = await fetch(api.fileUrl(path), { headers: { Authorization: 'Bearer ' + auth.token } });
    if (!response.ok) throw new Error(t('common.fileOpenFail'));
    const url = URL.createObjectURL(await response.blob());
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function bindAttachments(root) {
    root.querySelectorAll('[data-doc]').forEach((btn) => btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        const meta = await api.get(`/api/achievements/documents/${btn.dataset.doc}/file`);
        await openPrivateFile(`achievements/${meta.stored_name}`);
      } catch (error) { toast(error.message, 'error'); }
      finally { btn.disabled = false; }
    }));
    root.querySelectorAll('[data-file-url]').forEach((btn) => btn.addEventListener('click', async () => {
      btn.disabled = true;
      try { await openPrivateFile(btn.dataset.fileUrl); }
      catch (error) { toast(error.message, 'error'); }
      finally { btn.disabled = false; }
    }));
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
    currentView = view;
    pageTitle.textContent = t(titles[view]);
    // Greeting kembali ke mode teks biasa sebelum route mengisi ulang.
    greeting.classList.remove('greeting-identity');
    quickActions.innerHTML = '';
    document.querySelectorAll('#side-nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
    syncPortfolioGroup(view);
    positionNavIndicator(true);
    host.innerHTML = `<div class="panel empty">${t('common.loading')}</div>`;
    routes[view]().catch((error) => {
      host.innerHTML = `<div class="panel empty">${escapeHtml(error.message)}</div>`;
    });
  }

  window.addEventListener('hashchange', () => render(location.hash.replace('#', '') || 'dashboard'));

  /* ---------- DASHBOARD ---------- */
  routes.dashboard = async () => {
    const [dash, profile] = await Promise.all([api.get('/api/dashboard/student'), api.get('/api/profile')]);
    const c = dash.counters;
    greeting.classList.add('greeting-identity');
    const meta = [profile.study_program, profile.generation ? `${t('prof.generation')} ${profile.generation}` : '']
      .filter(Boolean).map(escapeHtml).join('<span class="identity-dot" aria-hidden="true"></span>');
    greeting.innerHTML = `
      <span class="identity-avatar" aria-hidden="true">
        <span>${escapeHtml((profile.full_name || 'M').trim().slice(0, 1).toUpperCase())}</span>
      </span>
      <span class="identity-copy">
        <span class="identity-line">
          <span class="identity-welcome">${t('dash.welcome')}</span>
          <strong class="identity-name">${escapeHtml(profile.full_name || 'Mahasiswa')}</strong>
        </span>
        <span class="identity-meta">${meta || t('dash.metaFallback')}</span>
      </span>
      <span class="identity-status"><i aria-hidden="true"></i>${t('dash.studentAccount')}</span>`;
    quickActions.innerHTML = `
      <button class="btn ghost" data-go="portofolio" type="button"><svg class="ico" aria-hidden="true"><use href="#i-briefcase"/></svg> ${t('dash.viewPortfolio')}</button>
      <button class="btn" data-add="prestasi" type="button"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg> ${t('dash.quickAchievement')}</button>
      <button class="btn" data-add="organisasi" type="button"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg> ${t('dash.quickOrganization')}</button>
      <button class="btn" data-add="pelatihan" type="button"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg> ${t('dash.quickTraining')}</button>`;
    quickActions.querySelector('[data-go]').addEventListener('click', () => { location.hash = '#portofolio'; });
    quickActions.querySelectorAll('[data-add]').forEach((btn) =>
      btn.addEventListener('click', () => { location.hash = '#' + btn.dataset.add; }));

    host.innerHTML = `
      <div class="stats">
        <div class="stat">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-trophy"/></svg></span>
          <b>${c.achievements}</b><span>${t('dash.totalAchievements')}</span>
        </div>
        <div class="stat accent">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-verified"/></svg></span>
          <b>${c.verified}</b><span>${t('dash.verified')}</span>
        </div>
        <div class="stat warn">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-clock"/></svg></span>
          <b>${c.pending}</b><span>${t('dash.pending')}</span>
        </div>
        <div class="stat danger">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-x"/></svg></span>
          <b>${c.rejected}</b><span>${t('dash.rejected')}</span>
        </div>
      </div>
      <div class="grid-2">
        <section class="panel accent">
          <div class="panel-head">
            <div><h2>${t('dash.latestTitle')}</h2><p class="muted">${t('dash.latestSubtitle')}</p></div>
            <button class="btn ghost small" data-go="prestasi" type="button">${t('dash.viewAll')} <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>
          </div>
          <div id="latest"></div>
        </section>
        <section class="panel">
          <div class="panel-head"><div><h2>${t('dash.completenessTitle')}</h2><p class="muted">${t('dash.completenessSubtitle')}</p></div></div>
          <div class="completeness">
            <b>${profile.completeness}%</b>
            <span class="muted">${t('dash.complete')}</span>
          </div>
          <div class="progress"><i style="width:${profile.completeness}%"></i></div>
          <div class="mini-stats">
            <div><b>${c.organizations}</b><span>${t('nav.organisasi')}</span></div>
            <div><b>${c.trainings}</b><span>${t('nav.pelatihan')}</span></div>
          </div>
          <button class="btn emerald full-width" data-go="profil" type="button">${t('dash.completeProfile')} <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>
        </section>
      </div>
      <section class="panel settings-teaser">
        <div class="panel-head">
          <div><h2>${t('dash.settingsTitle')}</h2><p class="muted">${t('dash.settingsSubtitle')}</p></div>
          <button class="btn ghost small" data-go="pengaturan" type="button"><svg class="ico" aria-hidden="true"><use href="#i-settings"/></svg> ${t('dash.openSettings')}</button>
        </div>
        <div class="settings-summary">
          <div class="list-item"><span class="muted">${t('set.languageTitle')}</span><span>${i18n.lang === 'id' ? t('lang.indonesian') : 'English'}</span></div>
          <div class="list-item"><span class="muted">${t('set.publishTitle')}</span><span class="badge badge-${profile.is_public ? 'verified' : 'rejected'}">${profile.is_public ? t('status.public') : t('status.private')}</span></div>
        </div>
      </section>`;

    host.querySelectorAll('[data-go]').forEach((btn) =>
      btn.addEventListener('click', () => { location.hash = '#' + btn.dataset.go; }));

    const latest = document.getElementById('latest');
    latest.innerHTML = dash.latest_achievements.length
      ? dash.latest_achievements.map((row) => `
          <div class="list-item">
            <div><b>${escapeHtml(row.title)}</b><p class="muted">${formatDate(row.creation_alias)}</p></div>
            ${statusBadge(row.verification_status)}
          </div>`).join('')
      : `<div class="empty">${t('dash.emptyLatest')}<br>${t('dash.emptyLatestHint', { add: t('dash.quickAchievement') })}</div>`;
  };

  /* ---------- PROFIL ---------- */
  routes.profil = async () => {
    const p = await api.get('/api/profile');
    greeting.textContent = t('prof.subtitle');

    host.innerHTML = `
      <div class="profile-layout panel">
      <aside class="profile-media">
        <div class="profile-media-photo">
          <div class="profile-avatar" id="profile-avatar">${escapeHtml((p.full_name || "M").slice(0, 1).toUpperCase())}</div>
          <button class="btn ghost" type="button" id="change-photo">${p.photo ? t('prof.changePhoto') : t('prof.uploadPhoto')}</button>
          <p class="muted hint">${t('prof.photoHint')}</p>
        </div>
        <div class="profile-media-info">
          <div class="profile-media-identity">
            <h2 id="profile-display-name">${escapeHtml(p.full_name)}</h2>
            <p class="muted profile-nim" id="profile-nim-display">NIM: ${escapeHtml(p.nim || "-")}</p>
            <p class="muted" id="profile-study-program">${escapeHtml(p.study_program || t('prof.noStudyProgram'))}</p>
          </div>
          <div class="profile-media-cv">
            <h3>${t('prof.cvTitle')}</h3>
            <p class="muted" id="cv-status">${p.cv_file ? t('prof.cvUploaded') : t('prof.cvEmpty')}</p>
            <div class="actions"><button class="btn ghost small" type="button" id="preview-cv" ${p.cv_file ? "" : "hidden"}>${t('prof.cvReview')}</button><button class="btn ghost small" type="button" id="open-cv" ${p.cv_file ? "" : "hidden"}>${t('prof.cvDownload')}</button><button class="btn ghost small" type="button" id="change-cv">${p.cv_file ? t('prof.cvChange') : t('prof.cvUpload')}</button></div>
            <p class="muted hint">${t('prof.cvHint')}</p>
          </div>
          <p id="profile-upload-status" class="muted" role="status" aria-live="polite"></p>
        </div>
      </aside>
      <div class="profile-editor">
        <div class="profile-heading"><div><h2>${t('prof.dataTitle')}</h2><p class="muted" id="profile-mode-status" role="status">${t('prof.modeInfo')}</p></div><span class="badge badge-verified">${t('prof.completeBadge', { n: p.completeness })}</span></div>
        <form id="profile-form" class="form-grid">
          <h3 class="full profile-section-title">${t('prof.sectionIdentity')}</h3>
          <div class="field full"><label class="field-label">${t('prof.email')}</label><input class="not-editable" type="email" value="${escapeHtml(p.email || user.email || '')}" readonly><small class="muted">${t('prof.emailHint')}</small></div>
          <div class="field"><label class="field-label" for="profile-full_name">${t('prof.fullName')}</label><input id="profile-full_name" name="full_name" value="${escapeHtml(p.full_name)}" required></div>
          <div class="field"><label class="field-label" for="profile-nim">${t('prof.nim')}</label><input id="profile-nim" name="nim" value="${escapeHtml(p.nim)}" disabled></div>
          <div class="field"><label class="field-label" for="profile-phone">${t('prof.phone')}</label><input id="profile-phone" name="phone" value="${escapeHtml(p.phone || '')}" placeholder="08xx" /></div>
          <div class="field"><label class="field-label" for="profile-study_program">${t('prof.studyProgram')}</label><input id="profile-study_program" name="study_program" value="${escapeHtml(p.study_program || '')}" /></div>
          <div class="field"><label class="field-label" for="profile-faculty">${t('prof.faculty')}</label><input id="profile-faculty" name="faculty" value="${escapeHtml(p.faculty || '')}" /></div>
          <div class="field"><label class="field-label" for="profile-generation">${t('prof.generation')}</label><input id="profile-generation" name="generation" type="number" min="1900" max="2100" value="${p.generation || ''}" /></div>
          <h3 class="full profile-section-title">${t('prof.sectionContacts')}</h3>
          <div class="full contact-block">
            <div class="contact-block-head">
              <button class="btn ghost small" type="button" id="add-contact" hidden><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg> ${t('prof.addContact')}</button>
            </div>
            <div class="contact-list" id="contact-list"></div>
          </div>
          <h3 class="full profile-section-title">${t('prof.sectionContact')}</h3>
          <div class="field full"><label class="field-label" for="profile-bio">${t('prof.bio')}</label><textarea id="profile-bio" name="bio" maxlength="1000">${escapeHtml(p.bio || '')}</textarea></div>
          <div class="field"><label class="field-label" for="profile-motto">${t('prof.motto')}</label><input id="profile-motto" name="motto" value="${escapeHtml(p.motto || '')}" /></div>
          <div class="field"><label class="field-label" for="profile-address">${t('prof.address')}</label><input id="profile-address" name="address" value="${escapeHtml(p.address || '')}" /></div>
          <div class="field"><label class="field-label" for="profile-skills">${t('prof.skills')}</label><input id="profile-skills" name="skills" value="${escapeHtml((p.skills || []).join(', '))}" /></div>
          <div class="field"><label class="field-label" for="profile-languages">${t('prof.languages')}</label><input id="profile-languages" name="languages" value="${escapeHtml((p.languages || []).join(', '))}" /></div>
          <div class="full actions profile-save">
            <button class="btn ghost" type="button" id="edit-profile">${t('prof.edit')}</button>
            <button class="btn profile-primary" type="submit" hidden>${t('prof.save')}</button>
            <button class="btn ghost" type="button" id="cancel-profile" hidden>${t('common.cancel')}</button>
            <label hidden>${t('prof.changePhoto')}<input type="file" id="photo-input" accept="image/png,image/jpeg" hidden></label>
            <label hidden>CV<input type="file" id="cv-input" accept="application/pdf" hidden></label>
          </div>
        </form>
      </div></div>`;

    const form = document.getElementById('profile-form');
    const editButton = document.getElementById('edit-profile');
    const cancelButton = document.getElementById('cancel-profile');
    const submitButton = form.querySelector('[type=submit]');
    const editableFields = [...form.querySelectorAll('input[name]:not([name=nim]), textarea[name], select[name]')];
    let editing = false;
    let uploading = false;
    let snapshot = {};
    function setEditMode(enabled) {
      editing = enabled;
      host.querySelector('.profile-editor').classList.toggle('is-editing', enabled);
      host.querySelector('.profile-layout').classList.toggle('is-editing', enabled);
      editableFields.forEach((field) => { field.disabled = !enabled; });
      for (const id of ['change-photo', 'change-cv', 'add-contact']) document.getElementById(id).hidden = !enabled;
      editButton.hidden = enabled;
      submitButton.hidden = !enabled;
      cancelButton.hidden = !enabled;
      document.getElementById('profile-mode-status').textContent = enabled
        ? t('prof.modeEditing')
        : t('prof.modeInfo');
    }
    editButton.onclick = () => {
      snapshot = Object.fromEntries(editableFields.map((field) => [field.name, field.value]));
      setEditMode(true);
      document.getElementById('profile-full_name').focus();
    };
    cancelButton.onclick = () => {
      editableFields.forEach((field) => { field.value = snapshot[field.name]; });
      setEditMode(false);
    };
    setEditMode(false);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!editing || uploading) return;
      const data = new FormData(form);
      const payload = {
        full_name: data.get('full_name'), phone: data.get('phone') || null,
        study_program: data.get('study_program') || null, faculty: data.get('faculty') || null,
        generation: data.get('generation') ? Number(data.get('generation')) : null,
        bio: data.get('bio') || null, motto: data.get('motto') || null, address: data.get('address') || null,
        skills: (data.get('skills') || '').split(',').map((s) => s.trim()).filter(Boolean),
        languages: (data.get('languages') || '').split(',').map((s) => s.trim()).filter(Boolean),
      };
      const saveButton = form.querySelector('[type=submit]');
      saveButton.disabled = true;
      saveButton.textContent = t('prof.saving');
      cancelButton.disabled = true;
      editableFields.forEach((field) => { field.disabled = true; });
      try {
        const saved = await api.put('/api/profile', payload);
        host.querySelector('.badge').textContent = t('prof.completeBadge', { n: saved.completeness });
        toast(t('prof.saved'), 'success');
        document.getElementById('profile-display-name').textContent = payload.full_name;
        document.getElementById('profile-study-program').textContent = payload.study_program || t('prof.noStudyProgram');
        Object.assign(p, saved);
        setEditMode(false);
      } catch (error) { toast(error.message, 'error'); }
      finally {
        editableFields.forEach((field) => { field.disabled = !editing; });
        cancelButton.disabled = false;
        saveButton.disabled = false; saveButton.textContent = t('prof.save');
      }
    });

    /* ---------- Kontak pribadi (tambah/ubah/hapus langsung ke API) ---------- */
    let contacts = Array.isArray(p.contacts) ? [...p.contacts] : [];
    const contactList = document.getElementById('contact-list');

    function contactCard(item) {
      const meta = contactPlatform(item.platform);
      const url = item.url || contactUrl(item.platform, item.value);
      const value = url
        ? `<a class="contact-value" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.value)}</a>`
        : `<span class="contact-value">${escapeHtml(item.value)}</span>`;
      return `<article class="contact-item">
        <span class="contact-mark" style="--mark-color:${meta.color}" aria-hidden="true">${escapeHtml(meta.mark)}</span>
        <div class="contact-body">
          <span class="contact-platform">${escapeHtml(contactPlatformName(item))}</span>
          ${value}
        </div>
        <div class="contact-actions">
          <button class="icon-btn" type="button" data-edit-contact="${item.id}" title="${t('prof.contactEdit')}" aria-label="${t('prof.contactEdit')}"><svg class="ico" aria-hidden="true"><use href="#i-pencil"/></svg></button>
          <button class="icon-btn is-danger" type="button" data-delete-contact="${item.id}" title="${t('prof.contactDelete')}" aria-label="${t('prof.contactDelete')}"><svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg></button>
        </div>
      </article>`;
    }

    function renderContacts() {
      contactList.innerHTML = contacts.length
        ? contacts.map(contactCard).join('')
        : `<p class="contact-empty">${t('prof.contactEmpty')}</p>`;
    }

    contactList.addEventListener('click', async (event) => {
      const editButton = event.target.closest('[data-edit-contact]');
      if (editButton) {
        const contact = contacts.find((item) => item.id === Number(editButton.dataset.editContact));
        if (contact) openContactPicker(contact);
        return;
      }
      const deleteButton = event.target.closest('[data-delete-contact]');
      if (!deleteButton) return;
      const contact = contacts.find((item) => item.id === Number(deleteButton.dataset.deleteContact));
      if (!contact) return;
      const name = contactPlatformName(contact);
      if (!(await confirmAction(t('prof.contactDeleteConfirm', { name })))) return;
      try {
        await api.del('/api/profile/contacts/' + contact.id);
        contacts = contacts.filter((item) => item.id !== contact.id);
        renderContacts();
        toast(t('prof.contactDeleted'), 'success');
      } catch (error) { toast(error.message, 'error'); }
    });

    function contactHint(platform) {
      if (platform === 'whatsapp') return t('prof.contactHintWhatsapp');
      if (platform === 'website' || platform === 'other') return t('prof.contactHintWebsite');
      return t('prof.contactHintGeneric');
    }

    function openContactPicker(existing) {
      const modal = openModal(`
        <h2>${t('prof.contactPickTitle')}</h2>
        <p class="muted">${t('prof.contactPickSubtitle')}</p>
        <div class="platform-grid">
          ${CONTACT_PLATFORMS.map((meta) => `
            <button class="platform-option${existing && existing.platform === meta.key ? ' is-active' : ''}" type="button" data-platform="${meta.key}">
              <span class="contact-mark" style="--mark-color:${meta.color}" aria-hidden="true">${escapeHtml(meta.mark)}</span>
              <span>${escapeHtml(meta.labelKey ? t(meta.labelKey) : meta.name)}</span>
            </button>`).join('')}
        </div>
        <div class="modal-actions"><button class="btn ghost" type="button" data-close-contact>${t('common.cancel')}</button></div>`);
      modal.querySelector('.platform-grid').addEventListener('click', (event) => {
        const option = event.target.closest('[data-platform]');
        if (option) openContactForm(option.dataset.platform, existing);
      });
      modal.querySelector('[data-close-contact]').onclick = closeModal;
    }

    function openContactForm(platform, existing) {
      const meta = contactPlatform(platform);
      const initialLabel = existing && existing.platform === platform ? existing.label : null;
      const name = contactPlatformName({ platform, label: initialLabel });
      const modal = openModal(`
        <form id="contact-form">
          <h2>${existing ? t('prof.contactEditTitle', { name }) : t('prof.contactAddTitle', { name })}</h2>
          <p class="muted">${contactHint(platform)}</p>
          ${platform === 'other' ? `<div class="field"><label class="field-label" for="contact-label">${t('prof.contactLabelLabel')}</label><input id="contact-label" name="label" maxlength="60" value="${escapeHtml(initialLabel || '')}" placeholder="${escapeHtml(t('prof.contactLabelPlaceholder'))}" required></div>` : ''}
          <div class="field">
            <label class="field-label" for="contact-value">${t('prof.contactValueLabel')}</label>
            <input id="contact-value" name="value" autocomplete="off" maxlength="300" value="${escapeHtml((existing && existing.value) || '')}" placeholder="${escapeHtml(meta.placeholder)}" required>
            <small class="muted">${t('prof.contactExample', { example: meta.example })}</small>
          </div>
          <p class="contact-preview" id="contact-preview" role="status" aria-live="polite"></p>
          <div class="modal-actions">
            <button class="btn ghost" type="button" data-back-contact>${t('prof.contactBack')}</button>
            <button class="btn" type="submit">${t('prof.contactSave')}</button>
          </div>
        </form>`);
      const form = modal.querySelector('#contact-form');
      const valueInput = form.querySelector('[name=value]');
      const preview = form.querySelector('#contact-preview');
      const updatePreview = () => {
        const url = contactUrl(platform, valueInput.value);
        preview.textContent = url ? t('prof.contactPreview', { url }) : '';
      };
      valueInput.addEventListener('input', updatePreview);
      updatePreview();
      valueInput.focus();
      form.querySelector('[data-back-contact]').onclick = () => openContactPicker(existing);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const payload = { platform, value: valueInput.value.trim() };
        if (platform === 'other') {
          const labelInput = form.querySelector('[name=label]');
          const label = labelInput.value.trim();
          if (!label) { labelInput.focus(); return; }
          payload.label = label;
        }
        if (!payload.value) { valueInput.focus(); return; }
        const submit = form.querySelector('[type=submit]');
        submit.disabled = true;
        try {
          if (existing) {
            const updated = await api.put('/api/profile/contacts/' + existing.id, payload);
            contacts = contacts.map((item) => (item.id === existing.id ? updated : item));
            toast(t('prof.contactUpdated'), 'success');
          } else {
            const created = await api.post('/api/profile/contacts', payload);
            contacts = [...contacts, created];
            toast(t('prof.contactAdded'), 'success');
          }
          closeModal();
          renderContacts();
        } catch (error) {
          toast(error.message, 'error');
        } finally { submit.disabled = false; }
      });
    }

    document.getElementById('add-contact').onclick = () => openContactPicker(null);
    renderContacts();

    // Fetch private files with the bearer token; img/link requests cannot attach it.
    const avatar = document.getElementById('profile-avatar');
    const uploadStatus = document.getElementById('profile-upload-status');
    let photoUrl;
    const releasePhoto = () => { if (photoUrl) URL.revokeObjectURL(photoUrl); };
    window.addEventListener('hashchange', releasePhoto, { once: true });
    async function readFile(path) {
      const response = await fetch(api.fileUrl(path), { headers: { Authorization: 'Bearer ' + auth.token } });
      if (!response.ok) throw new Error(t('prof.fileLoadFail'));
      return response.blob();
    }
    async function showPhoto(path) {
      try {
        const blob = await readFile(path);
        if (!avatar.isConnected) return;
        releasePhoto();
        photoUrl = URL.createObjectURL(blob);
        const img = document.createElement('img');
        img.src = photoUrl;
        img.alt = t('prof.photoAlt', { name: p.full_name });
        avatar.replaceChildren(img);
      } catch { uploadStatus.textContent = t('prof.photoFail'); }
    }
    if (p.photo) showPhoto(p.photo);
    document.getElementById('change-photo').onclick = () => document.getElementById('photo-input').click();
    document.getElementById('change-cv').onclick = () => document.getElementById('cv-input').click();
    document.getElementById('open-cv').onclick = async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const url = URL.createObjectURL(await readFile(p.cv_file));
        const link = document.createElement('a');
        link.href = url; link.download = 'CV-' + p.nim + '.pdf';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch { toast(t('prof.cvFail'), 'error'); }
      finally { button.disabled = false; }
    };
    document.getElementById('preview-cv').onclick = async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const url = URL.createObjectURL(await readFile(p.cv_file));
        const modal = openModal(`
          <h2>${t('prof.cvPreviewTitle')}</h2>
          <p class="muted">${t('prof.cvPreviewSubtitle')}</p>
          <iframe class="cv-preview" src="${url}" title="${t('prof.cvPreviewTitle')}"></iframe>
          <div class="modal-actions"><button class="btn btn-cv-close" type="button" data-close-cv><svg class="ico" aria-hidden="true"><use href="#i-x"/></svg> ${t('common.close')}</button></div>`);
        modal.querySelector('.modal').classList.add('modal-cv');
        modal.querySelector('[data-close-cv]').addEventListener('click', () => { URL.revokeObjectURL(url); closeModal(); });
        modal.addEventListener('click', (event) => { if (event.target === modal) URL.revokeObjectURL(url); });
      } catch { toast(t('prof.cvFail'), 'error'); }
      finally { button.disabled = false; }
    };
    for (const kind of ['photo', 'cv']) {
      document.getElementById(kind + '-input').addEventListener('change', async (event) => {
        const file = event.target.files[0];
        if (!file || !editing || uploading) return;
        const allowed = kind === 'photo' ? ['image/jpeg', 'image/png'] : ['application/pdf'];
        if (!allowed.includes(file.type) || file.size > 5 * 1024 * 1024) {
          toast(kind === 'photo' ? t('prof.choosePhoto') : t('prof.chooseCv'), 'error');
          event.target.value = ''; return;
        }
        const button = document.getElementById('change-' + kind);
        uploading = true;
        for (const id of ['change-photo', 'change-cv']) document.getElementById(id).disabled = true;
        submitButton.disabled = true; cancelButton.disabled = true;
        uploadStatus.textContent = kind === 'photo' ? t('prof.uploadingPhoto') : t('prof.uploadingCv');
        try {
          const result = await api.upload('/api/profile/' + kind, file);
          if (kind === 'photo') { p.photo = result.photo; await showPhoto(p.photo); button.textContent = t('prof.changePhoto'); }
          else {
            p.cv_file = result.cv_file;
            document.getElementById('open-cv').hidden = false;
            document.getElementById('preview-cv').hidden = false;
            document.getElementById('cv-status').textContent = t('prof.cvUploaded');
            button.textContent = t('prof.cvChange');
          }
          uploadStatus.textContent = t('prof.uploaded');
          toast(t('prof.uploaded'), 'success');
        } catch (error) { uploadStatus.textContent = error.message; }
        finally {
          uploading = false;
          for (const id of ['change-photo', 'change-cv']) document.getElementById(id).disabled = false;
          submitButton.disabled = false; cancelButton.disabled = false;
          event.target.value = '';
        }
      });
    }  };

  /* ---------- helper tabel generik ---------- */
  function listView(config) {
    return async function renderList() {
      const state = { page: 1, search: '', status: '', extra: '' };
    greeting.textContent = t(config.subtitleKey);
      const extraHtml = typeof config.extraFilter === 'function' ? config.extraFilter() : (config.extraFilter || '');

      host.innerHTML = `
        <section class="panel accent">
          <div class="filters">
            <div class="search-wrap">
              <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
              <input type="text" id="f-search" placeholder="${t('list.search', { label: t(config.searchLabelKey) })}" aria-label="${t('list.search', { label: t(config.searchLabelKey) })}" />
            </div>
            <select id="f-status" aria-label="${t('misc.status')}">
              <option value="">${t('list.allStatus')}</option>
              <option value="pending">${t('status.pending')}</option>
              <option value="verified">${t('status.verified')}</option>
              <option value="rejected">${t('status.rejected')}</option>
            </select>
            ${extraHtml}
            <button class="btn" id="btn-add" type="button"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg> ${t('list.add', { noun: t(config.nounKey) })}</button>
          </div>
          <div id="list-body"></div>
        </section>`;

      const body = document.getElementById('list-body');
      const extraSelect = document.getElementById('f-extra');

      async function load() {
        body.innerHTML = `<div class="empty">${t('common.loading')}</div>`;
        const params = new URLSearchParams({ page: state.page, per_page: 8 });
        if (state.search) params.set('search', state.search);
        if (state.status) params.set('status', state.status);
        if (state.extra && config.extraParam) params.set(config.extraParam, state.extra);
        if (state.category) params.set('category', state.category);
        if (state.level) params.set('level', state.level);
        try {
          const data = await api.get(`/api/${config.endpoint}?${params}`);
          if (!data.items.length) {
            body.innerHTML = `<div class="empty">${t('list.empty', { noun: t(config.nounKey).toLowerCase(), add: t('list.add', { noun: t(config.nounKey) }) })}</div>`;
            return;
          }
          body.innerHTML = `
            <table>
              <thead><tr><th>${t(config.headerKey)}</th><th>${t('list.details')}</th><th>${t('list.status')}</th><th></th></tr></thead>
              <tbody>${data.items.map(config.row).join('')}</tbody>
            </table>
            ${pagination(data.meta)}`;
          bindPagination(body, data.meta, (page) => { state.page = page; load(); });
          bindAttachments(body);
          body.querySelectorAll('[data-edit]').forEach((btn) =>
            btn.addEventListener('click', () => config.openForm(Number(btn.dataset.edit), load)));
          body.querySelectorAll('[data-del]').forEach((btn) =>
            btn.addEventListener('click', async () => {
              if (!(await confirmAction(t('list.deleteConfirm')))) return;
              try { await api.del(`/api/${config.endpoint}/${btn.dataset.del}`); toast(t('list.deleted'), 'success'); load(); refreshNotifCount(); }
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
      for (const [id, key] of [['f-category', 'category'], ['f-level', 'level']]) {
        const select = document.getElementById(id);
        if (select) select.addEventListener('change', (event) => {
          state[key] = event.target.value; state.page = 1; load();
        });
      }
      document.getElementById('btn-add').addEventListener('click', () => config.openForm(null, load));
      load();
    };
  }

  /* ---------- PRESTASI ---------- */
  const achievementRow = (row) => {
    const docs = row.documents || [];
    return `
    <tr>
      <td><b>${escapeHtml(row.title)}</b>${row.rejection_reason ? `<div class="muted">${t('list.reason')}${escapeHtml(row.rejection_reason)}</div>` : ''}${docs.length ? `<div class="muted">${t('list.proofCount', { n: docs.length })}${docs.map((doc) => `<button class="file-link" type="button" data-doc="${doc.id}">${escapeHtml(doc.file_name)}</button>`).join(', ')}</div>` : `<div class="muted">${t('list.noProof')}</div>`}</td>
      <td class="muted">${escapeHtml(row.category || '—')} · ${escapeHtml(row.competition_level || '—')} · ${row.year || '—'}</td>
      <td>${statusBadge(row.verification_status)}</td>
      <td><div class="actions">
        <button class="btn ghost small" data-edit="${row.id}" type="button">${t('common.edit')}</button>
        <button class="btn danger small" data-del="${row.id}" type="button">${t('common.delete')}</button>
      </div></td>
    </tr>`;
  };

  function achievementForm(item, done) {
    const value = (key, fallback = '') => escapeHtml(item?.[key] ?? fallback);
    const modal = openModal(`
      <h2>${t(item ? 'form.editAchievement' : 'form.addAchievement')}</h2>
      <p class="muted">${t('form.pendingNote')}</p>
      <form id="ach-form" class="form-grid" style="margin-top:16px">
        <div class="field full"><label class="field-label">${t('form.achievementName')}</label><input name="title" value="${value('title')}" required minlength="2" /></div>
        <div class="field"><label class="field-label">${t('form.category')}</label><select name="category">${options(CATEGORIES, item?.category)}</select></div>
        <div class="field"><label class="field-label">${t('form.level')}</label><select name="competition_level">${options(LEVELS, item?.competition_level)}</select></div>
        <div class="field"><label class="field-label">${t('form.organizer')}</label><input name="organizer" value="${value('organizer')}" /></div>
        <div class="field"><label class="field-label">${t('form.date')}</label><input name="achievement_date" type="date" value="${value('achievement_date')}" /></div>
        <div class="field"><label class="field-label">${t('form.rank')}</label><input name="rank" value="${value('rank')}" /></div>
        <div class="field"><label class="field-label">${t('form.location')}</label><input name="location" value="${value('location')}" /></div>
        <div class="field full"><label class="field-label">${t('form.description')}</label><textarea name="description">${value('description')}</textarea></div>
        ${fileFieldHtml({ label: t('form.proofLabel'), hint: t('form.fileHint'), multiple: true, text: fileFieldText() })}
        ${item && (item.documents || []).length ? `<div class="field full"><span class="field-label">${t('form.attachedProof')}</span>
          <ul class="file-list">${item.documents.map((doc) => `<li>
            <button class="file-link" type="button" data-doc="${doc.id}">${escapeHtml(doc.file_name)}</button>
            <span class="muted">${Math.round((doc.file_size || 0) / 1024)} KB</span>
            <button class="btn danger small" type="button" data-del-doc="${doc.id}">${t('common.delete')}</button></li>`).join('')}</ul></div>` : ''}
        ${documentationFieldHtml({ text: docText() })}
        <div class="modal-actions full">
          <button class="btn ghost" type="button" data-cancel>${t('common.cancel')}</button>
          <button class="btn" type="submit">${t('common.save')}</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
    bindAttachments(modal);
    const proofField = bindFileField(modal, { multiple: true, text: fileFieldText() });
    const documentation = bindDocumentationField(modal, { kind: 'achievement', recordId: item?.id || null, text: docText() });
    modal.querySelectorAll('[data-del-doc]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!(await confirmAction(t('form.deleteDocConfirm')))) return;
      btn.disabled = true;
      try {
        await api.del(`/api/achievements/${item.id}/documents/${btn.dataset.delDoc}`);
        toast(t('form.docDeleted'), 'success');
        btn.closest('li').remove();
        done?.();
      } catch (error) { toast(error.message, 'error'); btn.disabled = false; }
    }));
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
        const files = proofField.files();
        for (const file of files) {
          await api.upload(`/api/achievements/${saved.id}/documents?document_type=certificate`, file);
        }
        const docs = await documentation.upload(saved.id);
        toast(files.length ? t('form.savedAchievementFiles', { n: files.length }) : t('form.savedAchievement'), 'success');
        if (docs.ok) toast(t('form.docSaved'), 'success');
        closeModal(); done();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  routes.prestasi = listView({
    endpoint: 'achievements', nounKey: 'noun.prestasi', headerKey: 'list.headerAchievement', searchLabelKey: 'list.searchAchievement', subtitleKey: 'list.subtitleAchievement',
    extraFilter: () => `<select id="f-category" style="max-width:190px" aria-label="${t('form.category')}"><option value="">${t('list.allCategories')}</option>${options(CATEGORIES)}</select><select id="f-level" style="max-width:190px" aria-label="${t('form.level')}"><option value="">${t('list.allLevels')}</option>${options(LEVELS)}</select>`,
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
      <td><b>${escapeHtml(row.organization_name)}</b>${row.rejection_reason ? `<div class="muted">${t('list.reason')}${escapeHtml(row.rejection_reason)}</div>` : ''}${row.document_file ? `<div class="muted">${t('list.documentPrefix')}<button class="file-link" type="button" data-file-url="${escapeHtml(row.document_file)}">${escapeHtml(fileName(row.document_file))}</button></div>` : `<div class="muted">${t('list.noDocument')}</div>`}</td>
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
      <h2>${t(item ? 'form.editOrganization' : 'form.addOrganization')}</h2>
      <form id="org-form" class="form-grid" style="margin-top:16px">
        <div class="field full"><label class="field-label">${t('form.orgName')}</label><input name="organization_name" value="${value('organization_name')}" required /></div>
        <div class="field"><label class="field-label">${t('form.position')}</label><input name="position" value="${value('position')}" /></div>
        <div class="field"><label class="field-label">${t('form.startDate')}</label><input name="start_date" type="date" value="${value('start_date')}" /></div>
        <div class="field"><label class="field-label">${t('form.endDate')}</label><input name="end_date" type="date" value="${value('end_date')}" /></div>
        <div class="field full"><label class="field-label">${t('form.orgDescription')}</label><textarea name="description">${value('description')}</textarea></div>
        ${fileFieldHtml({ label: t('form.orgFileLabel'), hint: t('form.fileHint'), text: fileFieldText() })}
        ${item?.document_file ? `<div class="field full"><span class="field-label">${t('form.attachedDocument')}</span>
          <div><button class="file-link" type="button" data-file-url="${escapeHtml(item.document_file)}">${escapeHtml(fileName(item.document_file))}</button>
          <span class="muted">${t('form.replaceHint')}</span></div></div>` : ''}
        ${documentationFieldHtml({ text: docText() })}
        <div class="modal-actions full">
          <button class="btn ghost" type="button" data-cancel>${t('common.cancel')}</button>
          <button class="btn" type="submit">${t('common.save')}</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
    bindAttachments(modal);
    const proofField = bindFileField(modal, { text: fileFieldText() });
    const documentation = bindDocumentationField(modal, { kind: 'organization', recordId: item?.id || null, text: docText() });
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
        const file = proofField.file();
        if (file) await api.upload(`/api/organizations/${saved.id}/document`, file);
        const docs = await documentation.upload(saved.id);
        toast(file ? t('form.savedOrganizationFile', { name: file.name }) : t('form.savedOrganization'), 'success');
        if (docs.ok) toast(t('form.docSaved'), 'success');
        closeModal(); done();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  routes.organisasi = listView({
    endpoint: 'organizations', nounKey: 'noun.organisasi', headerKey: 'list.headerOrganization', searchLabelKey: 'list.searchOrganization', subtitleKey: 'list.subtitleOrganization',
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
      <td><b>${escapeHtml(row.title)}</b>${row.rejection_reason ? `<div class="muted">${t('list.reason')}${escapeHtml(row.rejection_reason)}</div>` : ''}${row.certificate_file ? `<div class="muted">${t('list.certificatePrefix')}<button class="file-link" type="button" data-file-url="${escapeHtml(row.certificate_file)}">${escapeHtml(fileName(row.certificate_file))}</button></div>` : `<div class="muted">${t('list.noCertificate')}</div>`}</td>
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
      <h2>${t(item ? 'form.editTraining' : 'form.addTraining')}</h2>
      <form id="trn-form" class="form-grid" style="margin-top:16px">
        <div class="field full"><label class="field-label">${t('form.eventName')}</label><input name="title" value="${value('title')}" required /></div>
        <div class="field"><label class="field-label">${t('form.type')}</label><select name="type">${options(TRAINING_TYPES, item?.type)}</select></div>
        <div class="field"><label class="field-label">${t('form.organizer')}</label><input name="organizer" value="${value('organizer')}" /></div>
        <div class="field"><label class="field-label">${t('form.date')}</label><input name="event_date" type="date" value="${value('event_date')}" /></div>
        <div class="field"><label class="field-label">${t('form.duration')}</label><input name="duration" value="${value('duration')}" placeholder="${t('form.durationPlaceholder')}" /></div>
        <div class="field full"><label class="field-label">${t('form.description')}</label><textarea name="description">${value('description')}</textarea></div>
        ${fileFieldHtml({ label: t('form.certificateLabel'), hint: t('form.fileHint'), text: fileFieldText() })}
        ${item?.certificate_file ? `<div class="field full"><span class="field-label">${t('form.attachedCertificate')}</span>
          <div><button class="file-link" type="button" data-file-url="${escapeHtml(item.certificate_file)}">${escapeHtml(fileName(item.certificate_file))}</button>
          <span class="muted">${t('form.replaceHint')}</span></div></div>` : ''}
        ${documentationFieldHtml({ text: docText() })}
        <div class="modal-actions full">
          <button class="btn ghost" type="button" data-cancel>${t('common.cancel')}</button>
          <button class="btn" type="submit">${t('common.save')}</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
    bindAttachments(modal);
    const proofField = bindFileField(modal, { text: fileFieldText() });
    const documentation = bindDocumentationField(modal, { kind: 'training', recordId: item?.id || null, text: docText() });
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
        const file = proofField.file();
        if (file) await api.upload(`/api/trainings/${saved.id}/certificate`, file);
        const docs = await documentation.upload(saved.id);
        toast(file ? t('form.savedTrainingFile', { name: file.name }) : t('form.savedTraining'), 'success');
        if (docs.ok) toast(t('form.docSaved'), 'success');
        closeModal(); done();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  routes.pelatihan = listView({
    endpoint: 'trainings', nounKey: 'noun.pelatihan', headerKey: 'list.headerTraining', searchLabelKey: 'list.searchTraining', subtitleKey: 'list.subtitleTraining',
    row: trainingRow,
    extraFilter: () => `<select id="f-extra" style="max-width:170px"><option value="">${t('list.allTypes')}</option>${options(TRAINING_TYPES)}</select>`,
    extraParam: 'kind',
    openForm: async (id, done) => {
      if (!id) return trainingForm(null, done);
      try { trainingForm(await api.get(`/api/trainings/${id}`), done); }
      catch (error) { toast(error.message, 'error'); }
    },
  });

  /* ---------- SETTINGS ---------- */
  routes.pengaturan = async () => {
    const profile = await api.get('/api/profile');
    greeting.textContent = t('set.subtitle');
    const selectedLang = i18n.lang;
    host.innerHTML = `
      <div class="settings-stack">
        <section class="panel accent settings-panel">
          <div class="settings-heading"><span class="settings-icon"><svg class="ico"><use href="#i-globe"/></svg></span>
            <div><h2>${t('set.languageTitle')}</h2><p class="muted">${t('set.languageDesc')}</p></div></div>
          <div class="language-choice" role="group" aria-label="${t('set.languageTitle')}">
            <button type="button" class="language-option ${selectedLang === 'id' ? 'active' : ''}" data-language="id" aria-pressed="${selectedLang === 'id'}"><span class="language-code">ID</span><span>Bahasa Indonesia</span><span class="language-check">✓</span></button>
            <button type="button" class="language-option ${selectedLang === 'en' ? 'active' : ''}" data-language="en" aria-pressed="${selectedLang === 'en'}"><span class="language-code">EN</span><span>English</span><span class="language-check">✓</span></button>
          </div>
        </section>
        <section class="panel settings-panel">
          <div class="settings-heading"><span class="settings-icon"><svg class="ico"><use href="#i-share"/></svg></span>
            <div><h2>${t('set.privacyTitle')}</h2><p class="muted">${t('set.publishDesc')}</p></div></div>
          <div class="privacy-card">
            <div><strong>${t('set.publishTitle')}</strong><p class="muted" id="privacy-description">${profile.is_public ? t('set.portfolioOn') : t('set.portfolioOff')}</p></div>
            <label class="switch-control"><input type="checkbox" id="portfolio-public" ${profile.is_public ? 'checked' : ''} aria-label="${t('set.publishTitle')}"><span class="switch-track" aria-hidden="true"></span></label>
          </div>
          <div class="settings-footer"><span><span class="badge badge-${profile.is_public ? 'verified' : 'rejected'}" id="privacy-status">${profile.is_public ? t('status.public') : t('status.private')}</span></span>
            <button class="btn ghost small" type="button" id="settings-portfolio" ${profile.is_public ? '' : 'disabled'}>${t('set.openPublic')} <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button></div>
        </section>
      </div>`;

    host.querySelectorAll('[data-language]').forEach((button) => button.addEventListener('click', () => {
      i18n.setLang(button.dataset.language);
      const savedUser = auth.user;
      if (savedUser) {
        savedUser.language = i18n.lang;
        localStorage.setItem('archievo_user', JSON.stringify(savedUser));
      }
      api.patch('/api/auth/language', { language: i18n.lang }).catch((error) => console.warn('Preferensi bahasa belum tersimpan ke database:', error));
      toast(t('set.langChanged'), 'success');
    }));

    const toggle = document.getElementById('portfolio-public');
    toggle.addEventListener('change', async () => {
      toggle.disabled = true;
      try {
        const saved = await api.put('/api/profile', { is_public: toggle.checked });
        Object.assign(profile, saved);
        document.getElementById('privacy-description').textContent = saved.is_public ? t('set.portfolioOn') : t('set.portfolioOff');
        const badge = document.getElementById('privacy-status');
        badge.textContent = saved.is_public ? t('status.public') : t('status.private');
        badge.className = `badge badge-${saved.is_public ? 'verified' : 'rejected'}`;
        document.getElementById('settings-portfolio').disabled = !saved.is_public;
        toast(t('set.saved'), 'success');
      } catch (error) {
        toggle.checked = profile.is_public;
        toast(error.message, 'error');
      } finally { toggle.disabled = false; }
    });
    document.getElementById('settings-portfolio').addEventListener('click', () => {
      if (profile.is_public) window.open(portfolioPreviewUrl(profile.slug), '_blank');
    });
  };

  /* ---------- PORTOFOLIO ---------- */
  const portfolioPhoto = (photo) => (photo ? `${api.baseUrl}/uploads/${photo}` : '');

  function portfolioCard(item) {
    const photo = portfolioPhoto(item.photo);
    const initial = (item.full_name || '?').trim().charAt(0).toUpperCase();
    const favorite = Boolean(item.is_favorite);
    const favoriteLabel = favorite ? t('pf.unfavorite') : t('pf.favorite');
    const skills = (Array.isArray(item.skills) ? item.skills : []).filter(Boolean);
    const profileMeta = [
      item.faculty ? escapeHtml(item.faculty) : '',
      item.generation ? escapeHtml(t('pf.generation', { year: item.generation })) : '',
    ].filter(Boolean).join(' · ');
    const stats = [
      { value: item.verified_achievements, label: t('noun.prestasi') },
      { value: item.verified_organizations, label: t('noun.organisasi') },
      { value: item.verified_trainings, label: t('noun.pelatihan') },
    ];
    return `<article class="pf-card">
      <div class="pf-card-head">
        <span class="pf-avatar">${photo ? `<img src="${escapeHtml(photo)}" alt="" loading="lazy" />` : escapeHtml(initial)}</span>
        <div class="pf-identity">
          <b>${escapeHtml(item.full_name)}</b>
          <span class="muted">${escapeHtml(item.nim || '—')}${item.study_program ? ` · ${escapeHtml(item.study_program)}` : ''}</span>
        </div>
        <button class="pf-star${favorite ? ' is-on' : ''}" type="button" data-favorite="${item.user_id}" aria-pressed="${favorite}" aria-label="${escapeHtml(favoriteLabel)}" title="${escapeHtml(favoriteLabel)}">
          <svg class="ico" aria-hidden="true"><use href="#i-star"/></svg>
        </button>
      </div>
      ${profileMeta ? `<p class="pf-card-faculty">${profileMeta}</p>` : ''}
      <p class="pf-bio">${item.bio ? escapeHtml(item.bio) : `<span class="pf-bio-empty">${escapeHtml(t('pf.noBio'))}</span>`}</p>
      ${skills.length ? `<div class="pf-skills" aria-label="${escapeHtml(t('prof.skills'))}">
        ${skills.slice(0, 4).map((skill) => `<span class="pf-skill">${escapeHtml(skill)}</span>`).join('')}
        ${skills.length > 4 ? `<span class="pf-skill pf-skill-more">+${skills.length - 4}</span>` : ''}
      </div>` : ''}
      <div class="pf-stats">
        ${stats.map((stat) => `<div class="pf-stat"><b>${Number(stat.value) || 0}</b><span>${escapeHtml(stat.label)}</span></div>`).join('')}
      </div>
      <div class="pf-card-actions">
        <button class="btn small" type="button" data-open-portfolio="${escapeHtml(item.slug)}">${t('pf.open')} <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>
      </div>
    </article>`;
  }

  function bindPortfolioCards(root, mode, reload) {
    // Delegasi agar kartu kloning pada marquee ikut berfungsi tanpa bind ulang.
    root.onclick = async (event) => {
      const openBtn = event.target.closest('[data-open-portfolio]');
      if (openBtn) {
        window.open(portfolioPreviewUrl(openBtn.dataset.openPortfolio), '_blank', 'noopener');
        return;
      }
      const btn = event.target.closest('[data-favorite]');
      if (!btn || btn.disabled) return;
      const id = btn.dataset.favorite;
      const wasFavorite = btn.classList.contains('is-on');
      const matching = () => root.querySelectorAll(`[data-favorite="${id}"]`);
      btn.disabled = true;
      try {
        if (wasFavorite) await api.del(`/api/student-portfolio/favorites/${id}`);
        else await api.post(`/api/student-portfolio/favorites/${id}`);
        const nowFavorite = !wasFavorite;
        const label = nowFavorite ? t('pf.unfavorite') : t('pf.favorite');
        matching().forEach((item) => {
          item.classList.toggle('is-on', nowFavorite);
          item.setAttribute('aria-pressed', String(nowFavorite));
          item.setAttribute('aria-label', label);
          item.title = label;
        });
        toast(t(nowFavorite ? 'pf.favoriteAdded' : 'pf.favoriteRemoved'), 'success');
        if (mode === 'favorites' && !nowFavorite) reload();
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        matching().forEach((item) => { item.disabled = false; });
      }
    };
  }

  /* Marquee horizontal: kartu bergulir pelan ke kiri, bisa digeser pengguna,
     berhenti saat hover/fokus/drag, dan menghormati prefers-reduced-motion. */
  function initPortfolioMarquee(marquee, track) {
    if (!marquee || !track) return;
    const originals = [...track.children];
    if (!originals.length) return;
    let groupWidth = 0;
    let offset = 0;
    let lastTime = 0;
    let hovering = false;
    let focused = false;
    let dragging = false;
    let activePointer = null;
    let startX = 0;
    let startOffset = 0;
    let suppressClick = false;
    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const SPEED = 26;

    const wrapOffset = (value) => {
      if (!groupWidth) return 0;
      return -(((-value % groupWidth) + groupWidth) % groupWidth);
    };
    const paint = () => { track.style.transform = `translate3d(${offset}px, 0, 0)`; };

    function buildClones() {
      if (!marquee.isConnected) return;
      groupWidth = track.scrollWidth;
      if (!groupWidth) return;
      const copies = Math.max(1, Math.ceil(marquee.clientWidth / groupWidth));
      for (let copy = 0; copy < copies; copy += 1) {
        originals.forEach((card) => {
          const clone = card.cloneNode(true);
          clone.classList.add('pf-clone');
          clone.setAttribute('aria-hidden', 'true');
          clone.querySelectorAll('button, a, input, select, textarea')
            .forEach((el) => el.setAttribute('tabindex', '-1'));
          track.appendChild(clone);
        });
      }
      offset = wrapOffset(offset);
      paint();
    }

    buildClones();
    const resizeObserver = new ResizeObserver(() => {
      if (!marquee.isConnected) { resizeObserver.disconnect(); return; }
      track.querySelectorAll('.pf-clone').forEach((node) => node.remove());
      buildClones();
    });
    resizeObserver.observe(marquee);

    const isPaused = () => hovering || focused || dragging || activePointer !== null || document.hidden;
    function tick(now) {
      if (!marquee.isConnected) { resizeObserver.disconnect(); return; }
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!isPaused() && !reduceQuery.matches && groupWidth > 0) {
        offset -= SPEED * dt;
        if (offset <= -groupWidth) offset += groupWidth;
        paint();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    marquee.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') hovering = true;
    });
    marquee.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse') hovering = false;
    });
    marquee.addEventListener('focusin', () => { focused = true; });
    marquee.addEventListener('focusout', (event) => {
      if (!marquee.contains(event.relatedTarget)) focused = false;
    });

    marquee.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      // Jangan capture di sini: klik tombol di dalam kartu harus tetap sampai ke tombol.
      activePointer = event.pointerId;
      startX = event.clientX;
      startOffset = offset;
      dragging = false;
      suppressClick = false;
    });
    marquee.addEventListener('pointermove', (event) => {
      if (activePointer === null || event.pointerId !== activePointer) return;
      const dx = event.clientX - startX;
      if (!dragging) {
        if (Math.abs(dx) <= 4) return;
        dragging = true;
        suppressClick = true;
        marquee.classList.add('is-dragging');
        try { marquee.setPointerCapture(event.pointerId); } catch { /* diamkan */ }
      }
      offset = wrapOffset(startOffset + dx);
      paint();
    });
    const endDrag = (event) => {
      if (activePointer === null || (event && event.pointerId !== activePointer)) return;
      const wasDragging = dragging;
      activePointer = null;
      dragging = false;
      marquee.classList.remove('is-dragging');
      if (event && event.pointerId !== undefined) {
        try { if (marquee.hasPointerCapture(event.pointerId)) marquee.releasePointerCapture(event.pointerId); } catch { /* diamkan */ }
      }
      if (wasDragging) setTimeout(() => { suppressClick = false; }, 0);
    };
    marquee.addEventListener('pointerup', endDrag);
    marquee.addEventListener('pointercancel', endDrag);
    marquee.addEventListener('lostpointercapture', endDrag);
    marquee.addEventListener('click', (event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  function portfolioBrowser(mode) {
    return async () => {
      const isFavorites = mode === 'favorites';
      const state = { page: 1, search: '' };
      greeting.textContent = t(isFavorites ? 'pf.favoriteSubtitle' : 'pf.publicSubtitle');
      host.innerHTML = `
        <section class="panel accent">
          <div class="panel-head">
            <div><h2>${t(isFavorites ? 'pf.favoriteTitle' : 'pf.publicTitle')}</h2><p class="muted">${t(isFavorites ? 'pf.favoriteSubtitle' : 'pf.publicSubtitle')}</p></div>
          </div>
          ${isFavorites ? '' : `<div class="filters portfolio-filters">
            <div class="search-wrap">
              <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
              <input type="text" id="pf-search" placeholder="${t('pf.search')}" aria-label="${t('pf.search')}" />
            </div>
          </div>`}
          <div id="pf-grid"></div>
        </section>`;

      const grid = document.getElementById('pf-grid');

      async function load() {
        grid.innerHTML = `<div class="empty">${t('common.loading')}</div>`;
        const params = new URLSearchParams({ page: state.page, per_page: isFavorites ? 9 : 50 });
        if (!isFavorites && state.search) params.set('search', state.search);
        const endpoint = isFavorites ? '/api/student-portfolio/favorites' : '/api/student-portfolio';
        try {
          const data = await api.get(`${endpoint}?${params}`);
          if (!data.items.length) {
            grid.innerHTML = `<div class="empty">${t(isFavorites ? 'pf.favoriteEmpty' : 'pf.publicEmpty')}</div>`;
            return;
          }
          const cards = data.items.map(portfolioCard).join('');
          if (isFavorites) {
            grid.innerHTML = `<div class="pf-grid">${cards}</div>${pagination(data.meta)}`;
            bindPagination(grid, data.meta, (page) => { state.page = page; load(); });
          } else {
            grid.innerHTML = `<div class="pf-marquee" aria-label="${escapeHtml(t('pf.publicTitle'))}"><div class="pf-track">${cards}</div></div>`;
          }
          if (!isFavorites) initPortfolioMarquee(grid.querySelector('.pf-marquee'), grid.querySelector('.pf-track'));
          bindPortfolioCards(grid, mode, load);
        } catch (error) {
          grid.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
        }
      }

      if (!isFavorites) {
        const searchInput = document.getElementById('pf-search');
        searchInput.addEventListener('input', () => {
          state.search = searchInput.value.trim();
          state.page = 1;
          clearTimeout(load._t);
          load._t = setTimeout(load, 300);
        });
      }
      load();
    };
  }

  routes['portofolio-publik'] = portfolioBrowser('public');
  routes['portofolio-favorit'] = portfolioBrowser('favorites');

  routes.portofolio = async () => {
    const profile = await api.get('/api/profile');
    greeting.textContent = t('pf.subtitle');
    const url = portfolioPath(profile.slug);
    const qr = `${api.baseUrl}/api/portfolio/${profile.slug}/qr?base_url=${encodeURIComponent(location.origin + location.pathname.replace('mahasiswa.html', ''))}`;

    host.innerHTML = `
      <div class="grid-2">
        <section class="panel accent">
          <div class="panel-head">
            <div><h2>${t('pf.shareTitle')}</h2><p class="muted">${t('pf.shareSubtitle')}</p></div>
            <span class="badge badge-${profile.is_public ? 'verified' : 'rejected'}">${profile.is_public ? t('status.public') : t('status.private')}</span>
          </div>
          <div class="field">
            <label class="field-label" for="portfolio-url">${t('pf.linkLabel')}</label>
            <input type="text" id="portfolio-url" value="${escapeHtml(url)}" readonly />
          </div>
          <div class="actions">
            <button class="btn" id="open-portfolio" type="button">${t('pf.open')} <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>
            <button class="btn ghost" id="copy-link" type="button"><svg class="ico" aria-hidden="true"><use href="#i-link"/></svg> ${t('pf.copy')}</button>
          </div>
          ${profile.is_public ? '' : `<p class="muted notice">${t('pf.privateNotice')}</p>`}
        </section>
        <section class="panel">
          <div class="panel-head"><div><h2>${t('pf.qrTitle')}</h2><p class="muted">${t('pf.qrSubtitle')}</p></div></div>
          <img src="${qr}" alt="${t('pf.qrAlt')}" class="qr-img" />
        </section>
      </div>`;

    document.getElementById('open-portfolio').addEventListener('click', () => window.open(portfolioPreviewUrl(profile.slug), '_blank'));
    document.getElementById('copy-link').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(url); toast(t('pf.copied'), 'success'); }
      catch { toast(t('pf.copyFail'), 'error'); }
    });
  };

  /* ---------- NOTIFIKASI ---------- */
  routes.notifikasi = async () => {
    greeting.textContent = t('notif.subtitle');
    const data = await api.get('/api/notifications?per_page=20');
    host.innerHTML = `
      <section class="panel accent">
        <div class="panel-head"><div><h2>${t('notif.title')}</h2><p class="muted">${t('notif.subtitle')}</p></div>
          <div class="actions"><button class="btn ghost small" id="read-all" type="button"><svg class="ico" aria-hidden="true"><use href="#i-check"/></svg> ${t('notif.readAll')}</button>
          <button class="btn danger small" id="delete-read" type="button"><svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg> ${t('notif.deleteRead')}</button></div></div>
        <div id="notif-list"></div>
      </section>`;
    const list = document.getElementById('notif-list');
    const draw = (items) => {
      list.innerHTML = items.length ? items.map((n) => `
        <div class="list-item">
          <div><b>${escapeHtml(n.title)}</b><p class="muted">${escapeHtml(n.message)}</p>
            <p class="muted">${formatDate(n.created_at)}</p></div>
          ${n.is_read ? `<span class="badge badge-verified">${t('notif.read')}</span>` : `<span class="badge badge-pending">${t('notif.new')}</span>`}
        </div>`).join('') : `<div class="empty">${t('notif.empty')}</div>`;
    };
    draw(data.items);
    document.getElementById('read-all').addEventListener('click', async () => {
      try {
        await api.post('/api/notifications/read-all');
        toast(t('notif.allRead'), 'success');
        refreshNotifCount(); render('notifikasi');
      } catch (error) { toast(error.message, 'error'); }
    });
    document.getElementById('delete-read').addEventListener('click', async () => {
      try {
        await api.del('/api/notifications/read');
        toast(t('notif.deletedRead'), 'success');
        refreshNotifCount(); render('notifikasi');
      } catch (error) { toast(error.message, 'error'); }
    });
  };

  /* ---------- init ---------- */
  /** Kunci penyimpanan preferensi sidebar. */
  const SIDEBAR_KEY = 'archievo_sidebar_collapsed';

  /** Mode rail (ikon saja) hanya masuk akal di desktop; di mobile nav jadi baris. */
  const desktopQuery = window.matchMedia('(min-width: 981px)');

  function readSidebarPref() {
    try { return localStorage.getItem(SIDEBAR_KEY) === '1'; } catch { return false; }
  }

  // Termasuk tombol induk grup Portofolio agar tooltip rail tetap bekerja.
  const navLinks = [...document.querySelectorAll('#side-nav a, #side-nav .nav-parent')];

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
    let active = sideNav.querySelector('a.active');
    if (!active) { indicator.classList.remove('is-ready'); return; }
    // Di rail sidebar atau saat cabang portofolio ditutup, highlight pakai tombol induknya.
    const group = active.closest('.nav-group');
    const groupCollapsed = Boolean(group && !group.classList.contains('is-open'));
    let onParent = false;
    if (!active.offsetWidth || groupCollapsed) {
      const parent = group?.querySelector('.nav-parent');
      if (parent && parent.offsetWidth) { active = parent; onParent = true; }
    }
    // Tandai grup yang tombol induknya sedang memakai pill highlight putih,
    // supaya ikon + label di dalamnya memakai warna kontras (bukan putih di atas putih).
    sideNav.querySelectorAll('.nav-group.is-parent-active').forEach((el) => {
      if (el !== group || !onParent) el.classList.remove('is-parent-active');
    });
    if (group) group.classList.toggle('is-parent-active', onParent);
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
    // Ukur setelah teks terisi agar lebarnya akurat.
    const rect = link.getBoundingClientRect();
    const tipW = tip.offsetWidth;
    const gap = 10;
    let x = rect.right + gap;
    // Jaga agar tidak keluar layar di kanan.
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
    toggle.title = t(collapsed ? 'nav.showMenu' : 'nav.hideMenu');
    toggle.setAttribute('aria-label', toggle.title);

    // Saat jadi rail, teks menu tak terbaca --> beri tooltip CSS & label aksesibel.
    // Ambil dari .label (bukan textContent) agar angka badge tidak ikut terbaca.
    navLinks.forEach((link) => {
      const labelEl = link.querySelector('.label');
      const label = link.dataset.label || (link.dataset.label = (labelEl || link).textContent.trim());
      if (isRail) {
        link.setAttribute('aria-label', label);
      } else {
        link.removeAttribute('aria-label');
      }
      // Daftarkan ulang listener tooltip sesuai state.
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

  // Tooltip berposisi fixed: sembunyikan saat halaman digulir agar tidak tertinggal.
  window.addEventListener('scroll', hideNavTip, { passive: true });

  // Cegah animasi collapse berjalan saat halaman pertama dimuat.
  const shellEl = document.getElementById('shell');
  if (shellEl) shellEl.classList.add('no-anim');
  applySidebarState(readSidebarPref());

  /* ---------- Grup menu Portofolio (Portofolio Publik / Favorit / Saya) ---------- */
  const PORTFOLIO_OPEN_KEY = 'archievo_portfolio_open';
  const portfolioGroup = document.getElementById('nav-portofolio-group');
  const portfolioParent = document.getElementById('nav-portfolio-toggle');
  const portfolioSub = document.getElementById('nav-portofolio-sub');

  function setPortfolioGroup(open) {
    if (!portfolioGroup || !portfolioParent || !portfolioSub) return;
    portfolioGroup.classList.toggle('is-open', open);
    portfolioSub.setAttribute('aria-hidden', String(!open));
    portfolioParent.setAttribute('aria-expanded', String(open));
    trackNavIndicator();
  }

  function syncPortfolioGroup(view) {
    if (!portfolioGroup) return;
    const isPortfolio = view === 'portofolio' || view === 'portofolio-publik' || view === 'portofolio-favorit';
    portfolioGroup.classList.toggle('is-active', isPortfolio);
    if (isPortfolio && !portfolioGroup.classList.contains('is-open')) setPortfolioGroup(true);
  }

  if (portfolioParent) {
    // Cabang portofolio tertutup saat dashboard pertama kali dibuka.
    let storedOpen = false;
    try { storedOpen = localStorage.getItem(PORTFOLIO_OPEN_KEY) === '1'; } catch { /* diamkan */ }
    setPortfolioGroup(storedOpen);
    portfolioParent.addEventListener('click', () => {
      const shell = document.getElementById('shell');
      // Di mode rail, buka sidebar dulu agar cabang portofolio terlihat.
      if (shell && shell.classList.contains('sidebar-collapsed') && desktopQuery.matches) {
        applySidebarState(false);
        try { localStorage.setItem(SIDEBAR_KEY, '0'); } catch { /* diamkan */ }
        setPortfolioGroup(true);
        return;
      }
      const open = !portfolioGroup.classList.contains('is-open');
      setPortfolioGroup(open);
      try { localStorage.setItem(PORTFOLIO_OPEN_KEY, open ? '1' : '0'); } catch { /* diamkan */ }
    });
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (shellEl) shellEl.classList.remove('no-anim');
  }));
  desktopQuery.addEventListener('change', () => { applySidebarState(readSidebarPref()); trackNavIndicator(); });

  function syncLanguage(shouldRender = true) {
    const staticKeys = ['nav.menuStudent','nav.logout','nav.dashboard','nav.profil','nav.prestasi','nav.organisasi','nav.pelatihan','nav.portfolio','nav.portfolioPublic','nav.portfolioFavorite','nav.portofolio','nav.notifikasi','nav.pengaturan'];
    staticKeys.forEach((key) => {
      const element = document.querySelector(`[data-i18n="${key}"]`);
      if (!element) return;
      const label = element.querySelector('.label');
      if (label) label.textContent = t(key);
      else element.textContent = t(key);
    });
    const toggle = document.getElementById('sidebar-toggle');
    if (toggle) {
      const label = t(document.getElementById('shell').classList.contains('sidebar-collapsed') ? 'nav.showMenu' : 'nav.hideMenu');
      toggle.title = label;
      toggle.setAttribute('aria-label', label);
    }
    if (shouldRender && currentView) render(currentView);
  }
  i18n.onChange(syncLanguage);
  syncLanguage(false);

  document.getElementById('logout-btn').addEventListener('click', async () => {
    if (!(await confirmAction(t('nav.logoutConfirm'), {
      title: t('nav.logoutTitle'),
      confirmText: t('nav.logout'),
      cancelText: t('common.cancel'),
      tone: 'primary',
    }))) return;
    try { await api.post('/api/auth/logout'); } catch (error) { console.warn('Logout activity tidak tercatat:', error); }
    // Preferensi bahasa bukan bagian dari sesi login; pastikan tetap tersimpan saat logout.
    const selectedLanguage = i18n.lang;
    auth.clear();
    try { localStorage.setItem('archievo-language', selectedLanguage); } catch { /* diamkan */ }
    location.href = 'index.html';
  });

  greeting.textContent = `Halo, ${user.name}.`;
  refreshNotifCount();
  render(location.hash.replace('#', '') || 'dashboard');
})();
