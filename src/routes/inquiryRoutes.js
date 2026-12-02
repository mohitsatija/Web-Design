const express = require('express');
const { dataStore } = require('../services/dataStore');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const items = await dataStore.listInquiries();
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, email, phone, topic, message } = req.body || {};
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    if (!message || message.length < 10) {
      return res.status(400).json({ error: 'Message must be at least 10 characters.' });
    }
    const created = await dataStore.createInquiry({ name, email, phone, topic, message });
    return res.status(201).json({
      message: 'Thank you! Your inquiry has been recorded.',
      inquiry: created,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await dataStore.deleteInquiry(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'Inquiry not found.' });
    }
    return res.json({ message: 'Inquiry removed.', id: req.params.id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
