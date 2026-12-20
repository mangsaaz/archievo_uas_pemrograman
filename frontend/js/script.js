const nav = document.querySelector('.site-header');
document.querySelector('.mobile-menu')?.addEventListener('click', (event) => {
  const open = nav.classList.toggle('mobile-open');
  event.currentTarget.setAttribute('aria-expanded', String(open));
});

const tabs = document.querySelectorAll('.tab');
const panel = document.getElementById('info-panel');
const panelContent = document.getElementById('panel-content');
const panelData = {
  id: {
    fitur: { title: 'Semua pencapaian,<br><em>tersusun lebih rapi.</em>', text: 'Mulai dari prestasi lomba, kegiatan organisasi, sampai sertifikat pelatihan—semuanya bisa kamu simpan di satu tempat dan dibuka kembali kapan saja.', items: ['Portofolio pribadi yang mudah dibagikan', 'Bukti pencapaian tersimpan lebih teratur', 'Riwayat verifikasi yang jelas'] },
    'cara-kerja': { title: 'Sederhana untuk dimulai,<br><em>berguna untuk langkah berikutnya.</em>', text: 'Lengkapi profil, masukkan pengalamanmu, lalu unggah dokumen pendukung. Setelah ditinjau admin, pencapaianmu siap ditampilkan di portofolio.', items: ['Isi profil dan tambahkan pengalaman', 'Unggah sertifikat atau dokumen pendukung', 'Bagikan portofolio setelah terverifikasi'] },
    tentang: { title: 'Mengenal<br><em>Archievo.</em>', text: 'Archievo hadir untuk membantu mahasiswa Fakultas Sains dan Teknologi menjaga rekam jejaknya tetap rapi—bukan hanya untuk hari ini, tetapi juga untuk kesempatan yang akan datang.', items: ['Dibuat dengan kebutuhan mahasiswa', 'Mendukung proses verifikasi fakultas', 'Menjadi bekal untuk beasiswa dan karier'] }
  },
  en: {
    fitur: { title: 'Every achievement,<br><em>beautifully organized.</em>', text: 'From competition wins and student organizations to training certificates—keep everything in one place and find it whenever you need it.', items: ['A personal portfolio you can share', 'Achievement records in one place', 'A clear verification history'] },
    'cara-kerja': { title: 'Easy to start,<br><em>ready for what comes next.</em>', text: 'Complete your profile, add your experiences, then upload supporting documents. Once reviewed by an admin, your achievements are ready to appear in your portfolio.', items: ['Complete your profile and add experiences', 'Upload certificates or supporting documents', 'Share your verified portfolio'] },
    tentang: { title: 'Meet<br><em>Archievo.</em>', text: 'Archievo helps students of the Faculty of Science and Technology keep their academic journey organized—not just for today, but for the opportunities ahead.', items: ['Built around students’ needs', 'Supports faculty verification', 'A foundation for scholarships and careers'] }
  }
};
let language = localStorage.getItem('archievo-language') === 'en' ? 'en' : 'id';
const card = document.querySelector('.auth-card');
let movingTimer;
function moveCard(action) {
  const before = card.getBoundingClientRect();
  action();
  const after = card.getBoundingClientRect();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || before.width !== after.width) return;
  card.classList.remove('is-moving');
  card.style.transform = `translate(${before.left - after.left}px, ${before.top - after.top}px)`;
  void card.offsetWidth;
  card.classList.add('is-moving');
  card.style.transform = '';
  clearTimeout(movingTimer);
  movingTimer = setTimeout(() => card.classList.remove('is-moving'), 500);
}
function renderPanel(key) {
  const data = panelData[language][key];
  panelContent.innerHTML = `<h2>${data.title}</h2><p>${data.text}</p><ul>${data.items.map(item => `<li><span aria-hidden="true"><svg class="ico"><use href="#i-check"/></svg></span>${item}</li>`).join('')}</ul>`;
}
function showPanel(key) {
  if (isAuxOpen()) closeAux();
  if (document.body.classList.contains('panel-open') && panel.dataset.active === key) {
    closePanel();
    return;
  }
  const changingPanel = document.body.classList.contains('panel-open');
  panel.classList.remove('visible');
  panel.dataset.active = key;
  if (changingPanel) {
    panel.classList.remove('content-changing');
    void panel.offsetWidth;
    panel.classList.add('content-changing');
  }
  renderPanel(key);
  document.querySelectorAll('[data-panel]').forEach(link => {
    link.classList.toggle('active', link.dataset.panel === key);
    if (link.dataset.panel === key) link.setAttribute('aria-expanded', 'true');
    else link.removeAttribute('aria-expanded');
  });
  moveCard(() => document.body.classList.add('panel-open'));
  requestAnimationFrame(() => panel.classList.add('visible'));
  nav.classList.remove('mobile-open');
  document.querySelector('.mobile-menu')?.setAttribute('aria-expanded', 'false');
}
function closePanel() {
  panel.classList.remove('visible');
  panel.classList.remove('content-changing');
  panel.removeAttribute('data-active');
  document.querySelectorAll('[data-panel]').forEach(link => {
    link.classList.remove('active');
    link.removeAttribute('aria-expanded');
  });
  moveCard(() => document.body.classList.remove('panel-open'));
}
document.querySelectorAll('[data-panel]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); showPanel(link.dataset.panel); }));
document.querySelector('.panel-close')?.addEventListener('click', closePanel);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (document.body.classList.contains('panel-open')) closePanel();
    else if (isAuxOpen()) closeAux();
  }
});

