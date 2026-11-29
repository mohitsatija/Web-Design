(function () {
  const { apiFetch, escapeHtml } = window.CampusSpark;

  async function loadDiagnostics() {
    const metricsGrid = document.getElementById('diagMetricsGrid');
    const checksList = document.getElementById('securityChecksList');
    try {
      const data = await apiFetch('/api/diagnostics');
      const m = data.metrics;
      metricsGrid.innerHTML = `
        <div class="col-6">
          <div class="p-2 rounded bg-body-tertiary border">
            <div class="small text-secondary">Avg Latency</div>
            <div class="fw-bold text-primary">${m.avgLatencyMs} ms</div>
          </div>
        </div>
        <div class="col-6">
          <div class="p-2 rounded bg-body-tertiary border">
            <div class="small text-secondary">Total Requests</div>
            <div class="fw-bold text-info">${m.totalRequests}</div>
          </div>
        </div>
        <div class="col-6">
          <div class="p-2 rounded bg-body-tertiary border">
            <div class="small text-secondary">Memory RSS</div>
            <div class="fw-bold text-success">${m.memoryRssMb} MB</div>
          </div>
        </div>
        <div class="col-6">
          <div class="p-2 rounded bg-body-tertiary border">
            <div class="small text-secondary">Database Mode</div>
            <div class="fw-bold">${escapeHtml(data.dbMode)}</div>
          </div>
        </div>
      `;

      checksList.innerHTML = (data.securityChecks || [])
        .map(
          (c) => `
        <li class="list-group-item d-flex justify-content-between align-items-center px-0">
          <span>${escapeHtml(c.check)}</span>
          <span class="badge text-bg-success">${escapeHtml(c.status.toUpperCase())}</span>
        </li>`
        )
        .join('');
    } catch (err) {
      metricsGrid.innerHTML = `<div class="text-danger small">${escapeHtml(err.message)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadDiagnostics();
    document.getElementById('refreshDiagBtn').addEventListener('click', loadDiagnostics);

    const preset = document.getElementById('apiPresetPath');
    const methodSel = document.getElementById('apiMethod');
    preset.addEventListener('change', () => {
      methodSel.value = preset.value.startsWith('/api/ai/t') || preset.value.startsWith('/api/ai/c') ? 'POST' : 'GET';
    });

    document.getElementById('sendApiTestBtn').addEventListener('click', async () => {
      const method = methodSel.value;
      const path = preset.value;
      const out = document.getElementById('apiTestOutput');
      const badge = document.getElementById('apiTestStatusBadge');

      const start = performance.now();
      try {
        const opts = { method };
        if (method === 'POST') {
          opts.body = document.getElementById('apiRequestBody').value;
        }
        const data = await apiFetch(path, opts);
        const ms = (performance.now() - start).toFixed(1);
        badge.className = 'badge text-bg-success';
        badge.textContent = `200 OK • ${ms} ms`;
        out.textContent = JSON.stringify(data, null, 2);
        loadDiagnostics();
      } catch (err) {
        badge.className = 'badge text-bg-danger';
        badge.textContent = 'Error';
        out.textContent = err.message;
      }
    });
  });
})();
