(function () {
  const { apiFetch, getAuth, setAuth, showToast } = window.CampusSpark;

  function renderSessionBox() {
    const { user } = getAuth();
    const box = document.getElementById('sessionProfileBox');
    if (!user) {
      box.classList.add('d-none');
      return;
    }
    box.classList.remove('d-none');
    document.getElementById('profileName').textContent = `Signed in as ${user.name}`;
    document.getElementById('profileDetails').textContent = `${user.email} • Role: ${user.role}`;
  }

  function updatePasswordStrength(pwd) {
    const bar = document.getElementById('pwdStrengthBar');
    const label = document.getElementById('pwdStrengthLabel');
    let score = 0;
    if (pwd.length >= 6) score += 30;
    if (/[A-Z]/.test(pwd)) score += 25;
    if (/[0-9]/.test(pwd)) score += 25;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 20;

    bar.style.width = `${score}%`;
    bar.className = 'progress-bar';
    if (score >= 80) {
      bar.classList.add('bg-success');
      label.textContent = 'Password strength: Strong';
    } else if (score >= 50) {
      bar.classList.add('bg-warning');
      label.textContent = 'Password strength: Moderate';
    } else if (score > 0) {
      bar.classList.add('bg-danger');
      label.textContent = 'Password strength: Weak';
    } else {
      label.textContent = 'Password strength: —';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderSessionBox();

    document.getElementById('demoAdminBtn').addEventListener('click', () => {
      document.getElementById('loginEmail').value = 'admin@campusspark.ai';
      document.getElementById('loginPassword').value = 'Admin@123';
    });
    document.getElementById('demoStudentBtn').addEventListener('click', () => {
      document.getElementById('loginEmail').value = 'student@campusspark.ai';
      document.getElementById('loginPassword').value = 'Student@123';
    });

    document.getElementById('regPassword').addEventListener('input', (e) => {
      updatePasswordStrength(e.target.value);
    });

    document.getElementById('verifyMeBtn').addEventListener('click', async () => {
      try {
        const res = await apiFetch('/api/auth/me');
        showToast(`Verified JWT for ${res.user.email} (${res.user.role})`, 'success');
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    const loginForm = document.getElementById('loginForm');
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginForm.classList.add('was-validated');
      if (!loginForm.checkValidity()) return;

      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('loginEmail').value,
            password: document.getElementById('loginPassword').value,
          }),
        });
        setAuth(res.token, res.user);
        renderSessionBox();
        showToast('Welcome back!', 'success');
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    const regForm = document.getElementById('registerForm');
    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      regForm.classList.add('was-validated');
      if (!regForm.checkValidity()) return;

      try {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('regName').value,
            email: document.getElementById('regEmail').value,
            role: document.getElementById('regRole').value,
            password: document.getElementById('regPassword').value,
          }),
        });
        setAuth(res.token, res.user);
        renderSessionBox();
        showToast('Account created & signed in!', 'success');
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });
  });
})();