/* ---------- auxiliary panels (privacy policy, help) ---------- */
/* One engine drives every sheet so the animation stays identical:
   the auth form slides left, the copy rises from below. */
const auxData = {
  privacy: {
    id: {
      kind: 'policy',
      title: 'Kebijakan <em>Privasi.</em>',
      updated: 'Terakhir diperbarui · Desember 2024',
      sections: [
        { heading: 'Data yang kami kumpulkan', text: 'Archievo hanya menyimpan data yang kamu berikan sendiri saat mendaftar dan mengisi portofolio.', items: ['Identitas akademik: nama lengkap, NIM, email kampus, dan peran akun (mahasiswa/admin).', 'Data pencapaian: judul prestasi, penyelenggara, tanggal, deskripsi, serta dokumen atau sertifikat pendukung.', 'Data teknis terbatas: waktu masuk dan aktivitas verifikasi untuk keperluan keamanan akun.'] },
        { heading: 'Cara data digunakan', text: 'Data dipakai untuk menjalankan layanan Archievo, bukan untuk iklan atau dijual kepada pihak ketiga.', items: ['Menampilkan portofolio akademikmu setelah diverifikasi.', 'Memungkinkan admin fakultas meninjau dan memverifikasi bukti pencapaian.', 'Menjaga keamanan akun dan menindak penyalahgunaan.'] },
        { heading: 'Berbagi data', text: 'Dokumen pendukung hanya dapat dilihat oleh admin fakultas yang berwenang. Portofolio yang kamu publikasikan dapat diakses lewat tautan yang kamu bagikan sendiri.' },
        { heading: 'Penyimpanan & keamanan', text: 'Kata sandi disimpan dalam bentuk hash, akses admin dibatasi berdasarkan peran, dan sesi login diamankan dengan token. Kami menyimpan data selama akunmu aktif atau sampai kamu meminta penghapusan.' },
        { heading: 'Hak kamu', text: 'Kamu berhak mengetahui, memperbaiki, dan menghapus data yang tersimpan pada akunmu.', items: ['Perbarui profil dan pengalaman langsung dari halaman mahasiswa.', 'Minta penghapusan akun melalui admin fakultas.', 'Cabut akses dengan keluar dari akun di perangkat bersama.'] },
        { heading: 'Perubahan kebijakan', text: 'Bila ada perubahan penting, kami akan menandai pembaruan pada halaman ini beserta tanggal berlakunya.' }
      ],
      foot: 'Ada pertanyaan tentang data kamu? <a href="#contact">Hubungi tim Archievo</a> melalui kanal Bantuan.'
    },
    en: {
      kind: 'policy',
      title: 'Privacy <em>Policy.</em>',
      updated: 'Last updated · December 2024',
      sections: [
        { heading: 'Data we collect', text: 'Archievo only stores what you provide yourself when registering and filling in your portfolio.', items: ['Academic identity: full name, student ID, campus email, and account role (student/admin).', 'Achievement data: title, organizer, date, description, and supporting documents or certificates.', 'Limited technical data: sign-in times and verification activity for account security.'] },
        { heading: 'How data is used', text: 'Your data runs the Archievo service. It is never sold or used for advertising.', items: ['Showing your academic portfolio once verified.', 'Allowing faculty admins to review and verify achievement evidence.', 'Protecting account security and acting on misuse.'] },
        { heading: 'Sharing data', text: 'Supporting documents are only visible to authorized faculty admins. Portfolios you publish are reachable through links you share yourself.' },
        { heading: 'Storage & security', text: 'Passwords are stored hashed, admin access is limited by role, and sessions are protected with tokens. We keep data while your account is active or until you request deletion.' },
        { heading: 'Your rights', text: 'You may review, correct, and delete the data stored in your account.', items: ['Edit your profile and experiences from the student page.', 'Request account deletion through your faculty admin.', 'Revoke access by signing out on shared devices.'] },
        { heading: 'Policy changes', text: 'If anything material changes, we will flag the update on this page along with its effective date.' }
      ],
      foot: 'Questions about your data? <a href="#contact">Reach the Archievo team</a> through Help.'
    }
  },
  help: {
    id: {
      kind: 'support',
      title: 'Pusat <em>Bantuan.</em>',
      updated: 'Jawaban cepat untuk pertanyaan tersering',
      intro: 'Sebagian besar kendala bisa diselesaikan sendiri. Mulai dari pertanyaan di bawah, atau hubungi admin fakultas bila masih buntu.',
      faqs: [
        { q: 'Bagaimana cara mendaftar akun?', a: 'Pilih tab Daftar pada formulir, isi nama lengkap, NIM, dan email kampus, lalu buat password minimal 8 karakter. Setelah akun terbuat kamu langsung diarahkan ke dashboard mahasiswa.' },
        { q: 'Mengapa akun Admin tidak bisa didaftarkan?', a: 'Akun admin tidak dibuat lewat halaman pendaftaran. Akun admin disiapkan oleh pengelola sistem fakultas melalui seeder backend, sesuai ketentuan keamanan.' },
        { q: 'Lupa password, apa yang harus dilakukan?', a: 'Masukkan email terdaftar pada formulir Masuk, klik "Lupa password?", lalu ikuti instruksi yang dikirim. Jika email tidak masuk, hubungi admin fakultas untuk reset manual.' },
        { q: 'Berapa lama pencapaian saya diverifikasi?', a: 'Setelah kamu mengunggah dokumen pendukung, pengajuan masuk ke antrean admin fakultas. Pantau statusnya di halaman Pengalaman pada dashboard mahasiswa.' },
        { q: 'Kenapa sertifikat saya ditolak?', a: 'Biasanya karena file tidak terbaca, dokumen tidak sesuai dengan prestasi yang diklaim, atau informasi tanggal dan penyelenggara belum lengkap. Kamu bisa memperbaiki lalu mengajukan ulang.' },
        { q: 'Bagaimana cara membagikan portofolio?', a: 'Buka halaman Portofolio, aktifkan publikasi, lalu bagikan tautan yang muncul. Hanya pencapaian yang sudah terverifikasi yang akan tampil.' }
      ],
      contactTitle: 'Masih butuh bantuan?',
      contacts: [
        { label: 'Email fakultas', body: '<a href="mailto:fst@uinjkt.ac.id">fst@uinjkt.ac.id</a> · Senin–Jumat, 08.00–16.00 WIB' },
        { label: 'Admin Archievo', body: 'Sertakan NIM dan tangkapan layar kendala agar penanganan lebih cepat.' },
        { label: 'Kebijakan data', body: 'Baca <a href="#privacy">Kebijakan Privasi</a> untuk tahu bagaimana data kamu disimpan.' }
      ]
    },
    en: {
      kind: 'support',
      title: 'Help <em>Center.</em>',
      updated: 'Quick answers to common questions',
      intro: 'Most issues you can solve on your own. Start with the questions below, or reach the faculty admin if you are still stuck.',
      faqs: [
        { q: 'How do I create an account?', a: 'Open the Sign up tab, fill in your full name, student ID, and campus email, then set a password of at least 8 characters. You are taken straight to the student dashboard afterwards.' },
        { q: 'Why can I not register an admin account?', a: 'Admin accounts are not created from the signup page. They are provisioned by the faculty system managers through the backend seeder, for security reasons.' },
        { q: 'I forgot my password — what now?', a: 'Enter your registered email on the Sign in form, click "Forgot password?", and follow the instructions. If no email arrives, contact the faculty admin for a manual reset.' },
        { q: 'How long does verification take?', a: 'After you upload supporting documents, the request joins the faculty admin queue. Track the status on the Experiences page of your student dashboard.' },
        { q: 'Why was my certificate rejected?', a: 'Usually because the file is unreadable, the document does not match the claimed achievement, or the date and organizer details are incomplete. Fix it and submit again.' },
        { q: 'How do I share my portfolio?', a: 'Open the Portfolio page, enable publishing, then share the link it gives you. Only verified achievements appear there.' }
      ],
      contactTitle: 'Still need help?',
      contacts: [
        { label: 'Faculty email', body: '<a href="mailto:fst@uinjkt.ac.id">fst@uinjkt.ac.id</a> · Mon–Fri, 08.00–16.00 WIB' },
        { label: 'Archievo admin', body: 'Include your student ID and a screenshot of the issue so it can be handled faster.' },
        { label: 'Data policy', body: 'Read the <a href="#privacy">Privacy Policy</a> to see how your data is stored.' }
      ]
    }
  }
};

