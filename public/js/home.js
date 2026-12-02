(function () {
  const { apiFetch, showToast, escapeHtml } = window.CampusSpark;

  const FEATURES = [
    { num: '02', group: 'frontend', title: 'Responsive Startup Landing UI', desc: 'Bootstrap 5.3 hero bento, dark/light theme switcher, and responsive grid.', link: '/index.html', icon: 'bi-layout-wtf', color: 'primary' },
    { num: '03', group: 'frontend', title: 'Interactive JS & DOM Lab', desc: 'Live GPA simulator, dynamic module filters, and instant DOM updates.', link: '/index.html#calcGpaRange', icon: 'bi-sliders', color: 'info' },
    { num: '04', group: 'frontend', title: 'Multi-Page Forms & Validation', desc: 'Shared navigation, client + server validation across 6 responsive pages.', link: '/contact.html', icon: 'bi-window-stack', color: 'success' },
    { num: '05', group: 'backend', title: 'Express + MongoDB CRUD App', desc: 'Live Sprint Task Board & Student records persisted to MongoDB / JSON.', link: '/index.html#quickTaskForm', icon: 'bi-database-fill-gear', color: 'primary' },
    { num: '06', group: 'backend', title: 'JWT Auth & Role Authorization', desc: 'Register, login, bcrypt password hashing, and Admin/Faculty/Student RBAC.', link: '/auth.html', icon: 'bi-shield-lock-fill', color: 'warning' },
    { num: '07', group: 'devops', title: 'REST APIs, Postman & OpenAPI', desc: 'Versioned /api/v1 endpoints, interactive API Explorer, and Postman JSON.', link: '/docs.html', icon: 'bi-braces-asterisk', color: 'info' },
    { num: '08', group: 'backend', title: 'Student Management System', desc: 'Search, filter, sort, GPA/attendance metrics, AI advisor, and CSV export.', link: '/students.html', icon: 'bi-mortarboard-fill', color: 'info' },
    { num: '09', group: 'ai', title: 'AI Text Generation (Gemini/OpenAI)', desc: 'Prompt-driven AI text generator with tone, length, and Markdown rendering.', link: '/ai-studio.html#text', icon: 'bi-chat-left-text-fill', color: 'primary' },
    { num: '10', group: 'ai', title: 'College & Business AI Chatbot', desc: 'Persistent webAi & JECRC University assistant + live actions.', link: '/ai-studio.html#chatbot', icon: 'bi-robot', color: 'success' },
    { num: '11', group: 'ai', title: 'AI Content Studio (Blog/Email/Social)', desc: 'Format-aware copywriter with one-click Markdown export & presets.', link: '/ai-studio.html#content', icon: 'bi-megaphone-fill', color: 'warning' },
    { num: '12', group: 'ai', title: 'AI Image Gen & Vision Captioning', desc: 'Generate AI artwork (DALL-E / Flux) and analyze uploaded images via Vision AI.', link: '/ai-studio.html#img-gen', icon: 'bi-image-fill', color: 'danger' },
    { num: '13', group: 'devops', title: 'GitHub, Vercel, Render & Netlify', desc: 'Preconfigured cloud deployment manifests and Git version control ready.', link: '/docs.html#deploy', icon: 'bi-cloud-check-fill', color: 'success' },
    { num: '14', group: 'devops', title: 'Testing, Perf & Security Audit', desc: 'Helmet CSP, rate limiting, NoSQL/XSS sanitizer, latency & automated tests.', link: '/docs.html#audit', icon: 'bi-shield-check', color: 'primary' },
    { num: '15', group: 'devops', title: 'Complete Full-Stack AI Platform', desc: 'End-to-end integration by Mohit Satija unifying UI, API, DB, Auth & AI.', link: '/students.html', icon: 'bi-layers-fill', color: 'info' },
  ];

  let activeTaskFilter = 'all';

  function renderFeatures(filter = 'all') {
    const grid = document.getElementById('featureGrid');
    const items = filter === 'all' ? FEATURES : FEATURES.filter((f) => f.group === filter);
    grid.innerHTML = items
      .map(
        (f) => `
      <div class="col-md-6 col-lg-4">
        <div class="bento-card hover-lift h-100 p-3">
          <div class="d-flex align-items-start gap-3">
            <div class="feature-icon-box bg-${f.color}-subtle text-${f.color}">
              <i class="bi ${f.icon}"></i>
            </div>
            <div class="flex-grow-1">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <h6 class="fw-bold mb-0">${escapeHtml(f.title)}</h6>
                <span class="badge rounded-pill bg-secondary-subtle text-secondary">#${escapeHtml(f.num)}</span>
              </div>
              <p class="small text-secondary mb-2">${escapeHtml(f.desc)}</p>
              <a href="${f.link}" class="small fw-semibold text-decoration-none feature-action-link" data-link="${f.link}">
                Open Module <i class="bi bi-arrow-right ms-1"></i>
              </a>
            </div>
          </div>
        </div>
      </div>`
      )
      .join('');

    grid.querySelectorAll('.feature-action-link').forEach((a) => {
      if (a.dataset.link === '#chat') {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          document.getElementById('sparkBotFab')?.click();
        });
      }
    });
  }

  function initDomCalculator() {
    const gpaEl = document.getElementById('calcGpaRange');
    const attEl = document.getElementById('calcAttRange');
    const projEl = document.getElementById('calcProjectsRange');

    function update() {
      const gpa = Number(gpaEl.value);
      const att = Number(attEl.value);
      const proj = Number(projEl.value);

      document.getElementById('calcGpaVal').textContent = gpa.toFixed(1);
      document.getElementById('calcAttVal').textContent = `${att}%`;
      document.getElementById('calcProjVal').textContent = String(proj);

      const score = Math.min(100, Math.round(gpa * 5 + att * 0.3 + Math.min(proj, 10) * 2));
      const bar = document.getElementById('calcProgressBar');
      const badge = document.getElementById('calcStandingBadge');
      const summary = document.getElementById('calcSummaryText');

      bar.style.width = `${score}%`;
      bar.className = 'progress-bar';

      if (score >= 80) {
        bar.classList.add('bg-success');
        badge.className = 'badge text-bg-success';
        badge.textContent = `Honors (${score}/100)`;
        summary.textContent = 'Strong standing — eligible for Honors & Startup Incubator.';
      } else if (score >= 60) {
        bar.classList.add('bg-primary');
        badge.className = 'badge text-bg-primary';
        badge.textContent = `Good Standing (${score}/100)`;
        summary.textContent = 'On track — add another AI/Web project to reach Honors.';
      } else {
        bar.classList.add('bg-warning');
        badge.className = 'badge text-bg-warning';
        badge.textContent = `Needs Attention (${score}/100)`;
        summary.textContent = 'Boost attendance above 75% and schedule faculty mentoring.';
      }
    }

    [gpaEl, attEl, projEl].forEach((el) => el.addEventListener('input', update));
    update();
  }

  async function loadTelemetry() {
    try {
      const [stats, health] = await Promise.all([
        apiFetch('/api/students/stats'),
        apiFetch('/api/health'),
      ]);
      document.getElementById('heroTotalStudents').textContent = stats.totalStudents;
      document.getElementById('heroAvgGpa').textContent = stats.avgGpa;
      document.getElementById('heroAvgAttendance').textContent = `${stats.avgAttendance}%`;

      const dbBadge = document.getElementById('liveDbBadge');
      dbBadge.textContent = health.mongoConnected ? 'MongoDB Live' : 'Local Store Ready';
      dbBadge.className = health.mongoConnected ? 'badge text-bg-success' : 'badge text-bg-info';

      const hasGemini = health.aiProviders?.gemini;
      const hasOpenAI = health.aiProviders?.openai;
      document.getElementById('heroAiStatus').textContent = hasGemini ? 'Gemini AI' : hasOpenAI ? 'OpenAI' : 'Public AI';
    } catch (err) {
      console.warn('Telemetry load failed:', err.message);
    }
  }

  async function loadTasks() {
    const container = document.getElementById('taskListContainer');
    try {
      const data = await apiFetch('/api/tasks');
      const allTasks = data.items || [];
      const pendingCount = allTasks.filter((t) => !t.completed).length;
      document.getElementById('taskCountBadge').textContent = `${pendingCount} open / ${allTasks.length} total`;

      const filtered =
        activeTaskFilter === 'pending'
          ? allTasks.filter((t) => !t.completed)
          : activeTaskFilter === 'done'
            ? allTasks.filter((t) => t.completed)
            : allTasks;

      if (!filtered.length) {
        container.innerHTML = `<div class="text-secondary small">No ${activeTaskFilter === 'all' ? '' : activeTaskFilter + ' '}tasks yet. Add one above!</div>`;
        return;
      }

      const priorityBadge = (p) => {
        const cls = p === 'High' ? 'danger' : p === 'Low' ? 'secondary' : 'warning';
        return `<span class="badge bg-${cls}-subtle text-${cls}">${escapeHtml(p || 'Medium')}</span>`;
      };

      container.innerHTML = filtered
        .map(
          (t) => `
        <div class="d-flex align-items-center justify-content-between p-2 rounded-3 border bg-body-tertiary">
          <div class="d-flex align-items-center gap-2">
            <input class="form-check-input task-toggle" type="checkbox" data-id="${t._id}" ${t.completed ? 'checked' : ''} />
            <div>
              <div class="small fw-semibold ${t.completed ? 'text-decoration-line-through text-secondary' : ''}">${escapeHtml(t.title)}</div>
              <div class="d-flex align-items-center gap-1 mt-1">
                <span class="badge bg-secondary-subtle text-secondary">${escapeHtml(t.category)}</span>
                ${priorityBadge(t.priority)}
              </div>
            </div>
          </div>
          <button class="btn btn-sm btn-outline-danger task-delete" type="button" data-id="${t._id}" title="Delete task">
            <i class="bi bi-trash"></i>
          </button>
        </div>`
        )
        .join('');

      container.querySelectorAll('.task-toggle').forEach((cb) => {
        cb.addEventListener('change', async () => {
          try {
            await apiFetch(`/api/tasks/${cb.dataset.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ completed: cb.checked }),
            });
            loadTasks();
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      });

      container.querySelectorAll('.task-delete').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await apiFetch(`/api/tasks/${btn.dataset.id}`, { method: 'DELETE' });
            showToast('Task deleted.', 'info');
            loadTasks();
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="text-danger small">${escapeHtml(err.message)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderFeatures('all');
    initDomCalculator();
    loadTelemetry();
    loadTasks();

    document.querySelectorAll('.feature-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.feature-filter-btn').forEach((b) => {
          b.className = 'nav-link feature-filter-btn';
        });
        btn.className = 'nav-link active feature-filter-btn';
        renderFeatures(btn.dataset.filter);
      });
    });

    document.getElementById('openChatShortcut')?.addEventListener('click', () => {
      document.getElementById('sparkBotFab')?.click();
    });

    document.querySelectorAll('.task-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.task-filter-btn').forEach((b) => b.classList.remove('active', 'btn-primary'));
        document.querySelectorAll('.task-filter-btn').forEach((b) => b.classList.add('btn-outline-secondary'));
        btn.classList.remove('btn-outline-secondary');
        btn.classList.add('active', 'btn-primary');
        activeTaskFilter = btn.dataset.tfilter;
        loadTasks();
      });
    });

    document.getElementById('quickTaskForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const titleInput = document.getElementById('taskTitleInput');
      const category = document.getElementById('taskCatSelect').value;
      const priority = document.getElementById('taskPrioritySelect')?.value || 'Medium';
      try {
        await apiFetch('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({ title: titleInput.value, category, priority }),
        });
        titleInput.value = '';
        showToast('Task added to database!', 'success');
        loadTasks();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });
  });
})();
