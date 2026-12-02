const crypto = require('crypto');
const rnd = (n) => crypto.randomInt(0, n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const many = (a, n) => shuffle(a).slice(0, n);

function mk(q, ans, wrongs) {
  const right = String(ans);
  const set = [right];
  for (const w of wrongs) {
    const s = String(w);
    if (!set.includes(s)) set.push(s);
    if (set.length === 4) break;
  }
  if (set.length < 4) return null;
  const arr = shuffle(set);
  return { q, o: arr, a: arr.indexOf(right) };
}

function nums(ans) {
  const spread = Math.max(4, Math.round(Math.abs(ans) * 0.2));
  const s = new Set();
  let g = 0;
  while (s.size < 3 && g++ < 300) {
    const v = ans + rnd(2 * spread + 1) - spread;
    if (v !== ans && v > 0) s.add(v);
  }
  return [...s];
}

const numQ = (q, ans, unit) => mk(q, ans + unit, nums(ans).map((x) => x + unit));
const H = { rnd, pick, shuffle, many, mk, nums, numQ };
const G = {};

G.physics = [
  () => { const u = rnd(21), a = 1 + rnd(10), t = 1 + rnd(10); return numQ(`A body starts at ${u} m/s and accelerates at ${a} m/s² for ${t} s. What is its final velocity?`, u + a * t, ' m/s'); },
  () => { const m = 1 + rnd(50), a = 1 + rnd(20); return numQ(`What force gives a ${m} kg mass an acceleration of ${a} m/s²?`, m * a, ' N'); },
  () => { const i = 1 + rnd(10), r = 2 + rnd(59); return numQ(`A current of ${i} A flows through a ${r} Ω resistor. What is the voltage?`, i * r, ' V'); },
  () => { const i = 2 + rnd(9), r = 2 + rnd(29); return numQ(`A ${i * r} V supply drives a current of ${i} A. What is the resistance?`, r, ' Ω'); },
  () => { const s = 2 + rnd(59), t = 2 + rnd(19); return numQ(`A car covers ${s * t} m in ${t} s. What is its speed?`, s, ' m/s'); },
  () => { const f = 2 + rnd(99), d = 2 + rnd(49); return numQ(`How much work is done by a ${f} N force moving an object ${d} m?`, f * d, ' J'); },
  () => { const p = 2 + rnd(99), t = 2 + rnd(29); return numQ(`${p * t} J of work is done in ${t} s. What is the power?`, p, ' W'); },
  () => { const k = 1 + rnd(20), v = 2 + rnd(19); return numQ(`What is the kinetic energy of a ${2 * k} kg object moving at ${v} m/s?`, k * v * v, ' J'); },
  () => { const m = 1 + rnd(20), h = 1 + rnd(50); return numQ(`Take g = 10 m/s². What is the potential energy of a ${m} kg mass at a height of ${h} m?`, m * 10 * h, ' J'); },
  () => { const d = 2 + rnd(19), v = 2 + rnd(29); return numQ(`An object has density ${d} g/cm³ and volume ${v} cm³. What is its mass?`, d * v, ' g'); },
  () => { const p = 2 + rnd(99), a = 2 + rnd(19); return numQ(`A force of ${p * a} N acts on an area of ${a} m². What is the pressure?`, p, ' Pa'); },
  () => { const m = 1 + rnd(50), v = 1 + rnd(30); return numQ(`What is the momentum of a ${m} kg object moving at ${v} m/s?`, m * v, ' kg·m/s'); },
  () => { const a = 2 + rnd(30), b = 2 + rnd(30); return numQ(`Two resistors of ${a} Ω and ${b} Ω are connected in series. What is the total resistance?`, a + b, ' Ω'); },
  () => { const f = 2 + rnd(49), l = 1 + rnd(20); return numQ(`A wave has frequency ${f} Hz and wavelength ${l} m. What is its speed?`, f * l, ' m/s'); }
];

const AC = [['CPU','Central Processing Unit'],['RAM','Random Access Memory'],['ROM','Read Only Memory'],['USB','Universal Serial Bus'],['LAN','Local Area Network'],['WAN','Wide Area Network'],['URL','Uniform Resource Locator'],['HTTP','HyperText Transfer Protocol'],['HTML','HyperText Markup Language'],['GUI','Graphical User Interface'],['PDF','Portable Document Format'],['BIOS','Basic Input Output System'],['SQL','Structured Query Language'],['DNS','Domain Name System'],['ISP','Internet Service Provider'],['VPN','Virtual Private Network'],['SSD','Solid State Drive'],['GPU','Graphics Processing Unit'],['CSS','Cascading Style Sheets']];
const EX = [['a Word document','.docx'],['an Excel spreadsheet','.xlsx'],['a PowerPoint presentation','.pptx'],['a plain text file','.txt'],['a JPEG image','.jpg'],['a PDF file','.pdf'],['a web page','.html'],['an MP3 audio file','.mp3'],['an MP4 video file','.mp4'],['a compressed ZIP file','.zip']];

G.computer = [
  () => { const n = 1 + rnd(255); return numQ(`Convert binary ${n.toString(2)} to decimal.`, n, ''); },
  () => {
    const n = 1 + rnd(127), ans = n.toString(2), w = new Set();
    let g = 0;
    while (w.size < 3 && g++ < 100) { const k = n ^ (1 << rnd(7)); const s = k.toString(2); if (k > 0 && s !== ans) w.add(s); }
    return mk(`Convert decimal ${n} to binary.`, ans, [...w]);
  },
  () => { const n = 16 + rnd(240); return mk(`Convert decimal ${n} to hexadecimal.`, n.toString(16).toUpperCase(), nums(n).map((x) => x.toString(16).toUpperCase())); },
  () => { const n = 16 + rnd(240); return numQ(`Convert hexadecimal ${n.toString(16).toUpperCase()} to decimal.`, n, ''); },
  () => { const n = 1 + rnd(64); return mk(`How many bytes are there in ${n} KB?`, n * 1024, [n * 1000, n * 100, n * 512]); },
  () => { const n = 1 + rnd(100); return mk(`How many bits are there in ${n} bytes?`, n * 8, [n * 4, n * 16, n * 2]); },
  () => {
    const [a, e] = pick(AC);
    const rest = AC.filter((x) => x[0] !== a);
    if (rnd(2)) return mk(`What does ${a} stand for?`, e, many(rest.map((x) => x[1]), 3));
    return mk(`Which abbreviation stands for "${e}"?`, a, many(rest.map((x) => x[0]), 3));
  },
  () => { const [d, e] = pick(EX); return mk(`Which file extension is used for ${d}?`, e, many(EX.filter((x) => x[1] !== e).map((x) => x[1]), 3)); }
];

const add = (m) => {
  try {
    const o = require(m)(H);
    for (const k of Object.keys(o)) G[k] = (G[k] || []).concat(o[k]);
  } catch (e) { console.log('qgen load error', m, e.message); }
};
add('./qgen_x');
add('./qgen_y');
add('./qgen_z');

const recent = new Map();
function gen(sub) {
  const fns = G[sub];
  if (!fns || !fns.length) return null;
  const seen = recent.get(sub) || new Set();
  recent.set(sub, seen);
  for (let i = 0; i < 10; i++) {
    const r = pick(fns)();
    if (r && !seen.has(r.q)) {
      seen.add(r.q);
      if (seen.size > 400) seen.delete(seen.values().next().value);
      return r;
    }
  }
  return null;
}

module.exports = { gen };
