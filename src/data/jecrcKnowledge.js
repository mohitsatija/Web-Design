const fs = require('fs');
const path = require('path');

const CUSTOM_KB_FILE = path.join(__dirname, '..', '..', 'data', 'jecrc_custom.json');

const JECRC_SECTIONS = [
  {
    id: 'overview',
    keywords: ['jecrc', 'university', 'overview', 'about', 'jaipur', 'campus', 'location', 'address', 'vidhani', 'sitapura', 'ugc'],
    title: 'JECRC University (JU), Jaipur — Overview & Campus',
    content: [
      '**JECRC University (JU), Jaipur** is a multidisciplinary private university established under the UGC Act 1956 in Jaipur, Rajasthan.',
      '• **Address:** Plot No. IS-2036 to IS-2039, Ramchandrapura Industrial Area, Vidhani, Sitapura Extension, Jaipur – 303905, Rajasthan.',
      '• **Infrastructure:** Smart audio-visual classrooms, high-speed internet labs, centrally air-conditioned library with research journals & digital databases, and the **JECRC Incubation Centre (JIC)** supporting student startups.',
    ].join('\n'),
  },
  {
    id: 'programs',
    keywords: ['course', 'courses', 'program', 'programs', 'school', 'schools', 'btech', 'b.tech', 'mtech', 'bca', 'mca', 'mba', 'bba', 'law', 'llb', 'science', 'design', 'branch', 'cse', 'ai', 'department'],
    title: 'Schools & Academic Programs at JECRC University',
    content: [
      'JECRC University offers UG, PG, Lateral Entry, and Ph.D. programs across 160+ specializations:',
      '• **School of Engineering & Technology (B.Tech / M.Tech):** CSE, AI & ML, Data Science, Cyber Security, Civil, Mechanical, Electrical.',
      '• **School of Computing & IT:** BCA, MCA, and specialized computing tracks.',
      '• **School of Management (BBA / MBA):** Marketing, Finance, HR, Business Analytics, International Business.',
      '• **School of Law:** B.A. LL.B. (Hons.) & B.B.A. LL.B. (Hons.).',
      '• **School of Science:** B.Sc. / M.Sc. in Physics, Chemistry, Mathematics, Biotechnology, Microbiology, Forensic Science.',
      '• **Other Schools:** School of Design (B.Des), Humanities & Social Sciences, Journalism & Mass Communication, Allied Health Sciences.',
    ].join('\n'),
  },
  {
    id: 'placements',
    keywords: ['placement', 'placements', 'package', 'salary', 'lpa', 'highest', 'average', 'recruiter', 'recruiters', 'company', 'companies', 'internship', 'internships', 'job', 'career', 'crt'],
    title: 'JECRC University Placements & Top Recruiters',
    content: [
      'JECRC University runs dedicated Campus Recruitment Training (CRT) & industry mentorship:',
      '• **Highest Package:** Up to **₹33 LPA**',
      '• **Average Package:** ~**₹6.0 – ₹6.67 LPA** (top-performing tiers averaging higher)',
      '• **Placement Rate:** ~**85% – 89%** across eligible cohorts with 80–140+ visiting companies annually.',
      '• **Top Recruiters:** Amazon, Microsoft, HPE, Capgemini, Deloitte, Accenture, Wipro, TCS, Cognizant, LTI, KPIT, Flipkart, ZS Associates, Decathlon, Dabur, Nestle, Blinkit.',
      '• **Internships:** Paid stipends up to ₹1.25L/month plus research internships at organizations like **ISRO** and **DRDO**.',
    ].join('\n'),
  },
  {
    id: 'campus_life',
    keywords: ['rhythm', 'fest', 'club', 'clubs', 'cultural', 'maverick', 'abhivyakti', 'vogue', 'incubation', 'jic', 'startup', 'hackathon', 'sports', 'life'],
    title: 'JU Rhythm Fest, Student Clubs & Startup Incubation',
    content: [
      '• **JU Rhythm:** JECRC University’s signature annual **techno-cultural fest** featuring music, dance, dramatics, tech competitions, fashion, and artist performances.',
      '• **Student Clubs:** **Maverick Club** (official media & photography), **Abhivyakti Club** (dramatics & theatre), **JU Vogue** (fashion & styling), plus technical & coding societies.',
      '• **JECRC Incubation Centre (JIC):** Supports student startups, entrepreneurship, and product building on campus.',
    ].join('\n'),
  },
  {
    id: 'hostel',
    keywords: ['hostel', 'hostels', 'room', 'rooms', 'ac', 'mess', 'warden', 'accommodation', 'stay', 'fees', 'facility'],
    title: 'JECRC University Hostel & Residential Facilities',
    content: [
      '• **Room Options:** On-campus & verified partnered hostels offering Single, Double, Triple, and Four-Seater rooms (AC & Non-AC).',
      '• **Amenities:** Furnished rooms, Wi-Fi, mess/dining, 24/7 security, wardens, laundry, and gym facilities.',
      '• **Fee Structure:** Includes a one-time registration fee (~₹5,000) plus annual room charges based on occupancy and AC/Non-AC choice.',
    ].join('\n'),
  },
  {
    id: 'admissions_contact',
    keywords: ['admission', 'admissions', 'helpline', 'contact', 'phone', 'email', 'apply', 'toll', 'warden', 'lateral'],
    title: 'JECRC University Admissions & Official Contacts',
    content: [
      '• **Toll-Free Admission Helpline:** `1800-120-5616`',
      '• **Official Emails:** `president@jecrcu.edu.in` (VC Office), `hr@jecrcu.edu.in` (HR), `varsha.gupta@jecrcu.edu.in` (Lateral Entry / Migration)',
      '• **Hostel Contacts:** Chief Warden Mr. Satyavir Singh (`+91-7727039228`), Dy. Director Hostels Mr. Nirmal Jain (`+91-9358724196`), Girls Hostel Office Ms. Kajal (`+91-7300061890`).',
    ].join('\n'),
  },
];

