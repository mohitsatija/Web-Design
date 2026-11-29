(function () {
  const { apiFetch, showToast, escapeHtml } = window.CampusSpark;

  const FEATURES = [
    { group: 'frontend', title: 'Responsive Startup Landing UI', desc: 'Bootstrap 5 hero, cards, theme toggle, and responsive grid.', link: '/index.html', icon: 'bi-layout-wtf', color: 'primary' },
    { group: 'frontend', title: 'Interactive JS & DOM Lab', desc: 'Live GPA simulator, dynamic filters, and instant DOM updates.', link: '/index.html', icon: 'bi-sliders', color: 'info' },
    { group: 'frontend', title: 'Multi-Page Navigation & Validation', desc: 'Shared navbar, Students, AI Studio, Auth, Contact, and Docs pages.', link: '/contact.html', icon: 'bi-window-stack', color: 'success' },
    { group: 'backend', title: 'Express + MongoDB CRUD', desc: 'Live task board and student records with Create/Read/Update/Delete.', link: '/students.html', icon: 'bi-database-fill-gear', color: 'primary' },
    { group: 'backend', title: 'JWT Auth & Role Access', desc: 'Register, login, bcrypt password hashing, and role-based session state.', link: '/auth.html', icon: 'bi-shield-lock-fill', color: 'warning' },
    { group: 'backend', title: 'Student Management System', desc: 'Search, filter, sort, GPA/attendance metrics, and CSV export.', link: '/students.html', icon: 'bi-mortarboard-fill', color: 'info' },
    { group: 'ai', title: 'AI Text Generation (Gemini/OpenAI)', desc: 'Prompt-driven AI text generator with tone & length controls.', link: '/ai-studio.html', icon: 'bi-chat-left-text-fill', color: 'primary' },
    { group: 'ai', title: 'SparkBot College/Business Chatbot', desc: 'Persistent floating AI assistant connected to live campus stats.', link: '#chat', icon: 'bi-robot', color: 'success' },
    { group: 'ai', title: 'AI Blog, Email & Social Content', desc: 'Format-aware copywriter with one-click Markdown export.', link: '/ai-studio.html', icon: 'bi-megaphone-fill', color: 'warning' },
    { group: 'ai', title: 'AI Image Gen & Captioning', desc: 'Generate AI artwork and upload images for AI vision captions.', link: '/ai-studio.html', icon: 'bi-image-fill', color: 'danger' },
    { group: 'devops', title: 'REST APIs & Postman Collection', desc: 'Versioned REST endpoints, interactive API explorer, and Postman JSON.', link: '/docs.html', icon: 'bi-braces-asterisk', color: 'info' },
    { group: 'devops', title: 'Cloud Deploy, Tests & Security', desc: 'Vercel/Render configs, Helmet, rate limiter, compression, & audit.', link: '/docs.html', icon: 'bi-cloud-check-fill', color: 'success' },
  ];

  function renderFeatures(filter = 'all') {
    const grid = document.getElementById('featureGrid');
    const items = filter === 'all' ? FEATURES : FEATURES.filter((f) => f.group === filter);
    grid.innerHTML = items
      .map(
        (f) => `
      <div class="col-md-6 col-lg-4">
        <div class="card glass-card hover-lift h-100 p-3">
          <div class="d-flex align-items-start gap-3">
            <div class="feature-icon-box bg-${f.color}-subtle text-${f.color}">
              <i class="bi ${f.icon}"></i>
            </div>
            <div class="flex-grow-1">
              <h6 class="fw-bold mb-1">${escapeHtml(f.title)}</h6>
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

      const hasKey = health.aiProviders?.gemini || health.aiProviders?.openai;
      document.getElementById('heroAiStatus').textContent = hasKey ? 'Cloud AI' : 'Demo AI';
    } catch (err) {
      console.warn('Telemetry load failed:', err.message);
    }
  }

  async function loadTasks() {
    const container = document.getElementById('taskListContainer');
    try {
      const data = await apiFetch('/api/tasks');
      document.getElementById('taskCountBadge').textContent = `${data.total} tasks`;
      if (!data.items.length) {
        container.innerHTML = '<div class="text-secondary small">No tasks yet. Add one above!</div>';
        return;
      }

      container.innerHTML = data.items
        .map(
          (t) => `
        <div class="d-flex align-items-center justify-content-between p-2 rounded-3 border bg-body-tertiary">
          <div class="d-flex align-items-center gap-2">
            <input class="form-check-input task-toggle" type="checkbox" data-id="${t._id}" ${t.completed ? 'checked' : ''} />
            <div>
              <div class="small fw-semibold ${t.completed ? 'text-decoration-line-through text-secondary' : ''}">${escapeHtml(t.title)}</div>
              <span class="badge text-bg-secondary-subtle text-secondary">${escapeHtml(t.category)}</span>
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
          b.className = 'btn btn-sm btn-outline-primary feature-filter-btn';
        });
        btn.className = 'btn btn-sm btn-primary feature-filter-btn';
        renderFeatures(btn.dataset.filter);
      });
    });

    document.getElementById('openChatShortcut')?.addEventListener('click', () => {
      document.getElementById('sparkBotFab')?.click();
    });

    document.getElementById('quickTaskForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const titleInput = document.getElementById('taskTitleInput');
      const category = document.getElementById('taskCatSelect').value;
      try {
        await apiFetch('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({ title: titleInput.value, category }),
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
