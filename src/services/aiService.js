const { dataStore } = require('./dataStore');
const {
  addCustomNote,
  loadCustomNotes,
  getAllJecrcSummaryText,
  findJecrcMatches,
} = require('../data/jecrcKnowledge');

function getConfiguredProviders() {
  return {
    gemini: Boolean(process.env.GEMINI_API_KEY),
    openai: Boolean(process.env.OPENAI_API_KEY),
    huggingface: Boolean(process.env.HUGGINGFACE_API_KEY),
    publicTextApi: 'pollinations.ai',
    publicImageApi: 'pollinations.ai',
  };
}

async function callGemini(prompt, { systemInstruction = '', temperature = 0.7, inlineImage = null } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const parts = [{ text: prompt }];
  if (inlineImage && inlineImage.data && inlineImage.mimeType) {
    parts.push({
      inlineData: {
        mimeType: inlineImage.mimeType,
        data: inlineImage.data,
      },
    });
  }

  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: { temperature, maxOutputTokens: 2048 },
  };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Gemini API ${resp.status}: ${errText.slice(0, 220)}`);
  }

  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('\n') || '';
  return { provider: 'Google Gemini', model, mode: 'live-api', text };
}

async function callOpenAI(prompt, { systemInstruction = '', temperature = 0.7, imageDataUrl = null } = {}) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const messages = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  if (imageDataUrl) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: imageDataUrl } },
      ],
    });
  } else {
    messages.push({ role: 'user', content: prompt });
  }

  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, temperature, max_tokens: 1600 }),
    signal: AbortSignal.timeout(25000),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`OpenAI API ${resp.status}: ${errText.slice(0, 220)}`);
  }

  const data = await resp.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return { provider: 'OpenAI', model, mode: 'live-api', text };
}

async function callPollinationsText(prompt, { systemInstruction = '', temperature = 0.7 } = {}) {
  if (process.env.DISABLE_PUBLIC_AI === 'true') return null;

  const messages = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: prompt });

  const resp = await fetch('https://text.pollinations.ai/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages,
      model: 'openai',
      temperature,
      private: true,
    }),
    signal: AbortSignal.timeout(20000),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Pollinations Text API ${resp.status}: ${errText.slice(0, 200)}`);
  }

  const text = (await resp.text()).trim();
  if (!text) return null;

  return {
    provider: 'Pollinations Public AI',
    model: 'openai-public',
    mode: 'public-api',
    text,
  };
}

async function runTextLLM(prompt, options = {}) {
  let rateLimitMessage = '';
  try {
    const gem = await callGemini(prompt, options);
    if (gem && gem.text) return gem;
  } catch (err) {
    console.warn('[AI] Gemini call failed, trying next provider:', err.message);
  }
  try {
    const oai = await callOpenAI(prompt, options);
    if (oai && oai.text) return oai;
  } catch (err) {
    console.warn('[AI] OpenAI call failed, trying public AI:', err.message);
  }
  try {
    const pub = await callPollinationsText(prompt, options);
    if (pub && pub.text) return pub;
  } catch (err) {
    if (err.message.includes('402')) {
      rateLimitMessage = 'Free public AI allows 1 request every 45 seconds. Wait ~45s and retry, or add GEMINI_API_KEY in .env for unlimited instant AI.';
    }
    console.warn('[AI] Pollinations text call failed, falling back locally:', err.message);
  }
  return rateLimitMessage ? { rateLimitMessage } : null;
}

async function generateText({ prompt, tone = 'clear', maxLength = 'medium' }) {
  const lengthHint =
    maxLength === 'short' ? 'around 2-4 concise sentences' : maxLength === 'detailed' ? 'a thorough, well-structured explanation with examples' : 'a clear, medium-length response';
  const systemInstruction = `You are webAi, a helpful academic and startup assistant for MohitSatijaWeb. Answer the user's request directly and accurately in a ${tone} tone using ${lengthHint}.`;
  const live = await runTextLLM(prompt, { systemInstruction, temperature: 0.7 });
  if (live && live.text) {
    return { ...live, output: live.text };
  }

  const clean = prompt.trim();
  const note = live?.rateLimitMessage || 'Add GEMINI_API_KEY or OPENAI_API_KEY in .env for live cloud AI generation.';
  const output = [
    `### AI Draft (${tone} tone)`,
    `Topic: **"${clean}"**`,
    '',
    `> ⏳ **Note:** ${note}`,
    '',
    `- **Summary:** ${clean.charAt(0).toUpperCase() + clean.slice(1)} is ready for live AI expansion once the 45s public cooldown clears or a Gemini/OpenAI key is configured in \`.env\`.`,
  ].join('\n');

  return {
    provider: live?.rateLimitMessage ? 'Public AI Cooldown (Wait ~45s)' : 'MohitSatijaWeb Offline Fallback',
    model: 'fallback-v1',
    mode: 'demo-fallback',
    output,
  };
}

