/* Halaman portofolio publik: portfolio.html?u=slug-atau-nim
   Tampilan berupa presentasi interaktif 6 slide (deck) + tetap bisa dicetak ke PDF. */
(function () {
  'use strict';
  const { api, escapeHtml, formatDate } = window.Archievo;
  const host = document.getElementById('portfolio');
  const toolbar = document.getElementById('pf-toolbar');

  /* ---------- ikon ---------- */
  const ICONS = {
    trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v4a4 4 0 0 1-8 0z"/><path d="M8 5H5v2a3 3 0 0 0 3 3"/><path d="M16 5h3v2a3 3 0 0 1-3 3"/><path d="M12 12v4"/><path d="M9 20h6"/><path d="M10 20v-2h4v2"/></svg>',
    users: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16 6.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14.4A5 5 0 0 1 20.5 19"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5A2.5 2.5 0 0 1 4 20.5z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5 19.4 18l2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7.5 8 5.5 8-5.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7"/><path d="M9 7h8v8"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg>',
    empty: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>',
  };

  const PLATFORMS = {
    linkedin: { name: 'LinkedIn', mark: 'in', color: '#0a66c2' },
    instagram: { name: 'Instagram', mark: 'IG', color: '#d62976' },
    github: { name: 'GitHub', mark: 'GH', color: '#24292f' },
    website: { name: 'Website', mark: 'Web', color: '#0f766e' },
    x: { name: 'X (Twitter)', mark: 'X', color: '#0f1419' },
    youtube: { name: 'YouTube', mark: 'YT', color: '#ff0033' },
    tiktok: { name: 'TikTok', mark: 'TT', color: '#111827' },
    facebook: { name: 'Facebook', mark: 'FB', color: '#1877f2' },
    threads: { name: 'Threads', mark: '@', color: '#101010' },
    telegram: { name: 'Telegram', mark: 'TG', color: '#229ed9' },
    whatsapp: { name: 'WhatsApp', mark: 'WA', color: '#25d366' },
    other: { name: 'Kontak', mark: '＋', color: '#64748b' },
  };
  const PLATFORM_ORDER = ['linkedin', 'github', 'instagram', 'website'];

  const SLIDES = [
    { id: 'profil', label: 'Profil', theme: 'hero' },
    { id: 'prestasi', label: 'Prestasi', theme: 'achievement' },
    { id: 'organisasi', label: 'Organisasi', theme: 'organization' },
    { id: 'pelatihan', label: 'Pelatihan', theme: 'training' },
    { id: 'keahlian', label: 'Keahlian', theme: 'skill' },
    { id: 'kontak', label: 'Kontak', theme: 'contact' },
  ];

  const prettyValue = (value) => String(value || '')
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/^\.+/, '')
    .replace(/\/+$/, '');

  const dash = (value) => (value === null || value === undefined || value === '' ? '—' : value);
  const metaLine = (parts) => parts.filter(Boolean).map(escapeHtml).join(' · ');

  function emptyState(text) {
    return `<div class="pf-empty">${ICONS.empty}<span>${escapeHtml(text)}</span></div>`;
  }

  function slideHead(index, title, subtitle, count, countLabel) {
    const meta = SLIDES[index];
    return `
      <div class="pf-slide-head">
        <div>
          <p class="pf-eyebrow"><b>${String(index + 1).padStart(2, '0')}</b> ${escapeHtml(meta.label)}</p>
          <h2 class="pf-slide-title">${escapeHtml(title)}</h2>
          ${subtitle ? `<p class="pf-slide-sub">${escapeHtml(subtitle)}</p>` : ''}
        </div>
        <div class="pf-slide-count"><b>${count}</b><span>${escapeHtml(countLabel)}</span></div>
      </div>`;
  }

  /* ---------- render per slide ---------- */
  function heroSlide(data) {
    const photo = data.photo
      ? `<img class="pf-photo" src="${api.fileUrl(data.photo, true)}" alt="Foto ${escapeHtml(data.name)}" />`
      : `<div class="pf-photo-fallback">${escapeHtml((data.name || '?').charAt(0).toUpperCase())}</div>`;

    const tags = [
      data.nim ? `<span class="pf-tag"><b>NIM</b> ${escapeHtml(data.nim)}</span>` : '',
      data.study_program ? `<span class="pf-tag"><b>Jurusan</b> ${escapeHtml(data.study_program)}</span>` : '',
      data.faculty ? `<span class="pf-tag"><b>Fakultas</b> ${escapeHtml(data.faculty)}</span>` : '',
      data.generation ? `<span class="pf-tag"><b>Angkatan</b> ${escapeHtml(data.generation)}</span>` : '',
    ].filter(Boolean).join('');

    const role = [data.study_program, data.faculty].filter(Boolean).map(escapeHtml).join(' · ');
    const stats = data.stats || { achievements: 0, organizations: 0, trainings: 0 };
    const skillCount = (data.skills || []).length + (data.languages || []).length;

    const menu = [
      { index: 1, title: 'Prestasi', count: stats.achievements, unit: 'karya', icon: ICONS.trophy },
      { index: 2, title: 'Organisasi', count: stats.organizations, unit: 'peran', icon: ICONS.users },
      { index: 3, title: 'Pelatihan', count: stats.trainings, unit: 'kegiatan', icon: ICONS.book },
      { index: 4, title: 'Keahlian', count: skillCount, unit: 'bidang', icon: ICONS.spark },
      { index: 5, title: 'Kontak', count: contactTiles(data).length, unit: 'kanal', icon: ICONS.mail },
    ];

    return `
      <section class="pf-slide slide-${SLIDES[0].theme} is-active" id="slide-1" data-slide="0"
               role="group" aria-roledescription="slide" aria-label="Slide 1 dari 6: Profil mahasiswa">
        <div class="pf-slide-head">
          <p class="pf-eyebrow"><b>01</b> Portofolio mahasiswa</p>
          <div class="pf-slide-count"><b>${stats.achievements + stats.organizations + stats.trainings}</b><span>Karya</span></div>
        </div>

        <div class="pf-hero-grid">
          <div class="pf-hero-photo">${photo}</div>
          <div class="pf-hero-head">
            <h1 class="pf-hero-name">${escapeHtml(data.name)}</h1>
            ${role ? `<p class="pf-hero-role">${role}</p>` : ''}
          </div>
          <div class="pf-hero-details">
            ${tags ? `<div class="pf-hero-tags">${tags}</div>` : ''}
            ${data.motto ? `<blockquote class="pf-hero-motto">“${escapeHtml(data.motto)}”</blockquote>` : ''}
            ${data.bio ? `<p class="pf-hero-bio">${escapeHtml(data.bio)}</p>` : ''}
          </div>
        </div>

        <div class="pf-hero-main">
          <p class="pf-menu-label">Jelajahi portofolio — pilih slide</p>
          <div class="pf-menu">
            ${menu.map((item) => `
              <button class="pf-menu-card" type="button" data-go="${item.index}"
                      aria-label="Buka slide ${item.index + 1}: ${escapeHtml(item.title)}, ${item.count} ${escapeHtml(item.unit)}">
                <span class="pf-menu-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 17 17 7"/><path d="M9 7h8v8"/></svg></span>
                <span class="pf-menu-ico">${item.icon}</span>
                <b>${escapeHtml(item.title)}</b>
                <small>${item.count} ${escapeHtml(item.unit)}</small>
              </button>`).join('')}
          </div>
        </div>
        <p class="pf-print-note">${escapeHtml(location.href)} · dicetak ${escapeHtml(new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }))}</p>
      </section>`;
  }

  function achievementsSlide(data) {
    const items = data.achievements || [];
    return `
      <section class="pf-slide slide-${SLIDES[1].theme}" id="slide-2" data-slide="1" data-ghost="02"
               role="group" aria-roledescription="slide" aria-label="Slide 2 dari 6: Prestasi">
        ${slideHead(1, 'Prestasi & Penghargaan', 'Rekam jejak kompetisi, penelitian, dan pencapaian akademik yang sudah terverifikasi.', items.length, 'Prestasi')}
        <div class="pf-body">
          ${items.length ? `<div class="pf-card-list">${items.map((item) => {
            const year = item.year || (item.achievement_date || '').slice(0, 4);
            return `
            <article class="pf-item">
              <div class="pf-item-top">
                <span class="pf-badge">${escapeHtml(dash(year))}</span>
                <div style="min-width:0;flex:1">
                  <h3>${escapeHtml(item.title)}</h3>
                  <p class="pf-item-meta">${metaLine([item.category, item.competition_level, item.organizer, item.location])}</p>
                </div>
                ${item.rank ? `<span class="pf-rank">${escapeHtml(item.rank)}</span>` : ''}
              </div>
              ${item.description ? `<p class="pf-item-desc">${escapeHtml(item.description)}</p>` : ''}
            </article>`;
          }).join('')}</div>` : emptyState('Belum ada prestasi terverifikasi.')}
        </div>
      </section>`;
  }

  function organizationsSlide(data) {
    const items = data.organizations || [];
    return `
      <section class="pf-slide slide-${SLIDES[2].theme}" id="slide-3" data-slide="2" data-ghost="03"
               role="group" aria-roledescription="slide" aria-label="Slide 3 dari 6: Pengalaman organisasi">
        ${slideHead(2, 'Pengalaman Organisasi', 'Peran kepemimpinan dan kontribusi di dalam organisasi kemahasiswaan.', items.length, 'Peran')}
        <div class="pf-body">
          ${items.length ? `<div class="pf-card-list">${items.map((item) => {
            const startYear = (item.start_date || '').slice(0, 4);
            const period = item.start_date
              ? `${formatDate(item.start_date)} – ${item.end_date ? formatDate(item.end_date) : 'sekarang'}`
              : '';
            return `
            <article class="pf-item">
              <div class="pf-item-top">
                <span class="pf-badge">${escapeHtml(startYear || 'ORG')}</span>
                <div style="min-width:0;flex:1">
                  <h3>${escapeHtml(item.organization_name)}</h3>
                  <p class="pf-item-meta">${metaLine([item.position, period])}</p>
                </div>
              </div>
              ${item.description ? `<p class="pf-item-desc">${escapeHtml(item.description)}</p>` : ''}
            </article>`;
          }).join('')}</div>` : emptyState('Belum ada pengalaman organisasi terverifikasi.')}
        </div>
      </section>`;
  }

  function trainingsSlide(data) {
    const items = data.trainings || [];
    return `
      <section class="pf-slide slide-${SLIDES[3].theme}" id="slide-4" data-slide="3" data-ghost="04"
               role="group" aria-roledescription="slide" aria-label="Slide 4 dari 6: Pelatihan dan seminar">
        ${slideHead(3, 'Pelatihan & Seminar', 'Kegiatan pengembangan diri, sertifikasi, dan forum keilmuan yang diikuti.', items.length, 'Kegiatan')}
        <div class="pf-body">
          ${items.length ? `<div class="pf-card-list">${items.map((item) => `
            <article class="pf-item">
              <div class="pf-item-top">
                <span class="pf-badge">${escapeHtml(item.type || 'Kegiatan')}</span>
                <div style="min-width:0;flex:1">
                  <h3>${escapeHtml(item.title)}</h3>
                  <p class="pf-item-meta">${metaLine([item.organizer, item.event_date ? formatDate(item.event_date) : '', item.duration])}</p>
                </div>
              </div>
              ${item.description ? `<p class="pf-item-desc">${escapeHtml(item.description)}</p>` : ''}
            </article>`).join('')}</div>` : emptyState('Belum ada pelatihan terverifikasi.')}
        </div>
      </section>`;
  }

  function skillsSlide(data) {
    const skills = data.skills || [];
    const languages = data.languages || [];
    const total = skills.length + languages.length;
    return `
      <section class="pf-slide slide-${SLIDES[4].theme}" id="slide-5" data-slide="4" data-ghost="05"
               role="group" aria-roledescription="slide" aria-label="Slide 5 dari 6: Keahlian">
        ${slideHead(4, 'Keahlian & Bahasa', 'Bidang yang dikuasai serta bahasa yang digunakan untuk berkomunikasi.', total, 'Bidang')}
        <div class="pf-body">
          ${total ? `
            <div class="pf-skill-groups">
              ${skills.length ? `<div class="pf-skill-group">
                <h3>Keahlian</h3>
                <div class="pf-chips">${skills.map((skill) => `<span class="pf-chip">${escapeHtml(skill)}</span>`).join('')}</div>
              </div>` : ''}
              ${languages.length ? `<div class="pf-skill-group">
                <h3>Bahasa</h3>
                <div class="pf-chips pf-langs">${languages.map((lang) => `<span class="pf-chip">${escapeHtml(lang)}</span>`).join('')}</div>
              </div>` : ''}
            </div>` : emptyState('Belum ada data keahlian.')}
        </div>
      </section>`;
  }

  function contactTiles(data) {
    const tiles = [];
    if (data.phone) {
      tiles.push({
        name: 'Nomor Telepon',
        mark: 'TEL',
        color: '#0a7556',
        value: data.phone,
        href: `tel:${String(data.phone).replace(/[^\d+]/g, '')}`,
        external: false,
      });
    }
    const contacts = (data.contacts || []).filter((item) => item && item.value);
    const sorted = [...contacts].sort((a, b) => {
      const ai = PLATFORM_ORDER.indexOf(a.platform);
      const bi = PLATFORM_ORDER.indexOf(b.platform);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
    sorted.forEach((item) => {
      const meta = PLATFORMS[item.platform] || { name: item.platform, mark: '＋', color: '#64748b' };
      const name = item.platform === 'other' && item.label ? item.label : meta.name;
      tiles.push({
        name,
        mark: meta.mark,
        color: meta.color,
        value: prettyValue(item.value),
        href: item.url || item.value,
        external: true,
      });
    });
    return tiles;
  }

  function contactsSlide(data) {
    const tiles = contactTiles(data);
    return `
      <section class="pf-slide slide-${SLIDES[5].theme}" id="slide-6" data-slide="5" data-ghost="06"
               role="group" aria-roledescription="slide" aria-label="Slide 6 dari 6: Kontak">
        ${slideHead(5, 'Mari Terhubung', '', tiles.length, 'Kanal')}
        <div class="pf-body">
          ${tiles.length ? `
            <div class="pf-contact-grid">
              ${tiles.map((tile) => `
                <a class="pf-contact" href="${escapeHtml(tile.href)}"
                   ${tile.external ? 'target="_blank" rel="noopener noreferrer"' : ''}>
                  <span class="pf-contact-mark" style="--mark:${tile.color}" aria-hidden="true">${escapeHtml(tile.mark)}</span>
                  <span class="pf-contact-body">
                    <span>${escapeHtml(tile.name)}</span>
                    <b>${escapeHtml(tile.value)}</b>
                  </span>
                  <span class="pf-contact-go" aria-hidden="true">${ICONS.arrow}</span>
                </a>`).join('')}
            </div>
            <p class="pf-contact-note">Data kontak ditampilkan atas izin pemilik portofolio.</p>` : emptyState('Belum ada kanal kontak yang dibagikan.')}
        </div>
      </section>`;
  }

  /* ---------- deck ---------- */
  function renderDeck(data) {
    const slides = [
      heroSlide(data), achievementsSlide(data), organizationsSlide(data),
      trainingsSlide(data), skillsSlide(data), contactsSlide(data),
    ];
    host.innerHTML = `
      <div class="pf-stage" id="pf-stage">${slides.join('')}</div>
      <nav class="pf-nav" aria-label="Navigasi slide portofolio">
        <button class="pf-nav-btn" type="button" data-nav="prev" aria-label="Slide sebelumnya">${ICONS.left}</button>
        <div class="pf-dots" id="pf-dots" role="tablist" aria-label="Pilih slide">
          ${SLIDES.map((slide, index) => `
            <button class="pf-dot${index === 0 ? ' is-active' : ''}" type="button" role="tab"
                    data-go="${index}" aria-selected="${index === 0}"
                    aria-label="Slide ${index + 1}: ${escapeHtml(slide.label)}"></button>`).join('')}
        </div>
        <span class="pf-nav-label" id="pf-nav-label">01 / 06</span>
        <button class="pf-nav-btn" type="button" data-nav="next" aria-label="Slide berikutnya">${ICONS.right}</button>
      </nav>
      <p class="pf-nav-hint">Gunakan tombol panah, geser, atau klik menu untuk berpindah slide.</p>
      <p class="pf-sr" id="pf-announcer" aria-live="polite"></p>
      <footer class="pf-footer">
        <span>Portofolio ini hanya menampilkan data yang telah diverifikasi admin Archievo.</span>
        <a href="index.html">Dibuat dengan Archievo</a>
      </footer>`;
  }

  function attachPhotoFallback(name) {
    const initial = (name || '?').charAt(0).toUpperCase();
    host.querySelectorAll('img.pf-photo').forEach((img) => {
      img.addEventListener('error', () => {
        const fallback = document.createElement('div');
        fallback.className = 'pf-photo-fallback';
        fallback.textContent = initial;
        img.replaceWith(fallback);
      }, { once: true });
    });
  }

  function initDeck() {
    const stage = document.getElementById('pf-stage');
    const slides = [...stage.querySelectorAll('.pf-slide')];
    const dots = [...document.querySelectorAll('.pf-dot')];
    const label = document.getElementById('pf-nav-label');
    const announcer = document.getElementById('pf-announcer');
    const prevBtn = document.querySelector('[data-nav="prev"]');
    const nextBtn = document.querySelector('[data-nav="next"]');
    const total = slides.length;
    let current = 0;

    const readHash = () => {
      const key = location.hash.replace('#', '').toLowerCase();
      const found = SLIDES.findIndex((slide) => slide.id === key);
      return found === -1 ? 0 : found;
    };

    function go(index, options = {}) {
      const next = Math.min(Math.max(index, 0), total - 1);
      const changed = next !== current;
      current = next;
      slides.forEach((slide, i) => {
        const active = i === next;
        slide.classList.toggle('is-active', active);
        if (active) slide.removeAttribute('aria-hidden');
        else slide.setAttribute('aria-hidden', 'true');
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === next);
        dot.setAttribute('aria-selected', String(i === next));
      });
      label.textContent = `${String(next + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      prevBtn.disabled = next === 0;
      nextBtn.disabled = next === total - 1;
      announcer.textContent = `Slide ${next + 1} dari ${total}: ${SLIDES[next].label}`;
      const activeSlide = slides[next];
      activeSlide.scrollTop = 0;
      activeSlide.querySelector('.pf-body')?.scrollTo({ top: 0 });
      if (options.updateHash !== false) {
        history.replaceState(null, '', `#${SLIDES[next].id}`);
      }
      if (changed && options.focus) {
        activeSlide.setAttribute('tabindex', '-1');
        activeSlide.focus({ preventScroll: true });
      }
    }

    // Klik menu slide 1, tombol titik, dan tombol panah.
    host.addEventListener('click', (event) => {
      const goButton = event.target.closest('[data-go]');
      if (goButton) {
        go(Number(goButton.dataset.go), { focus: true });
        return;
      }
      const navButton = event.target.closest('[data-nav]');
      if (!navButton) return;
      go(current + (navButton.dataset.nav === 'next' ? 1 : -1), { focus: true });
    });

    // Keyboard: panah, Home/End, angka 1-6.
    document.addEventListener('keydown', (event) => {
      const tag = (event.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); go(current + 1, { focus: true }); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); go(current - 1, { focus: true }); }
      else if (event.key === 'Home') { event.preventDefault(); go(0, { focus: true }); }
      else if (event.key === 'End') { event.preventDefault(); go(total - 1, { focus: true }); }
      else if (/^[1-6]$/.test(event.key)) { event.preventDefault(); go(Number(event.key) - 1, { focus: true }); }
    });

    // Geser (swipe) di layar sentuh.
    let startX = 0;
    let startY = 0;
    let tracking = false;
    stage.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') return;
      tracking = true;
      startX = event.clientX;
      startY = event.clientY;
    });
    stage.addEventListener('pointerup', (event) => {
      if (!tracking) return;
      tracking = false;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      go(current + (dx < 0 ? 1 : -1), { focus: true });
    });
    stage.addEventListener('pointercancel', () => { tracking = false; });

    window.addEventListener('hashchange', () => go(readHash(), { updateHash: false }));

    document.getElementById('pdf-btn')?.addEventListener('click', () => {
      window.Archievo.toast('Pilih “Simpan sebagai PDF” pada dialog cetak.', 'info');
      setTimeout(() => window.print(), 220);
    });

    go(readHash(), { updateHash: false });
  }

  /* ---------- data ---------- */
  async function load() {
    const params = new URLSearchParams(location.search);
    const raw = params.get('u');
    if (!raw) {
      host.innerHTML = `<div class="pf-empty">${ICONS.empty}<span>Portofolio tidak ditemukan. Buka melalui tautan yang dibagikan.</span></div>`;
      return;
    }
    const identifier = decodeURIComponent(raw);

    let data;
    try {
      data = await api.get(`/api/portfolio/${encodeURIComponent(identifier)}`, { auth: false });
    } catch (error) {
      host.innerHTML = `<div class="pf-empty">${ICONS.empty}<span>${escapeHtml(error.message)}</span></div>`;
      return;
    }

    document.title = `${data.name} — Portofolio Archievo`;
    renderDeck(data);
    attachPhotoFallback(data.name);
    initDeck();
    toolbar.hidden = false;

    document.getElementById('share-btn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        window.Archievo.toast('Tautan portofolio disalin.', 'success');
      } catch {
        window.Archievo.toast('Salin manual dari address bar.', 'error');
      }
    });
  }

  load();
})();
