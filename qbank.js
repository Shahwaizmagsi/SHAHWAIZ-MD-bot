const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DIR = path.join(process.cwd(), 'quizbank');
const ASKED_FILE = path.join(DIR, '.asked.json');
const rnd = (n) => crypto.randomInt(0, n);
const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const h = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 8);

let asked = {};
try { asked = JSON.parse(fs.readFileSync(ASKED_FILE, 'utf8')); } catch (e) {}
let dirty = false;
const save = () => {
  if (!dirty) return;
  try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(ASKED_FILE, JSON.stringify(asked)); dirty = false; } catch (e) {}
};
setInterval(save, 10000).unref();
process.on('exit', save);

function loadBank(sub) {
  const out = [];
  const seen = new Set();
  try {
    const txt = fs.readFileSync(path.join(DIR, sub + '.txt'), 'utf8');
    for (const line of txt.split(/\r?\n/)) {
      const p = line.split('|').map((s) => s.trim());
      if (p.length < 5 || p.slice(0, 5).some((x) => !x)) continue;
      if (seen.has(p[0])) continue;
      seen.add(p[0]);
      out.push(p.slice(0, 5));
    }
  } catch (e) {}
  return out;
}

function genMath() {
  const t = rnd(7);
  let q, ans;
  if (t === 0) { const a = 12 + rnd(88), b = 6 + rnd(40); q = `${a} × ${b}`; ans = a * b; }
  else if (t === 1) { const a = 100 + rnd(900), b = 100 + rnd(900); q = `${a} + ${b}`; ans = a + b; }
  else if (t === 2) { const a = 300 + rnd(700), b = 10 + rnd(290); q = `${a} − ${b}`; ans = a - b; }
  else if (t === 3) { const a = 5 + rnd(26); q = `${a}²`; ans = a * a; }
  else if (t === 4) { const b = 3 + rnd(20), r = 4 + rnd(40); q = `${b * r} ÷ ${b}`; ans = r; }
  else if (t === 5) { const p = [5, 10, 20, 25, 50][rnd(5)], base = (4 + rnd(30)) * 20; q = `${base} ka ${p}%`; ans = (base * p) / 100; }
  else { const a = 2 + rnd(9), b = 2 + rnd(9), c = 2 + rnd(20); q = `${a} × ${b} + ${c}`; ans = a * b + c; }
  const spread = Math.max(6, Math.round(ans * 0.15));
  const set = new Set([ans]);
  while (set.size < 4) {
    const off = rnd(2 * spread + 1) - spread;
    if (off !== 0 && ans + off > 0) set.add(ans + off);
  }
  const arr = shuffle([...set]);
  return { q: `${q} kitna hota hai?`, o: arr.map(String), a: arr.indexOf(ans) };
}

function getQuestion(sub, chatId) {
  if (sub === 'math') return genMath();
  let gen = null;
  try { gen = require('./qgen').gen; } catch (e) {}
  const bank = loadBank(sub);

  if (gen && (!bank.length || rnd(5) < 3)) {
    for (let i = 0; i < 20; i++) { const g = gen(sub); if (g) return g; }
  }
  if (!bank.length) return null;

  const key = chatId + '|' + sub;
  const hs = bank.map((it) => h(it[0]));
  if (!asked[key]) asked[key] = {};
  let cand = [];
  for (let i = 0; i < bank.length; i++) if (!asked[key][hs[i]]) cand.push(i);
  if (!cand.length) { asked[key] = {}; cand = bank.map((_, i) => i); }
  const idx = cand[rnd(cand.length)];
  asked[key][hs[idx]] = 1;
  dirty = true;

  const item = bank[idx];
  const opts = shuffle([
    { t: item[1], c: true },
    { t: item[2], c: false },
    { t: item[3], c: false },
    { t: item[4], c: false }
  ]);
  return { q: item[0], o: opts.map((x) => x.t), a: opts.findIndex((x) => x.c) };
}

module.exports = { getQuestion };
