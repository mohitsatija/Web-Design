const express = require('express');
const { dataStore } = require('../services/dataStore');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

function validateStudentPayload(body, isPartial = false) {
  const errors = [];
  if (!isPartial || body.rollNumber !== undefined) {
    if (!body.rollNumber || String(body.rollNumber).trim().length < 3) {
      errors.push('Roll number must be at least 3 characters.');
    }
  }
  if (!isPartial || body.name !== undefined) {
    if (!body.name || String(body.name).trim().length < 2) {
      errors.push('Student name must be at least 2 characters.');
    }
  }
  if (!isPartial || body.email !== undefined) {
    if (!body.email || !/^\S+@\S+\.\S+$/.test(String(body.email))) {
      errors.push('Valid student email is required.');
    }
  }
  if (!isPartial || body.semester !== undefined) {
    const sem = Number(body.semester);
    if (Number.isNaN(sem) || sem < 1 || sem > 8) {
      errors.push('Semester must be between 1 and 8.');
    }
  }
  if (!isPartial || body.gpa !== undefined) {
    const gpa = Number(body.gpa);
    if (Number.isNaN(gpa) || gpa < 0 || gpa > 10) {
      errors.push('GPA must be between 0 and 10.');
    }
  }
  if (body.attendance !== undefined) {
    const att = Number(body.attendance);
    if (Number.isNaN(att) || att < 0 || att > 100) {
      errors.push('Attendance must be between 0 and 100.');
    }
  }
  return errors;
}

router.get('/stats', async (_req, res, next) => {
  try {
    const stats = await dataStore.getStudentStats();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const result = await dataStore.listStudents({
      q: req.query.q || '',
      department: req.query.department || '',
      status: req.query.status || '',
      sortBy: req.query.sortBy || 'createdAt',
      order: req.query.order || 'desc',
      page: req.query.page || 1,
      limit: req.query.limit || 50,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const student = await dataStore.findStudentById(req.params.id);
    if (!student) {
      return res.status(404).json({ error: 'Student record not found.' });
    }
    return res.json({ student });
  } catch (err) {
    return next(err);
  }
});

router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const errors = validateStudentPayload(req.body || {}, false);
    if (errors.length) {
      return res.status(400).json({ error: errors.join(' '), details: errors });
    }
    const created = await dataStore.createStudent(req.body);
    return res.status(201).json({ message: 'Student created successfully.', student: created });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A student with this roll number already exists.' });
    }
    return next(err);
  }
});

router.put('/:id', optionalAuth, async (req, res, next) => {
  try {
    const errors = validateStudentPayload(req.body || {}, true);
    if (errors.length) {
      return res.status(400).json({ error: errors.join(' '), details: errors });
    }
    const updated = await dataStore.updateStudent(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Student record not found.' });
    }
    return res.json({ message: 'Student updated successfully.', student: updated });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Roll number already in use.' });
    }
    return next(err);
  }
});

router.delete('/:id', optionalAuth, async (req, res, next) => {
  try {
    const removed = await dataStore.deleteStudent(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'Student record not found.' });
    }
    return res.json({ message: 'Student deleted successfully.', id: req.params.id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
