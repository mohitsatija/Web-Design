const express = require('express');
const { dataStore } = require('../services/dataStore');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const tasks = await dataStore.listTasks();
    res.json({ items: tasks, total: tasks.length });
  } catch (err) {
    next(err);
  }
});

router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const { title, category, priority, dueDate } = req.body || {};
    if (!title || String(title).trim().length < 2) {
      return res.status(400).json({ error: 'Task title must be at least 2 characters.' });
    }
    const task = await dataStore.createTask({
      title: String(title).trim(),
      category: category || 'Coursework',
      priority: priority || 'Medium',
      dueDate: dueDate || '',
      ownerEmail: req.user?.email || 'guest@campusspark.ai',
    });
    return res.status(201).json({ message: 'Task created.', task });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', optionalAuth, async (req, res, next) => {
  try {
    const updated = await dataStore.updateTask(req.params.id, req.body || {});
    if (!updated) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    return res.json({ message: 'Task updated.', task: updated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', optionalAuth, async (req, res, next) => {
  try {
    const removed = await dataStore.deleteTask(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    return res.json({ message: 'Task deleted.', id: req.params.id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
