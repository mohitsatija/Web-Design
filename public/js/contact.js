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
        <div class="p-3 rounded-3 border bg-body-tertiary">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <strong>${escapeHtml(i.name)}</strong>
            <span class="badge text-bg-primary">${escapeHtml(i.topic)}</span>
          </div>
          <div class="small text-secondary mb-1">${escapeHtml(i.email)} ${i.phone ? `• ${escapeHtml(i.phone)}` : ''}</div>
          <div class="small">${escapeHtml(i.message)}</div>
        </div>`
        )
        .join('');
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
