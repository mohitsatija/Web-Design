(function () {
  const { apiFetch, showToast, escapeHtml } = window.CampusSpark;
  let uploadedImage = null;

  async function loadProviderStatus() {
    try {
      const data = await apiFetch('/api/ai/status');
      const p = data.providers || {};
      const badge = document.getElementById('aiProviderBadge');
      if (p.gemini) {
        badge.className = 'badge text-bg-success px-3 py-2';
        badge.textContent = 'Google Gemini Live + Pollinations';
      } else if (p.openai) {
        badge.className = 'badge text-bg-success px-3 py-2';
        badge.textContent = 'OpenAI Live + Pollinations';
      } else {
        badge.className = 'badge text-bg-info px-3 py-2';
        badge.textContent = 'Smart Local AI + Pollinations Public API';
      }
    } catch {
      // ignore
    }
  }

  function copyOutput(elId) {
    const text = document.getElementById(elId).textContent;
    navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard!', 'success'));
  }

  function handleFileSelection(file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'warning');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast('Image must be under 4 MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      uploadedImage = {
        dataUrl: reader.result,
        mimeType: file.type,
        filename: file.name,
      };
      document.getElementById('captionPreviewImg').src = reader.result;
      document.getElementById('captionPreviewBox').classList.remove('d-none');
    };
    reader.readAsDataURL(file);
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadProviderStatus();

    // 1. Text Generation (#9)
    document.getElementById('aiTextForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const out = document.getElementById('aiTextOutput');
      const badge = document.getElementById('textMetaBadge');
      out.textContent = 'Generating response...';
      try {
        const res = await apiFetch('/api/ai/text', {
          method: 'POST',
          body: JSON.stringify({
            prompt: document.getElementById('textPrompt').value,
            tone: document.getElementById('textTone').value,
            maxLength: document.getElementById('textLength').value,
          }),
        });
        out.textContent = res.output;
        badge.textContent = `${res.provider} (${res.mode})`;
      } catch (err) {
        out.textContent = err.message;
        showToast(err.message, 'danger');
      }
    });
    document.getElementById('copyTextBtn').addEventListener('click', () => copyOutput('aiTextOutput'));

    // 2. Content Generation (#11)
    document.getElementById('aiContentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const out = document.getElementById('aiContentOutput');
      const badge = document.getElementById('contentMetaBadge');
      out.textContent = 'Drafting content...';
      try {
        const res = await apiFetch('/api/ai/content', {
          method: 'POST',
          body: JSON.stringify({
            contentType: document.getElementById('contentType').value,
            topic: document.getElementById('contentTopic').value,
            tone: document.getElementById('contentTone').value,
            audience: document.getElementById('contentAudience').value,
          }),
        });
        out.textContent = res.output;
        badge.textContent = `${res.contentType.toUpperCase()} • ${res.provider}`;
      } catch (err) {
        out.textContent = err.message;
        showToast(err.message, 'danger');
      }
    });
    document.getElementById('copyContentBtn').addEventListener('click', () => copyOutput('aiContentOutput'));
    document.getElementById('downloadContentBtn').addEventListener('click', () => {
      const text = document.getElementById('aiContentOutput').textContent;
      const blob = new Blob([text], { type: 'text/markdown;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'generated-content.md';
      a.click();
      URL.revokeObjectURL(url);
    });

    // 3. AI Image Generator (#12)
    document.getElementById('aiImgGenForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const stage = document.getElementById('imgGenStage');
      const badge = document.getElementById('imgGenMetaBadge');
      const dl = document.getElementById('downloadImgLink');
      stage.innerHTML = '<div class="spinner-border text-primary" role="status"></div><span class="ms-2">Generating AI image...</span>';
      dl.classList.add('d-none');

      try {
        const res = await apiFetch('/api/ai/image/generate', {
          method: 'POST',
          body: JSON.stringify({
            prompt: document.getElementById('imgPrompt').value,
            style: document.getElementById('imgStyle').value,
          }),
        });
        badge.textContent = `${res.provider} (${res.model})`;
        dl.href = res.imageUrl;
        dl.classList.remove('d-none');

        const img = new Image();
        img.className = 'img-fluid rounded-3 shadow-sm';
        img.alt = res.prompt;
        img.onload = () => {
          stage.innerHTML = '';
          stage.appendChild(img);
        };
        img.onerror = () => {
          // Graceful offline SVG fallback if external image host is unreachable
          stage.innerHTML = `
            <div class="p-4 text-center">
              <div class="alert alert-info mb-2">Public AI image URL generated, but external image host is unreachable offline.</div>
              <code class="small">${escapeHtml(res.imageUrl)}</code>
            </div>`;
        };
        img.src = res.imageUrl;
      } catch (err) {
        stage.innerHTML = `<div class="text-danger">${escapeHtml(err.message)}</div>`;
      }
    });

    // 4. AI Image Captioning (#12)
    const dropZone = document.getElementById('captionDropZone');
    const fileInput = document.getElementById('captionFileInput');

    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      handleFileSelection(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', () => handleFileSelection(fileInput.files[0]));

    document.getElementById('aiImgCapForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!uploadedImage) {
        showToast('Please select or drop an image first.', 'warning');
        return;
      }
      const out = document.getElementById('aiCaptionOutput');
      const badge = document.getElementById('imgCapMetaBadge');
      out.textContent = 'Analyzing image...';
      try {
        const res = await apiFetch('/api/ai/image/caption', {
          method: 'POST',
          body: JSON.stringify({
            imageBase64: uploadedImage.dataUrl,
            mimeType: uploadedImage.mimeType,
            filename: uploadedImage.filename,
            hint: document.getElementById('captionHint').value,
          }),
        });
        out.textContent = res.caption;
        badge.textContent = `${res.provider} (${res.mode})`;
      } catch (err) {
        out.textContent = err.message;
        showToast(err.message, 'danger');
      }
    });
  });
})();