async function generateContent({ contentType = 'blog', topic, tone = 'professional', audience = 'students & builders' }) {
  const formatGuide =
    contentType === 'email'
      ? 'Write a complete email including a clear Subject line, greeting, concise body with bullet highlights, and sign-off.'
      : contentType === 'social'
        ? 'Write an engaging social media post (LinkedIn/X style) with a strong hook, value points, call-to-action, and 4 relevant hashtags.'
        : 'Write a well-structured blog article with a compelling title, introduction, subheadings, actionable takeaways, and conclusion.';

  const prompt = `${formatGuide}\nTopic: "${topic}"\nTone: ${tone}\nTarget audience: ${audience}`;
  const live = await runTextLLM(prompt, {
    systemInstruction: 'You are an expert copywriter and technical communicator.',
    temperature: 0.75,
  });
  if (live && live.text) {
    return { ...live, contentType, output: live.text };
  }

  let output = '';
  if (contentType === 'email') {
    output = [
      `Subject: ${topic} — Important Update for ${audience}`,
      '',
      `Hi Team,`,
      '',
      `We are excited to share our latest update on **${topic}**, crafted for ${audience}.`,
      '',
      `Best regards,`,
      `MohitSatijaWeb Team`,
    ].join('\n');
  } else if (contentType === 'social') {
    output = `🚀 ${topic} for ${audience}! #AI #WebDev #MohitSatijaWeb`;
  } else {
    output = `# ${topic}\n\nA practical guide for ${audience} in a ${tone} tone.`;
  }

  if (live?.rateLimitMessage) {
    output = `> ⏳ ${live.rateLimitMessage}\n\n` + output;
  }

  return {
    provider: live?.rateLimitMessage ? 'Public AI Cooldown (Wait ~45s)' : 'MohitSatijaWeb Offline Fallback',
    model: 'template-llm-fallback',
    mode: 'demo-fallback',
    contentType,
    output,
  };
}

