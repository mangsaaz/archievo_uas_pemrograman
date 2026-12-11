const token = new URLSearchParams(location.hash.slice(1)).get('token');
history.replaceState(null, '', location.pathname);
const form = document.getElementById('reset-form');
const message = document.getElementById('reset-message');
function showMessage(text) { message.textContent = text; message.hidden = false; }
if (!token) {
  showMessage('Tautan reset tidak valid. Minta tautan baru dari halaman masuk.');
  form.querySelector('button').disabled = true;
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const password = document.getElementById('new-password').value;
  if (password !== document.getElementById('confirm-password').value) {
    showMessage('Konfirmasi password tidak cocok.');
    return;
  }
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const result = await window.Archievo.api.post('/api/auth/reset-password', { token, password }, { auth: false });
    showMessage(result.message);
    form.querySelectorAll('input').forEach(input => { input.value = ''; input.disabled = true; });
  } catch (error) {
    showMessage(error.message);
    button.disabled = false;
  }
});
