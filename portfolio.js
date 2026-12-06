/* Halaman portofolio publik: portfolio.html?u=slug-atau-nim */
(function () {
  'use strict';
  const { api, escapeHtml, formatDate } = window.Archievo;
  const host = document.getElementById('portfolio');

  function listOrEmpty(items, render, emptyText) {
    return items && items.length ? items.map(render).join('') : `<p class="pf-empty">${emptyText}</p>`;
  }

  async function load() {
    const params = new URLSearchParams(location.search);
    let identifier = params.get('u');
    if (!identifier) {
      host.innerHTML = '<div class="pf-empty">Portofolio tidak ditemukan. Buka melalui tautan yang dibagikan.</div>';
      return;
    }
    identifier = decodeURIComponent(identifier);

    let data;
    try {
      data = await api.get(`/api/portfolio/${encodeURIComponent(identifier)}`, { auth: false });
    } catch (error) {
      host.innerHTML = `<div class="pf-empty">${escapeHtml(error.message)}</div>`;
      return;
    }

    document.title = `${data.name} — Portofolio Archievo`;
    const photo = data.photo
      ? `<img class="pf-photo" src="${api.fileUrl(data.photo)}" alt="Foto ${escapeHtml(data.name)}" />`
      : `<div class="pf-photo pf-photo-fallback">${escapeHtml((data.name || '?').charAt(0))}</div>`;

    const links = Object.entries(data.links || {})
      .filter(([, url]) => url)
      .map(([key, url]) => `<a class="pf-link" href="${escapeHtml(url)}" target="_blank" rel="noopener">${key}</a>`)
      .join('');

    host.innerHTML = `
      <header class="pf-header">
        ${photo}
        <div class="pf-identity">
          <p class="pf-overline">PORTOFOLIO MAHASISWA</p>
          <h1>${escapeHtml(data.name)}</h1>
          <p class="pf-sub">${escapeHtml(data.study_program || '—')} · ${escapeHtml(data.faculty || 'Fakultas Sains dan Teknologi')}${data.generation ? ` · Angkatan ${data.generation}` : ''}</p>
          ${data.bio ? `<p class="pf-bio">${escapeHtml(data.bio)}</p>` : ''}
          <div class="pf-actions">
            <button class="pf-btn" id="share-btn" type="button">Bagikan</button>
            <button class="pf-btn ghost" onclick="window.print()" type="button">Unduh PDF</button>
          </div>
          ${links ? `<div class="pf-links">${links}</div>` : ''}
        </div>
      </header>

      <section class="pf-stats">
        <div><b>${data.stats.achievements}</b><span>Prestasi</span></div>
        <div><b>${data.stats.organizations}</b><span>Organisasi</span></div>
        <div><b>${data.stats.trainings}</b><span>Pelatihan</span></div>
      </section>

      ${data.motto ? `<section class="pf-section"><blockquote class="pf-motto">“${escapeHtml(data.motto)}”</blockquote></section>` : ''}

      <section class="pf-section">
        <h2>Prestasi</h2>
        <div class="pf-timeline">
          ${listOrEmpty(data.achievements, (item) => `
            <article class="pf-timeline-item">
              <div class="pf-dot"></div>
              <div>
                <span class="pf-year">${escapeHtml(item.year || (item.achievement_date || '').slice(0, 4) || '—')}</span>
                <h3>${escapeHtml(item.title)}</h3>
                <p class="pf-meta">${[item.category, item.competition_level, item.organizer, item.rank].filter(Boolean).map(escapeHtml).join(' · ')}</p>
                ${item.description ? `<p class="pf-desc">${escapeHtml(item.description)}</p>` : ''}
              </div>
            </article>`, 'Belum ada prestasi terverifikasi.')}
        </div>
      </section>

      <section class="pf-section">
        <h2>Pengalaman Organisasi</h2>
        ${listOrEmpty(data.organizations, (item) => `
          <article class="pf-card">
            <h3>${escapeHtml(item.organization_name)}</h3>
            <p class="pf-meta">${escapeHtml(item.position || '—')}${item.start_date ? ` · ${formatDate(item.start_date)} – ${formatDate(item.end_date)}` : ''}</p>
            ${item.description ? `<p class="pf-desc">${escapeHtml(item.description)}</p>` : ''}
          </article>`, 'Belum ada pengalaman organisasi terverifikasi.')}
      </section>

      <section class="pf-section">
        <h2>Pelatihan & Seminar</h2>
        ${listOrEmpty(data.trainings, (item) => `
          <article class="pf-card">
            <h3>${escapeHtml(item.title)}</h3>
            <p class="pf-meta">${[item.type, item.organizer, formatDate(item.event_date), item.duration].filter(Boolean).map(escapeHtml).join(' · ')}</p>
            ${item.description ? `<p class="pf-desc">${escapeHtml(item.description)}</p>` : ''}
          </article>`, 'Belum ada pelatihan terverifikasi.')}
      </section>

      ${(data.skills || []).length || (data.languages || []).length ? `
        <section class="pf-section">
          <h2>Keahlian</h2>
          <div class="pf-chips">
            ${(data.skills || []).map((skill) => `<span class="pf-chip">${escapeHtml(skill)}</span>`).join('')}
            ${(data.languages || []).map((lang) => `<span class="pf-chip muted">${escapeHtml(lang)}</span>`).join('')}
          </div>
        </section>` : ''}

      <footer class="pf-footer">
        <span>Portofolio ini hanya menampilkan data yang telah diverifikasi admin Archievo.</span>
        <a href="index.html">Dibuat dengan Archievo</a>
      </footer>`;

    document.getElementById('share-btn').addEventListener('click', async () => {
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