async function chatWithAssistant({ message, history = [] }) {
  const trimmed = String(message || '').trim();
  const lower = trimmed.toLowerCase();

  // 1. Teach / Feed custom JECRC college knowledge directly via chat
  const teachMatch = trimmed.match(/^(?:teach|feed|save\s+note|remember)\s*(?:jecrc)?\s*[:\-]\s*(.+)$/i);
  if (teachMatch && teachMatch[1].trim().length >= 3) {
    const saved = addCustomNote(teachMatch[1].trim());
    return {
      provider: 'JECRC University Knowledge Base',
      model: 'jecrc-kb-v1',
      mode: 'knowledge-saved',
      reply: `Saved to JECRC University knowledge base: **"${saved.text}"**\n\nAsk me about it anytime!`,
    };
  }

  // 2. Direct live-database actions (instant, works even without external API keys)
  const addTaskMatch = trimmed.match(/^(?:add|create)\s+task\s*[:\-]?\s*(.+)$/i);
  if (addTaskMatch && addTaskMatch[1].trim().length >= 2) {
    const created = await dataStore.createTask({
      title: addTaskMatch[1].trim(),
      category: 'AI Lab',
      priority: 'Medium',
    });
    return {
      provider: 'webAi Action',
      model: 'campus-agent-v1',
      mode: 'live-action',
      reply: `Done! I added the task **"${created.title}"** to your database. View or manage it on the [Home Sprint Board](/index.html).`,
    };
  }

  if (/\b(list|show|my)\s+tasks?\b/i.test(lower)) {
    const tasks = await dataStore.listTasks();
    if (!tasks.length) {
      return {
        provider: 'webAi Action',
        model: 'campus-agent-v1',
        mode: 'live-action',
        reply: 'You have no tasks right now. Type `add task: Build REST API` to create one!',
      };
    }
    const lines = tasks.slice(0, 6).map((t) => `• ${t.completed ? '✅' : '⬜'} **${t.title}** (${t.category})`);
    return {
      provider: 'webAi Action',
      model: 'campus-agent-v1',
      mode: 'live-action',
      reply: `Here are your latest tasks:\n${lines.join('\n')}\n\nManage them on [Home](/index.html).`,
    };
  }

  const stats = await dataStore.getStudentStats();

  if (/\b(top|highest|best)\s*(gpa|students?)\b/i.test(lower) || /\b(list|show|all)\s+students?\b/i.test(lower) || /\bhonors\b/i.test(lower) || /\bprobation\b/i.test(lower)) {
    const statusFilter = /\bhonors\b/i.test(lower) ? 'Honors' : /\bprobation\b/i.test(lower) ? 'Probation' : '';
    const { items } = await dataStore.listStudents({ status: statusFilter, sortBy: 'gpa', order: 'desc', limit: 6 });
    if (!items.length) {
      return {
        provider: 'webAi Action',
        model: 'campus-agent-v1',
        mode: 'live-action',
        reply: 'No matching student records found. Add one on [Students Page](/students.html)!',
      };
    }
    const list = items.map((s) => `• **${s.name}** (${s.rollNumber}) — ${s.department}, GPA **${Number(s.gpa).toFixed(1)}**, ${s.status}`);
    return {
      provider: 'webAi Action',
      model: 'campus-agent-v1',
      mode: 'live-action',
      reply: `Found **${items.length}** student(s) (portal avg GPA **${stats.avgGpa}**):\n${list.join('\n')}\n\nOpen [Students Management](/students.html) to edit or export CSV.`,
    };
  }

  // 3. Direct JECRC University Knowledge Base lookup (instant, accurate, zero cooldown)
  const isJecrcQuery = /\b(jecrc|ju\s+rhythm|rhythm|vidhani|sitapura|maverick|abhivyakti|vogue|hostel|placement|recruiter|lpa|package|helpline|warden|jic|incubation|school|b\.?tech|courses?|programs?|admissions?)\b/i.test(lower);
  const jecrcReply = isJecrcQuery ? findJecrcMatches(trimmed) : null;
  if (jecrcReply) {
    return {
      provider: 'JECRC University Knowledge Base',
      model: 'jecrc-rag-v1',
      mode: 'jecrc-knowledge',
      reply: jecrcReply,
    };
  }

  const contextNote = [
    `Live MohitSatijaWeb Portal Stats: ${stats.totalStudents} enrolled students, average GPA ${stats.avgGpa}, average attendance ${stats.avgAttendance}%.`,
    'Available pages: Home (/index.html), Students CRUD (/students.html), AI Studio (/ai-studio.html), Auth (/auth.html), API Docs (/docs.html), Contact (/contact.html).',
    `JECRC University Jaipur Reference:\n${getAllJecrcSummaryText()}`,
  ].join('\n\n');

  const systemInstruction = [
    'You are the official AI Chatbot for MohitSatijaWeb (created by Mohit Satija) & JECRC University Jaipur.',
    'Answer any user question helpfully, concisely, and accurately using the provided JECRC University knowledge base and live portal stats.',
    contextNote,
  ].join(' ');

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
        .join('\n')
    : '';
  const fullPrompt = recentHistory ? `${recentHistory}\nUser: ${trimmed}` : trimmed;

  const live = await runTextLLM(fullPrompt, { systemInstruction, temperature: 0.6 });
  if (live && live.text) {
    return { ...live, reply: live.text };
  }

  let reply = '';
  if (lower.includes('mohit') || lower.includes('creator') || lower.includes('author') || lower.includes('founder')) {
    reply = '**MohitSatijaWeb** was built by **Mohit Satija** as a complete full-stack & AI-enabled platform integrating Student CRUD, JWT Auth, REST APIs, Generative AI Studio, and cloud deployment.';
  } else if (lower.includes('student') || lower.includes('gpa') || lower.includes('stat') || lower.includes('record')) {
    reply = `Right now MohitSatijaWeb tracks **${stats.totalStudents} students** with an average GPA of **${stats.avgGpa}** and **${stats.avgAttendance}%** attendance. Try asking **"list students"** or visit [Students Page](/students.html)!`;
  } else if (lower.includes('api') || lower.includes('postman') || lower.includes('doc')) {
    reply = 'All RESTful APIs (`/api/students`, `/api/auth`, `/api/tasks`, `/api/ai/*`) and the Postman collection are on [API & Health Docs](/docs.html).';
  } else if (lower.includes('login') || lower.includes('auth') || lower.includes('password')) {
    reply = 'Sign in or register on [Auth Page](/auth.html). Demo accounts: `admin@mohitsatija.dev` / `Admin@123` or `student@mohitsatija.dev` / `Student@123`.';
  } else {
    const cooldown = live?.rateLimitMessage ? `\n\n> ⏳ ${live.rateLimitMessage}` : '';
    reply = `Hi! I'm **webAi** (by Mohit Satija). Ask me about **JECRC placements**, **courses**, **JU Rhythm & clubs**, **hostels**, **admissions helpline**, or **list students** / **show tasks**!${cooldown}`;
  }

  return {
    provider: live?.rateLimitMessage ? 'Public AI Cooldown (Wait ~45s)' : 'webAi Assistant',
    model: 'campus-rag-fallback',
    mode: 'demo-fallback',
    reply,
  };
}

