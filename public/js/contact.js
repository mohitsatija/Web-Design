(function () {
  const { apiFetch, showToast, escapeHtml } = window.CampusSpark;

  async function loadInquiries() {
    const list = document.getElementById('inquiriesList');
    try {
      const data = await apiFetch('/api/inquiries');
      if (!data.items.length) {
        list.innerHTML = '<div class="text-secondary small">No inquiries submitted yet. Submit the form to test database persistence!</div>';
        return;
      }
      list.innerHTML = data.items
        .map(
          (i) => `
        <div class="metric-chip p-3">
          <div class="d-flex justify-content-between align-items-center mb-1 gap-2">
            <strong>${escapeHtml(i.name)}</strong>
            <div class="d-flex align-items-center gap-2">
              <span class="badge rounded-pill bg-primary-subtle text-primary">${escapeHtml(i.topic)}</span>
              <button class="btn btn-sm btn-outline-danger py-0 px-2 delete-inquiry-btn" type="button" data-id="${i._id}" title="Delete inquiry">
                <i class="bi bi-trash"></i>
              </button>
            </div>
          </div>
          <div class="small text-secondary mb-1">${escapeHtml(i.email)} ${i.phone ? `• ${escapeHtml(i.phone)}` : ''} ${i.createdAt ? `• ${new Date(i.createdAt).toLocaleString()}` : ''}</div>
          <div class="small">${escapeHtml(i.message)}</div>
        </div>`
        )
        .join('');

      list.querySelectorAll('.delete-inquiry-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await apiFetch(`/api/inquiries/${btn.dataset.id}`, { method: 'DELETE' });
            showToast('Inquiry removed.', 'info');
            loadInquiries();
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      });
    } catch (err) {
      list.innerHTML = `<div class="text-danger small">${escapeHtml(err.message)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadInquiries();

    const msgInput = document.getElementById('contactMessage');
    const counter = document.getElementById('msgCharCount');
    msgInput.addEventListener('input', () => {
      counter.textContent = `${msgInput.value.length} / 2000`;
    });

    const form = document.getElementById('contactForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      form.classList.add('was-validated');
      if (!form.checkValidity()) return;

      try {
        await apiFetch('/api/inquiries', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('contactName').value.trim(),
            email: document.getElementById('contactEmail').value.trim(),
            phone: document.getElementById('contactPhone').value.trim(),
            topic: document.getElementById('contactTopic').value,
            message: msgInput.value.trim(),
          }),
        });
        form.reset();
        form.classList.remove('was-validated');
        counter.textContent = '0 / 2000';
        showToast('Inquiry submitted & saved!', 'success');
        loadInquiries();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });
  });
})();
