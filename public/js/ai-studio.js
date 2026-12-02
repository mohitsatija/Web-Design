(function () {
  const { apiFetch, showToast, escapeHtml, renderMarkdown } = window.CampusSpark;
  let uploadedImage = null;
  const generatedImagesHistory = [];

  async function loadProviderStatus() {
    try {
      const data = await apiFetch('/api/ai/status');
      const p = data.providers || {};
      const badge = document.getElementById('aiProviderBadge');
      const active = [];
      if (p.gemini) active.push('Gemini Live');
      if (p.openai) active.push('OpenAI Live');
      if (p.huggingface) active.push('Hugging Face Vision');
      badge.className = 'badge rounded-pill text-bg-success px-3 py-2';
      badge.textContent = active.length
        ? `${active.join(' + ')} + Pollinations`
        : 'Live Public AI Active (Pollinations LLM + Flux)';
    } catch {
      // ignore
    }
  }

  function copyOutput(elId) {
    const el = document.getElementById(elId);
    const text = el.dataset.raw || el.textContent;
    navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard!', 'success'));
  }

  function setButtonLoading(btn, loading, idleHtml) {
    if (!btn) return;
    if (loading) {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Generating...';
    } else {
      btn.disabled = false;
      btn.innerHTML = idleHtml;
    }
  }

  function describeRgb(r, g, b) {
    if (r > 190 && g > 190 && b > 190) return 'bright white/light tone';
    if (r < 55 && g < 55 && b < 55) return 'deep dark/charcoal tone';
    if (Math.abs(r - g) < 20 && Math.abs(g - b) < 20) return 'neutral gray/monochrome';
    if (r >= g && r >= b) return g > 130 ? 'warm golden/orange' : 'warm red/crimson';
    if (g >= r && g >= b) return b > 130 ? 'teal/cyan' : 'natural green';
    return r > 130 ? 'violet/purple' : 'cool blue';
  }

  function handleFileSelection(file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'warning');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Image must be under 10 MB.', 'warning');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // Extract lightweight pixel stats for intelligent captioning
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let lumSum = 0;
        const sampleW = Math.min(64, width);
        const sampleH = Math.min(64, height);
        const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
        const pixels = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          rSum += data[i];
          gSum += data[i + 1];
          bSum += data[i + 2];
          lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
        const avgR = Math.round(rSum / pixels);
        const avgG = Math.round(gSum / pixels);
        const avgB = Math.round(bSum / pixels);
        const avgLum = lumSum / pixels;

        const orientation = width > height ? 'landscape' : height > width ? 'portrait' : 'square';
        const brightness = avgLum > 170 ? 'bright' : avgLum < 80 ? 'dark/moody' : 'balanced';

        const compressedUrl = canvas.toDataURL('image/jpeg', 0.85);
        uploadedImage = {
          dataUrl: compressedUrl,
          mimeType: 'image/jpeg',
          filename: file.name,
          metadata: {
            width: img.width,
            height: img.height,
            orientation,
            brightness,
            dominantColor: describeRgb(avgR, avgG, avgB),
          },
        };

        document.getElementById('captionPreviewImg').src = compressedUrl;
        document.getElementById('captionPreviewBox').classList.remove('d-none');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadProviderStatus();

    // 1. Text Generation (#9)
    document.querySelectorAll('.text-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('textPrompt').value = btn.dataset.prompt;
      });
    });

    const textForm = document.getElementById('aiTextForm');
    const textBtn = textForm.querySelector('button[type="submit"]');
    const textBtnIdle = textBtn.innerHTML;
    textForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const promptVal = document.getElementById('textPrompt').value.trim();
      if (promptVal.length < 2) {
        showToast('Please enter a prompt (at least 2 characters).', 'warning');
        return;
      }
      const out = document.getElementById('aiTextOutput');
      const badge = document.getElementById('textMetaBadge');
      out.innerHTML = '<span class="text-secondary fst-italic">Generating AI response...</span>';
      setButtonLoading(textBtn, true, textBtnIdle);
      try {
        const res = await apiFetch('/api/ai/text', {
          method: 'POST',
          body: JSON.stringify({
            prompt: promptVal,
            tone: document.getElementById('textTone').value,
            maxLength: document.getElementById('textLength').value,
          }),
        });
        out.dataset.raw = res.output;
        out.innerHTML = renderMarkdown(res.output);
        badge.textContent = `${res.provider} (${res.mode})`;
      } catch (err) {
        out.textContent = err.message;
        showToast(err.message, 'danger');
      } finally {
        setButtonLoading(textBtn, false, textBtnIdle);
      }
    });
    document.getElementById('copyTextBtn').addEventListener('click', () => copyOutput('aiTextOutput'));

    // 2. Content Generation (#11)
    document.querySelectorAll('.content-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('contentType').value = btn.dataset.type;
        document.getElementById('contentTopic').value = btn.dataset.topic;
      });
    });

    const contentForm = document.getElementById('aiContentForm');
    const contentBtn = contentForm.querySelector('button[type="submit"]');
    const contentBtnIdle = contentBtn.innerHTML;
    contentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const topicVal = document.getElementById('contentTopic').value.trim();
      if (topicVal.length < 2) {
        showToast('Please enter a topic.', 'warning');
        return;
      }
      const out = document.getElementById('aiContentOutput');
      const badge = document.getElementById('contentMetaBadge');
      out.innerHTML = '<span class="text-secondary fst-italic">Drafting content...</span>';
      setButtonLoading(contentBtn, true, contentBtnIdle);
      try {
        const res = await apiFetch('/api/ai/content', {
          method: 'POST',
          body: JSON.stringify({
            contentType: document.getElementById('contentType').value,
            topic: topicVal,
            tone: document.getElementById('contentTone').value,
            audience: document.getElementById('contentAudience').value.trim() || 'general readers',
          }),
        });
        out.dataset.raw = res.output;
        out.innerHTML = renderMarkdown(res.output);
        badge.textContent = `${res.contentType.toUpperCase()} • ${res.provider}`;
      } catch (err) {
        out.textContent = err.message;
        showToast(err.message, 'danger');
      } finally {
        setButtonLoading(contentBtn, false, contentBtnIdle);
      }
    });
    document.getElementById('copyContentBtn').addEventListener('click', () => copyOutput('aiContentOutput'));
    document.getElementById('downloadContentBtn').addEventListener('click', () => {
      const out = document.getElementById('aiContentOutput');
      const text = out.dataset.raw || out.textContent;
      const blob = new Blob([text], { type: 'text/markdown;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mohitsatijaweb-content.md';
      a.click();
      URL.revokeObjectURL(url);
    });

    // 3. AI Image Generator (#12)
    document.querySelectorAll('.img-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('imgPrompt').value = btn.dataset.prompt;
      });
    });

    const imgForm = document.getElementById('aiImgGenForm');
    const imgBtn = imgForm.querySelector('button[type="submit"]');
    const imgBtnIdle = imgBtn.innerHTML;
    function displayGeneratedImage(url, promptText, metaText) {
      const stage = document.getElementById('imgGenStage');
      const badge = document.getElementById('imgGenMetaBadge');
      const dl = document.getElementById('downloadImgLink');
      badge.textContent = metaText;
      dl.href = url;
      dl.setAttribute('download', 'mohitsatijaweb-ai-image.png');
      dl.classList.remove('d-none');

      const img = new Image();
      img.className = 'img-fluid rounded-3 shadow-sm';
      img.style.maxHeight = '420px';
      img.alt = promptText;
      img.onload = () => {
        stage.innerHTML = '';
        stage.appendChild(img);
      };
      img.onerror = () => {
        stage.innerHTML = `
          <div class="p-4 text-center">
            <div class="alert alert-warning mb-2">Could not load generated image directly. Try opening the link above.</div>
          </div>`;
      };
      img.src = url;
    }

    function renderImgHistory() {
      const strip = document.getElementById('imgHistoryStrip');
      if (!generatedImagesHistory.length) {
        strip.classList.add('d-none');
        return;
      }
      strip.classList.remove('d-none');
      strip.innerHTML = generatedImagesHistory
        .map(
          (item, i) => `
          <button type="button" class="btn p-0 border rounded-3 overflow-hidden flex-shrink-0 img-hist-thumb" data-idx="${i}" title="${escapeHtml(item.prompt)}" style="width:64px;height:64px;">
            <img src="${item.url}" alt="Generated thumbnail" style="width:100%;height:100%;object-fit:cover;" />
          </button>`
        )
        .join('');
      strip.querySelectorAll('.img-hist-thumb').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = generatedImagesHistory[Number(btn.dataset.idx)];
          if (item) displayGeneratedImage(item.url, item.prompt, item.meta);
        });
      });
    }

    imgForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const imgPromptVal = document.getElementById('imgPrompt').value.trim();
      if (imgPromptVal.length < 2) {
        showToast('Please describe the image you want to generate.', 'warning');
        return;
      }
      const stage = document.getElementById('imgGenStage');
      const dl = document.getElementById('downloadImgLink');
      stage.innerHTML = '<div class="spinner-border text-primary" role="status"></div><span class="ms-2 mt-2 small text-secondary">Generating AI image (may take a few seconds)...</span>';
      dl.classList.add('d-none');
      setButtonLoading(imgBtn, true, imgBtnIdle);

      try {
        const res = await apiFetch('/api/ai/image/generate', {
          method: 'POST',
          body: JSON.stringify({
            prompt: imgPromptVal,
            style: document.getElementById('imgStyle').value,
            size: document.getElementById('imgSize')?.value || '1024x1024',
          }),
        });
        const metaText = `${res.provider} (${res.model})`;
        displayGeneratedImage(res.imageUrl, res.prompt, metaText);
        generatedImagesHistory.unshift({ url: res.imageUrl, prompt: res.prompt, meta: metaText });
        if (generatedImagesHistory.length > 6) generatedImagesHistory.pop();
        renderImgHistory();
      } catch (err) {
        stage.innerHTML = `<div class="text-danger">${escapeHtml(err.message)}</div>`;
      } finally {
        setButtonLoading(imgBtn, false, imgBtnIdle);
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

    const capForm = document.getElementById('aiImgCapForm');
    const capBtn = capForm.querySelector('button[type="submit"]');
    const capBtnIdle = capBtn.innerHTML;
    capForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!uploadedImage) {
        showToast('Please select or drop an image first.', 'warning');
        return;
      }
      const out = document.getElementById('aiCaptionOutput');
      const badge = document.getElementById('imgCapMetaBadge');
      out.textContent = 'Analyzing image...';
      setButtonLoading(capBtn, true, capBtnIdle);
      try {
        const res = await apiFetch('/api/ai/image/caption', {
          method: 'POST',
          body: JSON.stringify({
            imageBase64: uploadedImage.dataUrl,
            mimeType: uploadedImage.mimeType,
            filename: uploadedImage.filename,
            hint: document.getElementById('captionHint').value.trim(),
            metadata: uploadedImage.metadata,
          }),
        });
        out.dataset.raw = res.caption;
        out.innerHTML = renderMarkdown(res.caption);
        badge.textContent = `${res.provider} (${res.mode})`;
      } catch (err) {
        out.textContent = err.message;
        showToast(err.message, 'danger');
      } finally {
        setButtonLoading(capBtn, false, capBtnIdle);
      }
    });

    // 5. Full-size AI Chatbot Tab (#10)
    const studioChatMsgs = document.getElementById('studioChatMessages');
    const studioChatInput = document.getElementById('studioChatInput');
    const studioChatMeta = document.getElementById('studioChatMetaBadge');
    const studioChatForm = document.getElementById('studioChatForm');
    const studioChatBtn = studioChatForm.querySelector('button[type="submit"]');
    const studioChatBtnIdle = studioChatBtn.innerHTML;
    let studioHistory = [];

    function appendStudioMsg(role, text) {
      const div = document.createElement('div');
      div.className = `chat-bubble ${role}`;
      if (role === 'bot') {
        div.innerHTML = `<div class="md-rendered">${renderMarkdown(text)}</div>`;
      } else {
        div.textContent = text;
      }
      studioChatMsgs.appendChild(div);
      studioChatMsgs.scrollTop = studioChatMsgs.scrollHeight;
    }

    async function sendStudioChat(question) {
      const q = question.trim();
      if (!q) return;
      appendStudioMsg('user', q);
      studioHistory.push({ role: 'user', text: q });
      studioChatInput.value = '';
      setButtonLoading(studioChatBtn, true, studioChatBtnIdle);

      const typing = document.createElement('div');
      typing.className = 'chat-bubble bot fst-italic text-secondary';
      typing.textContent = 'Thinking...';
      studioChatMsgs.appendChild(typing);
      studioChatMsgs.scrollTop = studioChatMsgs.scrollHeight;

      try {
        const res = await apiFetch('/api/ai/chat', {
          method: 'POST',
          body: JSON.stringify({ message: q, history: studioHistory }),
        });
        typing.remove();
        appendStudioMsg('bot', res.reply);
        studioHistory.push({ role: 'assistant', text: res.reply });
        studioChatMeta.textContent = `${res.provider} (${res.mode})`;
      } catch (err) {
        typing.remove();
        appendStudioMsg('bot', `Error: ${err.message}`);
        showToast(err.message, 'danger');
      } finally {
        setButtonLoading(studioChatBtn, false, studioChatBtnIdle);
      }
    }

    studioChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendStudioChat(studioChatInput.value);
    });

    document.querySelectorAll('.studio-quick-chat').forEach((btn) => {
      btn.addEventListener('click', () => sendStudioChat(btn.dataset.q));
    });

    document.getElementById('studioChatClearBtn').addEventListener('click', () => {
      studioHistory = [];
      studioChatMsgs.innerHTML =
        '<div class="chat-bubble bot">Chat cleared. Ask me about <strong>JECRC University</strong> (placements, courses, JU Rhythm, hostels), or <strong>list students</strong> / <strong>show tasks</strong>!</div>';
      studioChatMeta.textContent = 'JECRC KB Ready';
    });

    document.getElementById('feedCollegeForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('feedCollegeInput');
      const note = input.value.trim();
      if (note.length < 3) return;
      try {
        await apiFetch('/api/ai/knowledge', {
          method: 'POST',
          body: JSON.stringify({ note }),
        });
        input.value = '';
        showToast('JECRC University note saved to chatbot!', 'success');
        appendStudioMsg('bot', `Saved new JECRC University knowledge: **${note}**`);
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    const hashTabMap = {
      '#text': 'textTabBtn',
      '#content': 'contentTabBtn',
      '#img-gen': 'imgGenTabBtn',
      '#img-cap': 'imgCapTabBtn',
      '#chatbot': 'chatbotTabBtn',
    };
    function syncTabFromHash() {
      const targetBtnId = hashTabMap[window.location.hash];
      if (targetBtnId) {
        document.getElementById(targetBtnId)?.click();
      }
    }
    syncTabFromHash();
    window.addEventListener('hashchange', syncTabFromHash);
  });
})();
