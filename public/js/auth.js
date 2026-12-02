(function () {
  const { apiFetch, getAuth, setAuth, clearAuth, showToast } = window.CampusSpark;

  function showInlineAlert(message, type = 'danger') {
    const el = document.getElementById('authAlert');
    if (!el) return;
    if (!message) {
      el.className = 'alert d-none mb-3';
      el.textContent = '';
      return;
    }
    el.className = `alert alert-${type} mb-3`;
    el.textContent = message;
  }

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

  async function syncSessionFromServer() {
    const { token } = getAuth();
    if (!token) {
      renderSessionBox();
      return;
    }
    try {
      const res = await apiFetch('/api/auth/me');
      if (res.user) {
        setAuth(token, res.user);
      }
    } catch {
      clearAuth();
    }
    renderSessionBox();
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

  async function performLogin(email, password) {
    const btn = document.getElementById('loginSubmitBtn');
    const idleHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Signing in...';
    showInlineAlert('');

    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setAuth(res.token, res.user);
      renderSessionBox();
      showInlineAlert(`Signed in successfully as ${res.user.name} (${res.user.role}).`, 'success');
      showToast('Welcome back!', 'success');
    } catch (err) {
      showInlineAlert(err.message, 'danger');
      showToast(err.message, 'danger');
    } finally {
      btn.disabled = false;
      btn.innerHTML = idleHtml;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    syncSessionFromServer();
    window.addEventListener('campusspark:authchange', renderSessionBox);

    document.querySelectorAll('.toggle-pwd-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.target);
        if (!input) return;
        const isPwd = input.type === 'password';
        input.type = isPwd ? 'text' : 'password';
        btn.innerHTML = isPwd ? '<i class="bi bi-eye-slash"></i>' : '<i class="bi bi-eye"></i>';
      });
    });

    document.getElementById('demoAdminBtn').addEventListener('click', () => {
      document.getElementById('loginEmail').value = 'admin@mohitsatija.dev';
      document.getElementById('loginPassword').value = 'Admin@123';
      performLogin('admin@mohitsatija.dev', 'Admin@123');
    });

    document.getElementById('demoStudentBtn').addEventListener('click', () => {
      document.getElementById('loginEmail').value = 'student@mohitsatija.dev';
      document.getElementById('loginPassword').value = 'Student@123';
      performLogin('student@mohitsatija.dev', 'Student@123');
    });

    document.getElementById('copyJwtBtn')?.addEventListener('click', () => {
      const { token } = getAuth();
      if (!token) return;
      navigator.clipboard.writeText(token).then(() => showToast('JWT Bearer token copied!', 'success'));
    });

    document.getElementById('testRbacBtn')?.addEventListener('click', async () => {
      const box = document.getElementById('rbacResultBox');
      box.classList.remove('d-none');
      box.textContent = 'Checking GET /api/auth/users (Admin/Faculty only)...';
      try {
        const res = await apiFetch('/api/auth/users');
        box.textContent = JSON.stringify(res, null, 2);
        showToast('RBAC Authorized: Admin/Faculty directory loaded.', 'success');
      } catch (err) {
        box.textContent = `Access Denied: ${err.message}`;
        showToast(err.message, 'warning');
      }
    });

    if (window.location.hash === '#register') {
      document.getElementById('registerTabBtn')?.click();
    }

    document.getElementById('regPassword').addEventListener('input', (e) => {
      updatePasswordStrength(e.target.value);
    });

    document.getElementById('verifyMeBtn').addEventListener('click', async () => {
      try {
        const res = await apiFetch('/api/auth/me');
        showInlineAlert(`Verified active JWT session for ${res.user.email} (${res.user.role}).`, 'info');
        showToast(`Verified JWT for ${res.user.email} (${res.user.role})`, 'success');
      } catch (err) {
        clearAuth();
        showInlineAlert(err.message, 'danger');
        showToast(err.message, 'danger');
      }
    });

    document.getElementById('profileLogoutBtn').addEventListener('click', () => {
      clearAuth();
      showInlineAlert('You have been signed out.', 'info');
      showToast('Signed out successfully.', 'info');
    });

    const loginForm = document.getElementById('loginForm');
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginForm.classList.add('was-validated');
      if (!loginForm.checkValidity()) return;

      await performLogin(
        document.getElementById('loginEmail').value,
        document.getElementById('loginPassword').value
      );
    });

    const regForm = document.getElementById('registerForm');
    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      regForm.classList.add('was-validated');
      if (!regForm.checkValidity()) return;

      const btn = document.getElementById('registerSubmitBtn');
      const idleHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Creating account...';
      showInlineAlert('');

      try {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('regName').value.trim(),
            email: document.getElementById('regEmail').value.trim(),
            role: document.getElementById('regRole').value,
            password: document.getElementById('regPassword').value,
          }),
        });
        setAuth(res.token, res.user);
        renderSessionBox();
        regForm.reset();
        regForm.classList.remove('was-validated');
        updatePasswordStrength('');
        showInlineAlert(`Account created and signed in as ${res.user.name}!`, 'success');
        showToast('Account created & signed in!', 'success');
      } catch (err) {
        showInlineAlert(err.message, 'danger');
        showToast(err.message, 'danger');
      } finally {
        btn.disabled = false;
        btn.innerHTML = idleHtml;
      }
    });
  });
})();