const auxPanels = new Map();
document.querySelectorAll('.aux-panel').forEach(node => {
  auxPanels.set(node.dataset.aux, {
    node,
    body: node.querySelector('.aux-body'),
    link: document.querySelector('a[data-aux="' + node.dataset.aux + '"]'),
  });
});
const auxCloseTimers = new Map();

function currentAux() {
  let found = null;
  auxPanels.forEach((entry, key) => {
    if (document.body.classList.contains('aux-' + key + '-open')) found = key;
  });
  return found;
}
function isAuxOpen() { return Boolean(currentAux()); }

function renderAuxSection(section, index) {
  const items = section.items ? '<ul>' + section.items.map(item => '<li>' + item + '</li>').join('') + '</ul>' : '';
  return '<section class="aux-section" style="--i:' + index + '"><h3><span aria-hidden="true">' + (index + 1) + '</span>' + section.heading + '</h3><p>' + section.text + '</p>' + items + '</section>';
}

function renderAuxFaq(item, index) {
  return '<details class="aux-section" style="--i:' + index + '"><summary>' + item.q + '</summary><p>' + item.a + '</p></details>';
}

function renderAux(key) {
  const entry = auxPanels.get(key);
  if (!entry) return;
  const data = auxData[key][language];
  const meta = '<h2 id="' + key + '-title">' + data.title + '</h2><p class="aux-updated">' + data.updated + '</p>';
  if (data.kind === 'support') {
    const contact = '<section class="aux-section" style="--i:' + data.faqs.length + '"><h3><span aria-hidden="true">?</span>' + data.contactTitle + '</h3><ul class="aux-contact">' +
      data.contacts.map(item => '<li><b>' + item.label + '</b>' + item.body + '</li>').join('') +
      '</ul></section>';
    entry.body.innerHTML = meta + '<p class="aux-intro">' + data.intro + '</p>' + data.faqs.map(renderAuxFaq).join('') + contact;
  } else {
    entry.body.innerHTML = meta + data.sections.map(renderAuxSection).join('') + '<p class="aux-foot">' + data.foot + '</p>';
  }
}

