/* Dashboard admin: statistik, verifikasi pengajuan, data mahasiswa, laporan, activity log. */
(function () {
  'use strict';
  const { api, auth, guard, statusBadge, statusLabel, formatDate, escapeHtml, toast, confirmAction } = window.Archievo;
  const documentationFieldHtml = window.Archievo.documentationFieldHtml;
  const bindDocumentationField = window.Archievo.bindDocumentationField;
  const i18n = window.ArchievoI18n;
  const t = i18n.t;

  const user = guard('admin');
  if (!user) return;
  if (user.language === 'id' || user.language === 'en') i18n.setLang(user.language);

  const titles = {
    dashboard: 'Dashboard', verifikasi: 'Verifikasi Dokumen', mahasiswa: 'Data Mahasiswa',
    laporan: 'Laporan Pengajuan', 'portofolio-publik': 'Portofolio Publik',
    'portofolio-favorit': 'Portofolio Favorit', aktivitas: 'Aktivitas Sistem', pengaturan: 'Pengaturan',
  };
  const KIND_LABEL = { achievement: 'Prestasi', organization: 'Organisasi', training: 'Pelatihan' };
  const CATEGORIES = ['Akademik', 'Nonakademik', 'Penelitian', 'Kompetisi', 'Organisasi', 'Pelatihan', 'Pengabdian Masyarakat', 'Lainnya'];
  const LEVELS = ['Internasional', 'Nasional', 'Regional', 'Provinsi', 'Kabupaten/Kota', 'Universitas', 'Fakultas', 'Program Studi'];

  const options = (list, selected) =>
    list.map((item) => `<option value="${escapeHtml(item)}"${item === selected ? ' selected' : ''}>${escapeHtml(item)}</option>`).join('');

  /* ---------- Lampiran bukti pada form pengajuan admin ---------- */
  const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const FILE_PLACEHOLDER = 'Pilih berkas atau seret ke sini';
  const UPLOAD_ENDPOINT = {
    achievement: (id) => `/api/achievements/${id}/documents?document_type=certificate`,
    organization: (id) => `/api/organizations/${id}/document`,
    training: (id) => `/api/trainings/${id}/certificate`,
  };

  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  function attachmentFieldHtml(documents = []) {
    const attached = (documents || [])
      .filter((doc) => doc && doc.file_name)
      .map((doc) => `<li><svg class="ico" aria-hidden="true"><use href="#i-upload"/></svg><span>${escapeHtml(doc.file_name)}</span></li>`)
      .join('');
    return `
      <div class="field full file-field">
        <span class="field-label">Lampiran bukti</span>
        <label class="file-drop" data-file-drop>
          <svg class="ico" aria-hidden="true"><use href="#i-upload"/></svg>
          <span class="file-drop-text"><b data-file-name>${FILE_PLACEHOLDER}</b><small>PDF, JPG, atau PNG · maks. 5 MB</small></span>
          <input class="file-input" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" data-file-input />
        </label>
        <div class="file-meta">
          <p class="file-hint" data-file-hint role="status" aria-live="polite"></p>
          <button class="file-clear" type="button" data-file-clear hidden>Batalkan berkas</button>
        </div>
        ${attached ? `<ul class="file-attached" aria-label="Berkas terlampir"><li class="file-attached-title">Sudah terlampir</li>${attached}</ul>` : ''}
      </div>`;
  }

  function bindAttachmentField(modal) {
    const drop = modal.querySelector('[data-file-drop]');
    if (!drop) return { file: () => null };
    const input = drop.querySelector('[data-file-input]');
    const fileName = drop.querySelector('[data-file-name]');
    const hint = modal.querySelector('[data-file-hint]');
    const clear = modal.querySelector('[data-file-clear]');
    let selected = null;

    function setHint(text, isError = false) {
      hint.textContent = text;
      hint.classList.toggle('is-error', isError);
    }

    function reset() {
      selected = null;
      input.value = '';
      fileName.textContent = FILE_PLACEHOLDER;
      drop.classList.remove('has-file');
      clear.hidden = true;
      setHint('');
    }

    function choose(file) {
      if (!file) return reset();
      if (!FILE_TYPES.includes((file.type || '').toLowerCase())) {
        reset();
        setHint('Berkas harus berupa PDF, JPG, atau PNG.', true);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        reset();
        setHint('Ukuran berkas maksimum 5 MB.', true);
        return;
      }
      selected = file;
      fileName.textContent = file.name;
      drop.classList.add('has-file');
      clear.hidden = false;
      setHint(formatFileSize(file.size));
    }

    input.addEventListener('change', () => choose(input.files[0] || null));
    clear.addEventListener('click', reset);
    drop.addEventListener('dragover', (event) => { event.preventDefault(); drop.classList.add('is-drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
    drop.addEventListener('drop', (event) => {
      event.preventDefault();
      drop.classList.remove('is-drag');
      choose(event.dataTransfer?.files?.[0] || null);
    });

    return { file: () => selected };
  }

  async function uploadAttachment(kind, recordId, attachment) {
    const file = attachment?.file?.();
    if (!file) return 'none';
    if (!recordId) {
      toast('Berkas gagal diunggah: data pengajuan tidak ditemukan.', 'error');
      return 'failed';
    }
    try {
      await api.upload(UPLOAD_ENDPOINT[kind](recordId), file);
      return 'ok';
    } catch (error) {
      toast(`Berkas gagal diunggah. ${error.message}`, 'error');
      return 'failed';
    }
  }

  const host = document.getElementById('view-host');
  const pageTitle = document.getElementById('page-title');

  const ADMIN_EN = {
    'Dashboard':'Dashboard', 'Verifikasi Dokumen':'Document Verification', 'Data Mahasiswa':'Student Data', 'Laporan Pengajuan':'Submission Reports', 'Aktivitas Sistem':'System Activity', 'Pengaturan':'Settings',
    'Menu admin':'Admin menu', 'Verifikasi':'Verification', 'Laporan':'Reports', 'Aktivitas Sistem':'System Activity', 'Keluar':'Logout',
    'Memuat...':'Loading...', 'Memuat…':'Loading…', 'Mahasiswa':'Students', 'Prestasi':'Achievements', 'Menunggu':'Pending', 'Terverifikasi':'Verified', 'Ditolak':'Rejected',
    'Prestasi per kategori':'Achievements by category', 'Sebaran pengajuan berdasarkan kategori.':'Submission distribution by category.', 'Prestasi per tahun':'Achievements by year', 'Tren pencapaian dari tahun ke tahun.':'Achievement trend over the years.', 'Mahasiswa per program studi':'Students by study program', 'Distribusi mahasiswa terdaftar.':'Distribution of registered students.',
    'Ranking mahasiswa':'Student ranking', 'Berdasarkan jumlah prestasi yang telah terverifikasi.':'Based on the number of verified achievements.', 'Pengajuan terbaru':'Latest submissions', 'Lima pengajuan terakhir yang masuk.':'The five latest submissions.', 'Aktivitas terbaru':'Latest activity', 'Lima aksi terakhir di sistem.':'The five latest actions in the system.', 'Lihat semua':'View all', 'Tinjau pengajuan':'Review submissions', 'Lihat laporan':'View reports',
    'Antrean verifikasi':'Verification queue', 'Tentukan jenis pengajuan terlebih dahulu. Kategori hanya berlaku untuk Prestasi.':'Choose a submission type first. Categories only apply to Achievements.', 'Jenis pengajuan':'Submission type', 'Semua':'All', 'Organisasi':'Organizations', 'Pelatihan & Seminar':'Training & Seminars', 'Cari mahasiswa, NIM, atau judul pengajuan...':'Search student, ID, or submission title...', 'Semua kategori':'All categories', 'Semua tahun':'All years', 'Semua status':'All statuses', 'Tinjau':'Review', 'Hapus':'Delete', 'Batal':'Cancel', 'Simpan':'Save',
    'Data mahasiswa':'Student data', 'Laporan pengajuan':'Submission reports', 'Activity log':'Activity log', 'Reset filter':'Reset filters', 'Detail':'Details', 'Waktu':'Time', 'Pengguna':'User', 'Aksi':'Action', 'Fitur':'Feature', 'Keterangan':'Description', 'Role':'Role', 'Dari':'From', 'Sampai':'To',
    'Keluar':'Logout', 'Selamat datang kembali,':'Welcome back', 'Panel verifikasi archievo':'Archievo verification panel', 'Akun admin':'Admin account', 'Lihat antrean':'View queue', 'Belum diisi':'Not provided', 'Belum ada prestasi terverifikasi.':'No verified achievements yet.',
    'Pilih jenis pengajuan, tinjau bukti, lalu verifikasi atau tolak dengan alasan.':'Choose a submission type, review the evidence, then verify or reject it with a reason.', 'Prestasi: pencapaian mahasiswa yang menghasilkan penghargaan.':'Achievements: student accomplishments that earn awards.', 'Organisasi: keikutsertaan atau peran dalam organisasi/kepanitiaan.':'Organizations: participation or roles in organizations or committees.', 'Pelatihan & Seminar: keikutsertaan dalam pelatihan, seminar, workshop, atau webinar.':'Training & Seminars: participation in training, seminars, workshops, or webinars.',
    'Cari nama mahasiswa, NIM, atau judul pengajuan...':'Search student name, ID, or submission title...', 'Cari mahasiswa, NIM, judul, penyelenggara, atau deskripsi...':'Search student, ID, title, organizer, or description...', 'Cari mahasiswa, NIM, organisasi, jabatan, atau deskripsi...':'Search student, ID, organization, position, or description...', 'Cari mahasiswa, NIM, kegiatan, penyelenggara, atau deskripsi...':'Search student, ID, event, organizer, or description...',
    'Cari mahasiswa dan prestasi dengan satu pencarian global.':'Search students and achievements in one place.', 'Cari nama, email, NIM, program studi, atau informasi prestasi. Gunakan kategori dan tahun untuk mempersempit hasil.':'Search by name, email, student ID, study program, or achievement information. Use category and year to narrow results.', 'Cari nama, email, atau NIM...':'Search name, email, or student ID...', 'Kelola dan rekap seluruh pengajuan mahasiswa.':'Manage and summarize all student submissions.', 'Rekap prestasi, organisasi, pelatihan, dan seminar mahasiswa.':'Summary of student achievements, organizations, training, and seminars.', 'Jejak aksi penting di dalam sistem.':'A record of important system actions.', 'Cari pengguna, NIM, atau email...':'Search user, student ID, or email...', 'Cari pengajuan…':'Search submissions…',
    'Jenis':'Type', 'Judul':'Title', 'Kategori':'Category', 'Tahun':'Year', 'Peran':'Role', 'Kegiatan':'Event', 'Penyelenggara':'Organizer', 'Nama':'Name', 'Program Studi':'Study Program', 'Angkatan':'Intake', 'Semua angkatan':'All intakes', 'Semua data':'All data', 'Semua program studi':'All study programs', 'Semua jenis kegiatan':'All event types', 'Semua role':'All roles', 'Semua aksi':'All actions', 'Semua fitur':'All features', 'Menunggu Verifikasi':'Pending Verification', 'Pelatihan':'Training', 'Pengajuan':'Submission', 'Berkas':'Files', 'Diverifikasi':'Verified on', 'Favorit':'Favorites', 'Ekspor':'Export', 'Cetak':'Print', 'Data tabel':'Table data', 'Format spreadsheet':'Spreadsheet format', 'Siap dicetak':'Ready to print',
    'Periode organisasi':'Organization period', 'Periode mulai':'Start date', 'Periode selesai':'End date', 'Mulai':'Start', 'Selesai':'End', 'Tanggal':'Date', 'Tingkat':'Level', 'Jabatan':'Position', 'Peringkat':'Rank', 'Lokasi':'Location', 'Durasi':'Duration', 'Deskripsi':'Description', 'Dokumen bukti':'Evidence documents', 'Alasan penolakan (wajib bila menolak)':'Rejection reason (required to reject)', 'Buka':'Open', 'Tolak':'Reject', 'Tutup':'Close', 'Tidak ada dokumen.':'No documents available.', 'Tidak ada pengajuan pada filter ini.':'No submissions match these filters.', 'Tidak ada aktivitas pada filter ini.':'No activity matches these filters.',
    'PROFIL MAHASISWA':'STUDENT PROFILE', 'Detail mahasiswa':'Student details', 'Profil dan seluruh data pengajuan mahasiswa.':'Student profile and all submissions.', 'Periode':'Period', 'Penyelenggara / Tanggal':'Organizer / Date', 'Belum ada data prestasi.':'No achievement data yet.', 'Belum ada data organisasi.':'No organization data yet.', 'Belum ada data pelatihan & seminar.':'No training or seminar data yet.', 'Status verifikasi':'Verification status', 'Nama prestasi':'Achievement name', 'Gagal memuat mahasiswa':'Failed to load students', 'Pilih mahasiswa terlebih dahulu.':'Choose a student first.', 'Lihat':'View', 'Buka':'Open', 'Tidak ada berkas':'No files available', 'Tidak ada berkas.':'No files available.', 'Tidak ada dokumen.':'No documents available.', 'Gagal membuka dokumen.':'Failed to open document.', 'Dokumen tidak dapat dibuka.':'Document could not be opened.', 'Tidak dapat mengambil file.':'Could not retrieve file.', 'Gagal membuka file.':'Failed to open file.', 'Kurang dari 1 bulan':'Less than 1 month', 'Masih aktif':'Active',
    'Tambah':'Add', 'Tambah Pengajuan':'Add Submission', 'Tambah Prestasi':'Add Achievement', 'Tambah Organisasi':'Add Organization', 'Tambah Pelatihan':'Add Training', 'Jenis pengajuan baru':'New submission type', 'Lampiran bukti':'Proof attachment', 'Pilih berkas atau seret ke sini':'Choose a file or drag it here', 'PDF, JPG, atau PNG · maks. 5 MB':'PDF, JPG, or PNG · max. 5 MB', 'Berkas terlampir':'Attached files', 'Sudah terlampir':'Already attached', 'Batalkan berkas':'Remove file', 'Berkas harus berupa PDF, JPG, atau PNG.':'File must be a PDF, JPG, or PNG.', 'Ukuran berkas maksimum 5 MB.':'Maximum file size is 5 MB.', 'Berkas lampiran tersimpan.':'Attachment saved.', 'Tambah Favorit':'Add Favorite', 'Hapus Favorit':'Remove Favorite', 'Akun':'Account', 'Profil':'Profile', 'Kontak Profil':'Profile Contacts', 'Favorit Mahasiswa':'Favorite Students', 'Favorit Portofolio':'Portfolio Favorites', 'Sebelum':'Before', 'Sesudah':'After', 'Detail aktivitas':'Activity details', 'Detail perubahan tidak tersedia untuk aktivitas lama.':'Change details are unavailable for older activity.', 'Sistem':'System', 'Data dihapus.':'Data deleted.', 'Hapus data ini secara permanen?':'Permanently delete this data?', 'Hapus pengajuan ini secara permanen?':'Permanently delete this submission?', 'Pengajuan dihapus.':'Submission deleted.', 'Pengajuan diverifikasi.':'Submission verified.', 'Pengajuan ditolak.':'Submission rejected.', 'Alasan penolakan wajib diisi.':'A rejection reason is required.', 'Prestasi diperbarui.':'Achievement updated.', 'Prestasi ditambahkan.':'Achievement added.', 'Mahasiswa sudah ada di favorit.':'This student is already in favorites.', 'Mahasiswa disimpan ke favorit.':'Student saved to favorites.', 'Mahasiswa dihapus dari favorit.':'Student removed from favorites.', 'Apakah Anda yakin ingin logout?':'Are you sure you want to log out?', 'Keluar dari akun?':'Log out of your account?',
    'Halaman sebelumnya':'Previous page', 'Halaman berikutnya':'Next page', 'Pilih tahun prestasi':'Choose achievement year', 'Pilih tahun kegiatan':'Choose event year', 'Lima tahun sebelumnya':'Previous five years', 'Lima tahun berikutnya':'Next five years', 'Tahun sebelumnya':'Previous year', 'Tahun berikutnya':'Next year', 'Arahkan ke bagian chart':'Hover over a chart segment', 'Arahkan ke titik chart':'Hover over a chart point', 'Diagram prestasi berdasarkan kategori':'Achievements by category chart', 'Grafik pencapaian prestasi berdasarkan tahun':'Achievements by year chart',
    'Akademik':'Academic', 'Nonakademik':'Non-academic', 'Penelitian':'Research', 'Kompetisi':'Competition', 'Pengabdian Masyarakat':'Community Service', 'Lainnya':'Other', 'Internasional':'International', 'Nasional':'National', 'Provinsi':'Provincial', 'Kabupaten/Kota':'Regency/City', 'Universitas':'University', 'Fakultas':'Faculty',
    'Tidak ada data.':'No data available.', 'Belum ada data.':'No data available.', 'Menyimpan…':'Saving…', 'Dokumentasi':'Documentation', 'Unggah beberapa foto pendukung (JPG, PNG · maks. 5 MB per berkas).':'Upload several photos (JPG, PNG · max. 5 MB per file).', 'Berkas dokumentasi harus berupa JPG atau PNG.':'Documentation files must be JPG or PNG.', 'Tambah dokumentasi':'Add documentation', 'Siap diunggah':'Ready to upload', 'Hapus berkas dokumentasi ini?':'Delete this documentation file?', 'Dokumentasi dihapus.':'Documentation deleted.', 'Berkas gagal diunggah.':'File upload failed.', 'Dokumentasi tersimpan.':'Documentation saved.', 'Belum ada pengajuan.':'No submissions yet.', 'Belum ada aktivitas tercatat.':'No activity recorded yet.', 'Preferensi tampilan panel admin.':'Admin panel display preferences.', 'Pilih bahasa antarmuka panel admin.':'Choose the admin panel interface language.', 'Bahasa / Language':'Language', 'Bahasa diubah.':'Language changed.', 'Portofolio':'Portfolio', 'Portofolio Publik':'Public Portfolios', 'Portofolio Favorit':'Favorite Portfolios', 'Jelajahi portofolio mahasiswa lain yang dibagikan secara publik.':'Explore other students’ publicly shared portfolios.', 'Portofolio mahasiswa lain yang Anda tandai favorit.':'Other students’ portfolios you marked as favorite.', 'Cari nama, NIM, atau program studi...':'Search name, student ID, or study program...', 'Belum ada portofolio publik yang cocok.':'No public portfolios match your search yet.', 'Belum ada portofolio favorit. Tandai portofolio di halaman Portofolio Publik.':'No favorite portfolios yet. Mark portfolios on the Public Portfolios page.', 'Buka portofolio':'Open portfolio', 'Cari portofolio':'Search portfolio', 'Tandai favorit':'Mark as favorite', 'Hapus dari favorit':'Remove from favorites', 'Berkas pendukung':'Supporting files', 'Berkas pendukung dan dokumentasi pengajuan.':'Supporting files and submission documentation.', 'Tidak ada berkas pendukung.':'No supporting files.'
  };

  const languageText = new WeakMap();
  const languageAttributes = new WeakMap();
  const languageObserver = new MutationObserver(() => translateAdminDOM());
  const languageObserverOptions = {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['placeholder', 'aria-label', 'title'],
  };

  function translateAdminDOM() {
    // Putuskan observer saat menerjemahkan agar mutasi sendiri tidak membuat loop.
    languageObserver.disconnect();
    // Simpan teks sumber per node supaya perpindahan EN → ID juga langsung
    // mengembalikan teks tanpa reload atau membangun ulang seluruh halaman.
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      if (node.parentElement?.closest('script, style, textarea, [contenteditable]')) return;
      const previous = languageText.get(node);
      const source = previous && node.nodeValue === previous.rendered ? previous.source : node.nodeValue;
      const value = source.trim();
      if (!value) return;
      const translated = i18n.lang === 'en' ? (ADMIN_EN[value] || value) : value;
      const rendered = source.replace(value, translated);
      languageText.set(node, { source, rendered });
      if (node.nodeValue !== rendered) node.nodeValue = rendered;
    });
    document.querySelectorAll('[placeholder], [aria-label], [title]').forEach((el) => {
      const attributes = languageAttributes.get(el) || {};
      ['placeholder', 'aria-label', 'title'].forEach((attr) => {
        const current = el.getAttribute(attr);
        if (current === null) { delete attributes[attr]; return; }
        const previous = attributes[attr];
        const source = previous && current === previous.rendered ? previous.source : current;
        const rendered = i18n.lang === 'en' ? (ADMIN_EN[source] || source) : source;
        attributes[attr] = { source, rendered };
        if (current !== rendered) el.setAttribute(attr, rendered);
      });
      languageAttributes.set(el, attributes);
    });
    document.querySelectorAll('[data-language]').forEach((button) => {
      const selected = button.dataset.language === i18n.lang;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    languageObserver.observe(document.body, languageObserverOptions);
  }
  const greeting = document.getElementById('greeting');
  const quickActions = document.getElementById('quick-actions');
  const pendingCount = document.getElementById('pending-count');

  function closeModal() {
    document.getElementById('modal-backdrop')?.remove();
  }

  // Menu "Tambah Pengajuan" di halaman laporan (3 tombol yang naik dari bawah).
  let addMenuTimer = 0;
  function closeAddMenu(immediate) {
    const menu = document.querySelector('.add-menu.open');
    if (!menu) return;
    menu.classList.remove('open');
    const wrap = menu.closest('.add-menu-wrap');
    const trigger = wrap?.querySelector('[aria-controls]');
    const hadFocus = menu.contains(document.activeElement);
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.classList.remove('is-open');
    clearTimeout(addMenuTimer);
    if (immediate) { menu.hidden = true; if (hadFocus) trigger?.focus(); return; }
    addMenuTimer = window.setTimeout(() => {
      if (!menu.classList.contains('open')) menu.hidden = true;
    }, 300);
    if (hadFocus) trigger?.focus();
  }

  function closeYearPickers() {
    document.querySelectorAll('.year-picker:not([hidden])').forEach((picker) => {
      picker.hidden = true;
      const wrap = picker.closest('.year-picker-wrap');
      wrap?.querySelector('.year-picker-trigger')?.setAttribute('aria-expanded', 'false');
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (document.getElementById('modal-backdrop')) closeModal();
    else if (document.querySelector('.add-menu.open')) closeAddMenu();
    else closeYearPickers();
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

  function pieChart(rows, labelKey) {
    if (!rows || !rows.length) return '<div class="empty">Belum ada data.</div>';
    const palette = ['#f4bf00', '#2563eb', '#f59e0b', '#8b5cf6', '#ef4444', '#0ea5e9', '#14b8a6', '#64748b'];
    const total = rows.reduce((sum, row) => sum + (Number(row.total) || 0), 0);
    const circumference = 2 * Math.PI * 45;
    let offset = 0;
    const segments = rows.map((row, index) => {
      const value = Number(row.total) || 0;
      const percent = total ? value / total : 0;
      const segment = `<circle class="pie-segment" data-chart-index="${index}" data-label="${escapeHtml(String(row[labelKey] ?? '—'))}" data-total="${value}" tabindex="0" cx="60" cy="60" r="45" pathLength="100" stroke="${palette[index % palette.length]}" stroke-dasharray="${(percent * 100).toFixed(2)} ${((1 - percent) * 100).toFixed(2)}" stroke-dashoffset="-${offset.toFixed(2)}" />`;
      offset += percent * 100;
      return segment;
    }).join('');
    return `<div class="pie-layout"><div class="pie-interactive"><svg class="pie-chart" viewBox="0 0 120 120" role="img" aria-label="Diagram prestasi berdasarkan kategori">${segments}</svg><div class="chart-tooltip" aria-live="polite">Arahkan ke bagian chart</div></div><div class="pie-legend">${rows.map((row, index) => { const value = Number(row.total) || 0; const percent = total ? Math.round((value / total) * 100) : 0; return `<div class="legend-row" data-chart-index="${index}"><i style="--legend-color:${palette[index % palette.length]}"></i><span>${escapeHtml(String(row[labelKey] ?? '—'))}</span><b>${value} <small>(${percent}%)</small></b></div>`; }).join('')}</div></div>`;
  }

  function yearLineChart(rows, labelKey) {
    if (!rows || !rows.length) return '<div class="empty">Belum ada data.</div>';
    const width = 640; const height = 245; const padX = 38; const padY = 24; const chartH = 170;
    const max = Math.max(...rows.map((row) => Number(row.total) || 0), 1);
    const step = rows.length > 1 ? (width - padX * 2) / (rows.length - 1) : 0;
    const points = rows.map((row, index) => `${(padX + step * index).toFixed(1)},${(padY + chartH - ((Number(row.total) || 0) / max) * chartH).toFixed(1)}`).join(' ');
    const dots = rows.map((row, index) => { const value = Number(row.total) || 0; const x = padX + step * index; const y = padY + chartH - (value / max) * chartH; return `<g class="line-point" data-chart-index="${index}" data-label="${escapeHtml(String(row[labelKey] ?? '—'))}" data-total="${value}" tabindex="0"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" /><text x="${x.toFixed(1)}" y="${height - 20}" text-anchor="middle">${escapeHtml(String(row[labelKey] ?? '—'))}</text></g>`; }).join('');
    return `<div class="line-chart-wrap"><svg class="line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafik pencapaian prestasi berdasarkan tahun"><line class="line-axis" x1="${padX}" y1="${padY + chartH}" x2="${width - padX}" y2="${padY + chartH}" /><polyline class="line-path" points="${points}" />${dots}</svg><div class="chart-tooltip" aria-live="polite">Arahkan ke titik chart</div></div>`;
  }

  function bindChartInteractions() {
    document.querySelectorAll('[data-chart-index]').forEach((item) => {
      const activate = () => { const root = item.closest('.pie-interactive, .line-chart-wrap'); root?.querySelectorAll('[data-chart-index]').forEach((node) => node.classList.toggle('is-active', node.dataset.chartIndex === item.dataset.chartIndex)); const tooltip = root?.querySelector('.chart-tooltip'); if (tooltip) tooltip.textContent = `${item.dataset.label}: ${item.dataset.total} prestasi`; };
      item.addEventListener('mouseenter', activate); item.addEventListener('focus', activate);
    });
  }

  async function refreshPending() {
    try {
      const data = await api.get('/api/admin/submissions?status=pending&per_page=1');
      pendingCount.textContent = data.meta.total;
      pendingCount.classList.toggle('hidden', !data.meta.total);
    } catch { /* diamkan */ }
  }

  const routes = {};

  routes.pengaturan = async () => {
    greeting.textContent = 'Preferensi tampilan panel admin.';
    host.innerHTML = `
      <div class="settings-stack"><section class="panel accent settings-panel">
        <div class="settings-heading"><span class="settings-icon"><svg class="ico"><use href="#i-globe"/></svg></span>
          <div><h2>Bahasa / Language</h2><p class="muted">Pilih bahasa antarmuka panel admin.</p></div></div>
        <div class="language-choice" role="group" aria-label="Language">
          <button type="button" class="language-option ${i18n.lang === 'id' ? 'active' : ''}" data-language="id" aria-pressed="${i18n.lang === 'id'}"><span class="language-code">ID</span><span>Bahasa Indonesia</span><span class="language-check">✓</span></button>
          <button type="button" class="language-option ${i18n.lang === 'en' ? 'active' : ''}" data-language="en" aria-pressed="${i18n.lang === 'en'}"><span class="language-code">EN</span><span>English</span><span class="language-check">✓</span></button>
        </div>
      </section></div>`;
    host.querySelectorAll('[data-language]').forEach((button) => button.addEventListener('click', () => {
      i18n.setLang(button.dataset.language);
      const savedUser = auth.user;
      if (savedUser) {
        savedUser.language = i18n.lang;
        localStorage.setItem('archievo_user', JSON.stringify(savedUser));
      }
      api.patch('/api/auth/language', { language: i18n.lang }).catch((error) => console.warn('Preferensi bahasa belum tersimpan ke database:', error));
      toast(i18n.lang === 'id' ? 'Bahasa diubah.' : 'Language changed.', 'success');
    }));
  };

  function render(view) {
    if (!routes[view]) view = 'dashboard';
    pageTitle.textContent = titles[view];
    // Sapaan kembali ke mode teks biasa sebelum route mengisi ulang.
    greeting.classList.remove('greeting-identity');
    quickActions.innerHTML = '';
    document.querySelectorAll('#side-nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
    syncPortfolioGroup(view);
    positionNavIndicator(true);
    host.innerHTML = '<div class="panel empty">Memuat…</div>';
    routes[view]().then(() => {
      translateAdminDOM();
      pageTitle.textContent = i18n.lang === 'en' ? (ADMIN_EN[titles[view]] || titles[view]) : titles[view];
    }).catch((error) => {
      host.innerHTML = `<div class="panel empty">${escapeHtml(error.message)}</div>`;
      translateAdminDOM();
    });
  }

  function currentView() { return (location.hash.replace('#', '').split('?')[0] || 'dashboard'); }
  i18n.onChange(() => {
    // Terjemahkan di tempat: tidak mengulang request, mereset filter, atau
    // mengganti tombol sehingga fokus keyboard tetap terjaga.
    translateAdminDOM();
    hideNavTip();
    positionNavIndicator(false);
  });
  window.addEventListener('hashchange', () => render(currentView()));

  /* ---------- DASHBOARD ---------- */
  routes.dashboard = async () => {
    const [stats, latest, activity] = await Promise.all([
      api.get('/api/admin/stats'),
      api.get('/api/admin/submissions?per_page=5'),
      api.get('/api/admin/activity-logs?per_page=5'),
    ]);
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
        <button class="stat stat-action warn" data-go="verifikasi?status=pending" type="button" aria-label="Buka ${stats.pending} pengajuan menunggu verifikasi">
          <span class="stat-ico"><svg class="ico" aria-hidden="true"><use href="#i-clock"/></svg></span>
          <b>${stats.pending}</b><span>Menunggu</span><small>Lihat antrean <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></small>
        </button>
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
        ${pieChart(stats.achievements_by_category, 'category')}
      </section>
      <div class="grid-2">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Prestasi per tahun</h2><p class="muted">Tren pencapaian dari tahun ke tahun.</p></div>
          </div>
          ${yearLineChart(stats.achievements_by_year, 'year')}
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
      <section class="panel ranking-panel" style="margin-top:18px">
        <div class="panel-head">
          <div><h2>Ranking mahasiswa</h2><p class="muted">Berdasarkan jumlah prestasi yang telah terverifikasi.</p></div>
        </div>
        <div class="ranking-list">${(stats.student_ranking || []).length ? stats.student_ranking.map((row, index) => `
          <div class="ranking-item">
            <strong class="ranking-number">${index + 1}</strong>
            <div class="student-avatar">${row.photo ? `<img src="${api.baseUrl}/uploads/${escapeHtml(row.photo)}" alt="" />` : escapeHtml((row.name || '?').trim().charAt(0).toUpperCase())}</div>
            <div class="ranking-student"><b>${escapeHtml(row.name)}</b><span class="muted">${escapeHtml(row.nim || '—')} · ${escapeHtml(row.study_program || 'Belum diisi')}</span></div>
            <strong class="ranking-total">${row.verified_achievements}<small> prestasi</small></strong>
          </div>`).join('') : '<div class="empty">Belum ada prestasi terverifikasi.</div>'}</div>
      </section>
      <div class="grid-2" style="margin-top:18px">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Pengajuan terbaru</h2><p class="muted">Lima pengajuan terakhir yang masuk.</p></div>
            <button class="btn ghost small" data-go="verifikasi" type="button">Lihat semua <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>
          </div>
          <div id="recent"></div>
        </section>
        <section class="panel">
          <div class="panel-head">
            <div><h2>Aktivitas terbaru</h2><p class="muted">Lima aksi terakhir di sistem.</p></div>
            <button class="btn ghost small" data-go="aktivitas" type="button">Lihat semua <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>
          </div>
          <div id="recent-activity"></div>
        </section>
      </div>`;

    host.querySelectorAll('[data-go]').forEach((btn) =>
      btn.addEventListener('click', () => { location.hash = '#' + btn.dataset.go; }));
    bindChartInteractions();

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

    const recentActivity = document.getElementById('recent-activity');
    recentActivity.innerHTML = activity.items.length
      ? `<div class="activity-list">${activity.items.map((row) => `
          <div class="activity-item">
            <span class="activity-dot" aria-hidden="true"></span>
            <div><b>${escapeHtml(row.description || row.action)}</b><span class="muted">${escapeHtml(row.user_name || 'Sistem')} · ${formatDate(row.created_at)}</span></div>
          </div>`).join('')}</div>`
      : '<div class="empty">Belum ada aktivitas tercatat.</div>';
  };

  /* ---------- VERIFIKASI ---------- */
  routes.verifikasi = async () => {
    const params = new URLSearchParams(location.hash.split('?')[1] || '');
    const state = { page: 1, status: params.get('status') || 'pending', kind: '', category: '', year: '', startDate: '', endDate: '', trainingType: '', search: '' };
    const stats = await api.get('/api/admin/stats');
    const kindCount = stats.submissions_by_kind || {};
    // Year picker selalu memiliki pilihan yang masuk akal meskipun belum ada data
    // pada tahun tertentu. Tahun yang ada di database digabung dengan rentang
    // dinamis mulai tahun berjalan hingga 10 tahun sebelumnya.
    const currentYear = new Date().getFullYear();
    const recentYears = Array.from({ length: 11 }, (_, index) => currentYear - index);
    const availableYears = (rows) => [...new Set([
      ...recentYears,
      ...(rows || []).map((row) => Number(row.year)).filter((year) => year >= 2000),
    ])].sort((a, b) => b - a);
    const achievementYears = availableYears(stats.achievements_by_year);
    const trainingYears = availableYears(stats.trainings_by_year);
    greeting.textContent = 'Pilih jenis pengajuan, tinjau bukti, lalu verifikasi atau tolak dengan alasan.';

    host.innerHTML = `
      <section class="panel accent">
        <div class="panel-head">
          <div><h2>Antrean verifikasi</h2><p class="muted">Tentukan jenis pengajuan terlebih dahulu. Kategori hanya berlaku untuk Prestasi.</p></div>
        </div>
        <div class="verification-help">
          <b>Jenis pengajuan</b>
          <span>Prestasi: pencapaian mahasiswa yang menghasilkan penghargaan.</span>
          <span>Organisasi: keikutsertaan atau peran dalam organisasi/kepanitiaan.</span>
          <span>Pelatihan &amp; Seminar: keikutsertaan dalam pelatihan, seminar, workshop, atau webinar.</span>
        </div>
        <div class="kind-tabs" role="group" aria-label="Jenis pengajuan">
          <button type="button" class="kind-tab active" data-kind="">Semua <b>${stats.pending || 0}</b></button>
          <button type="button" class="kind-tab" data-kind="achievement">Prestasi <b>${kindCount.achievement || 0}</b></button>
          <button type="button" class="kind-tab" data-kind="organization">Organisasi <b>${kindCount.organization || 0}</b></button>
          <button type="button" class="kind-tab" data-kind="training">Pelatihan &amp; Seminar <b>${kindCount.training || 0}</b></button>
        </div>
        <div class="filters verification-filters">
          <div class="search-wrap">
            <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
            <input type="text" id="v-search" placeholder="Cari nama mahasiswa, NIM, atau judul pengajuan..." aria-label="Cari pengajuan" />
          </div>
          <select id="v-category" aria-label="Filter kategori prestasi" hidden>
            <option value="">Semua kategori</option>${options(CATEGORIES)}
          </select>
          <div class="filter-control filter-year year-picker-wrap" id="v-year-wrap" hidden><button type="button" class="year-picker-trigger" id="v-year-trigger" aria-haspopup="dialog" aria-expanded="false">Semua tahun</button><div class="year-picker" id="v-year-picker" role="dialog" aria-label="Pilih tahun prestasi" hidden></div></div>
          <div class="period-filter" id="v-period-wrap" hidden><span>Periode organisasi</span><div><label for="v-start-date">Periode mulai<input type="date" id="v-start-date" aria-label="Periode mulai organisasi" /></label><label for="v-end-date">Periode selesai<input type="date" id="v-end-date" aria-label="Periode selesai organisasi" /></label></div></div>
          <div class="filter-control filter-year year-picker-wrap" id="v-training-year-wrap" hidden><button type="button" class="year-picker-trigger" id="v-training-year-trigger" aria-haspopup="dialog" aria-expanded="false">Semua tahun</button><div class="year-picker" id="v-training-year-picker" role="dialog" aria-label="Pilih tahun kegiatan" hidden></div></div>
          <select id="v-training-type" aria-label="Filter jenis kegiatan" hidden><option value="">Semua jenis kegiatan</option><option value="Pelatihan">Pelatihan</option><option value="Seminar">Seminar</option></select>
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
    document.getElementById('v-status').value = state.status;

    async function load() {
      body.innerHTML = '<div class="empty">Memuat…</div>';
      const params = new URLSearchParams({ page: state.page, per_page: 10 });
      if (state.status) params.set('status', state.status);
      if (state.kind) params.set('kind', state.kind);
      if (state.category && state.kind === 'achievement') params.set('category', state.category);
      if (state.year && (state.kind === 'achievement' || state.kind === 'training')) params.set('year', state.year);
      if (state.startDate && state.kind === 'organization') params.set('start_date', state.startDate);
      if (state.endDate && state.kind === 'organization') params.set('end_date', state.endDate);
      if (state.year && state.kind === 'training') params.set('year', state.year);
      if (state.trainingType && state.kind === 'training') params.set('training_type', state.trainingType);
      if (state.search) params.set('search', state.search);
      try {
        const data = await api.get(`/api/admin/submissions?${params}`);
        if (!data.items.length) {
          if (state.page > 1 && (data.meta.pages || 1) < state.page) {
            state.page = Math.max(1, data.meta.pages || 1);
            return load();
          }
          body.innerHTML = '<div class="empty">Tidak ada pengajuan pada filter ini.</div>';
          return;
        }
        const columns = state.kind === 'achievement'
          ? '<th>Prestasi</th><th>Kategori</th><th>Mahasiswa</th><th>Tahun</th><th>Status</th><th>Aksi</th>'
          : state.kind === 'organization'
            ? '<th>Organisasi</th><th>Peran</th><th>Mahasiswa</th><th>Status</th><th>Aksi</th>'
            : state.kind === 'training'
              ? '<th>Kegiatan</th><th>Penyelenggara</th><th>Mahasiswa</th><th>Status</th><th>Aksi</th>'
              : '<th>Judul</th><th>Jenis</th><th>Mahasiswa</th><th>Status</th><th>Aksi</th>';
        const cells = (row) => state.kind === 'achievement'
          ? `<td><b>${escapeHtml(row.title)}</b></td><td class="muted">${escapeHtml(row.category || '—')}</td><td class="muted">${escapeHtml(row.student_name)}<br>${escapeHtml(row.nim || '—')}</td><td class="muted">${row.year || '—'}</td>`
          : state.kind === 'organization'
            ? `<td><b>${escapeHtml(row.title)}</b></td><td class="muted">${escapeHtml(row.position || '—')}</td><td class="muted">${escapeHtml(row.student_name)}<br>${escapeHtml(row.nim || '—')}</td>`
            : state.kind === 'training'
              ? `<td><b>${escapeHtml(row.title)}</b></td><td class="muted">${escapeHtml(row.organizer || '—')}</td><td class="muted">${escapeHtml(row.student_name)}<br>${escapeHtml(row.nim || '—')}</td>`
              : `<td><b>${escapeHtml(row.title)}</b>${row.rejection_reason ? `<div class="muted">${escapeHtml(row.rejection_reason)}</div>` : ''}</td><td class="muted">${KIND_LABEL[row.kind] || row.kind}</td><td class="muted">${escapeHtml(row.student_name)}<br>${escapeHtml(row.nim || '—')}</td>`;
        body.innerHTML = `
          <table>
            <thead><tr>${columns}</tr></thead>
            <tbody>${data.items.map((row) => `
              <tr>
                ${cells(row)}
                <td>${statusBadge(row.verification_status)}</td>
                <td><div class="actions">
                  <button class="btn ghost small" data-review="${row.kind}:${row.id}" type="button">Tinjau</button>
                  <button class="btn danger small" data-remove="${row.kind}:${row.id}" type="button">Hapus</button>
                </div></td>
              </tr>`).join('')}</tbody>
          </table>
          <div class="pagination">
            <span>${data.meta.total} pengajuan · hal ${data.meta.page}/${data.meta.pages || 1}</span>
            <button class="pagination-arrow" type="button" data-page="${data.meta.page - 1}" aria-label="Halaman sebelumnya" ${data.meta.page > 1 ? '' : 'disabled'}>‹</button>
            <button class="pagination-arrow" type="button" data-page="${data.meta.page + 1}" aria-label="Halaman berikutnya" ${data.meta.page < data.meta.pages ? '' : 'disabled'}>›</button>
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
    const categorySelect = document.getElementById('v-category');
    const searchInput = document.getElementById('v-search');
    function updateKindUI() {
      categorySelect.hidden = state.kind !== 'achievement';
      categorySelect.disabled = state.kind !== 'achievement';
      document.getElementById('v-year-wrap').hidden = state.kind !== 'achievement';
      document.getElementById('v-period-wrap').hidden = state.kind !== 'organization';
      document.getElementById('v-training-year-wrap').hidden = state.kind !== 'training';
      document.getElementById('v-training-type').hidden = state.kind !== 'training';
      if (state.kind !== 'achievement') { state.category = ''; state.year = ''; document.getElementById('v-year-trigger').textContent = 'Semua tahun'; categorySelect.value = ''; }
      if (state.kind !== 'organization') { state.startDate = ''; state.endDate = ''; document.getElementById('v-start-date').value = ''; document.getElementById('v-end-date').value = ''; }
      if (state.kind !== 'training') { state.trainingType = ''; state.year = ''; document.getElementById('v-training-year-trigger').textContent = 'Semua tahun'; document.getElementById('v-training-type').value = ''; }
      const labels = { achievement: 'Cari mahasiswa, NIM, judul, penyelenggara, atau deskripsi...', organization: 'Cari mahasiswa, NIM, organisasi, jabatan, atau deskripsi...', training: 'Cari mahasiswa, NIM, kegiatan, penyelenggara, atau deskripsi...' };
      searchInput.placeholder = labels[state.kind] || 'Cari mahasiswa, NIM, atau judul pengajuan...';
      const filterBar = document.querySelector('.verification-filters');
      if (filterBar) {
        filterBar.className = `filters verification-filters verification-filters--${state.kind || 'all'}`;
      }
      document.querySelectorAll('.kind-tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.kind === state.kind));
    }
    document.querySelectorAll('.kind-tab').forEach((tab) => tab.addEventListener('click', () => {
      state.kind = tab.dataset.kind; state.category = ''; state.page = 1; updateKindUI(); load();
    }));
    categorySelect.addEventListener('change', (event) => { state.category = event.target.value; state.page = 1; load(); });
    function setupYearPicker(triggerId, pickerId, years) {
      const trigger = document.getElementById(triggerId);
      const picker = document.getElementById(pickerId);
      let centerYear = Number(state.year) || new Date().getFullYear();
      const choose = (year) => { state.year = year; trigger.textContent = year || 'Semua tahun'; picker.hidden = true; trigger.setAttribute('aria-expanded', 'false'); state.page = 1; load(); };
      const render = () => {
        const available = years.length ? years : [new Date().getFullYear()];
        const nearest = available.reduce((best, year) => Math.abs(year - centerYear) < Math.abs(best - centerYear) ? year : best, available[0]);
        centerYear = nearest;
        const gridYears = Array.from({ length: 9 }, (_, index) => centerYear - 4 + index);
        picker.innerHTML = `
          <button type="button" class="year-option year-all">Semua tahun</button>
          <div class="year-picker-heading">
            <button type="button" class="year-nav" data-step="-5" aria-label="Lima tahun sebelumnya">‹‹</button>
            <button type="button" class="year-nav" data-step="-1" aria-label="Tahun sebelumnya">‹</button>
            <strong>${centerYear}</strong>
            <button type="button" class="year-nav" data-step="1" aria-label="Tahun berikutnya">›</button>
            <button type="button" class="year-nav" data-step="5" aria-label="Lima tahun berikutnya">››</button>
          </div>
          <div class="year-grid">${gridYears.map((year) => `<button type="button" class="year-option${String(year) === String(state.year) ? ' selected' : ''}" data-year="${year}">${year}</button>`).join('')}</div>`;
        picker.querySelector('.year-all').addEventListener('click', () => choose(''));
        picker.querySelectorAll('[data-year]').forEach((button) => button.addEventListener('click', () => choose(button.dataset.year)));
        picker.querySelectorAll('[data-step]').forEach((button) => button.addEventListener('click', () => { centerYear += Number(button.dataset.step); render(); }));
      };
      render();
      trigger.addEventListener('click', () => { picker.hidden = !picker.hidden; trigger.setAttribute('aria-expanded', String(!picker.hidden)); });
    }
    setupYearPicker('v-year-trigger', 'v-year-picker', achievementYears);
    setupYearPicker('v-training-year-trigger', 'v-training-year-picker', trainingYears);
    document.getElementById('v-start-date').addEventListener('change', (event) => { state.startDate = event.target.value; state.page = 1; load(); });
    document.getElementById('v-end-date').addEventListener('change', (event) => { state.endDate = event.target.value; state.page = 1; load(); });
    document.getElementById('v-training-type').addEventListener('change', (event) => { state.trainingType = event.target.value; state.page = 1; load(); });
    updateKindUI();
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

  /* Buka berkas privat (bukti / dokumentasi) lewat token admin. */
  async function openDetailFile(path) {
    const response = await fetch(api.fileUrl(path), { headers: { Authorization: `Bearer ${auth.token}` } });
    if (!response.ok) throw new Error('Berkas tidak dapat dibuka.');
    const blobUrl = URL.createObjectURL(await response.blob());
    window.open(blobUrl, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  }

  /* Modal kedua: daftar berkas pendukung + dokumentasi satu pengajuan. */
  function openAttachmentDetail(kind, item, label, backToDetail) {
    const evidence = item.evidence || [];
    const docs = item.documentation || [];
    const row = (doc) => `<div class="list-item">
        <span>${escapeHtml(doc.file_name)}${doc.file_size ? ` <span class="muted">· ${Math.round(doc.file_size / 1024)} KB</span>` : ''}</span>
        <button type="button" class="btn ghost small" data-detail-open="${escapeHtml(doc.file_path || '')}">Buka</button>
      </div>`;
    const evidenceHtml = evidence.length ? evidence.map(row).join('') : '<div class="muted">Tidak ada berkas pendukung.</div>';
    const docsHtml = docs.length ? docs.map(row).join('') : '<div class="muted">Tidak ada dokumentasi.</div>';

    const modal = openModal(`<div class="modal-head"><div><span class="modal-kicker">LAMPIRAN</span><h2>${escapeHtml(label)}</h2><p class="muted">Berkas pendukung dan dokumentasi pengajuan.</p></div><button class="modal-close" type="button" aria-label="Tutup">×</button></div>
      <section class="detail-section"><h3>Berkas pendukung</h3>${evidenceHtml}</section>
      <section class="detail-section"><h3>Dokumentasi</h3>${docsHtml}</section>
      <div class="modal-actions"><button class="btn ghost" type="button" data-back>Kembali</button></div>`);
    modal.querySelector('.modal-close').addEventListener('click', closeModal);
    modal.querySelector('[data-back]').addEventListener('click', () => { if (backToDetail) backToDetail(); });
    modal.querySelectorAll('[data-detail-open]').forEach((btn) => btn.addEventListener('click', async () => {
      try { await openDetailFile(btn.dataset.detailOpen); }
      catch (error) { toast(error.message, 'error'); }
    }));
  }

  /* ---------- DATA MAHASISWA ---------- */
  async function openStudentDetail(studentId) {
    try {
      const student = await api.get(`/api/admin/students/${studentId}/detail`);
      const avatar = student.photo
        ? `<img src="${api.baseUrl}/uploads/${escapeHtml(student.photo)}" alt="Foto ${escapeHtml(student.name)}" />`
        : escapeHtml((student.name || '?').trim().charAt(0).toUpperCase());
      const status = (value) => statusBadge(value);
      const date = (value) => formatDate(value);
      const duration = (start, end) => {
        if (!start) return '—';
        const from = new Date(start); const to = end ? new Date(end) : new Date();
        let months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
        if (to.getDate() < from.getDate()) months -= 1;
        if (months < 1) return 'Kurang dari 1 bulan';
        const years = Math.floor(months / 12); months %= 12;
        return [years ? `${years} tahun` : '', months ? `${months} bulan` : ''].filter(Boolean).join(' ') || '1 bulan';
      };
      const statusCell = (value) => `<td>${status(value)}</td>`;
      const viewButton = (kind, id, label) =>
        `<button class="btn ghost small detail-view-btn" type="button" data-detail-files="${kind}:${id}" data-detail-title="${escapeHtml(label)}"><svg class="ico" aria-hidden="true"><use href="#i-eye"/></svg> Lihat</button>`;
      const attachmentCell = (kind, item, label) => {
        const count = (item.evidence?.length || 0) + (item.documentation?.length || 0);
        return `<td>${count ? viewButton(kind, item.id, label) : '<span class="muted">Tidak ada</span>'}</td>`;
      };
      const emptyRow = (cols, text) => `<tr><td colspan="${cols}"><div class="empty">${text}</div></td></tr>`;

      const achievementRows = student.achievements?.length
        ? student.achievements.map((item) => `<tr>
            <td><b>${escapeHtml(item.title)}</b></td>
            <td>${escapeHtml(item.category || '—')}</td>
            <td>${escapeHtml(item.competition_level || '—')}</td>
            <td>${item.year || '—'}</td>
            <td>${escapeHtml(item.rank || '—')}</td>
            ${attachmentCell('achievement', item, item.title)}
            ${statusCell(item.verification_status)}
          </tr>`).join('')
        : emptyRow(7, 'Belum ada data prestasi.');

      const organizationRows = student.organizations?.length
        ? student.organizations.map((item) => `<tr>
            <td><b>${escapeHtml(item.organization_name)}</b></td>
            <td>${escapeHtml(item.position || '—')}</td>
            <td>${date(item.start_date)}</td>
            <td>${item.end_date ? date(item.end_date) : 'Masih aktif'}</td>
            <td>${duration(item.start_date, item.end_date)}</td>
            ${attachmentCell('organization', item, item.organization_name)}
            ${statusCell(item.verification_status)}
          </tr>`).join('')
        : emptyRow(7, 'Belum ada data organisasi.');

      const trainingRows = student.trainings?.length
        ? student.trainings.map((item) => `<tr>
            <td><b>${escapeHtml(item.title)}</b></td>
            <td>${escapeHtml(item.type || '—')}</td>
            <td>${escapeHtml(item.organizer || '—')}</td>
            <td>${date(item.event_date)}</td>
            <td>${escapeHtml(item.duration || '—')}</td>
            ${attachmentCell('training', item, item.title)}
            ${statusCell(item.verification_status)}
          </tr>`).join('')
        : emptyRow(7, 'Belum ada data pelatihan & seminar.');

      // Simpan daftar lampiran per item agar tombol "Lihat" bisa membukanya tanpa request ulang.
      const attachmentIndex = new Map();
      [['achievement', student.achievements], ['organization', student.organizations], ['training', student.trainings]]
        .forEach(([kind, items]) => (items || []).forEach((item) => attachmentIndex.set(`${kind}:${item.id}`, item)));

      const showDetailModal = () => {
        const modal = openModal(`<div class="modal-head"><div><span class="modal-kicker">PROFIL MAHASISWA</span><h2>Detail mahasiswa</h2><p class="muted">Profil dan seluruh data pengajuan mahasiswa.</p></div><button class="modal-close" type="button" aria-label="Tutup">×</button></div>
          <div class="student-detail-head"><div class="student-avatar student-detail-avatar">${avatar}</div><div><h3>${escapeHtml(student.name)}</h3><p class="muted">${escapeHtml(student.nim || '—')} · ${escapeHtml(student.study_program || 'Belum diisi')} · Angkatan ${student.generation || '—'}</p><p class="muted">${escapeHtml(student.email || '')}</p></div></div>
          <div class="student-detail-stats"><span><b>${student.achievements?.length || 0}</b> Prestasi</span><span><b>${student.organizations?.length || 0}</b> Organisasi</span><span><b>${student.trainings?.length || 0}</b> Pelatihan & Seminar</span></div>
          <section class="detail-section"><h3>Prestasi</h3><div class="detail-table-wrap"><table><thead><tr><th>Prestasi</th><th>Kategori</th><th>Tingkat</th><th>Tahun</th><th>Peringkat</th><th>Lampiran</th><th>Status</th></tr></thead><tbody>${achievementRows}</tbody></table></div></section>
          <section class="detail-section"><h3>Organisasi</h3><div class="detail-table-wrap"><table><thead><tr><th>Organisasi</th><th>Jabatan</th><th>Mulai</th><th>Selesai</th><th>Durasi</th><th>Lampiran</th><th>Status</th></tr></thead><tbody>${organizationRows}</tbody></table></div></section>
          <section class="detail-section"><h3>Pelatihan &amp; Seminar</h3><div class="detail-table-wrap"><table><thead><tr><th>Kegiatan</th><th>Jenis</th><th>Penyelenggara</th><th>Tanggal</th><th>Durasi</th><th>Lampiran</th><th>Status</th></tr></thead><tbody>${trainingRows}</tbody></table></div></section>`);
        modal.querySelector('.modal-close').addEventListener('click', closeModal);
        modal.querySelectorAll('[data-detail-files]').forEach((btn) => btn.addEventListener('click', () => {
          const item = attachmentIndex.get(btn.dataset.detailFiles);
          if (item) openAttachmentDetail(btn.dataset.detailFiles.split(':')[0], item, btn.dataset.detailTitle, showDetailModal);
        }));
      };
      showDetailModal();
    } catch (error) { toast(error.message, 'error'); }
  }

  routes.mahasiswa = async () => {
    const state = { page: 1, search: '', kind: '', category: '', year: '', generation: '', training_type: '', start_date: '', end_date: '', study_program: '', favorites_only: false };
    greeting.textContent = 'Cari mahasiswa dan prestasi dengan satu pencarian global.';
    let studyPrograms = [];
    try { studyPrograms = (await api.get('/api/admin/study-programs')).items || []; } catch { /* filter tetap bisa digunakan */ }

    host.innerHTML = `
      <section class="panel accent">
        <div class="panel-head">
          <div><h2>Data mahasiswa</h2><p class="muted">Cari nama, email, NIM, program studi, atau informasi prestasi. Gunakan kategori dan tahun untuk mempersempit hasil.</p></div>
          <div class="export-menu-wrap">
            <button class="btn ghost small export-trigger" id="m-export" type="button" aria-expanded="false"><svg class="ico" aria-hidden="true"><use href="#i-download"/></svg> Ekspor <span class="export-caret" aria-hidden="true"></span></button>
            <div class="export-menu" id="m-export-menu" hidden>
              <button type="button" data-student-export="csv"><span>.CSV</span><small>Data tabel</small></button>
              <button type="button" data-student-export="excel"><span>Excel</span><small>Format spreadsheet</small></button>
              <button type="button" data-student-export="pdf"><span>PDF</span><small>Siap dicetak</small></button>
            </div>
          </div>
        </div>
        <div class="filters student-filters">
          <div class="search-wrap" id="m-search-wrap">
            <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
            <input type="text" id="m-search" placeholder="Cari nama, email, atau NIM..." aria-label="Cari nama, email, atau NIM" />
          </div>
          <select id="m-kind" aria-label="Jenis data"><option value="">Semua data</option><option value="achievement">Prestasi</option><option value="organization">Organisasi</option><option value="training">Pelatihan & Seminar</option></select>
          <div class="filter-year year-picker-wrap" id="m-generation-wrap"><button type="button" class="year-picker-trigger" id="m-generation-trigger" aria-haspopup="dialog" aria-expanded="false">Semua angkatan</button><div class="year-picker" id="m-generation-picker" role="dialog" aria-label="Pilih tahun angkatan" hidden></div></div>
          <select id="m-category" aria-label="Filter kategori prestasi"><option value="">Semua kategori</option>${options(CATEGORIES)}</select>
          <div class="filter-year year-picker-wrap" id="m-year-wrap">
            <button type="button" class="year-picker-trigger" id="m-year-trigger" aria-haspopup="dialog" aria-expanded="false">Semua tahun</button>
            <div class="year-picker" id="m-year-picker" role="dialog" aria-label="Pilih tahun prestasi" hidden></div>
          </div>
          <div class="period-filter" id="m-organization-period" hidden><label>Periode mulai<input type="date" id="m-start-date" /></label><label>Periode selesai<input type="date" id="m-end-date" /></label></div>
          <select id="m-training-type" aria-label="Jenis kegiatan" hidden><option value="">Semua jenis kegiatan</option><option>Pelatihan</option><option>Seminar</option></select>
          <select id="m-study-program" aria-label="Filter program studi">
            <option value="">Semua program studi</option>${studyPrograms.map((program) => `<option value="${escapeHtml(program)}">${escapeHtml(program)}</option>`).join('')}
          </select>
          <div class="student-filter-actions"><label class="check-control"><input type="checkbox" id="m-favorites" /> Favorit</label><button class="btn ghost" id="m-reset" type="button">Reset filter</button></div>
        </div>
        <div id="m-body"></div>
      </section>`;

    const body = document.getElementById('m-body');
    const kindSelect = document.getElementById('m-kind');
    const searchWrap = document.getElementById('m-search-wrap');
    const generationWrap = document.getElementById('m-generation-wrap');
    const generationTrigger = document.getElementById('m-generation-trigger');
    const generationPicker = document.getElementById('m-generation-picker');
    const categorySelect = document.getElementById('m-category');
    const yearWrap = document.getElementById('m-year-wrap');
    const organizationPeriod = document.getElementById('m-organization-period');
    const trainingType = document.getElementById('m-training-type');
    const startDate = document.getElementById('m-start-date');
    const endDate = document.getElementById('m-end-date');
    const yearTrigger = document.getElementById('m-year-trigger');
    const yearPicker = document.getElementById('m-year-picker');
    let yearCenter = new Date().getFullYear();
    function renderStudentYearPicker() {
      const gridYears = Array.from({ length: 9 }, (_, index) => yearCenter - 4 + index);
      yearPicker.innerHTML = `<button type="button" class="year-option year-all">Semua tahun</button>
        <div class="year-picker-heading">
          <button type="button" class="year-nav" data-student-year-step="-5" aria-label="Lima tahun sebelumnya">‹‹</button>
          <button type="button" class="year-nav" data-student-year-step="-1" aria-label="Tahun sebelumnya">‹</button>
          <strong>${yearCenter}</strong>
          <button type="button" class="year-nav" data-student-year-step="1" aria-label="Tahun berikutnya">›</button>
          <button type="button" class="year-nav" data-student-year-step="5" aria-label="Lima tahun berikutnya">››</button>
        </div>
        <div class="year-grid">${gridYears.map((year) => `<button type="button" class="year-option${String(year) === String(state.year) ? ' selected' : ''}" data-student-year="${year}">${year}</button>`).join('')}</div>`;
      yearPicker.querySelector('.year-all').addEventListener('click', () => chooseStudentYear(''));
      yearPicker.querySelectorAll('[data-student-year]').forEach((button) => button.addEventListener('click', () => chooseStudentYear(button.dataset.studentYear)));
      yearPicker.querySelectorAll('[data-student-year-step]').forEach((button) => button.addEventListener('click', () => { yearCenter += Number(button.dataset.studentYearStep); renderStudentYearPicker(); }));
    }
    function chooseStudentYear(year) {
      state.year = year;
      yearTrigger.textContent = year || 'Semua tahun';
      yearPicker.hidden = true;
      yearTrigger.setAttribute('aria-expanded', 'false');
      state.page = 1;
      load();
    }
    renderStudentYearPicker();
    const generationYears = Array.from({ length: 9 }, (_, index) => new Date().getFullYear() - 4 + index);
    generationPicker.innerHTML = `<button type="button" class="year-option year-all">Semua angkatan</button><div class="year-grid">${generationYears.map((year) => `<button type="button" class="year-option${String(year) === String(state.generation) ? ' selected' : ''}" data-generation-year="${year}">${year}</button>`).join('')}</div>`;
    generationPicker.querySelector('.year-all').addEventListener('click', () => chooseGeneration(''));
    generationPicker.querySelectorAll('[data-generation-year]').forEach((button) => button.addEventListener('click', () => chooseGeneration(button.dataset.generationYear)));
    function chooseGeneration(year) {
      state.generation = year;
      generationTrigger.textContent = year || 'Semua angkatan';
      generationPicker.hidden = true;
      generationTrigger.setAttribute('aria-expanded', 'false');
      state.page = 1;
      load();
    }
    generationTrigger.addEventListener('click', () => { generationPicker.hidden = !generationPicker.hidden; generationTrigger.setAttribute('aria-expanded', String(!generationPicker.hidden)); });
    yearTrigger.addEventListener('click', () => { yearPicker.hidden = !yearPicker.hidden; yearTrigger.setAttribute('aria-expanded', String(!yearPicker.hidden)); });

    function studentQuery(perPage = 100, page = 1) {
      const params = new URLSearchParams({ page, per_page: perPage });
      if (state.search) params.set('search', state.search);
      if (state.kind) params.set('kind', state.kind);
      if (state.generation) params.set('generation', state.generation);
      if (state.category) params.set('category', state.category);
      if (state.training_type) params.set('training_type', state.training_type);
      if (state.start_date) params.set('start_date', state.start_date);
      if (state.end_date) params.set('end_date', state.end_date);
      if (state.year) params.set('year', state.year);
      if (state.study_program) params.set('study_program', state.study_program);
      if (state.favorites_only) params.set('favorites_only', 'true');
      return params;
    }

    async function load() {
      body.innerHTML = '<div class="empty">Memuat...</div>';
      const params = studentQuery(15, state.page);
      try {
        const data = await api.get(`/api/admin/students?${params}`);
        if (!data.items.length) { body.innerHTML = '<div class="empty">Tidak ada mahasiswa.</div>'; return; }
        const typeConfig = state.kind === 'achievement'
          ? { heading: 'Prestasi cocok', cell: (row) => `<b>${row.matching_achievements || 0}</b><div class="muted">prestasi</div>${row.matching_achievement_titles ? `<div class="muted achievement-match">${escapeHtml(row.matching_achievement_titles.split('||').join(' · '))}</div>` : ''}` }
          : state.kind === 'organization'
            ? { heading: 'Organisasi', cell: (row) => `<b>${row.organization_count || 0}</b><div class="muted">organisasi</div>${row.organization_titles ? `<div class="muted achievement-match">${escapeHtml(row.organization_titles.split('||').join(' · '))}</div>` : ''}` }
            : state.kind === 'training'
              ? { heading: 'Pelatihan & Seminar', cell: (row) => `<b>${row.training_count || 0}</b><div class="muted">kegiatan</div>${row.training_titles ? `<div class="muted achievement-match">${escapeHtml(row.training_titles.split('||').join(' · '))}</div>` : ''}` }
              : { heading: 'Total pencapaian', cell: (row) => `<div class="data-summary"><span>${row.matching_achievements || row.achievement_count || 0} prestasi</span><span>${row.organization_count || 0} organisasi</span><span>${row.training_count || 0} pelatihan</span></div>` };
        body.innerHTML = `
          <table>
            <thead><tr><th>Nama</th><th>NIM</th><th>Program Studi</th><th>Angkatan</th><th>${typeConfig.heading}</th><th></th></tr></thead>
            <tbody>${data.items.map((row) => `<tr>
              <td><div class="student-cell"><div class="student-avatar">${row.photo ? `<img src="${api.baseUrl}/uploads/${escapeHtml(row.photo)}" alt="" />` : escapeHtml((row.name || '?').trim().charAt(0).toUpperCase())}</div><div><b>${escapeHtml(row.name)}</b><div class="muted">${escapeHtml(row.email)}</div></div></div></td>
              <td>${escapeHtml(row.nim)}</td>
              <td class="muted">${escapeHtml(row.study_program || '—')}</td>
              <td class="muted">${row.generation || '—'}</td>
              <td>${typeConfig.cell(row)}</td>
              <td><div class="student-row-actions"><button class="btn small" type="button" data-detail="${row.id}">Detail</button><button class="btn small favorite-btn${row.is_favorite ? ' is-on' : ''}" type="button" data-favorite="${row.id}" data-active="${row.is_favorite ? 'true' : 'false'}" aria-pressed="${row.is_favorite ? 'true' : 'false'}" title="${row.is_favorite ? 'Hapus dari favorit' : 'Simpan sebagai favorit'}"><span class="favorite-star" aria-hidden="true">${row.is_favorite ? '★' : '☆'}</span> ${row.is_favorite ? 'Favorit' : 'Simpan'}</button><a class="btn ghost small" href="portfolio.html?u=${encodeURIComponent(row.slug)}" target="_blank" rel="noopener">Portofolio</a></div></td>
            </tr>`).join('')}</tbody>
          </table>
          <div class="pagination">
            <span>${data.meta.total} mahasiswa · hal ${data.meta.page}/${data.meta.pages || 1}</span>
            <button class="pagination-arrow" type="button" data-page="${data.meta.page - 1}" aria-label="Halaman sebelumnya" ${data.meta.page > 1 ? '' : 'disabled'}>‹</button>
            <button class="pagination-arrow" type="button" data-page="${data.meta.page + 1}" aria-label="Halaman berikutnya" ${data.meta.page < data.meta.pages ? '' : 'disabled'}>›</button>
          </div>`;
        body.querySelectorAll('[data-page]').forEach((btn) =>
          btn.addEventListener('click', () => { state.page = Number(btn.dataset.page); load(); }));
        body.querySelectorAll('[data-detail]').forEach((btn) => btn.addEventListener('click', () => openStudentDetail(Number(btn.dataset.detail))));
        body.querySelectorAll('[data-favorite]').forEach((btn) => btn.addEventListener('click', async () => {
          const wasFavorite = btn.dataset.active === 'true';
          btn.disabled = true;
          try {
            const result = wasFavorite
              ? await api.del(`/api/admin/students/${btn.dataset.favorite}/favorite`)
              : await api.post(`/api/admin/students/${btn.dataset.favorite}/favorite`);
            const nowFavorite = !wasFavorite;
            // Perbarui tombol di tempat tanpa memuat ulang tabel.
            btn.dataset.active = String(nowFavorite);
            btn.classList.toggle('is-on', nowFavorite);
            btn.setAttribute('aria-pressed', String(nowFavorite));
            btn.title = nowFavorite ? 'Hapus dari favorit' : 'Simpan sebagai favorit';
            btn.innerHTML = `<span class="favorite-star" aria-hidden="true">${nowFavorite ? '★' : '☆'}</span> ${nowFavorite ? 'Favorit' : 'Simpan'}`;
            if (nowFavorite) {
              if (result && result.logged === false) toast('Mahasiswa sudah ada di favorit.', 'info');
              else toast('Mahasiswa disimpan ke favorit.', 'success');
            } else {
              toast('Mahasiswa dihapus dari favorit.', 'success');
              // Pada filter "hanya favorit", baris yang dilepas tidak lagi cocok.
              if (state.favorites_only) btn.closest('tr')?.remove();
            }
          } catch (error) {
            toast(error.message, 'error');
          } finally {
            btn.disabled = false;
          }
        }));
      } catch (error) { body.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`; }
    }

    const queueLoad = () => { state.page = 1; clearTimeout(load._t); load._t = setTimeout(load, 350); };
    updateStudentKindUI();
    document.getElementById('m-search').addEventListener('input', (event) => {
      state.search = event.target.value.trim(); queueLoad();
    });
    function updateStudentKindUI() {
      const kind = kindSelect.value;
      state.kind = kind;
      const hasDataType = Boolean(kind);
      searchWrap.hidden = false;
      generationWrap.hidden = hasDataType;
      categorySelect.hidden = !hasDataType || kind !== 'achievement';
      yearWrap.hidden = !hasDataType || (kind !== 'achievement' && kind !== 'training');
      organizationPeriod.hidden = !hasDataType || kind !== 'organization';
      trainingType.hidden = !hasDataType || kind !== 'training';
      if (hasDataType) state.generation = '';
      if (kind !== 'achievement') state.category = '';
      if (kind === 'organization') state.year = '';
      if (kind !== 'organization') { state.start_date = ''; state.end_date = ''; }
      if (kind !== 'training') state.training_type = '';
      queueLoad();
    }
    kindSelect.addEventListener('change', updateStudentKindUI);
    document.getElementById('m-category').addEventListener('change', (event) => { state.category = event.target.value; queueLoad(); });
    trainingType.addEventListener('change', (event) => { state.training_type = event.target.value; queueLoad(); });
    startDate.addEventListener('change', (event) => { state.start_date = event.target.value; queueLoad(); });
    endDate.addEventListener('change', (event) => { state.end_date = event.target.value; queueLoad(); });

    document.getElementById('m-study-program').addEventListener('change', (event) => {
      state.study_program = event.target.value; queueLoad();
    });
    document.getElementById('m-favorites').addEventListener('change', (event) => {
      state.favorites_only = event.target.checked; queueLoad();
    });
    const studentExportTrigger = document.getElementById('m-export');
    const studentExportMenu = document.getElementById('m-export-menu');
    studentExportTrigger.addEventListener('click', () => {
      studentExportMenu.hidden = !studentExportMenu.hidden;
      studentExportTrigger.setAttribute('aria-expanded', String(!studentExportMenu.hidden));
    });
    function downloadStudentExport(content, filename, type) {
      const url = URL.createObjectURL(new Blob([content], { type }));
      const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    function studentCsvValue(value) { return `"${String(value ?? '').replaceAll('"', '""')}"`; }
    async function exportStudents(format) {
      const items = [];
      let page = 1;
      do {
        const data = await api.get(`/api/admin/students?${studentQuery(100, page)}`);
        items.push(...(data.items || []));
        if (!data.meta?.has_next) break;
        page += 1;
      } while (page < 1000);
      const exportConfig = state.kind === 'achievement'
        ? {
            headers: ['Nama', 'Email', 'NIM', 'Program Studi', 'Angkatan', 'Jumlah Prestasi', 'Prestasi', 'Favorit'],
            values: (row) => [row.name, row.email, row.nim, row.study_program, row.generation,
              row.matching_achievements || 0, row.matching_achievement_titles ? row.matching_achievement_titles.split('||').join('; ') : '—', row.is_favorite ? 'Ya' : 'Tidak'],
          }
        : state.kind === 'organization'
          ? {
              headers: ['Nama', 'Email', 'NIM', 'Program Studi', 'Angkatan', 'Jumlah Organisasi', 'Organisasi', 'Favorit'],
              values: (row) => [row.name, row.email, row.nim, row.study_program, row.generation,
                row.organization_count || 0, row.organization_titles ? row.organization_titles.split('||').join('; ') : '—', row.is_favorite ? 'Ya' : 'Tidak'],
            }
          : state.kind === 'training'
            ? {
                headers: ['Nama', 'Email', 'NIM', 'Program Studi', 'Angkatan', 'Jumlah Pelatihan & Seminar', 'Kegiatan', 'Favorit'],
                values: (row) => [row.name, row.email, row.nim, row.study_program, row.generation,
                  row.training_count || 0, row.training_titles ? row.training_titles.split('||').join('; ') : '—', row.is_favorite ? 'Ya' : 'Tidak'],
              }
            : {
                headers: ['Nama', 'Email', 'NIM', 'Program Studi', 'Angkatan', 'Prestasi', 'Organisasi', 'Pelatihan & Seminar', 'Favorit'],
                values: (row) => [row.name, row.email, row.nim, row.study_program, row.generation,
                  row.matching_achievements || row.achievement_count || 0, row.organization_count || 0, row.training_count || 0,
                  row.is_favorite ? 'Ya' : 'Tidak'],
              };
      const headers = exportConfig.headers;
      const values = items.map(exportConfig.values);
      if (format === 'csv') {
        downloadStudentExport(`\ufeff${[headers, ...values].map((row) => row.map(studentCsvValue).join(',')).join('\\n')}`, 'archievo-data-mahasiswa.csv', 'text/csv;charset=utf-8');
      } else {
        const table = [headers, ...values].map((row, index) => `<tr>${row.map((cell) => `<${index ? 'td' : 'th'}>${escapeHtml(cell)}</${index ? 'td' : 'th'}>`).join('')}</tr>`).join('');
        if (format === 'excel') downloadStudentExport(`<html><head><meta charset="utf-8"></head><body><table border="1">${table}</table></body></html>`, 'archievo-data-mahasiswa.xls', 'application/vnd.ms-excel');
        else {
          // Cetak langsung dari halaman Data Mahasiswa, tanpa membuka tab/window baru.
          const printRoot = document.createElement('div');
          printRoot.id = 'student-print-root';
          printRoot.innerHTML = `<h1>Data Mahasiswa</h1><p>Filter aktif · Dicetak: ${new Date().toLocaleString('id-ID')}</p><table>${table}</table>`;
          document.body.appendChild(printRoot);
          const printStyle = document.createElement('style');
          printStyle.id = 'student-print-style';
          printStyle.textContent = `
            @page { size: auto; margin: 12mm; }
            @media print {
              body > *:not(#student-print-root) { display: none !important; }
              #student-print-root { display: block !important; color: #172b4d; font: 12px Arial, sans-serif; }
              #student-print-root h1 { font-size: 20px; }
              #student-print-root table { width: 100%; border-collapse: collapse; }
              #student-print-root th, #student-print-root td { border: 1px solid #ccd6e0; padding: 7px; text-align: left; }
              #student-print-root th { background: #eef3f7; }
            }
          `;
          document.head.appendChild(printStyle);
          const cleanupPrint = () => {
            printRoot.remove();
            printStyle.remove();
            window.removeEventListener('afterprint', cleanupPrint);
          };
          window.addEventListener('afterprint', cleanupPrint, { once: true });
          window.print();
        }
      }
      studentExportMenu.hidden = true;
      studentExportTrigger.setAttribute('aria-expanded', 'false');
    }
    studentExportMenu.querySelectorAll('[data-student-export]').forEach((button) => button.addEventListener('click', async () => {
      button.disabled = true;
      try { await exportStudents(button.dataset.studentExport); } catch (error) { toast(error.message, 'error'); }
      finally { button.disabled = false; }
    }));

    document.getElementById('m-reset').addEventListener('click', () => {
      state.search = ''; state.kind = ''; state.category = ''; state.year = ''; state.generation = ''; state.training_type = '';  state.start_date = ''; state.end_date = ''; state.study_program = ''; state.favorites_only = false; state.page = 1;
      ['m-search'].forEach((id) => { document.getElementById(id).value = ''; });
      kindSelect.value = '';
      generationTrigger.textContent = 'Semua angkatan';
      generationPicker.hidden = true;
      document.getElementById('m-category').value = '';
      trainingType.value = '';
      startDate.value = '';
      endDate.value = '';
      document.getElementById('m-study-program').value = '';
      updateStudentKindUI();
      document.getElementById('m-year-trigger').textContent = 'Semua tahun';
      yearCenter = new Date().getFullYear();
      renderStudentYearPicker();
      document.getElementById('m-favorites').checked = false;
      load();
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
        ${attachmentFieldHtml(item?.documents)}
        ${documentationFieldHtml()}
        <div class="modal-actions full">
          <button class="btn ghost" type="button" data-cancel>Batal</button>
          <button class="btn" type="submit">Simpan</button>
        </div>
      </form>`);

    modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
    const attachment = bindAttachmentField(modal);
    const documentation = bindDocumentationField(modal, { kind: 'achievement', recordId: item?.id || null });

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

    const reportForm = modal.querySelector('#report-form');
    reportForm.addEventListener('submit', async (event) => {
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
      const submitButton = reportForm.querySelector('[type="submit"]');
      const submitLabel = submitButton.textContent;
      submitButton.disabled = true;
      submitButton.textContent = 'Menyimpan…';
      try {
        const saved = isEdit
          ? await api.put(`/api/admin/reports/achievements/${item.id}`, payload)
          : await api.post('/api/admin/reports/achievements', payload);
        const recordId = isEdit ? item.id : saved?.id;
        const upload = await uploadAttachment('achievement', recordId, attachment);
        const docs = await documentation.upload(recordId);
        closeModal();
        toast(isEdit ? 'Prestasi diperbarui.' : 'Prestasi ditambahkan.', 'success');
        if (upload === 'ok') toast('Berkas lampiran tersimpan.', 'success');
        if (docs.ok) toast('Dokumentasi tersimpan.', 'success');
        done(); refreshPending();
      } catch (error) {
        submitButton.disabled = false;
        submitButton.textContent = submitLabel;
        toast(error.message, 'error');
      }
    });
  }

  routes.laporan = async () => {
    const state = { page: 1, kind: '', category: '', training_type: '' };
    greeting.textContent = 'Kelola dan rekap seluruh pengajuan mahasiswa.';

    host.innerHTML = `
      <section class="panel accent">
        <div class="panel-head">
          <div><h2>Laporan pengajuan</h2><p class="muted">Rekap prestasi, organisasi, pelatihan, dan seminar mahasiswa.</p></div>
        </div>
        <div class="filters report-filters">
          <div class="search-wrap">
            <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
            <input type="text" id="r-search" placeholder="Cari pengajuan..." aria-label="Cari prestasi" />
          </div>
          <select id="r-kind" aria-label="Jenis data"><option value="">Semua data</option><option value="achievement">Prestasi</option><option value="organization">Organisasi</option><option value="training">Pelatihan & Seminar</option></select>
          <select id="r-category" aria-label="Kategori prestasi" hidden><option value="">Semua kategori</option>${CATEGORIES.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join('')}</select>
          <div class="filter-year year-picker-wrap" id="r-year-wrap">
            <button type="button" class="year-picker-trigger" id="r-year-trigger" aria-expanded="false">Semua tahun</button>
            <div class="year-picker" id="r-year-picker" hidden></div>
          </div>
          <select id="r-study-program" aria-label="Filter program studi"><option value="">Semua program studi</option></select>
          <select id="r-training-type" aria-label="Jenis kegiatan" hidden><option value="">Semua jenis kegiatan</option><option>Pelatihan</option><option>Seminar</option></select>
          <label class="date-filter report-date" id="r-start-wrap" for="r-start-date" hidden><span>Mulai</span><input type="date" id="r-start-date" aria-label="Periode mulai laporan" /></label>
          <label class="date-filter report-date" id="r-end-wrap" for="r-end-date" hidden><span>Selesai</span><input type="date" id="r-end-date" aria-label="Periode selesai laporan" /></label>
          <select id="r-status" aria-label="Filter status">
            <option value="">Semua status</option>
            <option value="verified">Terverifikasi</option>
            <option value="pending">Menunggu</option>
            <option value="rejected">Ditolak</option>
          </select>
          <div class="actions">
            <button class="btn ghost small" id="r-reset" type="button">Reset filter</button>
            <div class="export-menu-wrap">
              <button class="btn ghost small export-trigger" id="r-export" type="button" aria-expanded="false"><svg class="ico" aria-hidden="true"><use href="#i-download"/></svg> Ekspor <span class="export-caret" aria-hidden="true"></span></button>
              <div class="export-menu" id="r-export-menu" hidden>
                <button type="button" data-export-format="csv"><span>.CSV</span><small>Data tabel</small></button>
                <button type="button" data-export-format="excel"><span>Excel</span><small>Format spreadsheet</small></button>
                <button type="button" data-export-format="pdf"><span>PDF</span><small>Siap dicetak</small></button>
              </div>
            </div>
            <div class="add-menu-wrap" id="r-add-wrap">
              <div class="add-menu" id="r-add-menu" role="menu" aria-label="Jenis pengajuan baru" hidden>
                <button class="add-menu-item" type="button" role="menuitem" data-add-kind="achievement" style="--i:2"><svg class="ico" aria-hidden="true"><use href="#i-trophy"/></svg> <span>Tambah Prestasi</span></button>
                <button class="add-menu-item" type="button" role="menuitem" data-add-kind="organization" style="--i:1"><svg class="ico" aria-hidden="true"><use href="#i-team"/></svg> <span>Tambah Organisasi</span></button>
                <button class="add-menu-item" type="button" role="menuitem" data-add-kind="training" style="--i:0"><svg class="ico" aria-hidden="true"><use href="#i-book"/></svg> <span>Tambah Pelatihan</span></button>
              </div>
              <button class="btn" id="r-add" type="button" aria-haspopup="menu" aria-controls="r-add-menu" aria-expanded="false"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg> <span>Tambah Pengajuan</span></button>
            </div>
          </div>
        </div>
        <div id="r-body"></div>
      </section>`;

    const stats = await api.get('/api/admin/stats');
    const yearTrigger = document.getElementById('r-year-trigger');
    const yearPicker = document.getElementById('r-year-picker');
    const statusSelect = document.getElementById('r-status');
    const kindSelect = document.getElementById('r-kind');
    const categorySelect = document.getElementById('r-category');
    const trainingTypeSelect = document.getElementById('r-training-type');
    const studyProgramSelect = document.getElementById('r-study-program');
    const yearWrap = document.getElementById('r-year-wrap');
    const startWrap = document.getElementById('r-start-wrap');
    const endWrap = document.getElementById('r-end-wrap');
    const searchInput = document.getElementById('r-search');
    const startDateInput = document.getElementById('r-start-date');
    const endDateInput = document.getElementById('r-end-date');
    const programs = await api.get('/api/admin/study-programs');
    (programs.items || []).forEach((program) => studyProgramSelect.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(program)}">${escapeHtml(program)}</option>`));
    const reportYears = [...new Set([
      ...(stats.achievements_by_year || []).map((row) => Number(row.year)).filter(Boolean),
      ...(stats.trainings_by_year || []).map((row) => Number(row.year)).filter(Boolean),
      new Date().getFullYear(), new Date().getFullYear() - 1, new Date().getFullYear() - 2,
    ])].sort((a, b) => b - a);
    let reportYear = '';
    let reportCenterYear = new Date().getFullYear();
    function renderReportYearPicker() {
      const gridYears = Array.from({ length: 9 }, (_, index) => reportCenterYear - 4 + index);
      yearPicker.innerHTML = `<button type="button" class="year-option year-all">Semua tahun</button>
        <div class="year-picker-heading">
          <button type="button" class="year-nav" data-report-step="-5" aria-label="Lima tahun sebelumnya">‹‹</button>
          <button type="button" class="year-nav" data-report-step="-1" aria-label="Tahun sebelumnya">‹</button>
          <strong>${reportCenterYear}</strong>
          <button type="button" class="year-nav" data-report-step="1" aria-label="Tahun berikutnya">›</button>
          <button type="button" class="year-nav" data-report-step="5" aria-label="Lima tahun berikutnya">››</button>
        </div>
        <div class="year-grid">${gridYears.map((year) => `<button type="button" class="year-option${String(year) === String(reportYear) ? ' selected' : ''}" data-report-year="${year}">${year}</button>`).join('')}</div>`;
      yearPicker.querySelector('.year-all').addEventListener('click', () => chooseReportYear(''));
      yearPicker.querySelectorAll('[data-report-year]').forEach((button) => button.addEventListener('click', () => chooseReportYear(button.dataset.reportYear)));
      yearPicker.querySelectorAll('[data-report-step]').forEach((button) => button.addEventListener('click', () => { reportCenterYear += Number(button.dataset.reportStep); renderReportYearPicker(); }));
    }
    function chooseReportYear(year) {
      reportYear = year;
      yearTrigger.textContent = year || 'Semua tahun';
      yearPicker.hidden = true;
      yearTrigger.setAttribute('aria-expanded', 'false');
      state.page = 1;
      load();
    }
    renderReportYearPicker();
    yearTrigger.addEventListener('click', () => { yearPicker.hidden = !yearPicker.hidden; yearTrigger.setAttribute('aria-expanded', String(!yearPicker.hidden)); });

    const body = document.getElementById('r-body');

    function currentQuery(perPage) {
      const params = new URLSearchParams({ page: state.page, per_page: perPage });
      const search = searchInput.value.trim();
      if (search) params.set('search', search);
      if (state.kind) params.set('kind', state.kind);
      if (reportYear && (state.kind !== 'organization')) params.set('year', reportYear);
      if (statusSelect.value) params.set('status', statusSelect.value);
      if (!state.kind && studyProgramSelect.value) params.set('study_program', studyProgramSelect.value);
      if (state.category && state.kind === 'achievement') params.set('category', state.category);
      if (state.training_type && state.kind === 'training') params.set('training_type', state.training_type);
      if (startDateInput.value && state.kind === 'organization') params.set('start_date', startDateInput.value);
      if (endDateInput.value && state.kind === 'organization') params.set('end_date', endDateInput.value);
      return params;
    }

    async function load() {
      body.innerHTML = '<div class="empty">Memuat…</div>';
      try {
        const data = await api.get(`/api/admin/reports/submissions?${currentQuery(20)}`);
        const rows = data.items;
        if (!rows.length) {
          if (state.page > 1 && (data.meta.pages || 1) < state.page) {
            state.page = Math.max(1, data.meta.pages || 1);
            return load();
          }
          body.innerHTML = `<div class="empty">${i18n.lang === 'en' ? 'No data matches these filters.' : 'Tidak ada data pada filter ini.'}</div>`;
          return;
        }
        const kindLabel = { achievement: 'Prestasi', organization: 'Organisasi', training: 'Pelatihan & Seminar' };
        const studentCell = (row) => `<div class="student-cell"><div class="student-avatar">${row.photo ? `<img src="${api.baseUrl}/uploads/${escapeHtml(row.photo)}" alt="" />` : escapeHtml((row.student_name || '?').trim().charAt(0).toUpperCase())}</div><div><b>${escapeHtml(row.student_name)}</b><div class="muted">${escapeHtml(row.nim || '—')}</div></div></div>`;
        const documentCell = (row) => row.documents?.length ? row.documents.map((doc) => `<div class="report-file"><span class="muted">${escapeHtml(doc.file_name)}</span><button class="btn ghost small report-view-btn" type="button" data-report-doc="${doc.id}" data-report-kind="${row.kind}" aria-label="${i18n.lang === 'en' ? 'View document' : 'Lihat dokumen'}" title="${i18n.lang === 'en' ? 'View document' : 'Lihat dokumen'}"><svg class="ico" aria-hidden="true"><use href="#i-eye"/></svg> ${i18n.lang === 'en' ? 'View' : 'Lihat'}</button></div>`).join('') : `<span class="muted">${i18n.lang === 'en' ? 'No files available' : 'Tidak ada berkas'}</span>`;
        const durationBetween = (start, end) => {
          if (!start) return '—';
          const from = new Date(start);
          const to = end ? new Date(end) : new Date();
          let months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
          if (to.getDate() < from.getDate()) months -= 1;
          if (months < 1) return 'Kurang dari 1 bulan';
          const years = Math.floor(months / 12);
          months %= 12;
          return [years ? `${years} tahun` : '', months ? `${months} bulan` : ''].filter(Boolean).join(' ') || '1 bulan';
        };
        const headers = state.kind === 'achievement'
          ? ['Prestasi', 'Mahasiswa', 'Program Studi', 'Kategori', 'Tingkat', 'Penyelenggara', 'Tanggal', 'Peringkat', 'Lokasi', 'Berkas', 'Status', 'Diverifikasi', 'Aksi']
          : state.kind === 'organization'
            ? ['Organisasi', 'Mahasiswa', 'Program Studi', 'Jabatan', 'Mulai', 'Selesai', 'Durasi', 'Berkas', 'Status', 'Diverifikasi', 'Aksi']
            : state.kind === 'training'
              ? ['Kegiatan', 'Mahasiswa', 'Program Studi', 'Jenis', 'Penyelenggara', 'Tanggal', 'Durasi', 'Sertifikat', 'Status', 'Diverifikasi', 'Aksi']
              : ['Pengajuan', 'Mahasiswa', 'Program Studi', 'Jenis', 'Berkas', 'Status', 'Diverifikasi', 'Aksi'];
        const cells = (row) => {
          const common = `<td>${studentCell(row)}</td><td class="report-program"><span>${escapeHtml(row.study_program || 'Belum diisi')}</span></td>`;
          const status = `<td>${statusBadge(row.verification_status)}</td><td class="muted">${formatDate(row.verified_at)}</td><td><div class="actions"><button class="btn ghost small action-btn" type="button" data-edit="${row.id}" aria-label="Edit pengajuan" title="Edit pengajuan"><svg class="ico" aria-hidden="true"><use href="#i-edit"/></svg> Edit</button><button class="btn danger small action-btn" type="button" data-del="${row.id}" data-kind="${row.kind}" aria-label="Hapus pengajuan" title="Hapus pengajuan"><svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg> Hapus</button></div></td>`;
          if (state.kind === 'achievement') return `<td><b>${escapeHtml(row.title)}</b></td>${common}<td>${escapeHtml(row.category || '—')}</td><td>${escapeHtml(row.competition_level || '—')}</td><td>${escapeHtml(row.organizer || '—')}</td><td>${formatDate(row.event_date)}</td><td>${escapeHtml(row.rank || '—')}</td><td>${escapeHtml(row.location || '—')}</td><td>${documentCell(row)}</td>${status}`;
          if (state.kind === 'organization') return `<td><b>${escapeHtml(row.title)}</b></td>${common}<td>${escapeHtml(row.position || '—')}</td><td>${formatDate(row.start_date)}</td><td>${row.end_date ? formatDate(row.end_date) : 'Masih aktif'}</td><td>${durationBetween(row.start_date, row.end_date)}</td><td>${documentCell(row)}</td>${status}`;
          if (state.kind === 'training') return `<td><b>${escapeHtml(row.title)}</b></td>${common}<td>${escapeHtml(row.activity_type || '—')}</td><td>${escapeHtml(row.organizer || '—')}</td><td>${formatDate(row.event_date)}</td><td>${escapeHtml(row.duration || '—')}</td><td>${documentCell(row)}</td>${status}`;
          return `<td><b>${escapeHtml(row.title)}</b><div class="muted">${row.year || '—'}</div></td>${common}<td>${escapeHtml(kindLabel[row.kind] || row.kind)}</td><td>${documentCell(row)}</td>${status}`;
        };
        body.innerHTML = `
          <div class="report-table-scroll" role="region" aria-label="Tabel laporan pengajuan" tabindex="0">
            <table class="report-table">
              <thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead>
              <tbody>${rows.map((row) => `<tr>${cells(row)}</tr>`).join('')}</tbody>
            </table>
          </div>
          <div class="pagination">
            <span>${data.meta.total} pengajuan · hal ${data.meta.page}/${data.meta.pages || 1}</span>
            <button class="pagination-arrow" type="button" data-page="${data.meta.page - 1}" aria-label="Halaman sebelumnya" ${data.meta.has_prev ? '' : 'disabled'}>‹</button>
            <button class="pagination-arrow" type="button" data-page="${data.meta.page + 1}" aria-label="Halaman berikutnya" ${data.meta.has_next ? '' : 'disabled'}>›</button>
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
            if (state.kind === 'organization' || state.kind === 'training') openGenericReportForm(row, state.kind, load);
            else openReportForm(row, load);
          }));
        body.querySelectorAll('[data-report-doc]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            try {
              const kind = btn.dataset.reportKind;
              const detailPath = kind === 'achievement'
                ? `${api.baseUrl}/api/achievements/documents/${btn.dataset.reportDoc}/file`
                : `${api.baseUrl}/api/files/admin/${kind}/${btn.dataset.reportDoc}`;
              const detailResponse = await fetch(detailPath, { headers: { Authorization: `Bearer ${auth.token}` } });
              const detail = await detailResponse.json();
              if (!detailResponse.ok) throw new Error(detail.detail || 'Gagal membuka dokumen.');
              const filePath = kind === 'achievement' ? detail.stored_name : detail.path;
              const fileResponse = await fetch(`${api.baseUrl}/api/files/${kind === 'achievement' ? 'achievements' : ''}${kind === 'achievement' ? '/' : ''}${filePath}`, { headers: { Authorization: `Bearer ${auth.token}` } });
              if (!fileResponse.ok) throw new Error('Dokumen tidak dapat dibuka.');
              const url = URL.createObjectURL(await fileResponse.blob());
              window.open(url, '_blank', 'noopener');
              setTimeout(() => URL.revokeObjectURL(url), 60000);
            } catch (error) { toast(error.message, 'error'); }
          });
        });
        body.querySelectorAll('[data-del]').forEach((btn) =>
          btn.addEventListener('click', async () => {
            if (!(await confirmAction('Hapus pengajuan ini secara permanen?'))) return;
            try {
              await api.del(`/api/admin/submissions/${btn.dataset.kind}/${btn.dataset.del}`);
              toast('Pengajuan dihapus.', 'success');
              load(); refreshPending();
            } catch (error) { toast(error.message, 'error'); }
          }));
      } catch (error) {
        body.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
      }
    }

    async function openGenericReportForm(item, kind, done) {
      const isOrganization = kind === 'organization';
      const isEdit = Boolean(item);
      const value = (key) => escapeHtml(item?.[key] ?? '');
      const label = isOrganization ? 'organisasi' : 'pelatihan/seminar';
      const modal = openModal(`<h2>${isEdit ? 'Edit' : 'Tambah'} ${label}</h2><p class="muted">Kelola data ${label} dari laporan admin.</p><form id="generic-report-form" class="form-grid" style="margin-top:16px">
        <div class="field full"><label class="field-label">Mahasiswa</label><select name="user_id" ${isEdit ? 'disabled' : ''}><option value="">Memuat...</option></select></div>
        <div class="field full"><label class="field-label">${isOrganization ? 'Nama organisasi' : 'Nama kegiatan'}</label><input name="${isOrganization ? 'organization_name' : 'title'}" value="${value(isOrganization ? 'title' : 'title')}" required minlength="2" /></div>
        ${isOrganization ? `<div class="field"><label class="field-label">Jabatan</label><input name="position" value="${value('position')}" /></div><div class="field"><label class="field-label">Mulai</label><input name="start_date" type="date" value="${value('start_date')}" /></div><div class="field"><label class="field-label">Selesai</label><input name="end_date" type="date" value="${value('end_date')}" /></div>` : `<div class="field"><label class="field-label">Jenis</label><input name="type" value="${value('activity_type')}" /></div><div class="field"><label class="field-label">Penyelenggara</label><input name="organizer" value="${value('organizer')}" /></div><div class="field"><label class="field-label">Tanggal</label><input name="event_date" type="date" value="${value('event_date')}" /></div><div class="field"><label class="field-label">Durasi</label><input name="duration" value="${value('duration')}" /></div>`}
        <div class="field"><label class="field-label">Status</label><select name="verification_status"><option value="pending" ${item?.verification_status === 'pending' ? 'selected' : ''}>Menunggu Verifikasi</option><option value="verified" ${item?.verification_status === 'verified' ? 'selected' : ''}>Terverifikasi</option><option value="rejected" ${item?.verification_status === 'rejected' ? 'selected' : ''}>Ditolak</option></select></div>
        <div class="field full"><label class="field-label">Deskripsi</label><textarea name="description">${value('description')}</textarea></div>${attachmentFieldHtml(item?.documents)}${documentationFieldHtml()}<div class="modal-actions full"><button class="btn ghost" type="button" data-cancel>Batal</button><button class="btn" type="submit">Simpan</button></div></form>`);
      modal.querySelector('[data-cancel]').addEventListener('click', closeModal);
      const attachment = bindAttachmentField(modal);
      const documentation = bindDocumentationField(modal, { kind, recordId: item?.id || null });
      const userSelect = modal.querySelector('[name="user_id"]');
      if (isEdit) userSelect.innerHTML = `<option value="${item.user_id}" selected>${escapeHtml(item.student_name || 'Mahasiswa')} (${escapeHtml(item.nim || '—')})</option>`;
      else { const students = await api.get('/api/admin/students?per_page=100'); userSelect.innerHTML = '<option value="">Pilih mahasiswa...</option>' + students.items.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} — ${escapeHtml(s.nim || '—')}</option>`).join(''); }
      const genericForm = modal.querySelector('#generic-report-form');
      genericForm.addEventListener('submit', async (event) => {
        event.preventDefault(); const form = new FormData(event.target); const data = Object.fromEntries(form.entries());
        const payload = { ...data, user_id: isEdit ? item.user_id : Number(data.user_id || 0) };
        if (!payload.user_id) return toast('Pilih mahasiswa terlebih dahulu.', 'error');
        const submitButton = genericForm.querySelector('[type="submit"]');
        const submitLabel = submitButton.textContent;
        submitButton.disabled = true;
        submitButton.textContent = 'Menyimpan…';
        try {
          const saved = isEdit
            ? await api.put(`/api/admin/reports/${kind}s/${item.id}`, payload)
            : await api.post(`/api/admin/reports/${kind}s`, payload);
          const recordId = isEdit ? item.id : saved?.id;
          const upload = await uploadAttachment(kind, recordId, attachment);
          const docs = await documentation.upload(recordId);
          toast(isEdit ? 'Data diperbarui.' : 'Data ditambahkan.', 'success');
          if (upload === 'ok') toast('Berkas lampiran tersimpan.', 'success');
          if (docs.ok) toast('Dokumentasi tersimpan.', 'success');
          closeModal(); done(); refreshPending();
        } catch (error) {
          submitButton.disabled = false;
          submitButton.textContent = submitLabel;
          toast(error.message, 'error');
        }
      });
    }

    function updateReportKindUI() {
      const kind = kindSelect.value;
      state.kind = kind;
      categorySelect.hidden = kind !== 'achievement';
      trainingTypeSelect.hidden = kind !== 'training';
      yearWrap.hidden = kind === 'organization';
      startWrap.hidden = kind !== 'organization';
      endWrap.hidden = kind !== 'organization';
      studyProgramSelect.hidden = Boolean(kind);
      if (kind !== 'achievement') { state.category = ''; categorySelect.value = ''; }
      if (kind !== 'training') { state.training_type = ''; trainingTypeSelect.value = ''; }
      if (kind !== 'organization') { startDateInput.value = ''; endDateInput.value = ''; }
      load();
    }
    kindSelect.addEventListener('change', updateReportKindUI);
    document.getElementById('r-reset').addEventListener('click', () => {
      state.page = 1; state.kind = ''; state.category = ''; state.training_type = ''; reportYear = '';
      searchInput.value = ''; kindSelect.value = ''; categorySelect.value = ''; trainingTypeSelect.value = '';
      studyProgramSelect.value = ''; statusSelect.value = ''; startDateInput.value = ''; endDateInput.value = '';
      yearTrigger.textContent = 'Semua tahun';
      updateReportKindUI();
    });
    categorySelect.addEventListener('change', () => { state.category = categorySelect.value; state.page = 1; load(); });
    trainingTypeSelect.addEventListener('change', () => { state.training_type = trainingTypeSelect.value; state.page = 1; load(); });
    searchInput.addEventListener('input', () => {
      clearTimeout(load._t);
      load._t = setTimeout(() => { state.page = 1; load(); }, 350);
    });
    statusSelect.addEventListener('change', () => { state.page = 1; load(); });
    studyProgramSelect.addEventListener('change', () => { state.page = 1; load(); });
    startDateInput.addEventListener('change', () => { state.page = 1; load(); });
    endDateInput.addEventListener('change', () => { state.page = 1; load(); });
    updateReportKindUI();
    const addWrap = document.getElementById('r-add-wrap');
    const addMenu = document.getElementById('r-add-menu');
    const addTrigger = document.getElementById('r-add');
    const addItems = [...addMenu.querySelectorAll('.add-menu-item')];
    function setAddMenu(open) {
      if (!open) return closeAddMenu();
      clearTimeout(addMenuTimer);
      addMenu.hidden = false;
      // Mulai ulang transisi bila menu dibuka lagi sebelum animasi tutup selesai.
      addMenu.classList.remove('open');
      void addMenu.offsetWidth;
      addMenu.classList.add('open');
      addTrigger.classList.add('is-open');
      addTrigger.setAttribute('aria-expanded', 'true');
    }
    addTrigger.addEventListener('click', (event) => {
      event.stopPropagation();
      setAddMenu(addMenu.hidden || !addMenu.classList.contains('open'));
    });
    addTrigger.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      setAddMenu(true);
      (event.key === 'ArrowUp' ? addItems[addItems.length - 1] : addItems[0]).focus();
    });
    addItems.forEach((button, index) => {
      button.addEventListener('click', () => {
        const kind = button.dataset.addKind;
        closeAddMenu(true);
        if (kind === 'achievement') openReportForm(null, load);
        else openGenericReportForm(null, kind, load);
      });
      button.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const step = event.key === 'ArrowDown' ? 1 : -1;
          addItems[(index + step + addItems.length) % addItems.length].focus();
        } else if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault();
          addItems[event.key === 'Home' ? 0 : addItems.length - 1].focus();
        }
      });
    });
    // Tutup saat fokus keyboard meninggalkan tombol dan menunya.
    addWrap.addEventListener('focusout', (event) => {
      if (!addWrap.contains(event.relatedTarget)) closeAddMenu();
    });
    function onDocumentPointerDown(event) {
      if (!addWrap.isConnected) {
        document.removeEventListener('pointerdown', onDocumentPointerDown, true);
        return;
      }
      if (!addWrap.contains(event.target)) closeAddMenu();
    }
    document.addEventListener('pointerdown', onDocumentPointerDown, true);
    const exportTrigger = document.getElementById('r-export');
    const exportMenu = document.getElementById('r-export-menu');
    exportTrigger.addEventListener('click', () => {
      exportMenu.hidden = !exportMenu.hidden;
      exportTrigger.setAttribute('aria-expanded', String(!exportMenu.hidden));
    });
    function downloadText(content, filename, type) {
      const url = URL.createObjectURL(new Blob([content], { type }));
      const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    function csvValue(value) { const text = String(value ?? ''); return `"${text.replaceAll('"', '""')}"`; }
    async function exportReport(format) {
      const params = currentQuery(100); params.delete('page');
      const data = await api.get(`/api/admin/reports/submissions?${params}`);
      const headers = ['Pengajuan', 'Mahasiswa', 'NIM', 'Jenis', 'Tahun', 'Status', 'Berkas'];
      const values = data.items.map((row) => [
        row.title, row.student_name, row.nim, { achievement: 'Prestasi', organization: 'Organisasi', training: 'Pelatihan & Seminar' }[row.kind],
        row.year || '', row.verification_status, (row.documents || []).map((doc) => doc.file_name).join('; '),
      ]);
      if (format === 'csv') {
        await api.post('/api/admin/activity-logs/record', { action: 'export', table_name: 'reports', description: 'Mengekspor laporan dalam format CSV.' });
        downloadText(`\ufeff${[headers, ...values].map((row) => row.map(csvValue).join(',')).join('\n')}`, 'archievo-laporan.csv', 'text/csv;charset=utf-8');
      } else if (format === 'excel') {
        await api.post('/api/admin/activity-logs/record', { action: 'export', table_name: 'reports', description: 'Mengekspor laporan dalam format Excel.' });
        const table = [headers, ...values].map((row, index) => `<tr>${row.map((cell) => `<${index ? 'td' : 'th'}>${escapeHtml(cell)}</${index ? 'td' : 'th'}>`).join('')}</tr>`).join('');
        downloadText(`<html><head><meta charset="utf-8"></head><body><table border="1">${table}</table></body></html>`, 'archievo-laporan.xls', 'application/vnd.ms-excel');
      } else {
        await api.post('/api/admin/activity-logs/record', { action: 'print', table_name: 'reports', description: 'Mencetak laporan.' });
        const table = [headers, ...values].map((row, index) => `<tr>${row.map((cell) => `<${index ? 'td' : 'th'}>${escapeHtml(cell)}</${index ? 'td' : 'th'}>`).join('')}</tr>`).join('');
        // Cetak di tab yang sama; konten laporan hanya terlihat saat print.
        const printRoot = document.createElement('div');
        printRoot.id = 'report-print-root';
        printRoot.innerHTML = `<h1>Laporan Pengajuan</h1><p>Dicetak: ${new Date().toLocaleString('id-ID')}</p><table>${table}</table>`;
        const printStyle = document.createElement('style');
        printStyle.textContent = `
          #report-print-root { display: none; }
          @page { size: auto; margin: 12mm; }
          @media print {
            body > *:not(#report-print-root) { display: none !important; }
            #report-print-root { display: block !important; color: #172b4d; font: 12px Arial, sans-serif; }
            #report-print-root h1 { font-size: 20px; }
            #report-print-root table { width: 100%; border-collapse: collapse; }
            #report-print-root th, #report-print-root td { border: 1px solid #ccd6e0; padding: 7px; text-align: left; }
            #report-print-root th { background: #eef3f7; }
          }
        `;
        document.head.appendChild(printStyle);
        document.body.appendChild(printRoot);
        const cleanupPrint = () => {
          printRoot.remove();
          printStyle.remove();
          window.removeEventListener('afterprint', cleanupPrint);
        };
        window.addEventListener('afterprint', cleanupPrint, { once: true });
        translateAdminDOM();
        try { window.print(); }
        catch (error) { cleanupPrint(); throw error; }
      }
      exportMenu.hidden = true; exportTrigger.setAttribute('aria-expanded', 'false');
    }
    exportMenu.querySelectorAll('[data-export-format]').forEach((button) => button.addEventListener('click', async () => {
      try { await exportReport(button.dataset.exportFormat); } catch (error) { toast(error.message, 'error'); }
    }));
    load();
  };

  /* ---------- PORTOFOLIO ---------- */
  const L = (id, en) => (i18n.lang === 'en' ? en : id);
  const portfolioPhoto = (photo) => (photo ? `${api.baseUrl}/uploads/${photo}` : '');
  const openPortfolio = (slug) => window.open(`portfolio.html?u=${encodeURIComponent(slug)}`, '_blank', 'noopener');

  function portfolioPagination(meta) {
    return `<div class="pagination">
      <span>${i18n.lang === 'en'
        ? `${meta.total} items · page ${meta.page}/${meta.pages || 1}`
        : `${meta.total} data · hal ${meta.page}/${meta.pages || 1}`}</span>
      <button type="button" data-page="${meta.page - 1}" ${meta.has_prev ? '' : 'disabled'}>‹</button>
      <button type="button" data-page="${meta.page + 1}" ${meta.has_next ? '' : 'disabled'}>›</button>
    </div>`;
  }

  function bindPortfolioPagination(root, onChange) {
    root.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => onChange(Number(btn.dataset.page)));
    });
  }

  function portfolioCard(item) {
    const photo = portfolioPhoto(item.photo);
    const initial = (item.full_name || '?').trim().charAt(0).toUpperCase();
    const favorite = Boolean(item.is_favorite);
    const favoriteLabel = favorite ? L('Hapus dari favorit', 'Remove from favorites') : L('Tandai favorit', 'Mark as favorite');
    const count = Number(item.verified_achievements) || 0;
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
      ${item.bio ? `<p class="pf-bio">${escapeHtml(item.bio)}</p>` : ''}
      <div class="pf-card-meta">
        <span class="badge badge-verified">${i18n.lang === 'en' ? `${count} verified achievements` : `${count} prestasi terverifikasi`}</span>
      </div>
      <div class="pf-card-actions">
        <button class="btn small" type="button" data-open-portfolio="${escapeHtml(item.slug)}">Buka portofolio <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>
      </div>
    </article>`;
  }

  function bindPortfolioCards(root, mode, reload) {
    root.querySelectorAll('[data-open-portfolio]').forEach((btn) => {
      btn.addEventListener('click', () => openPortfolio(btn.dataset.openPortfolio));
    });
    root.querySelectorAll('[data-favorite]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const wasFavorite = btn.classList.contains('is-on');
        btn.disabled = true;
        try {
          if (wasFavorite) await api.del(`/api/student-portfolio/favorites/${btn.dataset.favorite}`);
          else await api.post(`/api/student-portfolio/favorites/${btn.dataset.favorite}`);
          const nowFavorite = !wasFavorite;
          btn.classList.toggle('is-on', nowFavorite);
          btn.setAttribute('aria-pressed', String(nowFavorite));
          const label = nowFavorite ? L('Hapus dari favorit', 'Remove from favorites') : L('Tandai favorit', 'Mark as favorite');
          btn.setAttribute('aria-label', label);
          btn.title = label;
          toast(L(nowFavorite ? 'Portofolio ditambahkan ke favorit.' : 'Portofolio dihapus dari favorit.',
                  nowFavorite ? 'Portfolio added to favorites.' : 'Portfolio removed from favorites.'), 'success');
          if (mode === 'favorites' && !nowFavorite) reload();
        } catch (error) {
          toast(error.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function portfolioBrowser(mode) {
    return async () => {
      const isFavorites = mode === 'favorites';
      const state = { page: 1, search: '' };
      greeting.textContent = isFavorites
        ? L('Portofolio mahasiswa lain yang Anda tandai favorit.', 'Other students’ portfolios you marked as favorite.')
        : L('Jelajahi portofolio mahasiswa lain yang dibagikan secara publik.', 'Explore other students’ publicly shared portfolios.');
      host.innerHTML = `
        <section class="panel accent">
          <div class="panel-head">
            <div><h2>${isFavorites ? 'Portofolio Favorit' : 'Portofolio Publik'}</h2><p class="muted">${isFavorites ? 'Portofolio mahasiswa lain yang Anda tandai favorit.' : 'Jelajahi portofolio mahasiswa lain yang dibagikan secara publik.'}</p></div>
          </div>
          ${isFavorites ? '' : `<div class="filters portfolio-filters">
            <div class="search-wrap">
              <svg class="ico" aria-hidden="true"><use href="#i-search"/></svg>
              <input type="text" id="pf-search" placeholder="Cari nama, NIM, atau program studi..." aria-label="Cari portofolio" />
            </div>
          </div>`}
          <div id="pf-grid"></div>
        </section>`;

      const grid = document.getElementById('pf-grid');

      async function load() {
        grid.innerHTML = `<div class="empty">${L('Memuat...', 'Loading...')}</div>`;
        const params = new URLSearchParams({ page: state.page, per_page: 9 });
        if (!isFavorites && state.search) params.set('search', state.search);
        const endpoint = isFavorites ? '/api/student-portfolio/favorites' : '/api/student-portfolio';
        try {
          const data = await api.get(`${endpoint}?${params}`);
          if (!data.items.length) {
            grid.innerHTML = `<div class="empty">${isFavorites
              ? 'Belum ada portofolio favorit. Tandai portofolio di halaman Portofolio Publik.'
              : 'Belum ada portofolio publik yang cocok.'}</div>`;
            translateAdminDOM();
            return;
          }
          grid.innerHTML = `<div class="pf-grid">${data.items.map(portfolioCard).join('')}</div>${portfolioPagination(data.meta)}`;
          bindPortfolioPagination(grid, (page) => { state.page = page; load(); });
          bindPortfolioCards(grid, mode, load);
          translateAdminDOM();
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

  /* ---------- AKTIVITAS ---------- */
  routes.aktivitas = async () => {
    greeting.textContent = 'Jejak aksi penting di dalam sistem.';
    const state = { page: 1, role: '', action: '', feature: '', search: '', start_date: '', end_date: '' };

    // Nama aksi untuk badge/filter. Badge diberi tone berbeda per jenis aksi.
    const ACTION_LABEL = {
      login: 'Login', logout: 'Logout', register: 'Register',
      create: 'Tambah', update: 'Edit', delete: 'Hapus', admin_delete: 'Hapus',
      verified: 'Verifikasi', rejected: 'Tolak', favorite_added: 'Tambah Favorit', favorite_removed: 'Hapus Favorit', export: 'Ekspor', print: 'Cetak',
    };
    const ACTION_CLASS = {
      login: 'activity-badge-login', logout: 'activity-badge-logout', register: 'activity-badge-register',
      create: 'activity-badge-create', update: 'activity-badge-update',
      delete: 'activity-badge-delete', admin_delete: 'activity-badge-delete',
      verified: 'activity-badge-verified', rejected: 'activity-badge-rejected',
      favorite_added: 'activity-badge-favorite-added', favorite_removed: 'activity-badge-favorite-removed',
      export: 'activity-badge-export', print: 'activity-badge-print',
    };
    const ROLE_LABEL = { admin: 'Admin', student: 'Mahasiswa' };
    const TABLE_LABEL = {
      achievements: 'Prestasi', organizations: 'Organisasi', trainings: 'Pelatihan & Seminar',
      users: 'Akun', student_profiles: 'Profil', profile_contacts: 'Kontak Profil',
      admin_favorites: 'Favorit Mahasiswa', portfolio_favorites: 'Favorit Portofolio', activity_logs: 'Aktivitas Sistem', reports: 'Laporan',
    };

    // Format waktu rinci: hari, tanggal, bulan, tahun, dan jam:menit:detik.
    function formatFullTime(value) {
      if (!value) return '—';
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return value;
      try {
        return date.toLocaleString('id-ID', {
          weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
          hour: '2-digit', minute: '2-digit', second: '2-digit',
        });
      } catch { return date.toLocaleString(); }
    }

    function currentQuery(perPage) {
      const params = new URLSearchParams({ page: state.page, per_page: perPage });
      if (state.role) params.set('role', state.role);
      if (state.action) params.set('action', state.action);
      if (state.feature) {
        // Kirim dua nama parameter agar kompatibel dengan backend versi lama maupun baru.
        params.set('feature', state.feature);
        params.set('table_name', state.feature);
        if (perPage > 30) params.set('page', '1');
      }
      if (state.search.trim()) params.set('search', state.search.trim());
      if (state.start_date) params.set('start_date', state.start_date);
      if (state.end_date) params.set('end_date', state.end_date);
      return params;
    }

    host.innerHTML = `
      <section class="panel accent">
        <div class="panel-head">
          <div><h2>Activity log</h2><p class="muted">Jejak aksi penting di dalam sistem.</p></div>
        </div>
        <div class="filters activity-filters">
          <input type="text" id="log-search" placeholder="Cari pengguna, NIM, atau email..." aria-label="Cari pengguna" />
          <div class="filter-control">
            <label for="log-role">Role</label>
            <select id="log-role" aria-label="Filter role">
              <option value="">Semua role</option>
              <option value="admin">Admin</option>
              <option value="student">Mahasiswa</option>
            </select>
          </div>
          <div class="filter-control">
            <label for="log-action">Aksi</label>
            <select id="log-action" aria-label="Filter aksi">
              <option value="">Semua aksi</option>
              <option value="login">Login</option>
              <option value="logout">Logout</option>
              <option value="register">Register</option>
              <option value="create">Tambah</option>
              <option value="update">Edit</option>
              <option value="delete">Hapus</option>
              <option value="favorite_added">Tambah Favorit</option>
              <option value="favorite_removed">Hapus Favorit</option>
              <option value="verified">Verifikasi</option>
              <option value="rejected">Tolak</option>
            </select>
          </div>
          <div class="filter-control">
            <label for="log-feature">Fitur</label>
            <select id="log-feature" aria-label="Filter fitur">
              <option value="">Semua fitur</option>
              <option value="users">Akun</option>
              <option value="student_profiles">Profil</option>
              <option value="profile_contacts">Kontak Profil</option>
              <option value="achievements">Prestasi</option>
              <option value="organizations">Organisasi</option>
              <option value="trainings">Pelatihan &amp; Seminar</option>
              <option value="admin_favorites">Favorit Mahasiswa</option>
              <option value="portfolio_favorites">Favorit Portofolio</option>
              <option value="reports">Laporan</option>
            </select>
          </div>
          <label class="date-filter" for="log-start-date"><span>Dari</span><input type="date" id="log-start-date" aria-label="Dari tanggal" /></label>
          <label class="date-filter" for="log-end-date"><span>Sampai</span><input type="date" id="log-end-date" aria-label="Sampai tanggal" /></label>
          <button class="btn ghost" id="log-reset" type="button">Reset filter</button>
        </div>
        <div id="log-body"></div>
      </section>`;

    const roleSelect = document.getElementById('log-role');
    const actionSelect = document.getElementById('log-action');
    const featureSelect = document.getElementById('log-feature');
    const searchInput = document.getElementById('log-search');
    const startDateInput = document.getElementById('log-start-date');
    const endDateInput = document.getElementById('log-end-date');
    const body = document.getElementById('log-body');

    async function load() {
      body.innerHTML = '<div class="empty">Memuat…</div>';
      try {
        const requestedPerPage = state.feature ? 100 : 30;
        const response = await api.get(`/api/admin/activity-logs?${currentQuery(requestedPerPage)}`);
        // Filter lokal menjadi fallback untuk backend yang belum mendukung parameter feature.
        const filteredRows = state.feature
          ? response.items.filter((row) => String(row.table_name || '').toLowerCase() === state.feature.toLowerCase())
          : response.items;
        const featurePages = state.feature ? Math.max(1, Math.ceil(filteredRows.length / 30)) : (response.meta.pages || 1);
        const data = state.feature ? {
          ...response,
          items: filteredRows.slice((state.page - 1) * 30, state.page * 30),
          meta: { ...response.meta, total: filteredRows.length, page: state.page, per_page: 30, pages: featurePages,
            has_prev: state.page > 1, has_next: state.page < featurePages },
        } : response;
        const rows = data.items;
        if (!rows.length) {
          if (state.page > 1 && (data.meta.pages || 1) < state.page) {
            state.page = Math.max(1, data.meta.pages || 1);
            return load();
          }
          body.innerHTML = '<div class="empty">Tidak ada aktivitas pada filter ini.</div>';
          return;
        }
        body.innerHTML = `
          <table>
            <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Fitur</th><th>Keterangan</th></tr></thead>
            <tbody>${rows.map((row) => `<tr>
              <td class="muted"><b>${formatFullTime(row.created_at)}</b></td>
              <td><b>${escapeHtml(row.user_name || 'Sistem')}</b><div class="muted">${ROLE_LABEL[row.role] || '—'}${row.user_id ? '' : ' · sistem'}</div></td>
              <td><span class="badge ${ACTION_CLASS[row.action] || 'badge-pending'}">${escapeHtml(ACTION_LABEL[row.action] || row.action)}</span></td>
              <td class="muted">${escapeHtml(TABLE_LABEL[row.table_name] || row.table_name || '—')}</td>
              <td><div class="activity-description-cell"><span class="muted">${escapeHtml(row.description || '')}</span><button class="btn ghost small activity-detail-btn" type="button" data-log-detail="${row.id}">Detail</button></div></td>
            </tr>`).join('')}</tbody>
          </table>
          <div class="pagination">
            <span>${data.meta.total} aktivitas · hal ${data.meta.page}/${data.meta.pages || 1}</span>
            <button class="pagination-arrow" type="button" data-page="${data.meta.page - 1}" aria-label="Halaman sebelumnya" ${data.meta.has_prev || data.meta.page > 1 ? '' : 'disabled'}>‹</button>
            <button class="pagination-arrow" type="button" data-page="${data.meta.page + 1}" aria-label="Halaman berikutnya" ${data.meta.has_next || data.meta.page < data.meta.pages ? '' : 'disabled'}>›</button>
          </div>`;

        body.querySelectorAll('[data-log-detail]').forEach((button) => button.addEventListener('click', () => {
          const row = rows.find((item) => String(item.id) === button.dataset.logDetail);
          if (!row) return;
          const parse = (value) => { try { return value ? JSON.parse(value) : null; } catch { return value; } };
          const before = parse(row.before_data);
          const after = parse(row.after_data);
          const keys = [...new Set([...(before && typeof before === 'object' ? Object.keys(before) : []), ...(after && typeof after === 'object' ? Object.keys(after) : [])])];
          const changes = keys.length ? `<table class="audit-change-table"><thead><tr><th>Field</th><th>Sebelum</th><th>Sesudah</th></tr></thead><tbody>${keys.map((key) => `<tr><td>${escapeHtml(key)}</td><td>${escapeHtml(JSON.stringify(before?.[key] ?? null))}</td><td>${escapeHtml(JSON.stringify(after?.[key] ?? null))}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Detail perubahan tidak tersedia untuk aktivitas lama.</p>';
          const modal = openModal(`<div class="modal-head"><div><span class="modal-kicker">AUDIT TRAIL</span><h2>Detail aktivitas</h2></div><button class="modal-close" type="button">×</button></div><p><b>${escapeHtml(ACTION_LABEL[row.action] || row.action)}</b> · ${escapeHtml(TABLE_LABEL[row.table_name] || row.table_name || '—')}</p><p class="muted">${escapeHtml(row.description || '')}</p>${changes}`);
          modal.querySelector('.modal-close').addEventListener('click', closeModal);
        }));
        body.querySelectorAll('.pagination-arrow').forEach((btn) =>
          btn.addEventListener('click', () => {
            const next = Number(btn.dataset.page);
            if (next >= 1 && next <= (data.meta.pages || 1)) {
              state.page = next;
              load();
            }
          })
        );
      } catch (error) {
        body.innerHTML = `<div class="empty">Gagal memuat aktivitas: ${escapeHtml(error.message || '')}</div>`;
      }
    }

    function resetFilters() {
      roleSelect.value = ''; actionSelect.value = ''; featureSelect.value = ''; searchInput.value = '';
      startDateInput.value = ''; endDateInput.value = '';
      state.role = ''; state.action = ''; state.feature = ''; state.search = '';
      state.start_date = ''; state.end_date = ''; state.page = 1;
      load();
    }

    roleSelect.addEventListener('change', () => { state.role = roleSelect.value; state.page = 1; load(); });
    actionSelect.addEventListener('change', () => { state.action = actionSelect.value; state.page = 1; load(); });
    featureSelect.addEventListener('change', () => { state.feature = featureSelect.value; state.page = 1; load(); });
    startDateInput.addEventListener('change', () => { state.start_date = startDateInput.value; state.page = 1; load(); });
    endDateInput.addEventListener('change', () => { state.end_date = endDateInput.value; state.page = 1; load(); });
    searchInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') { state.search = searchInput.value; state.page = 1; load(); } });
    document.getElementById('log-reset').addEventListener('click', resetFilters);
    load();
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
    // Tandai grup yang tombol induknya sedang memakai pill highlight putih.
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
    toggle.title = collapsed ? (i18n.lang === 'en' ? 'Show menu' : 'Tampilkan menu') : (i18n.lang === 'en' ? 'Hide menu' : 'Sembunyikan menu');
    toggle.setAttribute('aria-label', toggle.title);

    navLinks.forEach((link) => {
      const labelEl = link.querySelector('.label');
      const label = (labelEl || link).textContent.trim();
      link.dataset.label = label;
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

  /* ---------- Grup menu Portofolio (Portofolio Publik / Favorit) ---------- */
  const PORTFOLIO_OPEN_KEY = 'archievo_admin_portfolio_open';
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
    const isPortfolio = view === 'portofolio-publik' || view === 'portofolio-favorit';
    portfolioGroup.classList.toggle('is-active', isPortfolio);
    if (isPortfolio && !portfolioGroup.classList.contains('is-open')) setPortfolioGroup(true);
  }

  if (portfolioParent) {
    let storedOpen = true;
    try { storedOpen = localStorage.getItem(PORTFOLIO_OPEN_KEY) !== '0'; } catch { /* diamkan */ }
    setPortfolioGroup(storedOpen);
    portfolioParent.addEventListener('click', () => {
      // Di mode rail, buka sidebar dulu agar cabang portofolio terlihat.
      if (shellEl && shellEl.classList.contains('sidebar-collapsed') && desktopQuery.matches) {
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
  i18n.onChange(() => applySidebarState(document.getElementById('shell').classList.contains('sidebar-collapsed')));

  document.getElementById('logout-btn').addEventListener('click', async () => {
    const keluar = await confirmAction(t('nav.logoutConfirm'), {
      title: t('nav.logoutTitle'),
      confirmText: t('nav.logout'),
      cancelText: t('common.cancel'),
      tone: 'primary',
    });
    if (!keluar) return;
    try { await api.post('/api/auth/logout'); } catch (error) { console.warn('Logout activity tidak tercatat:', error); }
    // Preferensi bahasa bukan bagian dari sesi login; pastikan tetap tersimpan saat logout.
    const selectedLanguage = i18n.lang;
    auth.clear();
    try { localStorage.setItem('archievo-language', selectedLanguage); } catch { /* diamkan */ }
    location.href = 'index.html';
  });

  greeting.textContent = `Halo, ${user.name}.`;
  translateAdminDOM();
  refreshPending();
  render(currentView());
})();
