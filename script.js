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
  if (event.key === 'Escape' && document.body.classList.contains('panel-open')) closePanel();
});
const copy = {
  id: {
    nav: ['Fitur', 'Cara Kerja', 'Tentang'], hero: 'Catat pencapaian.<br><em>Bangun masa depan.</em>', intro: 'Satu ruang terpercaya bagi mahasiswa Fakultas Sains dan Teknologi untuk menyimpan, memverifikasi, dan membagikan perjalanan akademiknya.', introLine: 'Setiap langkah punya cerita.', heading: 'Mulai perjalananmu.', subheading: 'Masuk atau buat akun untuk mengelola portofolio akademikmu.', tabs: ['Masuk', 'Daftar'], roleSignin: 'Masuk sebagai', roleSignup: 'Daftar sebagai', student: 'Mahasiswa', name: 'Nama lengkap', namePlaceholder: 'Masukkan nama lengkap', email: 'Email', emailPlaceholder: 'nama@email.com', nimPlaceholder: 'Masukkan NIM', password: 'Password', passwordPlaceholder: 'Masukkan password', forgot: 'Lupa password?', terms: 'Saya menyetujui <a href="#terms">syarat dan ketentuan</a> Archievo.', submitSignin: 'Masuk ke Archievo', submitSignup: 'Buat akun Archievo', noAccount: 'Belum memiliki akun?', signupNow: 'Daftar sekarang', hasAccount: 'Sudah memiliki akun?', signinNow: 'Masuk sekarang', secure: 'Data kamu aman dan terlindungi', privacy: 'Kebijakan Privasi', help: 'Bantuan', close: 'Tutup panel informasi', menu: 'Buka navigasi', show: 'Tampilkan password', hide: 'Sembunyikan password', forgotError: 'Fitur lupa password belum tersedia. Hubungi admin fakultas untuk reset password.', clientError: 'Klien API belum termuat. Periksa koneksi ke file api-client.js.', nameError: 'Nama lengkap minimal 2 karakter.', nimError: 'NIM minimal 5 karakter.', passwordError: 'Password minimal 8 karakter.', termsError: 'Centang persetujuan syarat dan ketentuan terlebih dahulu.', loadingSignin: 'Memeriksa...', loadingSignup: 'Membuat akun...', successSignin: 'Berhasil masuk ✓', successSignup: 'Akun dibuat ✓'
  },
  en: {
    nav: ['Features', 'How It Works', 'About'], hero: 'Record your achievements.<br><em>Build your future.</em>', intro: 'A trusted space for Faculty of Science and Technology students to save, verify, and share their academic journey.', introLine: 'Every step has a story.', heading: 'Start your journey.', subheading: 'Sign in or create an account to manage your academic portfolio.', tabs: ['Sign in', 'Sign up'], roleSignin: 'Sign in as', roleSignup: 'Sign up as', student: 'Student', name: 'Full name', namePlaceholder: 'Enter your full name', email: 'Email', emailPlaceholder: 'name@email.com', nimPlaceholder: 'Enter your student ID', password: 'Password', passwordPlaceholder: 'Enter your password', forgot: 'Forgot password?', terms: 'I agree to Archievo’s <a href="#terms">terms and conditions</a>.', submitSignin: 'Sign in to Archievo', submitSignup: 'Create an Archievo account', noAccount: 'New to Archievo?', signupNow: 'Sign up now', hasAccount: 'Already have an account?', signinNow: 'Sign in now', secure: 'Your data is safe and protected', privacy: 'Privacy Policy', help: 'Help', close: 'Close information panel', menu: 'Open navigation', show: 'Show password', hide: 'Hide password', forgotError: 'Password recovery is not available yet. Contact the faculty admin to reset your password.', clientError: 'API client did not load. Check the connection to api-client.js.', nameError: 'Full name must be at least 2 characters.', nimError: 'Student ID must be at least 5 characters.', passwordError: 'Password must be at least 8 characters.', termsError: 'Please agree to the terms and conditions first.', loadingSignin: 'Checking...', loadingSignup: 'Creating account...', successSignin: 'Signed in ✓', successSignup: 'Account created ✓'
  }
};

function applyLanguage() {
  const t = copy[language];
  document.documentElement.lang = language;
  document.querySelectorAll('[data-panel]').forEach((link, index) => { link.textContent = t.nav[index]; });
  document.querySelector('.page-intro h1').innerHTML = t.hero;
  document.querySelector('.intro-text').textContent = t.intro;
  document.querySelector('.intro-line').lastChild.textContent = ` ${t.introLine}`;
  document.getElementById('auth-title').textContent = t.heading;
  document.querySelector('.subheading').textContent = t.subheading;
  tabs.forEach((tab, index) => { tab.textContent = t.tabs[index]; });
  document.querySelector('.role-option b').textContent = t.student;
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
  if (!errorBox.hidden && errorBox.dataset.kind === 'forgot') showError(t.forgotError, 'forgot');
}
document.querySelector('.language')?.addEventListener('click', () => {
  language = language === 'id' ? 'en' : 'id';
  localStorage.setItem('archievo-language', language);
  applyLanguage();
});

const roleLabel = document.getElementById('role-label');
const signupFields = document.querySelectorAll('.signup-only');
const submitLabel = document.querySelector('.submit-label');
const formFooter = document.getElementById('form-footer');
const roleSelect = document.getElementById('role-select');
const adminRoleOption = document.getElementById('admin-role-option');
const roleRadios = document.querySelectorAll('input[name="role"]');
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
  if (roleLabel) roleLabel.textContent = signup ? copy[language].roleSignup : copy[language].roleSignin;
  signupFields.forEach(field => field.classList.toggle('hidden', !signup));

  // PRD §4: registrasi hanya untuk mahasiswa, akun admin dibuat lewat seeder.
  if (adminRoleOption) adminRoleOption.classList.toggle('hidden', signup);
  if (signup) {
    document.querySelector('input[name="role"][value="mahasiswa"]').checked = true;
  }
  document.querySelectorAll('.role-option').forEach(option => {
    option.classList.toggle('selected', option.querySelector('input').checked);
  });

  submitLabel.textContent = signup ? copy[language].submitSignup : copy[language].submitSignin;
  formFooter.innerHTML = signup
    ? `${copy[language].hasAccount} <button type="button" data-switch="signin">${copy[language].signinNow}</button>`
    : `${copy[language].noAccount} <button type="button" data-switch="signup">${copy[language].signupNow}</button>`;
  formFooter.querySelector('button').addEventListener('click', () => setMode(signup ? 'signin' : 'signup'));
  hideError();
}

tabs.forEach(tab => tab.addEventListener('click', () => setMode(tab.dataset.mode)));

document.querySelectorAll('.role-option').forEach(option => option.addEventListener('click', () => {
  document.querySelectorAll('.role-option').forEach(item => item.classList.remove('selected'));
  option.classList.add('selected');
  option.querySelector('input').checked = true;
}));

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

document.getElementById('forgot-link')?.addEventListener('click', (event) => {
  event.preventDefault();
  showError(copy[language].forgotError, 'forgot');
});

/* ---------- redirect otomatis bila sudah login ---------- */
(function restoreSession() {
  const client = window.Archievo;
  if (!client) return;
  const session = client.auth.user;
  if (client.auth.token && session) redirectByRole(session.role);
})();

applyLanguage();
