(function () {
  const { apiFetch, showToast, escapeHtml, renderMarkdown } = window.CampusSpark;
  let currentStudents = [];
  let lastStats = null;
  let modalInstance = null;
  let insightModalInstance = null;
  let deleteModalInstance = null;
  let pendingDeleteId = null;
  let searchTimer = null;

  function statusBadge(status) {
    const map = {
      Honors: 'success',
      Active: 'primary',
      Probation: 'warning',
      Graduated: 'secondary',
    };
    return `<span class="badge text-bg-${map[status] || 'secondary'}">${escapeHtml(status)}</span>`;
  }

  async function loadStats() {
    const stats = await apiFetch('/api/students/stats');
    lastStats = stats;
    document.getElementById('statTotal').textContent = stats.totalStudents;
    document.getElementById('statAvgGpa').textContent = stats.avgGpa;
    document.getElementById('statAvgAtt').textContent = `${stats.avgAttendance}%`;
    document.getElementById('statHonors').textContent = stats.byStatus?.Honors || 0;

    const deptContainer = document.getElementById('deptDistributionBar');
    const deptCountLabel = document.getElementById('deptSummaryCount');
    if (deptContainer) {
      const entries = Object.entries(stats.byDepartment || {});
      deptCountLabel.textContent = `${entries.length} active department(s)`;
      if (!entries.length) {
        deptContainer.innerHTML = '<div class="col-12 small text-secondary">No department data yet.</div>';
      } else {
        const total = Math.max(1, stats.totalStudents || 1);
        deptContainer.innerHTML = entries
          .map(([dept, count]) => {
            const pct = Math.round((count / total) * 100);
            return `
              <div class="col-6 col-md-4 col-lg">
                <div class="metric-chip p-2">
                  <div class="d-flex justify-content-between small mb-1">
                    <span class="fw-semibold text-truncate" title="${escapeHtml(dept)}">${escapeHtml(dept)}</span>
                    <span class="text-primary fw-bold tabular-nums">${count}</span>
                  </div>
                  <div class="progress rounded-pill" style="height:5px;">
                    <div class="progress-bar bg-primary rounded-pill" style="width:${pct}%;"></div>
                  </div>
                </div>
              </div>`;
          })
          .join('');
      }
    }
  }

  async function loadStudents() {
    const q = document.getElementById('studentSearch').value.trim();
    const department = document.getElementById('deptFilter').value;
    const status = document.getElementById('statusFilter').value;
    const [sortBy, order] = document.getElementById('sortFilter').value.split(':');

    const params = new URLSearchParams({ q, department, status, sortBy, order });
    const data = await apiFetch(`/api/students?${params.toString()}`);
    currentStudents = data.items || [];

    const tbody = document.getElementById('studentsTableBody');
    if (!currentStudents.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="text-center py-4 text-secondary">No matching student records found.</td></tr>';
      return;
    }

    tbody.innerHTML = currentStudents
      .map((s) => {
        const initials = String(s.name || 'ST')
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0].toUpperCase())
          .join('');
        const att = Math.max(0, Math.min(100, Number(s.attendance) || 0));
        const attColor = att >= 85 ? 'success' : att >= 75 ? 'primary' : 'warning';
        return `
      <tr>
        <td><code class="px-2 py-1 rounded bg-body-tertiary">${escapeHtml(s.rollNumber)}</code></td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <span class="student-avatar">${escapeHtml(initials)}</span>
            <div>
              <div class="fw-semibold">${escapeHtml(s.name)}</div>
              <div class="small text-secondary">${escapeHtml(s.email)}</div>
            </div>
          </div>
        </td>
        <td>${escapeHtml(s.department)}</td>
        <td><span class="badge rounded-pill bg-secondary-subtle text-secondary">Sem ${s.semester}</span></td>
        <td><strong class="tabular-nums">${Number(s.gpa).toFixed(1)}</strong></td>
        <td style="min-width:110px;">
          <div class="d-flex align-items-center gap-2">
            <div class="progress flex-grow-1 rounded-pill" style="height:6px;">
              <div class="progress-bar bg-${attColor} rounded-pill" style="width:${att}%;"></div>
            </div>
            <span class="small fw-semibold tabular-nums">${att}%</span>
          </div>
        </td>
        <td>${statusBadge(s.status)}</td>
        <td>
          ${(s.skills || [])
            .slice(0, 3)
            .map((sk) => `<span class="badge rounded-pill bg-primary-subtle text-primary me-1">${escapeHtml(sk)}</span>`)
            .join('')}
        </td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-info me-1 ai-student-btn" type="button" data-id="${s._id}" title="AI Advisor Insight">
            <i class="bi bi-stars"></i>
          </button>
          <button class="btn btn-sm btn-outline-primary me-1 edit-student-btn" type="button" data-id="${s._id}" title="Edit student">
            <i class="bi bi-pencil"></i>
          </button>
          <button class="btn btn-sm btn-outline-danger delete-student-btn" type="button" data-id="${s._id}" title="Delete student">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      </tr>`;
      })
      .join('');

    tbody.querySelectorAll('.ai-student-btn').forEach((btn) => {
      btn.addEventListener('click', () => openStudentAiInsight(btn.dataset.id));
    });
    tbody.querySelectorAll('.edit-student-btn').forEach((btn) => {
      btn.addEventListener('click', () => openEditModal(btn.dataset.id));
    });
    tbody.querySelectorAll('.delete-student-btn').forEach((btn) => {
      btn.addEventListener('click', () => openDeleteModal(btn.dataset.id));
    });
  }

  function resetForm() {
    const form = document.getElementById('studentForm');
    form.reset();
    form.classList.remove('was-validated');
    document.getElementById('studentIdField').value = '';
    document.getElementById('studentModalTitle').textContent = 'Add Student';
  }

  function openEditModal(id) {
    const student = currentStudents.find((s) => s._id === id);
    if (!student) return;
    resetForm();
    document.getElementById('studentModalTitle').textContent = `Edit ${student.name}`;
    document.getElementById('studentIdField').value = student._id;
    document.getElementById('rollNumber').value = student.rollNumber;
    document.getElementById('studentName').value = student.name;
    document.getElementById('studentEmail').value = student.email;
    document.getElementById('department').value = student.department;
    document.getElementById('semester').value = student.semester;
    document.getElementById('status').value = student.status;
    document.getElementById('gpa').value = student.gpa;
    document.getElementById('attendance').value = student.attendance;
    document.getElementById('skills').value = (student.skills || []).join(', ');
    modalInstance.show();
  }

  async function openStudentAiInsight(id) {
    const student = currentStudents.find((s) => s._id === id);
    if (!student) return;
    document.getElementById('aiInsightTitle').innerHTML = `<i class="bi bi-stars text-primary me-2"></i>AI Advisor: ${escapeHtml(student.name)}`;
    document.getElementById('aiInsightBadge').textContent = 'Generating AI advice...';
    document.getElementById('aiInsightBody').innerHTML = '<div class="d-flex align-items-center gap-2 text-secondary"><div class="spinner-border spinner-border-sm text-primary"></div><span>Analyzing academic &amp; placement profile...</span></div>';
    insightModalInstance.show();

    const prompt = `Give concise, actionable academic and placement advice (3 bullet points + 1 recommended project idea) for student ${student.name} (${student.department}, Semester ${student.semester}, GPA ${student.gpa}/10, Attendance ${student.attendance}%, Status: ${student.status}, Skills: ${(student.skills || []).join(', ') || 'General'}).`;
    try {
      const res = await apiFetch('/api/ai/text', {
        method: 'POST',
        body: JSON.stringify({ prompt, tone: 'academic', maxLength: 'short' }),
      });
      document.getElementById('aiInsightBadge').textContent = `${res.provider} (${res.mode})`;
      document.getElementById('aiInsightBody').innerHTML = renderMarkdown(res.output);
    } catch (err) {
      document.getElementById('aiInsightBadge').textContent = 'Error';
      document.getElementById('aiInsightBody').textContent = err.message;
    }
  }

  async function openCohortAiInsight() {
    const stats = lastStats || { totalStudents: currentStudents.length, avgGpa: 0, avgAttendance: 0, byStatus: {} };
    document.getElementById('aiInsightTitle').innerHTML = '<i class="bi bi-stars text-primary me-2"></i>AI Cohort Performance Summary';
    document.getElementById('aiInsightBadge').textContent = 'Analyzing cohort...';
    document.getElementById('aiInsightBody').innerHTML = '<div class="d-flex align-items-center gap-2 text-secondary"><div class="spinner-border spinner-border-sm text-primary"></div><span>Generating cohort summary...</span></div>';
    insightModalInstance.show();

    const prompt = `Summarize this university student cohort and provide 3 faculty action items: Total students ${stats.totalStudents}, Average GPA ${stats.avgGpa}/10, Average Attendance ${stats.avgAttendance}%, Honors: ${stats.byStatus?.Honors || 0}, Probation: ${stats.byStatus?.Probation || 0}.`;
    try {
      const res = await apiFetch('/api/ai/text', {
        method: 'POST',
        body: JSON.stringify({ prompt, tone: 'clear', maxLength: 'medium' }),
      });
      document.getElementById('aiInsightBadge').textContent = `${res.provider} (${res.mode})`;
      document.getElementById('aiInsightBody').innerHTML = renderMarkdown(res.output);
    } catch (err) {
      document.getElementById('aiInsightBadge').textContent = 'Error';
      document.getElementById('aiInsightBody').textContent = err.message;
    }
  }

  function openDeleteModal(id) {
    const student = currentStudents.find((s) => s._id === id);
    pendingDeleteId = id;
    document.getElementById('deleteStudentName').textContent = student ? `${student.name} (${student.rollNumber})` : 'this student';
    deleteModalInstance.show();
  }

  async function confirmDelete() {
    if (!pendingDeleteId) return;
    try {
      await apiFetch(`/api/students/${pendingDeleteId}`, { method: 'DELETE' });
      deleteModalInstance.hide();
      pendingDeleteId = null;
      showToast('Student deleted.', 'info');
      await Promise.all([loadStats(), loadStudents()]);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  function exportCsv() {
    if (!currentStudents.length) {
      showToast('No records to export.', 'warning');
      return;
    }
    const headers = ['RollNumber', 'Name', 'Email', 'Department', 'Semester', 'GPA', 'Attendance', 'Status', 'Skills'];
    const rows = currentStudents.map((s) => [
      s.rollNumber,
      s.name,
      s.email,
      s.department,
      s.semester,
      s.gpa,
      s.attendance,
      s.status,
      (s.skills || []).join(' | '),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mohitsatijaweb-students.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  document.addEventListener('DOMContentLoaded', () => {
    modalInstance = new bootstrap.Modal(document.getElementById('studentModal'));
    insightModalInstance = new bootstrap.Modal(document.getElementById('aiInsightModal'));
    deleteModalInstance = new bootstrap.Modal(document.getElementById('deleteConfirmModal'));
    loadStats();
    loadStudents();

    document.getElementById('openAddStudentBtn').addEventListener('click', resetForm);
    document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);
    document.getElementById('aiCohortBtn').addEventListener('click', openCohortAiInsight);
    document.getElementById('confirmDeleteBtn').addEventListener('click', confirmDelete);

    document.getElementById('studentSearch').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadStudents, 200);
    });
    ['deptFilter', 'statusFilter', 'sortFilter'].forEach((id) => {
      document.getElementById(id).addEventListener('change', loadStudents);
    });

    const form = document.getElementById('studentForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      form.classList.add('was-validated');
      if (!form.checkValidity()) return;

      const id = document.getElementById('studentIdField').value;
      const payload = {
        rollNumber: document.getElementById('rollNumber').value.trim(),
        name: document.getElementById('studentName').value.trim(),
        email: document.getElementById('studentEmail').value.trim(),
        department: document.getElementById('department').value,
        semester: Number(document.getElementById('semester').value),
        status: document.getElementById('status').value,
        gpa: Number(document.getElementById('gpa').value),
        attendance: Number(document.getElementById('attendance').value),
        skills: document.getElementById('skills').value,
      };

      try {
        if (id) {
          await apiFetch(`/api/students/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
          showToast('Student record updated!', 'success');
        } else {
          await apiFetch('/api/students', { method: 'POST', body: JSON.stringify(payload) });
          showToast('Student added!', 'success');
        }
        modalInstance.hide();
        await Promise.all([loadStats(), loadStudents()]);
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });
  });
})();
