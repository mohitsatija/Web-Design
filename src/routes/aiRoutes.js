const express = require('express');
const {
  getConfiguredProviders,
  generateText,
  generateContent,
  chatWithAssistant,
  generateImage,
  captionImage,
} = require('../services/aiService');

const router = express.Router();

router.get('/status', (_req, res) => {
  res.json({ providers: getConfiguredProviders() });
});

router.post('/text', async (req, res, next) => {
  try {
    const { prompt, tone, maxLength } = req.body || {};
    if (!prompt || String(prompt).trim().length < 2) {
      return res.status(400).json({ error: 'Prompt must be at least 2 characters.' });
    }
    const result = await generateText({ prompt, tone, maxLength });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/content', async (req, res, next) => {
  try {
    const { contentType, topic, tone, audience } = req.body || {};
    if (!topic || String(topic).trim().length < 2) {
      return res.status(400).json({ error: 'Topic must be at least 2 characters.' });
    }
    const result = await generateContent({ contentType, topic, tone, audience });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/chat', async (req, res, next) => {
  try {
    const { message, history } = req.body || {};
    if (!message || String(message).trim().length < 1) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    const result = await chatWithAssistant({ message, history });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/image/generate', async (req, res, next) => {
  try {
    const { prompt, style, size } = req.body || {};
    if (!prompt || String(prompt).trim().length < 2) {
      return res.status(400).json({ error: 'Image prompt must be at least 2 characters.' });
    }
    const result = await generateImage({ prompt, style, size });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/image/caption', async (req, res, next) => {
  try {
    const { imageBase64, mimeType, filename, hint, metadata } = req.body || {};
    if (!imageBase64 && !filename) {
      return res.status(400).json({ error: 'Please upload an image to caption.' });
    }
    const result = await captionImage({ imageBase64, mimeType, filename, hint, metadata });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
