const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = path.join(process.cwd(), 'quizbank');
const rnd = (n) => crypto.randomInt(0, n);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const S = {
  islamiyat: { lang: 'Roman Urdu (Urdu written in English letters)', focus: ['Quran Pak and Surahs', 'Anbiya (Prophets)', 'Seerat-un-Nabi (SAW)', 'Khulafa-e-Rashideen', 'Arkan-e-Islam (Namaz, Roza, Zakat, Hajj)', 'Islami tareekh and ghazwat', 'Sahaba Karam', 'Islamic months and events'] },
  biology: { lang: 'English', focus: ['cell biology', 'genetics', 'human digestive system', 'human circulatory system', 'nervous and endocrine system', 'plants and photosynthesis', 'diseases and immunity', 'ecology and environment', 'classification and evolution', 'nutrition and vitamins'] },
  chemistry: { lang: 'English', focus: ['atoms and periodic table', 'chemical bonding', 'acids bases and salts', 'organic chemistry basics', 'metals and non-metals', 'gases and states of matter', 'chemical reactions', 'everyday chemistry', 'electrochemistry basics', 'environmental chemistry'] },
  physics: { lang: 'English', focus: ['motion and forces', 'work and energy', 'electricity', 'magnetism', 'light and optics', 'sound and waves', 'heat and thermodynamics', 'modern physics basics', 'pressure and fluids', 'gravitation and space'] },
  gk: { lang: 'English', focus: ['Pakistan history and geography', 'world geography', 'world history', 'famous personalities', 'science and inventions', 'sports', 'Pakistan constitution and politics', 'world organizations', 'countries and capitals', 'famous books and authors'] },
  computer: { lang: 'English', focus: ['computer hardware', 'software and operating systems', 'internet and networking', 'programming basics', 'MS Office', 'computer security', 'databases', 'number systems', 'history of computers', 'AI and emerging technology'] }
};

function existing(sub) {
  const set = new Set();
  try {
    for (const l of fs.readFileSync(path.join(DIR, sub + '.txt'), 'utf8').split(/\r?\n/)) {
      const q = l.split('|')[0].trim().toLowerCase();
      if (q) set.add(q);
    }
  } catch (e) {}
  return set;
}

function parse(text, seen) {
  const out = [];
  for (let line of String(text).split(/\r?\n/)) {
    line = line.replace(/^\s*(?:\d+[\).:-]|[-*•])\s*/, '').trim();
    const p = line.split('|').map((s) => s.trim());
    if (p.length !== 5 || p.some((x) => !x || x.length > 120) || p[0].length < 10) continue;
    if (new Set(p.slice(1).map((x) => x.toLowerCase())).size !== 4) continue;
    const key = p[0].toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p.join(' | '));
  }
  return out;
}

async function once(sub) {
  const c = S[sub];
  const focus = c.focus[rnd(c.focus.length)];
  const level = ['easy', 'medium', 'hard'][rnd(3)];
  const seed = rnd(900000) + 100000;
  const prompt = `Write 10 different multiple choice questions for school and college students. Subject: ${sub}. Topic: ${focus}. Difficulty: ${level}. Language: ${c.lang}. Use only well-known textbook facts that you are 100% sure are correct. Output ONLY 10 lines, one question per line, exactly in this format:\nquestion | correct answer | wrong answer 1 | wrong answer 2 | wrong answer 3\nNo numbering, no headings, no extra text. Never use the | character inside a question or answer. Random seed ${seed}.`;
  const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai&seed=${seed}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

(async () => {
  const arg = process.argv[2] || 'all';
  const calls = parseInt(process.argv[3] || '20', 10);
  const subs = arg === 'all' ? Object.keys(S) : [arg];
  if (subs.some((s) => !S[s])) { console.log('Subject galat. Options: ' + Object.keys(S).join(', ') + ', all'); return; }
  fs.mkdirSync(DIR, { recursive: true });
  const seen = {};
  for (const s of subs) seen[s] = existing(s);
  let added = 0;
  for (let i = 0; i < calls; i++) {
    const sub = subs[i % subs.length];
    try {
      const rows = parse(await once(sub), seen[sub]);
      if (rows.length) fs.appendFileSync(path.join(DIR, sub + '.txt'), rows.join('\n') + '\n');
      added += rows.length;
      console.log(`[${i + 1}/${calls}] ${sub}: +${rows.length} (naye total ${added}, ${sub} ab ${seen[sub].size})`);
    } catch (e) {
      console.log(`[${i + 1}/${calls}] ${sub}: error ${e.message}`);
      await sleep(30000);
    }
    await sleep(16000);
  }
  console.log('Khatam. Naye sawal:', added);
})();