async function generateImage({ prompt, style = 'digital-art', size = '1024x1024' }) {
  const styledPrompt = `${prompt}, ${style.replace(/-/g, ' ')} style, high detail, clean composition`;
  const [rawW, rawH] = String(size || '1024x1024').split('x').map(Number);
  const pollW = rawW >= 1500 ? 1024 : 512;
  const pollH = rawH >= 1500 ? 1024 : rawW > rawH ? 384 : rawH > rawW ? 768 : 512;

  if (process.env.OPENAI_API_KEY) {
    try {
      const dalleSize = ['1024x1024', '1792x1024', '1024x1792'].includes(size) ? size : '1024x1024';
      const resp = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt: styledPrompt,
          n: 1,
          size: dalleSize,
        }),
        signal: AbortSignal.timeout(25000),
      });
      if (resp.ok) {
        const data = await resp.json();
        const imageUrl = data?.data?.[0]?.url;
        if (imageUrl) {
          return {
            provider: 'OpenAI DALL-E',
            model: 'dall-e-3',
            mode: 'live-api',
            imageUrl,
            prompt: styledPrompt,
          };
        }
      }
    } catch (err) {
      console.warn('[AI] OpenAI image generation failed, using next provider:', err.message);
    }
  }

  const seed = Math.floor(Math.random() * 100000);
  const encoded = encodeURIComponent(styledPrompt);
  const remoteUrl = `https://image.pollinations.ai/prompt/${encoded}?width=${pollW}&height=${pollH}&model=flux&seed=${seed}&nologo=true`;

  if (process.env.DISABLE_PUBLIC_AI !== 'true') {
    try {
      const imgResp = await fetch(remoteUrl, { signal: AbortSignal.timeout(22000) });
      if (imgResp.ok) {
        const contentType = imgResp.headers.get('content-type') || 'image/jpeg';
        if (contentType.startsWith('image/')) {
          const arrayBuf = await imgResp.arrayBuffer();
          const b64 = Buffer.from(arrayBuf).toString('base64');
          return {
            provider: 'Pollinations Public AI',
            model: 'flux-public',
            mode: 'public-api',
            imageUrl: `data:${contentType};base64,${b64}`,
            remoteUrl,
            prompt: styledPrompt,
          };
        }
      }
    } catch (err) {
      console.warn('[AI] Server-side image proxy fetch failed, trying AI SVG fallback:', err.message);
    }

    // Guaranteed visual fallback: AI-generated SVG artwork via Gemini/OpenAI/Pollinations text LLM
    try {
      const svgRes = await runTextLLM(
        `Create a clean, colorful, detailed 512x512 SVG illustration representing: "${prompt}" in ${style} style. Return ONLY raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">...</svg> markup with gradients and shapes, no markdown fences.`,
        { temperature: 0.7 }
      );
      const match = svgRes?.text?.match(/<svg[\s\S]*<\/svg>/i);
      if (match) {
        const svgB64 = Buffer.from(match[0], 'utf8').toString('base64');
        return {
          provider: `${svgRes.provider} Vector Engine`,
          model: 'ai-svg-fallback',
          mode: svgRes.mode || 'public-api',
          imageUrl: `data:image/svg+xml;base64,${svgB64}`,
          prompt: styledPrompt,
        };
      }
    } catch (err) {
      console.warn('[AI] AI SVG fallback failed:', err.message);
    }
  }

  return {
    provider: 'Pollinations Public AI API',
    model: 'flux-public',
    mode: 'public-api',
    imageUrl: remoteUrl,
    prompt: styledPrompt,
  };
}

