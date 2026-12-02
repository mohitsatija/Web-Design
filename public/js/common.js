(function () {
  const THEME_KEY = 'mohitsatija_theme';
  const TOKEN_KEY = 'mohitsatija_token';
  const USER_KEY = 'mohitsatija_user';
  const CHAT_HIST_KEY = 'mohitsatija_chat_history';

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
    window.dispatchEvent(new Event('campusspark:authchange'));
  }

  function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    renderNavbar();
    window.dispatchEvent(new Event('campusspark:authchange'));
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

  function renderMarkdown(raw) {
    const escaped = escapeHtml(raw || '');
    const blocks = [];
    // Extract fenced code blocks first
    const withPlaceholders = escaped.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_m, _lang, code) => {
      const idx = blocks.length;
      blocks.push(`<pre><code>${code.trim()}</code></pre>`);
      return `@@CODEBLOCK_${idx}@@`;
    });

    const lines = withPlaceholders.split('\n');
    const htmlLines = [];
    let inUl = false;

    const closeList = () => {
      if (inUl) {
        htmlLines.push('</ul>');
        inUl = false;
      }
    };

    const formatInline = (text) =>
      text
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/\[([^\]]+)\]\((\/[a-zA-Z0-9._\-/#]+)\)/g, '<a href="$2" class="fw-semibold">$1</a>');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }
      if (/^@@CODEBLOCK_(\d+)@@$/.test(trimmed)) {
        closeList();
        const idx = Number(trimmed.match(/^@@CODEBLOCK_(\d+)@@$/)[1]);
        htmlLines.push(blocks[idx]);
        continue;
      }
      if (/^###\s+/.test(trimmed)) {
        closeList();
        htmlLines.push(`<h3>${formatInline(trimmed.replace(/^###\s+/, ''))}</h3>`);
      } else if (/^##\s+/.test(trimmed)) {
        closeList();
        htmlLines.push(`<h2>${formatInline(trimmed.replace(/^##\s+/, ''))}</h2>`);
      } else if (/^#\s+/.test(trimmed)) {
        closeList();
        htmlLines.push(`<h1>${formatInline(trimmed.replace(/^#\s+/, ''))}</h1>`);
      } else if (/^&gt;\s?/.test(trimmed)) {
        closeList();
        htmlLines.push(`<blockquote>${formatInline(trimmed.replace(/^&gt;\s?/, ''))}</blockquote>`);
      } else if (/^(?:[-*•]|\d+\.)\s+/.test(trimmed)) {
        if (!inUl) {
          htmlLines.push('<ul>');
          inUl = true;
        }
        htmlLines.push(`<li>${formatInline(trimmed.replace(/^(?:[-*•]|\d+\.)\s+/, ''))}</li>`);
      } else {
        closeList();
        htmlLines.push(`<p class="mb-2">${formatInline(trimmed)}</p>`);
      }
    }
    closeList();
    return htmlLines.join('');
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
        const active = current === item.href || (current === '' && item.href === 'index.html') ? 'active' : '';
        return `
          <li class="nav-item">
            <a class="nav-link app-nav-link ${active}" href="/${item.href}">
              <i class="bi ${item.icon} me-1"></i>${item.label}
            </a>
          </li>`;
      })
      .join('');

    const authHtml = user
      ? `
        <div class="d-flex align-items-center gap-2">
          <a href="/auth.html" class="btn btn-sm btn-outline-primary rounded-pill px-3">
            <i class="bi bi-person-check me-1"></i>${escapeHtml(user.name)} <span class="badge text-bg-primary ms-1">${escapeHtml(user.role)}</span>
          </a>
          <button id="navLogoutBtn" class="btn btn-sm btn-outline-danger rounded-pill" type="button" title="Sign out">
            <i class="bi bi-box-arrow-right"></i>
          </button>
        </div>`
      : `<a href="/auth.html" class="btn btn-sm btn-primary rounded-pill px-3"><i class="bi bi-box-arrow-in-right me-1"></i>Sign In</a>`;

    mount.innerHTML = `
      <nav class="navbar navbar-expand-lg sticky-top app-navbar py-2">
        <div class="container">
          <a class="navbar-brand d-flex align-items-center gap-2 fw-bold me-4" href="/index.html">
            <span class="navbar-brand-mark">MS</span>
            <span class="fs-5">MohitSatija<span class="text-primary">Web</span></span>
          </a>
          <button class="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#mainNavCollapse" aria-label="Toggle navigation">
            <span class="navbar-toggler-icon"></span>
          </button>
          <div class="collapse navbar-collapse" id="mainNavCollapse">
            <ul class="navbar-nav me-auto mb-2 mb-lg-0 gap-1">${linksHtml}</ul>
            <div class="d-flex align-items-center gap-2 mt-2 mt-lg-0">
              <button id="themeToggleBtn" class="btn btn-sm btn-outline-secondary rounded-pill px-3" type="button" title="Toggle Dark/Light Theme"></button>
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
      <footer class="app-footer py-4 mt-5">
        <div class="container">
          <div class="row align-items-center gy-3">
            <div class="col-lg-6">
              <div class="d-flex align-items-center gap-2 mb-1">
                <span class="navbar-brand-mark" style="width:28px;height:28px;font-size:0.75rem;border-radius:8px;">MS</span>
                <strong class="text-body">MohitSatija<span class="text-primary">Web</span></strong>
                <span class="badge bg-primary-subtle text-primary rounded-pill ms-1">v1.0 Full-Stack</span>
              </div>
              <div class="small text-secondary">
                Crafted by <strong>Mohit Satija</strong> — Express.js, MongoDB, JWT Auth &amp; Generative AI.
              </div>
            </div>
            <div class="col-lg-6 d-flex flex-wrap justify-content-lg-end gap-3 small">
              <a href="/index.html" class="text-decoration-none text-secondary">Overview</a>
              <a href="/students.html" class="text-decoration-none text-secondary">Students</a>
              <a href="/ai-studio.html" class="text-decoration-none text-secondary">AI Studio</a>
              <a href="/docs.html" class="text-decoration-none text-secondary">API &amp; Audit</a>
              <a href="/auth.html" class="text-decoration-none text-secondary">Account</a>
              <a href="/contact.html" class="text-decoration-none text-secondary">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    `;
  }

  function renderChatbotWidget() {
    if (document.getElementById('sparkBotFab')) return;

    let history = [];
    try {
      history = JSON.parse(sessionStorage.getItem(CHAT_HIST_KEY) || '[]');
      if (!Array.isArray(history)) history = [];
    } catch {
      history = [];
    }

    const fab = document.createElement('button');
    fab.id = 'sparkBotFab';
    fab.className = 'chatbot-fab';
    fab.type = 'button';
    fab.title = 'Ask webAi Assistant';
    fab.innerHTML = '<i class="bi bi-stars"></i><span class="d-none d-sm-inline">Ask webAi</span>';

    const panel = document.createElement('div');
    panel.id = 'sparkBotPanel';
    panel.className = 'chatbot-panel';
    panel.innerHTML = `
      <div class="chatbot-header d-flex justify-content-between align-items-center">
        <div class="d-flex align-items-center gap-2">
          <div class="rounded-circle bg-white bg-opacity-25 d-flex align-items-center justify-content-center" style="width:34px;height:34px;">
            <i class="bi bi-robot"></i>
          </div>
          <div>
            <div class="fw-bold lh-sm">webAi</div>
            <div class="small opacity-75" style="font-size:0.75rem;">By Mohit Satija • Campus &amp; Startup AI</div>
          </div>
        </div>
        <div class="d-flex align-items-center gap-1">
          <button id="clearChatbotBtn" class="btn btn-sm btn-light bg-transparent text-white border-0" type="button" title="Clear chat">
            <i class="bi bi-trash3"></i>
          </button>
          <button id="closeChatbotBtn" class="btn btn-sm btn-light bg-transparent text-white border-0" type="button" aria-label="Close chat">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>
      </div>
      <div id="chatbotMessages" class="chatbot-messages">
        <div class="chat-bubble bot">
          Hi! I'm <strong>webAi</strong>, the MohitSatijaWeb &amp; JECRC University AI assistant built by <strong>Mohit Satija</strong>. Ask me about JECRC placements, courses, JU Rhythm, hostels, or live student stats!
        </div>
      </div>
      <div class="px-3 py-2 border-top d-flex flex-wrap gap-1 bg-body-tertiary">
        <button class="btn btn-sm btn-outline-secondary rounded-pill py-0 px-2 quick-chat-btn" type="button" data-q="What are JECRC University placements?">Placements</button>
        <button class="btn btn-sm btn-outline-secondary rounded-pill py-0 px-2 quick-chat-btn" type="button" data-q="What courses does JECRC University offer?">Courses</button>
        <button class="btn btn-sm btn-outline-secondary rounded-pill py-0 px-2 quick-chat-btn" type="button" data-q="Tell me about JU Rhythm fest and clubs">JU Rhythm</button>
        <button class="btn btn-sm btn-outline-secondary rounded-pill py-0 px-2 quick-chat-btn" type="button" data-q="List top GPA students">Top GPA</button>
      </div>
      <form id="chatbotForm" class="p-2 border-top d-flex gap-2">
        <input id="chatbotInput" type="text" class="form-control form-control-sm rounded-pill px-3" placeholder="Ask webAi..." required />
        <button class="btn btn-sm btn-primary rounded-circle" style="width:34px;height:34px;" type="submit" aria-label="Send"><i class="bi bi-send-fill"></i></button>
      </form>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    const msgBox = panel.querySelector('#chatbotMessages');
    const input = panel.querySelector('#chatbotInput');

    function appendMsg(role, text) {
      const div = document.createElement('div');
      div.className = `chat-bubble ${role}`;
      if (role === 'bot') {
        div.innerHTML = `<div class="md-rendered">${renderMarkdown(text)}</div>`;
      } else {
        div.textContent = text;
      }
      msgBox.appendChild(div);
      msgBox.scrollTop = msgBox.scrollHeight;
    }

    // Restore persisted session chat history
    for (const entry of history.slice(-20)) {
      appendMsg(entry.role === 'user' ? 'user' : 'bot', entry.text);
    }

    function persistHistory() {
      try {
        sessionStorage.setItem(CHAT_HIST_KEY, JSON.stringify(history.slice(-20)));
      } catch {
        // ignore storage quota errors
      }
    }

    async function sendChat(question) {
      const q = question.trim();
      if (!q) return;
      appendMsg('user', q);
      history.push({ role: 'user', text: q });
      persistHistory();
      input.value = '';

      const typing = document.createElement('div');
      typing.className = 'chat-bubble bot fst-italic text-secondary';
      typing.textContent = 'webAi is thinking...';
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
        persistHistory();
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
    panel.querySelector('#clearChatbotBtn').addEventListener('click', () => {
      history = [];
      sessionStorage.removeItem(CHAT_HIST_KEY);
      msgBox.innerHTML = `<div class="chat-bubble bot">Chat cleared. Ask <strong>webAi</strong> about JECRC University, live students, or tasks!</div>`;
    });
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
    renderMarkdown,
    applyTheme,
    getTheme,
  };
  window.MohitSatijaWeb = window.CampusSpark;

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getTheme());
    renderNavbar();
    renderFooter();
    renderChatbotWidget();
  });
})();
