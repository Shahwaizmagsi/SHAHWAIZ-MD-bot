const fs = require('fs');
const path = require('path');

const DIR = path.join(process.cwd(), 'quizbank');
const MAP = { gk: [9, 17, 22, 23], computer: [18] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (s) => { try { return decodeURIComponent(String(s)); } catch (e) { return String(s); } };
const clean = (s) => dec(s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

const existing = (sub) => {
  const set = new Set();
  try {
    for (const l of fs.readFileSync(path.join(DIR, sub + '.txt'), 'utf8').split(/\r?\n/)) {
      const q = l.split('|')[0].trim().toLowerCase();
      if (q) set.add(q);
    }
  } catch (e) {}
  return set;
};

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (r.status === 429) return { response_code: 5 };
  return r.json();
}

(async () => {
  const arg = process.argv[2] || 'all';
  const per = parseInt(process.argv[3] || '10', 10);
  const subs = arg === 'all' ? Object.keys(MAP) : [arg];
  if (subs.some((s) => !MAP[s])) { console.log('Subject galat. Options: gk, computer, all'); return; }
  fs.mkdirSync(DIR, { recursive: true });
  let token = '';
  try { const t = await get('https://opentdb.com/api_token.php?command=request'); token = t.token || ''; } catch (e) {}
  await sleep(6000);
  let total = 0;
  for (const sub of subs) {
    const seen = existing(sub);
    for (const cat of MAP[sub]) {
      for (let i = 0; i < per; i++) {
        let d;
        try {
          d = await get(`https://opentdb.com/api.php?amount=50&category=${cat}&type=multiple&encode=url3986${token ? '&token=' + token : ''}`);
        } catch (e) { console.log('error', e.message); await sleep(10000); continue; }
        if (d.response_code === 5) { console.log('rate limit, ruk raha hun'); await sleep(10000); i--; continue; }
        if (d.response_code !== 0) { console.log(`${sub} category ${cat}: khatam (code ${d.response_code})`); break; }
        const rows = [];
        for (const x of d.results) {
          const q = clean(x.question), a = clean(x.correct_answer), w = x.incorrect_answers.map(clean);
          if (w.length !== 3 || [q, a, ...w].some((s) => !s || s.length > 120) || seen.has(q.toLowerCase())) continue;
          seen.add(q.toLowerCase());
          rows.push([q, a, ...w].join(' | '));
        }
        if (rows.length) fs.appendFileSync(path.join(DIR, sub + '.txt'), rows.join('\n') + '\n');
        total += rows.length;
        console.log(`${sub} category ${cat} [${i + 1}/${per}]: +${rows.length} (total ${total})`);
        await sleep(6000);
      }
    }
  }
  console.log('Khatam. Naye sawal:', total);
})();
