(function () {
  const { apiFetch, showToast, escapeHtml } = window.CampusSpark;
  let currentStudents = [];
  let modalInstance = null;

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
    document.getElementById('statTotal').textContent = stats.totalStudents;
    document.getElementById('statAvgGpa').textContent = stats.avgGpa;
    document.getElementById('statAvgAtt').textContent = `${stats.avgAttendance}%`;
    document.getElementById('statHonors').textContent = stats.byStatus?.Honors || 0;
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
      .map(
        (s) => `
      <tr>
        <td><code>${escapeHtml(s.rollNumber)}</code></td>
        <td>
          <div class="fw-semibold">${escapeHtml(s.name)}</div>
          <div class="small text-secondary">${escapeHtml(s.email)}</div>
        </td>
        <td>${escapeHtml(s.department)}</td>
        <td>Sem ${s.semester}</td>
        <td><strong>${Number(s.gpa).toFixed(1)}</strong></td>
        <td>${s.attendance}%</td>
        <td>${statusBadge(s.status)}</td>
        <td>
          ${(s.skills || [])
            .slice(0, 3)
            .map((sk) => `<span class="badge text-bg-light border text-dark me-1">${escapeHtml(sk)}</span>`)
            .join('')}
        </td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-primary me-1 edit-student-btn" type="button" data-id="${s._id}">
            <i class="bi bi-pencil"></i>
          </button>
          <button class="btn btn-sm btn-outline-danger delete-student-btn" type="button" data-id="${s._id}">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('.edit-student-btn').forEach((btn) => {
      btn.addEventListener('click', () => openEditModal(btn.dataset.id));
    });
    tbody.querySelectorAll('.delete-student-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleDelete(btn.dataset.id));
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

  async function handleDelete(id) {
    if (!confirm('Delete this student record?')) return;
    try {
      await apiFetch(`/api/students/${id}`, { method: 'DELETE' });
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
    a.download = 'campusspark-students.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  document.addEventListener('DOMContentLoaded', () => {
    modalInstance = new bootstrap.Modal(document.getElementById('studentModal'));
    loadStats();
    loadStudents();

    document.getElementById('openAddStudentBtn').addEventListener('click', resetForm);
    document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);

    ['studentSearch', 'deptFilter', 'statusFilter', 'sortFilter'].forEach((id) => {
      document.getElementById(id).addEventListener('input', loadStudents);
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
