const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { isMongoConnected } = require('../config/db');
const User = require('../models/User');
const Student = require('../models/Student');
const Task = require('../models/Task');
const Inquiry = require('../models/Inquiry');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const ALLOWED_STUDENT_SORT_FIELDS = new Set(['createdAt', 'gpa', 'name', 'attendance', 'semester', 'rollNumber']);

function isValidObjectId(id) {
  return mongoose.isValidObjectId(id);
}

const SEED_STUDENTS = [
  {
    rollNumber: 'CS2026-001',
    name: 'Mohit Satija',
    email: 'mohit.satija@mohitsatija.edu',
    department: 'Computer Science',
    semester: 6,
    gpa: 9.4,
    attendance: 96,
    status: 'Honors',
    skills: ['Node.js', 'Express.js', 'MongoDB', 'Gemini AI'],
  },
  {
    rollNumber: 'AI2026-014',
    name: 'Priya Nair',
    email: 'priya.nair@mohitsatija.edu',
    department: 'AI & Data Science',
    semester: 4,
    gpa: 8.9,
    attendance: 91,
    status: 'Honors',
    skills: ['Python', 'Gemini API', 'PyTorch'],
  },
  {
    rollNumber: 'IT2026-023',
    name: 'Rohan Verma',
    email: 'rohan.verma@mohitsatija.edu',
    department: 'Information Technology',
    semester: 5,
    gpa: 7.8,
    attendance: 83,
    status: 'Active',
    skills: ['Bootstrap', 'Express.js', 'REST APIs'],
  },
  {
    rollNumber: 'BT2026-009',
    name: 'Meera Kapoor',
    email: 'meera.kapoor@mohitsatija.edu',
    department: 'Business Tech',
    semester: 3,
    gpa: 8.4,
    attendance: 88,
    status: 'Active',
    skills: ['Product Analytics', 'SQL', 'AI Content'],
  },
  {
    rollNumber: 'EC2026-041',
    name: 'Kabir Mehta',
    email: 'kabir.mehta@mohitsatija.edu',
    department: 'Electronics',
    semester: 7,
    gpa: 6.4,
    attendance: 71,
    status: 'Probation',
    skills: ['IoT', 'Embedded C', 'Docker'],
  },
];

const SEED_TASKS = [
  {
    title: 'Deploy AI Chatbot to Production',
    category: 'AI Lab',
    priority: 'High',
    completed: false,
    dueDate: '2026-12-05',
    ownerEmail: 'admin@mohitsatija.dev',
  },
  {
    title: 'Verify Postman REST Collection',
    category: 'Coursework',
    priority: 'Medium',
    completed: true,
    dueDate: '2026-12-01',
    ownerEmail: 'admin@mohitsatija.dev',
  },
  {
    title: 'Prepare Startup Pitch Deck Copy',
    category: 'Startup',
    priority: 'Medium',
    completed: false,
    dueDate: '2026-12-10',
    ownerEmail: 'student@mohitsatija.dev',
  },
];

let memoryState = null;

function makeId() {
  return crypto.randomBytes(12).toString('hex');
}

function buildInitialState() {
  const now = new Date().toISOString();
  const adminHash = bcrypt.hashSync('Admin@123', 10);
  const studentHash = bcrypt.hashSync('Student@123', 10);
  return {
    users: [
      {
        _id: makeId(),
        name: 'Mohit Satija (Admin)',
        email: 'admin@mohitsatija.dev',
        passwordHash: adminHash,
        role: 'admin',
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: makeId(),
        name: 'Demo Student',
        email: 'student@mohitsatija.dev',
        passwordHash: studentHash,
        role: 'student',
        createdAt: now,
        updatedAt: now,
      },
    ],
    students: SEED_STUDENTS.map((s) => ({ _id: makeId(), ...s, createdAt: now, updatedAt: now })),
    tasks: SEED_TASKS.map((t) => ({ _id: makeId(), ...t, createdAt: now, updatedAt: now })),
    inquiries: [],
  };
}

function loadLocalState() {
  if (memoryState) return memoryState;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      memoryState = JSON.parse(raw);
      return memoryState;
    }
  } catch {
    // Fall back to fresh seeded state if file is unreadable
  }
  memoryState = buildInitialState();
  saveLocalState();
  return memoryState;
}

function saveLocalState() {
  if (!memoryState) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(memoryState, null, 2));
}

async function seedDatabaseIfEmpty() {
  if (!isMongoConnected()) {
    loadLocalState();
    return;
  }
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const adminHash = await bcrypt.hash('Admin@123', 10);
    const studentHash = await bcrypt.hash('Student@123', 10);
    await User.insertMany([
      { name: 'Mohit Satija (Admin)', email: 'admin@mohitsatija.dev', passwordHash: adminHash, role: 'admin' },
      { name: 'Demo Student', email: 'student@mohitsatija.dev', passwordHash: studentHash, role: 'student' },
    ]);
  }
  const studentCount = await Student.countDocuments();
  if (studentCount === 0) {
    await Student.insertMany(SEED_STUDENTS);
  }
  const taskCount = await Task.countDocuments();
  if (taskCount === 0) {
    await Task.insertMany(SEED_TASKS);
  }
}

