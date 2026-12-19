const token = new URLSearchParams(location.hash.slice(1)).get('token');
history.replaceState(null, '', location.pathname);
const form = document.getElementById('reset-form');
const message = document.getElementById('reset-message');
const submitButton = form.querySelector('button[type="submit"]');
function showMessage(text, type = 'error') {
  message.textContent = text;
  message.classList.toggle('success', type === 'success');
  message.hidden = false;
}

document.querySelectorAll('.password-toggle').forEach((toggle) => {
  toggle.addEventListener('click', () => {
    const input = toggle.parentElement.querySelector('input');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    toggle.classList.toggle('is-visible', visible);
    toggle.setAttribute('aria-pressed', String(visible));
    toggle.setAttribute('aria-label', visible ? 'Sembunyikan password' : 'Tampilkan password');
  });
});

if (!token) {
  showMessage('Tautan reset tidak valid atau sudah terpotong. Minta tautan baru dari halaman masuk.');
  submitButton.disabled = true;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const password = document.getElementById('new-password').value;
  const confirmPassword = document.getElementById('confirm-password').value;
  if (password.length < 8) {
    showMessage('Password baru minimal 8 karakter.');
    return;
  }
  if (password !== confirmPassword) {
    showMessage('Konfirmasi password tidak cocok.');
    return;
  }
  submitButton.disabled = true;
  submitButton.querySelector('span').textContent = 'Menyimpan...';
  try {
    const result = await window.Archievo.api.post('/api/auth/reset-password', { token, password }, { auth: false });
    showMessage(result.message, 'success');
    form.querySelectorAll('input').forEach(input => { input.value = ''; input.disabled = true; });
    submitButton.querySelector('span').textContent = 'Password tersimpan';
  } catch (error) {
    showMessage(error.message);
    submitButton.disabled = false;
    submitButton.querySelector('span').textContent = 'Simpan password baru';
  }
});
