(function () {
  const { apiFetch, getAuth, escapeHtml } = window.CampusSpark;

  const PRESET_BODIES = {
    '/api/auth/login': JSON.stringify({ email: 'admin@mohitsatija.dev', password: 'Admin@123' }, null, 2),
    '/api/students': JSON.stringify(
      {
        rollNumber: `CS2026-${Math.floor(100 + Math.random() * 899)}`,
        name: 'Mohit Satija Demo',
        email: 'demo@mohitsatija.edu',
        department: 'Computer Science',
        semester: 6,
        gpa: 9.1,
        attendance: 94,
        status: 'Honors',
        skills: ['Node.js', 'MongoDB', 'Gemini AI'],
      },
      null,
      2
    ),
    '/api/ai/text': JSON.stringify({ prompt: 'Summarize REST API best practices in 3 bullets', tone: 'clear' }, null, 2),
    '/api/ai/chat': JSON.stringify({ message: 'What are JECRC University placements?' }, null, 2),
    '/api/ai/content': JSON.stringify({ contentType: 'social', topic: 'MohitSatijaWeb Launch', tone: 'energetic' }, null, 2),
    '/api/ai/image/generate': JSON.stringify({ prompt: 'Modern AI campus lab', style: 'digital-art' }, null, 2),
  };

  function updateAuthPill() {
    const pill = document.getElementById('apiAuthStatusPill');
    if (!pill) return;
    const { user } = getAuth();
    if (user) {
      pill.className = 'badge rounded-pill bg-success-subtle text-success';
      pill.textContent = `JWT Active (${user.role})`;
    } else {
      pill.className = 'badge rounded-pill bg-secondary-subtle text-secondary';
      pill.textContent = 'Guest Session (No JWT)';
    }
  }

  async function loadDiagnostics() {
    const metricsGrid = document.getElementById('diagMetricsGrid');
    const checksList = document.getElementById('securityChecksList');
    const sparkline = document.getElementById('latencySparkline');
    const uptimeLabel = document.getElementById('uptimeLabel');
    try {
      const data = await apiFetch('/api/diagnostics');
      const m = data.metrics;
      if (uptimeLabel) uptimeLabel.textContent = `Uptime: ${m.uptimeSeconds}s`;
      metricsGrid.innerHTML = `
        <div class="col-6">
          <div class="metric-chip p-3">
            <div class="small text-secondary">Avg Latency</div>
            <div class="fs-5 fw-bold text-primary tabular-nums">${m.avgLatencyMs} ms</div>
          </div>
        </div>
        <div class="col-6">
          <div class="metric-chip p-3">
            <div class="small text-secondary">Total Requests</div>
            <div class="fs-5 fw-bold text-info tabular-nums">${m.totalRequests}</div>
          </div>
        </div>
        <div class="col-6">
          <div class="metric-chip p-3">
            <div class="small text-secondary">Memory RSS</div>
            <div class="fs-5 fw-bold text-success tabular-nums">${m.memoryRssMb} MB</div>
          </div>
        </div>
        <div class="col-6">
          <div class="metric-chip p-3">
            <div class="small text-secondary">Database Mode</div>
            <div class="fs-5 fw-bold">${escapeHtml(data.dbMode)}</div>
          </div>
        </div>
      `;

      if (sparkline) {
        const samples = m.recentLatencyMs || [];
        const maxMs = Math.max(5, ...samples);
        sparkline.innerHTML = samples.length
          ? samples
              .slice(-24)
              .map((ms) => {
                const h = Math.max(12, Math.round((ms / maxMs) * 100));
                return `<div class="latency-bar" style="height:${h}%;" title="${ms} ms"></div>`;
              })
              .join('')
          : '<span class="small text-secondary m-auto">No samples yet</span>';
      }

      checksList.innerHTML = (data.securityChecks || [])
        .map(
          (c) => `
        <li class="list-group-item bg-transparent d-flex justify-content-between align-items-center px-0 py-2">
          <span><i class="bi bi-check-circle-fill text-success me-2"></i>${escapeHtml(c.check)}</span>
          <span class="badge rounded-pill text-bg-success">${escapeHtml(c.status.toUpperCase())}</span>
        </li>`
        )
        .join('');
    } catch (err) {
      metricsGrid.innerHTML = `<div class="text-danger small">${escapeHtml(err.message)}</div>`;
    }
  }

  async function runLiveSecurityProbe() {
    const out = document.getElementById('securityAuditOutput');
    out.classList.remove('d-none');
    out.innerHTML = '<span class="text-secondary">Running live security probes...</span>';
    const results = [];

    // 1. Check security headers & compression
    try {
      const res = await fetch('/api/health');
      const hasXContent = Boolean(res.headers.get('x-content-type-options'));
      const hasRespTime = Boolean(res.headers.get('x-response-time'));
      results.push({
        name: 'Helmet & Performance Headers',
        pass: res.ok && hasXContent && hasRespTime,
        detail: `X-Content-Type-Options=${hasXContent}, X-Response-Time=${res.headers.get('x-response-time') || 'missing'}`,
      });
    } catch (e) {
      results.push({ name: 'Helmet & Performance Headers', pass: false, detail: e.message });
    }

    // 2. Check unauthenticated JWT gate
    try {
      const res = await fetch('/api/auth/me');
      results.push({
        name: 'Unauthenticated JWT Gate (/api/auth/me)',
        pass: res.status === 401,
        detail: `Returned HTTP ${res.status} (expected 401)`,
      });
    } catch (e) {
      results.push({ name: 'Unauthenticated JWT Gate', pass: false, detail: e.message });
    }

    // 3. Check XSS / NoSQL sanitizer on POST body
    try {
      const res = await apiFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ title: '<script>alert(1)</script>Audit Check', $gt: 'injected' }),
      });
      const cleanTitle = res.task?.title || '';
      const passed = !cleanTitle.includes('<') && !cleanTitle.includes('>') && res.task?.$gt === undefined;
      if (res.task?._id) {
        await apiFetch(`/api/tasks/${res.task._id}`, { method: 'DELETE' });
      }
      results.push({
        name: 'XSS & NoSQL Operator Sanitizer',
        pass: passed,
        detail: `Sanitized title: "${cleanTitle}"`,
      });
    } catch (e) {
      results.push({ name: 'XSS & NoSQL Operator Sanitizer', pass: false, detail: e.message });
    }

    out.innerHTML = results
      .map(
        (r) => `
      <div class="p-2 rounded-3 mb-1 border ${r.pass ? 'border-success-subtle bg-success-subtle text-success' : 'border-danger-subtle bg-danger-subtle text-danger'}">
        <div class="fw-semibold"><i class="bi ${r.pass ? 'bi-check-circle-fill' : 'bi-x-circle-fill'} me-1"></i>${escapeHtml(r.name)}</div>
        <div class="opacity-75">${escapeHtml(r.detail)}</div>
      </div>`
      )
      .join('');
    loadDiagnostics();
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateAuthPill();
    window.addEventListener('campusspark:authchange', updateAuthPill);
    loadDiagnostics();
    document.getElementById('refreshDiagBtn').addEventListener('click', loadDiagnostics);
    document.getElementById('runSecurityAuditBtn').addEventListener('click', runLiveSecurityProbe);

    const preset = document.getElementById('apiPresetPath');
    const methodSel = document.getElementById('apiMethod');
    const pathInput = document.getElementById('apiPathInput');
    const bodyInput = document.getElementById('apiRequestBody');

    preset.addEventListener('change', () => {
      const [method, path] = preset.value.split('|');
      methodSel.value = method;
      pathInput.value = path;
      if (PRESET_BODIES[path]) {
        bodyInput.value = PRESET_BODIES[path];
      }
    });

    document.getElementById('sendApiTestBtn').addEventListener('click', async () => {
      const method = methodSel.value;
      const path = pathInput.value.trim() || '/api/health';
      const out = document.getElementById('apiTestOutput');
      const badge = document.getElementById('apiTestStatusBadge');

      const start = performance.now();
      try {
        const opts = { method };
        if (['POST', 'PUT', 'PATCH'].includes(method)) {
          opts.body = bodyInput.value;
        }
        const data = await apiFetch(path, opts);
        const ms = (performance.now() - start).toFixed(1);
        badge.className = 'badge rounded-pill text-bg-success';
        badge.textContent = `200 OK • ${ms} ms`;
        out.textContent = JSON.stringify(data, null, 2);
        loadDiagnostics();
      } catch (err) {
        badge.className = 'badge rounded-pill text-bg-danger';
        badge.textContent = 'Error';
        out.textContent = err.message;
      }
    });
  });
})();
