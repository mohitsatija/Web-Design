# MohitSatijaWeb — All-in-One Full-Stack Web Application

Built by **Mohit Satija** — a unified, production-ready Full-Stack AI Web Application integrating responsive Bootstrap 5.3 UI, interactive JavaScript DOM manipulation, multi-page navigation & form validation, Node.js/Express RESTful APIs, MongoDB persistence, JWT + Role-Based authentication, Student Management System with AI Advisor, Generative AI Studio (Text, Content, Images, Vision Captioning & Chatbot), Postman/OpenAPI documentation, automated testing, security hardening, and cloud deployment configurations.

## Quick Start

```bash
npm install
cp .env.example .env   # Optional: add MONGO_URI / GEMINI_API_KEY / OPENAI_API_KEY
npm start
```

Open `http://localhost:5000` in your browser.

> **Zero-Config Resilience:** If local MongoDB or external AI API keys are not configured yet, the app automatically operates with a persistent local JSON store (`data/db.json`) and a smart fallback AI engine so every feature works immediately out of the box.

## Features Included

1. **Responsive Startup/College Landing Page (`/index.html`)** — Bootstrap 5.3 layout, live telemetry cards, and Dark/Light theme switcher.
2. **Interactive JavaScript & DOM Manipulation (`/index.html`)** — Real-time GPA & Standing Simulator, dynamic module filters, and instant DOM updates.
3. **Multi-Page Website & Form Validation** — Shared responsive navbar across `index.html`, `students.html`, `ai-studio.html`, `auth.html`, `contact.html`, and `docs.html`.
4. **CRUD Web App & Student Management System (`/students.html`)** — Create, search, filter, sort, update, delete, and CSV-export student records backed by Mongoose + MongoDB (`src/models/Student.js`) plus a live Sprint Task Board (`/api/tasks`).
5. **User Authentication & Authorization (`/auth.html`)** — Registration, Login, `bcryptjs` hashing, JWT tokens, and role-based middleware (`src/middleware/auth.js`).
6. **RESTful APIs + Postman + OpenAPI (`/docs.html`)** — Versioned `/api/v1/*` and `/api/*` endpoints, `postman/MohitSatijaWeb_API.postman_collection.json`, and `docs/openapi.yaml`.
7. **Generative AI Suite (`/ai-studio.html` & Global Chatbot)**:
   - **AI Text Generator (`/api/ai/text`)** — Google Gemini / OpenAI integration with fallback.
   - **SparkBot AI Chatbot** — Floating assistant on every page wired to live campus telemetry (`/api/ai/chat`).
   - **AI Content Studio (`/api/ai/content`)** — Blog posts, emails, and social media copy with `.md` export.
   - **AI Image Generation & Captioning (`/api/ai/image/generate`, `/api/ai/image/caption`)** — Pollinations / OpenAI DALL-E generation + Gemini Vision / Hugging Face BLIP image captioning.
8. **Testing, Security & Performance (`/api/diagnostics`)** — `helmet` headers, `express-rate-limit`, NoSQL/XSS input sanitization, `compression`, `X-Response-Time` latency tracking, and automated `node --test` integration tests.

## Running Tests

```bash
npm test
```

## Cloud Deployment (GitHub + Vercel / Render / Netlify)

- **Vercel:** Push this repo to GitHub and import into Vercel (`vercel.json` is preconfigured). Add `MONGO_URI`, `JWT_SECRET`, and `GEMINI_API_KEY` in Vercel Environment Variables.
- **Render:** Connect the GitHub repo to Render (`render.yaml` is preconfigured) and set `MONGO_URI` + `GEMINI_API_KEY`.
- **Netlify:** Connect the GitHub repo to Netlify (`netlify.toml` + `netlify/functions/api.js` are preconfigured) and set `MONGO_URI`, `JWT_SECRET`, and `GEMINI_API_KEY` in Netlify Environment Variables.