async function captionImage({ imageBase64, mimeType = 'image/png', filename = 'uploaded-image', hint = '', metadata = null }) {
  const cleanBase64 = String(imageBase64 || '').replace(/^data:[^;]+;base64,/, '');
  const visionPrompt = hint
    ? `Describe this image in detail and generate 5 concise tags. Context hint: ${hint}`
    : 'Provide a clear, accurate caption for this image, followed by 5 relevant keywords/tags.';

  if (process.env.GEMINI_API_KEY && cleanBase64) {
    try {
      const gem = await callGemini(visionPrompt, {
        inlineImage: { data: cleanBase64, mimeType },
        temperature: 0.4,
      });
      if (gem && gem.text) {
        return { ...gem, caption: gem.text };
      }
    } catch (err) {
      console.warn('[AI] Gemini vision captioning failed:', err.message);
    }
  }

  if (process.env.OPENAI_API_KEY && cleanBase64) {
    try {
      const oai = await callOpenAI(visionPrompt, {
        imageDataUrl: `data:${mimeType};base64,${cleanBase64}`,
        temperature: 0.4,
      });
      if (oai && oai.text) {
        return { ...oai, caption: oai.text };
      }
    } catch (err) {
      console.warn('[AI] OpenAI vision captioning failed:', err.message);
    }
  }

  if (process.env.HUGGINGFACE_API_KEY && cleanBase64) {
    const buf = Buffer.from(cleanBase64, 'base64');
    const hfEndpoints = [
      'https://router.huggingface.co/hf-inference/models/Salesforce/blip-image-captioning-large',
      'https://api-inference.huggingface.co/models/Salesforce/blip-image-captioning-large',
    ];
    for (const endpoint of hfEndpoints) {
      try {
        const hfResp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
            'Content-Type': mimeType,
          },
          body: buf,
          signal: AbortSignal.timeout(20000),
        });
        if (hfResp.ok) {
          const hfData = await hfResp.json();
          const caption = hfData?.[0]?.generated_text;
          if (caption) {
            return {
              provider: 'Hugging Face BLIP',
              model: 'Salesforce/blip-image-captioning-large',
              mode: 'live-api',
              caption,
            };
          }
        }
      } catch (err) {
        console.warn(`[AI] Hugging Face captioning failed (${endpoint}):`, err.message);
      }
    }
  }

  const sizeKb = cleanBase64 ? Math.max(1, Math.round((cleanBase64.length * 3) / 4 / 1024)) : 0;
  const cleanName = String(filename || 'image').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
  const dims = metadata?.width && metadata?.height ? `${metadata.width}x${metadata.height} (${metadata.orientation || 'standard'})` : 'unknown resolution';
  const colors = metadata?.dominantColor ? `dominant color ${metadata.dominantColor}, brightness ${metadata.brightness || 'balanced'}` : '';

  const visionSummaryPrompt = [
    `Write a natural, helpful 2-sentence image caption and 5 hashtags for an uploaded image based on these observed properties:`,
    `- Filename clue: "${cleanName}"`,
    `- Format & size: ${mimeType.replace('image/', '').toUpperCase()}, ~${sizeKb} KB`,
    `- Dimensions: ${dims}`,
    colors ? `- Visual palette: ${colors}` : '',
    hint ? `- User context hint: "${hint}"` : '',
    `Note clearly at the end if exact object recognition requires a GEMINI_API_KEY in .env.`,
  ]
    .filter(Boolean)
    .join('\n');

  const llmCaption = await runTextLLM(visionSummaryPrompt, {
    systemInstruction: 'You write accurate, honest image captions strictly grounded in the provided visual metadata and context without inventing unseen objects.',
    temperature: 0.4,
  });

  if (llmCaption && llmCaption.text) {
    return {
      provider: `${llmCaption.provider} + Pixel Analyzer`,
      model: llmCaption.model,
      mode: llmCaption.mode,
      caption: llmCaption.text,
    };
  }

  return {
    provider: 'MohitSatijaWeb Vision Inspector',
    model: 'metadata-caption-fallback',
    mode: 'demo-fallback',
    caption: `A ${dims} ${mimeType.replace('image/', '').toUpperCase()} image ("${cleanName}", ~${sizeKb} KB)${colors ? ` with ${colors}` : ''}${hint ? ` — context: "${hint}"` : ''}. Add GEMINI_API_KEY or HUGGINGFACE_API_KEY in .env for full neural object recognition.`,
  };
}

module.exports = {
  getConfiguredProviders,
  generateText,
  generateContent,
  chatWithAssistant,
  generateImage,
  captionImage,
};