const dataStore = {
  // ---- USERS ----
  async findUserByEmail(email) {
    const normalized = String(email || '').trim().toLowerCase();
    if (isMongoConnected()) {
      return User.findOne({ email: normalized }).lean();
    }
    const state = loadLocalState();
    return state.users.find((u) => u.email === normalized) || null;
  },

  async findUserById(id) {
    if (isMongoConnected()) {
      if (!isValidObjectId(id)) return null;
      return User.findById(id).select('-passwordHash').lean();
    }
    const state = loadLocalState();
    const user = state.users.find((u) => u._id === id);
    if (!user) return null;
    const { passwordHash, ...safe } = user;
    return safe;
  },

  async listUsers() {
    if (isMongoConnected()) {
      return User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
    }
    const state = loadLocalState();
    return state.users.map(({ passwordHash, ...safe }) => safe);
  },

  async createUser({ name, email, passwordHash, role = 'student' }) {
    const normalized = String(email).trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await User.create({ name, email: normalized, passwordHash, role });
      return doc.toObject();
    }
    const state = loadLocalState();
    if (state.users.some((u) => u.email === normalized)) {
      const err = new Error('Email already registered');
      err.code = 11000;
      throw err;
    }
    const now = new Date().toISOString();
    const user = { _id: makeId(), name, email: normalized, passwordHash, role, createdAt: now, updatedAt: now };
    state.users.push(user);
    saveLocalState();
    return user;
  },

  // ---- STUDENTS ----
  async listStudents({ q = '', department = '', status = '', sortBy = 'createdAt', order = 'desc', page = 1, limit = 50 } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);
    const safeSortBy = ALLOWED_STUDENT_SORT_FIELDS.has(sortBy) ? sortBy : 'createdAt';

    if (isMongoConnected()) {
      const filter = {};
      if (department && department !== 'All') filter.department = department;
      if (status && status !== 'All') filter.status = status;
      if (q) {
        const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ name: regex }, { rollNumber: regex }, { email: regex }, { department: regex }];
      }
      const sortObj = { [safeSortBy]: order === 'asc' ? 1 : -1 };
      const [items, total] = await Promise.all([
        Student.find(filter)
          .sort(sortObj)
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit)
          .lean(),
        Student.countDocuments(filter),
      ]);
      return { items, total, page: safePage, limit: safeLimit };
    }

    const state = loadLocalState();
    let items = [...state.students];
    if (department && department !== 'All') {
      items = items.filter((s) => s.department === department);
    }
    if (status && status !== 'All') {
      items = items.filter((s) => s.status === status);
    }
    if (q) {
      const needle = q.toLowerCase();
      items = items.filter(
        (s) =>
          s.name.toLowerCase().includes(needle) ||
          s.rollNumber.toLowerCase().includes(needle) ||
          s.email.toLowerCase().includes(needle) ||
          s.department.toLowerCase().includes(needle)
      );
    }
    items.sort((a, b) => {
      const av = a[safeSortBy];
      const bv = b[safeSortBy];
      if (av === bv) return 0;
      const cmp = av > bv ? 1 : -1;
      return order === 'asc' ? cmp : -cmp;
    });
    const total = items.length;
    const start = (safePage - 1) * safeLimit;
    return { items: items.slice(start, start + safeLimit), total, page: safePage, limit: safeLimit };
  },

  async getStudentStats() {
    const { items } = await this.listStudents({ limit: 100 });
    const count = items.length;
    const avgGpa = count ? Number((items.reduce((acc, s) => acc + Number(s.gpa || 0), 0) / count).toFixed(2)) : 0;
    const avgAttendance = count
      ? Number((items.reduce((acc, s) => acc + Number(s.attendance || 0), 0) / count).toFixed(1))
      : 0;
    const byDepartment = {};
    const byStatus = {};
    for (const s of items) {
      byDepartment[s.department] = (byDepartment[s.department] || 0) + 1;
      byStatus[s.status] = (byStatus[s.status] || 0) + 1;
    }
    return { totalStudents: count, avgGpa, avgAttendance, byDepartment, byStatus };
  },

  async findStudentById(id) {
    if (isMongoConnected()) {
      if (!isValidObjectId(id)) return null;
      return Student.findById(id).lean();
    }
    const state = loadLocalState();
    return state.students.find((s) => s._id === id) || null;
  },

  async createStudent(payload) {
    const normalized = {
      ...payload,
      rollNumber: String(payload.rollNumber).trim().toUpperCase(),
      email: String(payload.email).trim().toLowerCase(),
      semester: Number(payload.semester),
      gpa: Number(payload.gpa),
      attendance: payload.attendance !== undefined ? Number(payload.attendance) : 85,
      skills: Array.isArray(payload.skills)
        ? payload.skills
        : String(payload.skills || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
    };
    if (isMongoConnected()) {
      const doc = await Student.create(normalized);
      return doc.toObject();
    }
    const state = loadLocalState();
    if (state.students.some((s) => s.rollNumber === normalized.rollNumber)) {
      const err = new Error('Roll number already exists');
      err.code = 11000;
      throw err;
    }
    const now = new Date().toISOString();
    const record = {
      _id: makeId(),
      status: 'Active',
      ...normalized,
      createdAt: now,
      updatedAt: now,
    };
    state.students.unshift(record);
    saveLocalState();
    return record;
  },

  async updateStudent(id, updates) {
    const clean = { ...updates };
    if (clean.rollNumber) clean.rollNumber = String(clean.rollNumber).trim().toUpperCase();
    if (clean.email) clean.email = String(clean.email).trim().toLowerCase();
    if (clean.semester !== undefined) clean.semester = Number(clean.semester);
    if (clean.gpa !== undefined) clean.gpa = Number(clean.gpa);
    if (clean.attendance !== undefined) clean.attendance = Number(clean.attendance);
    if (typeof clean.skills === 'string') {
      clean.skills = clean.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    if (isMongoConnected()) {
      if (!isValidObjectId(id)) return null;
      return Student.findByIdAndUpdate(id, clean, { new: true, runValidators: true }).lean();
    }
    const state = loadLocalState();
    const idx = state.students.findIndex((s) => s._id === id);
    if (idx === -1) return null;
    state.students[idx] = { ...state.students[idx], ...clean, updatedAt: new Date().toISOString() };
    saveLocalState();
    return state.students[idx];
  },

  async deleteStudent(id) {
    if (isMongoConnected()) {
      if (!isValidObjectId(id)) return null;
      return Student.findByIdAndDelete(id).lean();
    }
    const state = loadLocalState();
    const idx = state.students.findIndex((s) => s._id === id);
    if (idx === -1) return null;
    const [removed] = state.students.splice(idx, 1);
    saveLocalState();
    return removed;
  },

  // ---- TASKS (General CRUD Workspace) ----
  async listTasks() {
    if (isMongoConnected()) {
      return Task.find().sort({ createdAt: -1 }).lean();
    }
    return [...loadLocalState().tasks];
  },

  async createTask(payload) {
    if (isMongoConnected()) {
      const doc = await Task.create(payload);
      return doc.toObject();
    }
    const state = loadLocalState();
    const now = new Date().toISOString();
    const task = {
      _id: makeId(),
      completed: false,
      priority: 'Medium',
      category: 'Coursework',
      dueDate: '',
      ownerEmail: 'guest@mohitsatija.dev',
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
    state.tasks.unshift(task);
    saveLocalState();
    return task;
  },

  async updateTask(id, updates) {
    if (isMongoConnected()) {
      if (!isValidObjectId(id)) return null;
      return Task.findByIdAndUpdate(id, updates, { new: true, runValidators: true }).lean();
    }
    const state = loadLocalState();
    const idx = state.tasks.findIndex((t) => t._id === id);
    if (idx === -1) return null;
    state.tasks[idx] = { ...state.tasks[idx], ...updates, updatedAt: new Date().toISOString() };
    saveLocalState();
    return state.tasks[idx];
  },

  async deleteTask(id) {
    if (isMongoConnected()) {
      if (!isValidObjectId(id)) return null;
      return Task.findByIdAndDelete(id).lean();
    }
    const state = loadLocalState();
    const idx = state.tasks.findIndex((t) => t._id === id);
    if (idx === -1) return null;
    const [removed] = state.tasks.splice(idx, 1);
    saveLocalState();
    return removed;
  },

  // ---- INQUIRIES ----
  async listInquiries() {
    if (isMongoConnected()) {
      return Inquiry.find().sort({ createdAt: -1 }).limit(50).lean();
    }
    return [...loadLocalState().inquiries].slice(0, 50);
  },

  async createInquiry(payload) {
    if (isMongoConnected()) {
      const doc = await Inquiry.create(payload);
      return doc.toObject();
    }
    const state = loadLocalState();
    const now = new Date().toISOString();
    const entry = { _id: makeId(), ...payload, createdAt: now, updatedAt: now };
    state.inquiries.unshift(entry);
    saveLocalState();
    return entry;
  },

  async deleteInquiry(id) {
    if (isMongoConnected()) {
      if (!isValidObjectId(id)) return null;
      return Inquiry.findByIdAndDelete(id).lean();
    }
    const state = loadLocalState();
    const idx = state.inquiries.findIndex((i) => i._id === id);
    if (idx === -1) return null;
    const [removed] = state.inquiries.splice(idx, 1);
    saveLocalState();
    return removed;
  },
};

module.exports = { dataStore, seedDatabaseIfEmpty };