function openAux(key) {
  const entry = auxPanels.get(key);
  if (!entry || currentAux() === key) return;
  if (document.body.classList.contains('panel-open')) closePanel();
  closeAux({ instant: true });
  clearTimeout(auxCloseTimers.get(key));
  entry.node.hidden = false;
  renderAux(key);
  entry.body.scrollTop = 0;
  document.querySelectorAll('a[data-aux]').forEach(link => link.setAttribute('aria-expanded', String(link.dataset.aux === key)));
  document.querySelectorAll('[data-panel]').forEach(link => { link.classList.remove('active'); link.removeAttribute('aria-expanded'); });
  moveCard(() => document.body.classList.add('aux-' + key + '-open'));
  nav.classList.remove('mobile-open');
  document.querySelector('.mobile-menu')?.setAttribute('aria-expanded', 'false');
  entry.body.focus({ preventScroll: true });
}

function closeAux(options) {
  const key = currentAux();
  if (!key) return;
  const entry = auxPanels.get(key);
  entry?.link?.setAttribute('aria-expanded', 'false');
  entry?.link?.blur();
  const hide = () => { if (currentAux() !== key && entry) entry.node.hidden = true; };
  if (options && options.instant) {
    document.body.classList.remove('aux-' + key + '-open');
    hide();
    return;
  }
  moveCard(() => document.body.classList.remove('aux-' + key + '-open'));
  clearTimeout(auxCloseTimers.get(key));
  auxCloseTimers.set(key, setTimeout(hide, 650));
}

