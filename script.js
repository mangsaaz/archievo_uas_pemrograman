const nav = document.querySelector('.site-header');
document.querySelector('.mobile-menu')?.addEventListener('click', () => nav.classList.toggle('mobile-open'));

const tabs = document.querySelectorAll('.tab');
const panel = document.getElementById('info-panel');
const panelContent = document.getElementById('panel-content');
const panelIndex = document.getElementById('panel-index');
const panelData = {
  fitur: { index: 'Fitur', title: 'Semua pencapaian,<br><em>tersusun lebih rapi.</em>', text: 'Mulai dari prestasi lomba, kegiatan organisasi, sampai sertifikat pelatihan—semuanya bisa kamu simpan di satu tempat dan dibuka kembali kapan saja.', items: ['Portofolio pribadi yang mudah dibagikan', 'Bukti pencapaian tersimpan lebih teratur', 'Riwayat verifikasi yang jelas'] },
  'cara-kerja': { index: 'Cara Kerja', title: 'Sederhana untuk dimulai,<br><em>berguna untuk langkah berikutnya.</em>', text: 'Lengkapi profil, masukkan pengalamanmu, lalu unggah dokumen pendukung. Setelah ditinjau admin, pencapaianmu siap ditampilkan di portofolio.', items: ['Isi profil dan tambahkan pengalaman', 'Unggah sertifikat atau dokumen pendukung', 'Bagikan portofolio setelah terverifikasi'] },
  tentang: { index: 'Tentang', title: 'Mengenal<br><em>Archievo.</em>', text: 'Archievo hadir untuk membantu mahasiswa Fakultas Sains dan Teknologi menjaga rekam jejaknya tetap rapi—bukan hanya untuk hari ini, tetapi juga untuk kesempatan yang akan datang.', items: ['Dibuat dengan kebutuhan mahasiswa', 'Mendukung proses verifikasi fakultas', 'Menjadi bekal untuk beasiswa dan karier'] }
};
function showPanel(key) {
  if (document.body.classList.contains('panel-open') && panel.dataset.active === key) {
    closePanel();
    return;
  }
  const data = panelData[key];
  const changingPanel = document.body.classList.contains('panel-open');
  panel.dataset.active = key;
  if (changingPanel) {
    panel.classList.remove('content-changing');
    void panel.offsetWidth;
    panel.classList.add('content-changing');
  }
  panelIndex.textContent = data.index;
  panelContent.innerHTML = `<h2>${data.title}</h2><p>${data.text}</p><ul>${data.items.map(item => `<li><span>✓</span>${item}</li>`).join('')}</ul>`;
  document.body.classList.add('panel-open');
  requestAnimationFrame(() => panel.classList.add('visible'));
  nav.classList.remove('mobile-open');
}
function closePanel() {
  panel.classList.remove('visible');
  panel.removeAttribute('data-active');
  setTimeout(() => document.body.classList.remove('panel-open'), 650);
}
document.querySelectorAll('[data-panel]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); showPanel(link.dataset.panel); }));
document.querySelector('.panel-close')?.addEventListener('click', closePanel);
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
  tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.mode === mode));
  if (roleLabel) roleLabel.textContent = signup ? 'Daftar sebagai' : 'Masuk sebagai';
  signupFields.forEach(field => field.classList.toggle('hidden', !signup));

  // PRD §4: registrasi hanya untuk mahasiswa, akun admin dibuat lewat seeder.
  if (adminRoleOption) adminRoleOption.classList.toggle('hidden', signup);
  if (signup) {
    document.querySelector('input[name="role"][value="mahasiswa"]').checked = true;
  }
  document.querySelectorAll('.role-option').forEach(option => {
    option.classList.toggle('selected', option.querySelector('input').checked);
  });

  submitLabel.textContent = signup ? 'Buat akun Archievo' : 'Masuk ke Archievo';
  formFooter.innerHTML = signup
    ? 'Sudah memiliki akun? <button type="button" data-switch="signin">Masuk sekarang</button>'
    : 'Belum memiliki akun? <button type="button" data-switch="signup">Daftar sekarang</button>';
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
  const input = document.getElementById('password');
  input.type = input.type === 'password' ? 'text' : 'password';
  event.currentTarget.textContent = input.type === 'password' ? '◉' : '◌';
});

/* ---------- integrasi API ---------- */
function showError(message) {
  if (!errorBox) return;
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function hideError() {
  if (!errorBox) return;
  errorBox.hidden = true;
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
    showError('Klien API belum termuat. Periksa koneksi ke file api-client.js.');
    return;
  }

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const signup = currentMode === 'signup';

  if (signup) {
    const name = document.getElementById('name').value.trim();
    const nim = document.getElementById('nim').value.trim();
    if (name.length < 2) return showError('Nama lengkap minimal 2 karakter.');
    if (nim.length < 5) return showError('NIM minimal 5 karakter.');
    if (password.length < 8) return showError('Password minimal 8 karakter.');
    if (termsCheckbox && !termsCheckbox.checked) {
      return showError('Centang persetujuan syarat dan ketentuan terlebih dahulu.');
    }
  }

  const button = authForm.querySelector('.submit-button');
  const original = submitLabel.textContent;
  button.classList.add('loading');
  submitLabel.textContent = signup ? 'Membuat akun…' : 'Memeriksa…';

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
    submitLabel.textContent = signup ? 'Akun dibuat ✓' : 'Berhasil masuk ✓';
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
  showError('Fitur lupa password belum tersedia. Hubungi admin fakultas untuk reset password.');
});

/* ---------- redirect otomatis bila sudah login ---------- */
(function restoreSession() {
  const client = window.Archievo;
  if (!client) return;
  const session = client.auth.user;
  if (client.auth.token && session) redirectByRole(session.role);
})();

setMode('signin');
