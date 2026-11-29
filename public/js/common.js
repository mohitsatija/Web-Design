(function () {
  const THEME_KEY = 'campusspark_theme';
  const TOKEN_KEY = 'campusspark_token';
  const USER_KEY = 'campusspark_user';

  function getTheme() {
    return localStorage.getItem(THEME_KEY) || 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
      btn.innerHTML =
        theme === 'dark'
          ? '<i class="bi bi-sun-fill"></i> <span class="d-lg-none ms-1">Light</span>'
          : '<i class="bi bi-moon-stars-fill"></i> <span class="d-lg-none ms-1">Dark</span>';
    }
  }

  function getAuth() {
    const token = localStorage.getItem(TOKEN_KEY);
    let user = null;
    try {
      user = JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      user = null;
    }
    return { token, user };
  }

  function setAuth(token, user) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    renderNavbar();
  }

  function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    renderNavbar();
  }

  async function apiFetch(url, options = {}) {
    const { token } = getAuth();
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function showToast(message, variant = 'primary') {
    let container = document.getElementById('toastStack');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastStack';
      container.className = 'toast-container position-fixed top-0 end-0 p-3';
      container.style.zIndex = '1080';
      document.body.appendChild(container);
    }

    const id = `toast-${Date.now()}`;
    const el = document.createElement('div');
    el.id = id;
    el.className = `toast align-items-center text-bg-${variant} border-0 show`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `
      <div class="d-flex">
        <div class="toast-body">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Close"></button>
      </div>
    `;
    el.querySelector('button').addEventListener('click', () => el.remove());
    container.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderNavbar() {
    const mount = document.getElementById('appNavbar');
    if (!mount) return;
    const current = window.location.pathname.split('/').pop() || 'index.html';
    const { user } = getAuth();

    const navItems = [
      { href: 'index.html', label: 'Home', icon: 'bi-house' },
      { href: 'students.html', label: 'Students & CRUD', icon: 'bi-people' },
      { href: 'ai-studio.html', label: 'AI Studio', icon: 'bi-stars' },
      { href: 'docs.html', label: 'REST APIs & Audit', icon: 'bi-braces' },
      { href: 'contact.html', label: 'Contact', icon: 'bi-envelope' },
    ];

    const linksHtml = navItems
      .map((item) => {
        const active = current === item.href || (current === '' && item.href === 'index.html') ? 'active fw-semibold' : '';
        return `
          <li class="nav-item">
            <a class="nav-link ${active}" href="/${item.href}">
              <i class="bi ${item.icon} me-1"></i>${item.label}
            </a>
          </li>`;
      })
      .join('');

    const authHtml = user
      ? `
        <div class="d-flex align-items-center gap-2">
          <a href="/auth.html" class="btn btn-sm btn-outline-primary">
            <i class="bi bi-person-check me-1"></i>${escapeHtml(user.name)} <span class="badge text-bg-primary ms-1">${escapeHtml(user.role)}</span>
          </a>
          <button id="navLogoutBtn" class="btn btn-sm btn-outline-danger" type="button">Logout</button>
        </div>`
      : `<a href="/auth.html" class="btn btn-sm btn-primary"><i class="bi bi-box-arrow-in-right me-1"></i>Login / Register</a>`;

    mount.innerHTML = `
      <nav class="navbar navbar-expand-lg sticky-top bg-body border-bottom shadow-sm">
        <div class="container">
          <a class="navbar-brand d-flex align-items-center gap-2 fw-bold" href="/index.html">
            <span class="navbar-brand-mark">LK</span>
            <span>LakshayKhandelwal<span class="text-primary">Web</span></span>
          </a>
          <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNavCollapse">
            <span class="navbar-toggler-icon"></span>
          </button>
          <div class="collapse navbar-collapse" id="mainNavCollapse">
            <ul class="navbar-nav me-auto mb-2 mb-lg-0">${linksHtml}</ul>
            <div class="d-flex align-items-center gap-2">
              <button id="themeToggleBtn" class="btn btn-sm btn-outline-secondary" type="button" title="Toggle Dark/Light Theme"></button>
              ${authHtml}
            </div>
          </div>
        </div>
      </nav>
    `;

    applyTheme(getTheme());
    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
    });
    document.getElementById('navLogoutBtn')?.addEventListener('click', () => {
      clearAuth();
      showToast('Signed out successfully.', 'info');
    });
  }

  function renderFooter() {
    const mount = document.getElementById('appFooter');
    if (!mount) return;
    mount.innerHTML = `
      <footer class="border-top bg-body-tertiary py-4 mt-5">
        <div class="container d-flex flex-column flex-md-row justify-content-between align-items-center gap-3 small text-secondary">
          <div>
            <strong class="text-body">LakshayKhandelwalWeb</strong> — Full-Stack Startup & Student Management Portal (Bootstrap 5 + Express + MongoDB + Generative AI)
          </div>
          <div class="d-flex gap-3">
            <a href="/students.html" class="text-decoration-none">Students</a>
            <a href="/ai-studio.html" class="text-decoration-none">AI Studio</a>
            <a href="/docs.html" class="text-decoration-none">API & Postman</a>
            <a href="/contact.html" class="text-decoration-none">Contact</a>
          </div>
        </div>
      </footer>
    `;
  }

  function renderChatbotWidget() {
    if (document.getElementById('sparkBotFab')) return;

    const history = [];
    const fab = document.createElement('button');
    fab.id = 'sparkBotFab';
    fab.className = 'chatbot-fab';
    fab.type = 'button';
    fab.title = 'Ask LakshayKhandelwalWeb AI Assistant';
    fab.innerHTML = '<i class="bi bi-chat-dots-fill"></i>';

    const panel = document.createElement('div');
    panel.id = 'sparkBotPanel';
    panel.className = 'chatbot-panel';
    panel.innerHTML = `
      <div class="chatbot-header d-flex justify-content-between align-items-center">
        <div>
          <div class="fw-bold"><i class="bi bi-robot me-1"></i>LakshayKhandelwalWeb AI</div>
          <div class="small opacity-75">College & Startup Support Chatbot</div>
        </div>
        <button id="closeChatbotBtn" class="btn btn-sm btn-light bg-transparent text-white border-0" type="button">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>
      <div id="chatbotMessages" class="chatbot-messages">
        <div class="chat-bubble bot">
          Hi! I'm the <strong>JECRC University &amp; LakshayKhandelwalWeb</strong> AI assistant. Ask me about JECRC placements, courses, JU Rhythm, hostels, or student stats!
        </div>
      </div>
      <div class="px-2 pb-1 d-flex flex-wrap gap-1">
        <button class="btn btn-sm btn-outline-secondary py-0 px-2 quick-chat-btn" type="button" data-q="What are JECRC University placements?">JECRC Placements</button>
        <button class="btn btn-sm btn-outline-secondary py-0 px-2 quick-chat-btn" type="button" data-q="What courses does JECRC University offer?">JECRC Courses</button>
        <button class="btn btn-sm btn-outline-secondary py-0 px-2 quick-chat-btn" type="button" data-q="Tell me about JU Rhythm fest and clubs">JU Rhythm</button>
        <button class="btn btn-sm btn-outline-secondary py-0 px-2 quick-chat-btn" type="button" data-q="List top GPA students">Top students</button>
      </div>
      <form id="chatbotForm" class="p-2 border-top d-flex gap-2">
        <input id="chatbotInput" type="text" class="form-control form-control-sm" placeholder="Ask LakshayKhandelwalWeb AI..." required />
        <button class="btn btn-sm btn-primary" type="submit"><i class="bi bi-send-fill"></i></button>
      </form>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    const msgBox = panel.querySelector('#chatbotMessages');
    const input = panel.querySelector('#chatbotInput');

    function formatBotText(raw) {
      return escapeHtml(raw)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\((\/[a-zA-Z0-9._\-/]+)\)/g, '<a href="$2" class="fw-semibold">$1</a>')
        .replace(/\n/g, '<br>');
    }

    function appendMsg(role, text) {
      const div = document.createElement('div');
      div.className = `chat-bubble ${role}`;
      if (role === 'bot') {
        div.innerHTML = formatBotText(text);
      } else {
        div.textContent = text;
      }
      msgBox.appendChild(div);
      msgBox.scrollTop = msgBox.scrollHeight;
    }

    async function sendChat(question) {
      const q = question.trim();
      if (!q) return;
      appendMsg('user', q);
      history.push({ role: 'user', text: q });
      input.value = '';

      const typing = document.createElement('div');
      typing.className = 'chat-bubble bot fst-italic text-secondary';
      typing.textContent = 'LakshayKhandelwalWeb AI is thinking...';
      msgBox.appendChild(typing);
      msgBox.scrollTop = msgBox.scrollHeight;

      try {
        const res = await apiFetch('/api/ai/chat', {
          method: 'POST',
          body: JSON.stringify({ message: q, history }),
        });
        typing.remove();
        appendMsg('bot', res.reply);
        history.push({ role: 'assistant', text: res.reply });
      } catch (err) {
        typing.remove();
        appendMsg('bot', `Sorry, something went wrong: ${err.message}`);
      }
    }

    fab.addEventListener('click', () => {
      panel.classList.toggle('open');
      if (panel.classList.contains('open')) input.focus();
    });
    panel.querySelector('#closeChatbotBtn').addEventListener('click', () => panel.classList.remove('open'));
    panel.querySelector('#chatbotForm').addEventListener('submit', (e) => {
      e.preventDefault();
      sendChat(input.value);
    });
    panel.querySelectorAll('.quick-chat-btn').forEach((btn) => {
      btn.addEventListener('click', () => sendChat(btn.dataset.q));
    });
  }

  window.CampusSpark = {
    apiFetch,
    getAuth,
    setAuth,
    clearAuth,
    showToast,
    escapeHtml,
    applyTheme,
    getTheme,
  };

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getTheme());
    renderNavbar();
    renderFooter();
    renderChatbotWidget();
  });
})();