document.querySelectorAll('a[data-aux]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  const key = link.dataset.aux;
  if (currentAux() === key) closeAux();
  else openAux(key);
}));
auxPanels.forEach(entry => {
  entry.node.querySelector('.aux-close')?.addEventListener('click', () => closeAux());
});

const copy = {
  id: {
    nav: ['Fitur', 'Cara Kerja', 'Tentang'], hero: 'Catat pencapaian.<br><em>Bangun masa depan.</em>', intro: 'Satu ruang terpercaya bagi mahasiswa Fakultas Sains dan Teknologi untuk menyimpan, memverifikasi, dan membagikan perjalanan akademiknya.', introLine: 'Setiap langkah punya cerita.', heading: 'Mulai perjalananmu.', subheading: 'Masuk atau buat akun untuk mengelola portofolio akademikmu.', tabs: ['Masuk', 'Daftar'], roleSignin: 'Masuk sebagai', roleSignup: 'Daftar sebagai', student: 'Mahasiswa', name: 'Nama lengkap', namePlaceholder: 'Masukkan nama lengkap', email: 'Email', emailPlaceholder: 'nama@email.com', nimPlaceholder: 'Masukkan NIM', password: 'Password', passwordPlaceholder: 'Masukkan password', forgot: 'Lupa password?', terms: 'Saya menyetujui <a href="#terms">syarat dan ketentuan</a> Archievo.', submitSignin: 'Masuk ke Archievo', submitSignup: 'Buat akun Archievo', noAccount: 'Belum memiliki akun?', signupNow: 'Daftar sekarang', hasAccount: 'Sudah memiliki akun?', signinNow: 'Masuk sekarang', secure: 'Data kamu aman dan terlindungi', privacy: 'Kebijakan Privasi', help: 'Bantuan', close: 'Tutup panel informasi', menu: 'Buka navigasi', show: 'Tampilkan password', hide: 'Sembunyikan password', forgotError: 'Link reset password belum dapat dikirim. Coba lagi atau hubungi admin fakultas.', clientError: 'Klien API belum termuat. Periksa koneksi ke file api-client.js.', nameError: 'Nama lengkap minimal 2 karakter.', nimError: 'NIM minimal 5 karakter.', passwordError: 'Password minimal 8 karakter.', termsError: 'Centang persetujuan syarat dan ketentuan terlebih dahulu.', loadingSignin: 'Memeriksa...', loadingSignup: 'Membuat akun...', successSignin: 'Berhasil masuk ✓', successSignup: 'Akun dibuat ✓'
  },
  en: {
    nav: ['Features', 'How It Works', 'About'], hero: 'Record your achievements.<br><em>Build your future.</em>', intro: 'A trusted space for Faculty of Science and Technology students to save, verify, and share their academic journey.', introLine: 'Every step has a story.', heading: 'Start your journey.', subheading: 'Sign in or create an account to manage your academic portfolio.', tabs: ['Sign in', 'Sign up'], roleSignin: 'Sign in as', roleSignup: 'Sign up as', student: 'Student', name: 'Full name', namePlaceholder: 'Enter your full name', email: 'Email', emailPlaceholder: 'name@email.com', nimPlaceholder: 'Enter your student ID', password: 'Password', passwordPlaceholder: 'Enter your password', forgot: 'Forgot password?', terms: 'I agree to Archievo’s <a href="#terms">terms and conditions</a>.', submitSignin: 'Sign in to Archievo', submitSignup: 'Create an Archievo account', noAccount: 'New to Archievo?', signupNow: 'Sign up now', hasAccount: 'Already have an account?', signinNow: 'Sign in now', secure: 'Your data is safe and protected', privacy: 'Privacy Policy', help: 'Help', close: 'Close information panel', menu: 'Open navigation', show: 'Show password', hide: 'Hide password', forgotError: 'The password reset link could not be sent. Try again or contact the faculty admin.', clientError: 'API client did not load. Check the connection to api-client.js.', nameError: 'Full name must be at least 2 characters.', nimError: 'Student ID must be at least 5 characters.', passwordError: 'Password must be at least 8 characters.', termsError: 'Please agree to the terms and conditions first.', loadingSignin: 'Checking...', loadingSignup: 'Creating account...', successSignin: 'Signed in ✓', successSignup: 'Account created ✓'
  }
};

