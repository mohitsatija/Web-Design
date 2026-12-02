process.env.FORCE_LOCAL_DB = 'true';
process.env.DISABLE_PUBLIC_AI = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const { createApp } = require('../src/app');
const { seedDatabaseIfEmpty } = require('../src/services/dataStore');

let server;
let baseUrl;

test.before(async () => {
  await seedDatabaseIfEmpty();
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  for (const file of ['db.json', 'jecrc_custom.json']) {
    const filePath = path.join(__dirname, '..', 'data', file);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

test('GET /api/health returns healthy status and security headers', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('x-response-time'));
  assert.ok(res.headers.get('x-content-type-options'));
  const csp = res.headers.get('content-security-policy') || '';
  assert.ok(!csp.includes('upgrade-insecure-requests'), 'CSP should not force HTTPS upgrade on HTTP localhost');
  const data = await res.json();
  assert.equal(data.status, 'ok');
  assert.equal(data.app, 'MohitSatijaWeb');
});

test('GET /api/diagnostics reports latency metrics and security checks', async () => {
  const res = await fetch(`${baseUrl}/api/diagnostics`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.health, 'healthy');
  assert.ok(Array.isArray(data.securityChecks));
  assert.ok(data.securityChecks.length >= 4);
});

test('Auth register, login, /me, and RBAC (/users) work with JWT', async () => {
  const uniqueEmail = `user_${Date.now()}@mohitsatija.edu`;
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Mohit Satija Tester',
      email: uniqueEmail,
      password: 'Password123!',
      role: 'student',
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  assert.ok(regData.token);

  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${regData.token}` },
  });
  assert.equal(meRes.status, 200);
  const meData = await meRes.json();
  assert.equal(meData.user.email, uniqueEmail);

  // Student role should be forbidden from admin/faculty /users endpoint
  const studentUsersRes = await fetch(`${baseUrl}/api/auth/users`, {
    headers: { Authorization: `Bearer ${regData.token}` },
  });
  assert.equal(studentUsersRes.status, 403);

  // Admin login should succeed and access /users
  const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@mohitsatija.dev', password: 'Admin@123' }),
  });
  assert.equal(adminLoginRes.status, 200);
  const adminData = await adminLoginRes.json();
  const adminUsersRes = await fetch(`${baseUrl}/api/auth/users`, {
    headers: { Authorization: `Bearer ${adminData.token}` },
  });
  assert.equal(adminUsersRes.status, 200);

  const badRes = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(badRes.status, 401);
});

test('Students full CRUD lifecycle and validation', async () => {
  const invalidRes = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', gpa: 15 }),
  });
  assert.equal(invalidRes.status, 400);

  const roll = `TEST-${Date.now()}`;
  const createRes = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rollNumber: roll,
      name: 'Integration Tester',
      email: 'int@mohitsatija.edu',
      department: 'Computer Science',
      semester: 5,
      gpa: 9.3,
      attendance: 92,
      status: 'Honors',
      skills: ['Node.js', 'Express'],
    }),
  });
  assert.equal(createRes.status, 201);
  const { student } = await createRes.json();
  assert.equal(student.rollNumber, roll);

  const updateRes = await fetch(`${baseUrl}/api/students/${student._id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gpa: 9.6 }),
  });
  assert.equal(updateRes.status, 200);
  const updated = await updateRes.json();
  assert.equal(updated.student.gpa, 9.6);

  const delRes = await fetch(`${baseUrl}/api/students/${student._id}`, { method: 'DELETE' });
  assert.equal(delRes.status, 200);
});

test('Tasks CRUD and Contact inquiry submission work', async () => {
  const taskRes = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Verify Automated Suite', category: 'AI Lab' }),
  });
  assert.equal(taskRes.status, 201);
  const { task } = await taskRes.json();

  const patchRes = await fetch(`${baseUrl}/api/tasks/${task._id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed: true }),
  });
  assert.equal(patchRes.status, 200);

  const inqRes = await fetch(`${baseUrl}/api/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Applicant One',
      email: 'applicant@example.com',
      topic: 'Admissions',
      message: 'Interested in the Computer Science AI track.',
    }),
  });
  assert.equal(inqRes.status, 201);
  const { inquiry } = await inqRes.json();

  const delInqRes = await fetch(`${baseUrl}/api/inquiries/${inquiry._id}`, { method: 'DELETE' });
  assert.equal(delInqRes.status, 200);

  // Verify v1 versioned alias works
  const v1Res = await fetch(`${baseUrl}/api/v1/students`);
  assert.equal(v1Res.status, 200);
});

test('AI endpoints (text, chat, content, image generate & caption) respond cleanly', async () => {
  const textRes = await fetch(`${baseUrl}/api/ai/text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Explain MongoDB indexes', tone: 'clear' }),
  });
  assert.equal(textRes.status, 200);
  const textData = await textRes.json();
  assert.ok(textData.output.length > 10);

  const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'List top GPA students' }),
  });
  assert.equal(chatRes.status, 200);
  const chatData = await chatRes.json();
  assert.equal(chatData.mode, 'live-action');
  assert.ok(chatData.reply.includes('GPA'));

  const chatAddTask = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'add task: Chatbot created task' }),
  });
  assert.equal(chatAddTask.status, 200);
  const chatTaskData = await chatAddTask.json();
  assert.equal(chatTaskData.mode, 'live-action');
  assert.ok(chatTaskData.reply.includes('Chatbot created task'));

  const jecrcRes = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'What are JECRC University placements?' }),
  });
  assert.equal(jecrcRes.status, 200);
  const jecrcData = await jecrcRes.json();
  assert.equal(jecrcData.mode, 'jecrc-knowledge');
  assert.ok(jecrcData.reply.includes('33 LPA'));

  const teachRes = await fetch(`${baseUrl}/api/ai/knowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ note: 'JECRC Central Library stays open until 8 PM on weekdays.' }),
  });
  assert.equal(teachRes.status, 201);

  const contentRes = await fetch(`${baseUrl}/api/ai/content`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentType: 'social', topic: 'MohitSatijaWeb Launch' }),
  });
  assert.equal(contentRes.status, 200);

  const imgRes = await fetch(`${baseUrl}/api/ai/image/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Futuristic campus library', style: 'digital-art' }),
  });
  assert.equal(imgRes.status, 200);
  const imgData = await imgRes.json();
  assert.ok(imgData.imageUrl.startsWith('https://'));

  const capRes = await fetch(`${baseUrl}/api/ai/image/caption`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      mimeType: 'image/png',
      filename: 'campus-demo.png',
    }),
  });
  assert.equal(capRes.status, 200);
  const capData = await capRes.json();
  assert.ok(capData.caption.length > 10);
});

test('Static HTML pages serve cleanly', async () => {
  for (const page of ['/', '/students.html', '/ai-studio.html', '/auth.html', '/contact.html', '/docs.html']) {
    const res = await fetch(`${baseUrl}${page}`);
    assert.equal(res.status, 200, `Expected 200 for ${page}`);
  }
});
