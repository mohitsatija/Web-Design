const { dataStore } = require('./dataStore');

function getConfiguredProviders() {
  return {
    gemini: Boolean(process.env.GEMINI_API_KEY),
    openai: Boolean(process.env.OPENAI_API_KEY),
    huggingface: Boolean(process.env.HUGGINGFACE_API_KEY),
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
    generationConfig: { temperature, maxOutputTokens: 1024 },
  };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Gemini API ${resp.status}: ${errText.slice(0, 220)}`);
  }

  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('\n') || '';
  return { provider: 'Google Gemini', model, mode: 'live-api', text };
}

async function callOpenAI(prompt, { systemInstruction = '', temperature = 0.7 } = {}) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const messages = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: prompt });

  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, temperature, max_tokens: 1000 }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`OpenAI API ${resp.status}: ${errText.slice(0, 220)}`);
  }

  const data = await resp.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return { provider: 'OpenAI', model, mode: 'live-api', text };
}

async function runTextLLM(prompt, options = {}) {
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
    console.warn('[AI] OpenAI call failed, falling back locally:', err.message);
  }
  return null;
}

async function generateText({ prompt, tone = 'clear', maxLength = 'medium' }) {
  const systemInstruction = `You are CampusSpark AI, a helpful academic and startup assistant. Respond in a ${tone} tone (${maxLength} length).`;
  const live = await runTextLLM(prompt, { systemInstruction, temperature: 0.7 });
  if (live) {
    return { ...live, output: live.text };
  }

  const clean = prompt.trim();
  const output = [
    `### AI Response (${tone} tone)`,
    `Here is a structured overview based on your prompt: **"${clean}"**`,
    '',
    `- **Core Idea:** ${clean.charAt(0).toUpperCase() + clean.slice(1)} combines modern full-stack engineering with practical AI automation.`,
    '- **Recommended Architecture:** Responsive Bootstrap 5 frontend, Node.js/Express REST APIs, MongoDB persistence, and JWT-secured user workflows.',
    '- **Actionable Next Step:** Validate the core user journey end-to-end, add automated tests, and configure `.env` with `GEMINI_API_KEY` or `OPENAI_API_KEY` for live cloud inference.',
  ].join('\n');

  return {
    provider: 'CampusSpark Local Engine',
    model: 'smart-fallback-v1',
    mode: 'demo-fallback',
    output,
  };
}

async function generateContent({ contentType = 'blog', topic, tone = 'professional', audience = 'students & builders' }) {
  const prompt = `Write a ${tone} ${contentType} post about "${topic}" aimed at ${audience}. Include a compelling headline, clear structure, and a strong call to action.`;
  const live = await runTextLLM(prompt, {
    systemInstruction: 'You are an expert copywriter and technical communicator.',
    temperature: 0.75,
  });
  if (live) {
    return { ...live, contentType, output: live.text };
  }

  let output = '';
  if (contentType === 'email') {
    output = [
      `Subject: Unlocking ${topic} — Next Steps for ${audience}`,
      '',
      `Hi Team,`,
      '',
      `We are excited to share our latest update on **${topic}**. Designed specifically for ${audience}, this initiative brings faster workflows, real-time analytics, and AI-powered assistance into one unified platform.`,
      '',
      `Key Highlights:`,
      `• Streamlined setup with zero friction`,
      `• Built-in validation, security, and live metrics`,
      `• Ready for immediate testing and deployment`,
      '',
      `Reply to this email or visit the CampusSpark portal to get started today.`,
      '',
      `Best regards,`,
      `The CampusSpark AI Team`,
    ].join('\n');
  } else if (contentType === 'social') {
    output = [
      `🚀 Just launched something huge around ${topic}!`,
      '',
      `Built for ${audience} who want speed, clarity, and AI superpowers in one clean workspace.`,
      '',
      `✨ Responsive UI + Secure Auth`,
      `⚡ Real-time CRUD + REST APIs`,
      `🤖 Built-in Generative AI Studio`,
      '',
      `Try it live today and share your feedback! 👇`,
      `#AI #FullStack #WebDev #Startup #CampusSpark`,
    ].join('\n');
  } else {
    output = [
      `# ${topic}: A Practical Guide for ${audience}`,
      '',
      `In today's fast-moving tech landscape, mastering **${topic}** empowers ${audience} to ship reliable products faster.`,
      '',
      `## Why It Matters`,
      `Combining clean architecture with generative AI removes repetitive boilerplate and lets teams focus on solving real user problems.`,
      '',
      `## 3 Key Takeaways`,
      `1. **Start with clear data models:** Structure your MongoDB schemas and REST endpoints cleanly.`,
      `2. **Validate at every layer:** Pair client-side Bootstrap feedback with strict server-side sanitization.`,
      `3. **Automate & deploy early:** Ship with CI-ready configs, Postman collections, and automated health checks.`,
      '',
      `## Ready to Build?`,
      `Open the Student Portal or AI Studio inside CampusSpark AI to put these ideas into practice right now.`,
    ].join('\n');
  }

  return {
    provider: 'CampusSpark Content Engine',
    model: 'template-llm-fallback',
    mode: 'demo-fallback',
    contentType,
    output,
  };
}