const heroTitle = document.querySelector('.page-intro h1');
const heroIntro = document.querySelector('.page-intro');
let heroTypingPlayed = false;
let heroTypingTimer;
let heroIntroTimer;

/* Paragraf lalu tagline muncul bergantian setelah judul selesai diketik. */
function playHeroIntroSequence() {
  if (!heroIntro) return;
  requestAnimationFrame(() => {
    heroIntro.classList.add('is-text-in');
    heroIntroTimer = setTimeout(() => heroIntro.classList.add('is-line-in'), 640);
  });
}

function resetHeroIntro(hideUntilTyped) {
  clearTimeout(heroIntroTimer);
  if (!heroIntro) return;
  heroIntro.classList.remove('is-text-in', 'is-line-in');
  heroIntro.classList.toggle('is-sequencing', hideUntilTyped);
}

/* Pecah judul hero (formatnya hanya teks + <br> + <em>) menjadi span per
   karakter agar bisa dianimasikan mengetik tanpa menggeser tata letak. */
function buildHeroChars(markup) {
  const steps = [];
  const lines = markup.split(/<br\s*\/?>/i);
  heroTitle.textContent = '';
  let afterPause = 0;
  lines.forEach((line, lineIndex) => {
    if (lineIndex) heroTitle.appendChild(document.createElement('br'));
    const emMatch = line.match(/^<em>([\s\S]*)<\/em>$/i);
    const parent = emMatch ? document.createElement('em') : heroTitle;
    if (emMatch) heroTitle.appendChild(parent);
    const text = emMatch ? emMatch[1] : line;
    let skipWait = lineIndex > 0;
    [...text].forEach((character) => {
      if (/\s/.test(character)) {
        parent.appendChild(document.createTextNode(character));
        steps.push({ el: null, wait: 38 });
        return;
      }
      const span = document.createElement('span');
      span.className = 'type-char';
      span.textContent = character;
      parent.appendChild(span);
      const wait = skipWait ? 280 : afterPause || 38;
      skipWait = false;
      afterPause = /[.!?,]/.test(character) ? 260 : 0;
      steps.push({ el: span, wait });
    });
  });
  return steps;
}