function loadCustomNotes() {
  try {
    if (fs.existsSync(CUSTOM_KB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CUSTOM_KB_FILE, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // ignore corrupted file
  }
  return [];
}

function addCustomNote(text) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  const notes = loadCustomNotes();
  const entry = {
    id: `custom-${Date.now()}`,
    text: clean,
    createdAt: new Date().toISOString(),
  };
  notes.unshift(entry);
  const dir = path.dirname(CUSTOM_KB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CUSTOM_KB_FILE, JSON.stringify(notes.slice(0, 50), null, 2));
  return entry;
}

function getAllJecrcSummaryText() {
  const base = JECRC_SECTIONS.map((s) => `${s.title}:\n${s.content}`).join('\n\n');
  const custom = loadCustomNotes();
  if (!custom.length) return base;
  return `${base}\n\nUser-Added JECRC Notes:\n${custom.map((n) => `• ${n.text}`).join('\n')}`;
}

function findJecrcMatches(query) {
  const q = String(query || '').toLowerCase();
  const words = q.split(/[^a-z0-9.]+/).filter(Boolean);
  const mentionsJecrc = /\b(jecrc|ju\s+rhythm|vidhani|sitapura|jic|maverick|abhivyakti|vogue)\b/i.test(q);

  const scored = JECRC_SECTIONS.map((sec) => {
    let score = 0;
    for (const kw of sec.keywords) {
      if (words.includes(kw) || (kw.length > 3 && q.includes(kw))) {
        score += kw === 'jecrc' || kw === 'university' ? 1 : 3;
      }
    }
    return { sec, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const customNotes = loadCustomNotes();
  const customHits = customNotes.filter((n) => {
    const low = n.text.toLowerCase();
    return words.some((w) => w.length > 3 && low.includes(w));
  });

  if (!scored.length && !mentionsJecrc && !customHits.length) {
    return null;
  }

  // If user just asked generally about "JECRC University", return overview + highlights
  const topSections = scored.length ? scored.slice(0, 2).map((x) => x.sec) : [JECRC_SECTIONS[0], JECRC_SECTIONS[1]];
  const parts = topSections.map((s) => `**${s.title}**\n${s.content}`);

  if (customHits.length) {
    parts.push(`**Custom JECRC Notes**\n${customHits.slice(0, 3).map((n) => `• ${n.text}`).join('\n')}`);
  } else if (customNotes.length && mentionsJecrc) {
    parts.push(`**Your Saved JECRC Notes**\n${customNotes.slice(0, 3).map((n) => `• ${n.text}`).join('\n')}`);
  }

  return parts.join('\n\n');
}

module.exports = {
  JECRC_SECTIONS,
  loadCustomNotes,
  addCustomNote,
  getAllJecrcSummaryText,
  findJecrcMatches,
};