async function chatWithAssistant({ message, history = [] }) {
  const stats = await dataStore.getStudentStats();
  const contextNote = `Live LakshayKhandelwalWeb Portal Stats: ${stats.totalStudents} enrolled students, average GPA ${stats.avgGpa}, average attendance ${stats.avgAttendance}%.`;

  const systemInstruction = [
    'You are the official AI Chatbot for LakshayKhandelwalWeb (a college & EdTech startup platform).',
    'Be concise, friendly, and accurate. Help users with admissions, courses, Student Management System features, AI Studio tools, REST API docs, and deployment.',
    contextNote,
  ].join(' ');

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
        .join('\n')
    : '';
  const fullPrompt = recentHistory ? `${recentHistory}\nUser: ${message}` : message;

  const live = await runTextLLM(fullPrompt, { systemInstruction, temperature: 0.6 });
  if (live) {
    return { ...live, reply: live.text };
  }

  const lower = message.toLowerCase();
  let reply = '';
  if (lower.includes('student') || lower.includes('gpa') || lower.includes('record')) {
    reply = `Right now LakshayKhandelwalWeb tracks **${stats.totalStudents} students** with an average GPA of **${stats.avgGpa}** and **${stats.avgAttendance}%** attendance. You can add, search, edit, or delete records on the [Students Page](/students.html)!`;
  } else if (lower.includes('admission') || lower.includes('course') || lower.includes('department')) {
    reply = 'LakshayKhandelwalWeb offers programs in **Computer Science**, **AI & Data Science**, **Information Technology**, **Electronics**, and **Business Tech**. Head to the [Contact & Admissions Page](/contact.html) to submit an inquiry!';
  } else if (lower.includes('api') || lower.includes('postman') || lower.includes('doc')) {
    reply = 'All RESTful APIs (`/api/students`, `/api/auth`, `/api/tasks`, `/api/ai/*`) are documented on the [API & Health Docs Page](/docs.html), where you can also download the Postman collection!';
  } else if (lower.includes('login') || lower.includes('auth') || lower.includes('password')) {
    reply = 'You can register or sign in on the [Auth Page](/auth.html). Demo accounts are available right there (`admin@campusspark.ai` / `Admin@123` or `student@campusspark.ai` / `Student@123`).';
  } else if (lower.includes('image') || lower.includes('blog') || lower.includes('content') || lower.includes('ai')) {
    reply = 'Visit our [AI Studio](/ai-studio.html) to generate custom text, blogs/emails/social posts, AI images, and image captions!';
  } else {
    reply = `Hi! I'm the **LakshayKhandelwalWeb AI** assistant. Currently we have **${stats.totalStudents} active students** (avg GPA ${stats.avgGpa}). Ask me about admissions, the Student Management System, AI Studio tools, or REST API endpoints!`;
  }

  return {
    provider: 'LakshayKhandelwalWeb AI Assistant',
    model: 'campus-rag-fallback',
    mode: 'demo-fallback',
    reply,
  };
}

async function generateImage({ prompt, style = 'digital-art', size = '1024x1024' }) {
  const styledPrompt = `${prompt}, ${style} style, high detail, clean composition`;

  if (process.env.OPENAI_API_KEY) {
    try {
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
          size,
        }),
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
      console.warn('[AI] OpenAI image generation failed, using Pollinations public API:', err.message);
    }
  }

  const seed = Math.floor(Math.random() * 100000);
  const encoded = encodeURIComponent(styledPrompt);
  const imageUrl = `https://image.pollinations.ai/prompt/${encoded}?width=768&height=512&seed=${seed}&nologo=true`;

  return {
    provider: 'Pollinations Public AI API',
    model: 'flux-public',
    mode: 'public-api',
    imageUrl,
    prompt: styledPrompt,
  };
}

async function captionImage({ imageBase64, mimeType = 'image/png', filename = 'uploaded-image', hint = '' }) {
  const cleanBase64 = String(imageBase64 || '').replace(/^data:[^;]+;base64,/, '');

  if (process.env.GEMINI_API_KEY && cleanBase64) {
    try {
      const prompt = hint
        ? `Describe this image in detail and generate 5 concise tags. Context hint: ${hint}`
        : 'Provide a clear, accurate caption for this image, followed by 5 relevant keywords/tags.';
      const gem = await callGemini(prompt, {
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

  if (process.env.HUGGINGFACE_API_KEY && cleanBase64) {
    try {
      const buf = Buffer.from(cleanBase64, 'base64');
      const hfResp = await fetch('https://api-inference.huggingface.co/models/Salesforce/blip-image-captioning-large', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
          'Content-Type': mimeType,
        },
        body: buf,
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
      console.warn('[AI] Hugging Face captioning failed:', err.message);
    }
  }

  const sizeKb = cleanBase64 ? Math.max(1, Math.round((cleanBase64.length * 3) / 4 / 1024)) : 0;
  const cleanName = String(filename || 'image').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
  const contextText = hint ? ` matching context "${hint}"` : '';

  return {
    provider: 'CampusSpark Vision Inspector',
    model: 'metadata-caption-fallback',
    mode: 'demo-fallback',
    caption: `A ${mimeType.replace('image/', '').toUpperCase()} visual asset ("${cleanName}", ~${sizeKb} KB)${contextText}. Connect a GEMINI_API_KEY or HUGGINGFACE_API_KEY in .env for deep neural object recognition.`,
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