function setHeroTitle(markup, animate) {
  if (!heroTitle) return;
  clearTimeout(heroTypingTimer);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const steps = buildHeroChars(markup);
  heroTitle.classList.remove('is-typing');
  heroTitle.querySelectorAll('.type-char.is-visible, .type-char.is-current')
    .forEach((el) => el.classList.remove('is-visible', 'is-current'));
  if (!animate || reduce) {
    resetHeroIntro(false);
    return;
  }

  resetHeroIntro(true);
  heroTitle.classList.add('is-typing');
  let index = 0;
  let previous = null;
  const play = () => {
    if (index >= steps.length) {
      if (previous) previous.classList.remove('is-current');
      playHeroIntroSequence();
      return;
    }
    const step = steps[index++];
    heroTypingTimer = setTimeout(() => {
      if (step.el) {
        if (previous) previous.classList.remove('is-current');
        step.el.classList.add('is-visible', 'is-current');
        previous = step.el;
      }
      play();
    }, step.wait);
  };
  play();
}

function applyLanguage() {
  const t = copy[language];
  document.documentElement.lang = language;
  document.querySelectorAll('[data-panel]').forEach((link, index) => { link.textContent = t.nav[index]; });
  setHeroTitle(t.hero, !heroTypingPlayed);
  heroTypingPlayed = true;
  document.querySelector('.intro-text').textContent = t.intro;
  document.querySelector('.intro-line').lastChild.textContent = ` ${t.introLine}`;
  document.getElementById('auth-title').textContent = t.heading;
  document.querySelector('.subheading').textContent = t.subheading;
  tabs.forEach((tab, index) => { tab.textContent = t.tabs[index]; });
  document.querySelector('label[for="name"]').textContent = t.name;
  document.querySelector('#name').placeholder = t.namePlaceholder;
  document.querySelector('label[for="email"]').textContent = t.email;
  document.querySelector('#email').placeholder = t.emailPlaceholder;
  document.querySelector('#nim').placeholder = t.nimPlaceholder;
  document.querySelector('label[for="password"]').textContent = t.password;
  document.querySelector('#password').placeholder = t.passwordPlaceholder;
  document.querySelector('#forgot-link').textContent = t.forgot;
  document.querySelector('.agreement span').innerHTML = t.terms;
  document.querySelector('.secure-note').lastChild.textContent = ` ${t.secure}`;
  document.querySelector('.footer-links a:first-child').textContent = t.privacy;
  document.querySelector('.footer-links a:last-child').textContent = t.help;
  document.querySelector('.panel-close')?.setAttribute('aria-label', t.close);
  document.querySelector('.mobile-menu').setAttribute('aria-label', t.menu);
  document.querySelector('.show-password').setAttribute('aria-label', document.querySelector('#password').type === 'text' ? t.hide : t.show);
  const button = document.querySelector('.language');
  button.querySelector('.language-label').textContent = language.toUpperCase();
  button.querySelector('.language-other').textContent = language === 'id' ? 'EN' : 'ID';
  button.setAttribute('aria-label', language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia');
  button.setAttribute('title', language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia');
  button.setAttribute('aria-pressed', String(language === 'en'));
  setMode(currentMode);
  if (panel.dataset.active) renderPanel(panel.dataset.active);
  if (isAuxOpen()) renderAux(currentAux());
  if (!errorBox.hidden && errorBox.dataset.kind === 'forgot') showError(t.forgotError, 'forgot');
}
document.querySelector('.language')?.addEventListener('click', () => {
  language = language === 'id' ? 'en' : 'id';
  localStorage.setItem('archievo-language', language);
  applyLanguage();
});

const signupFields = document.querySelectorAll('.signup-only');
const submitLabel = document.querySelector('.submit-label');
const formFooter = document.getElementById('form-footer');
const authForm = document.getElementById('auth-form');
const errorBox = document.getElementById('form-error');
const termsCheckbox = document.getElementById('terms');
let currentMode = 'signin';

function setMode(mode) {
  currentMode = mode;
  const signup = mode === 'signup';
  tabs.forEach(tab => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  document.getElementById('auth-form')?.setAttribute('aria-labelledby', `tab-${mode}`);
  signupFields.forEach(field => field.classList.toggle('hidden', !signup));
  // Peran akun ditentukan otomatis oleh backend dari email/password yang login.
  submitLabel.textContent = signup ? copy[language].submitSignup : copy[language].submitSignin;
  formFooter.innerHTML = signup
    ? `${copy[language].hasAccount} <button type="button" data-switch="signin">${copy[language].signinNow}</button>`
    : `${copy[language].noAccount} <button type="button" data-switch="signup">${copy[language].signupNow}</button>`;
  formFooter.querySelector('button').addEventListener('click', () => setMode(signup ? 'signin' : 'signup'));
  hideError();
}

tabs.forEach(tab => tab.addEventListener('click', () => setMode(tab.dataset.mode)));

document.querySelector('.show-password')?.addEventListener('click', event => {
  const button = event.currentTarget;
  const input = document.getElementById('password');
  const reveal = input.type === 'password';
  input.type = reveal ? 'text' : 'password';
  button.classList.toggle('is-visible', reveal);
  button.setAttribute('aria-pressed', String(reveal));
  button.setAttribute('aria-label', reveal ? copy[language].hide : copy[language].show);
});

/* ---------- integrasi API ---------- */
function showError(message, kind = '') {
  if (!errorBox) return;
  errorBox.textContent = message;
  errorBox.dataset.kind = kind;
  errorBox.classList.toggle('form-success', kind === 'forgot-success');
  errorBox.hidden = false;
}

function hideError() {
  if (!errorBox) return;
  errorBox.hidden = true;
  errorBox.dataset.kind = '';
  errorBox.textContent = '';
}

function redirectByRole(role) {
  window.location.href = role === 'admin' ? 'admin.html' : 'mahasiswa.html';
}

authForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideError();

  const client = window.Archievo;
  if (!client) {
    showError(copy[language].clientError);
    return;
  }

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const signup = currentMode === 'signup';

  if (signup) {
    const name = document.getElementById('name').value.trim();
    const nim = document.getElementById('nim').value.trim();
    if (name.length < 2) return showError(copy[language].nameError);
    if (nim.length < 5) return showError(copy[language].nimError);
    if (password.length < 8) return showError(copy[language].passwordError);
    if (termsCheckbox && !termsCheckbox.checked) {
      return showError(copy[language].termsError);
    }
  }

  const button = authForm.querySelector('.submit-button');
  const original = submitLabel.textContent;
  button.classList.add('loading');
  submitLabel.textContent = signup ? copy[language].loadingSignup : copy[language].loadingSignin;

  try {
    const result = signup
      ? await client.api.post('/api/auth/register', {
        name: document.getElementById('name').value.trim(),
        email,
        nim: document.getElementById('nim').value.trim(),
        password,
      }, { auth: false })
      : await client.api.post('/api/auth/login', { email, password }, { auth: false });

    client.auth.save(result);
    // Setiap sesi login mahasiswa dimulai dengan cabang portofolio tertutup.
    if (result.user.role === 'student') localStorage.removeItem('archievo_portfolio_open');
    // Bahasa akun dari database menjadi sumber utama setelah login.
    if (result.user.language === 'id' || result.user.language === 'en') {
      localStorage.setItem('archievo-language', result.user.language);
    }
    submitLabel.textContent = signup ? copy[language].successSignup : copy[language].successSignin;
    button.classList.add('success');
    setTimeout(() => redirectByRole(result.user.role), 650);
  } catch (error) {
    showError(error.message);
    submitLabel.textContent = original;
    button.classList.remove('success');
  } finally {
    button.classList.remove('loading');
  }
});

document.getElementById('forgot-link')?.addEventListener('click', async (event) => {
  event.preventDefault();
  const email = document.getElementById('email');
  if (!email.value.trim() || !email.validity.valid) {
    email.reportValidity();
    email.focus();
    return;
  }
  const link = event.currentTarget;
  if (link.dataset.loading) return;
  link.dataset.loading = 'true';
  hideError();
  try {
    const result = await window.Archievo.api.post('/api/auth/forgot-password', { email: email.value.trim() }, { auth: false });
    showError(result.message, 'forgot-success');
  } catch (error) {
    showError(error.message, 'forgot');
  } finally {
    delete link.dataset.loading;
  }
});

/* ---------- redirect otomatis bila sudah login ---------- */
(function restoreSession() {
  const client = window.Archievo;
  if (!client) return;
  const session = client.auth.user;
  if (client.auth.token && session) redirectByRole(session.role);
})();

applyLanguage();
