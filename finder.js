const axios = require('axios');
const fs = require('fs'), path = require('path'), os = require('os');
let CFG = {}; try { CFG = require('./google.json'); } catch {}
const H = { 'User-Agent': 'SHAHWAIZ-MD-bot/1.0 (whatsapp bot)' };
const get = (u, p) => axios.get(u, { params: p, headers: H, timeout: 25000 }).then(r => r.data);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const STOP = new Set('village city town name names and district province taluka tehsil tehseel country language languages detail details state of the in ka ki ke aur or with union council deh all sab kuch batao'.split(' '));
const pick = (a, k) => { for (const x of k) if (a[x]) return a[x]; return ''; };
const cache = new Map();

async function sparql(s) {
  const d = await get('https://query.wikidata.org/sparql', { query: s, format: 'json' });
  return [...new Set(d.results.bindings.map(b => b.l.value))];
}
async function langs(cc, state) {
  const key = cc + '|' + (state || '');
  if (cache.has(key)) return cache.get(key);
  let reg = [], off = [];
  const st = (state || '').replace(/["\\]/g, '');
  if (st) { try { reg = await sparql(`SELECT DISTINCT ?l WHERE { ?s rdfs:label "${st}"@en; wdt:P17 ?c; wdt:P2936 ?x. ?c wdt:P297 "${cc}". ?x rdfs:label ?l. FILTER(lang(?l)="en") }`); } catch {} }
  try { off = await sparql(`SELECT DISTINCT ?l WHERE { ?c wdt:P297 "${cc}"; wdt:P37 ?x. ?x rdfs:label ?l. FILTER(lang(?l)="en") }`); } catch {}
  const out = [...new Set([...reg, ...off])].slice(0, 8);
  cache.set(key, out);
  return out;
}

async function photon(q) {
  const d = await get('https://photon.komoot.io/api/', { q, limit: 5, lang: 'en' });
  return (d.features || []).filter(f => f.properties && f.properties.name).map(f => {
    const p = f.properties, [lon, lat] = f.geometry.coordinates;
    const v = ['village', 'hamlet', 'locality', 'isolated_dwelling', 'suburb'].includes(p.osm_value);
    const a = { country: p.country, country_code: (p.countrycode || '').toLowerCase(), state: p.state, county: p.county, postcode: p.postcode };
    if (v) { a.village = p.name; if (p.city) a.town = p.city; } else a.city = p.name;
    return { name: p.name, type: p.osm_value, lat, lon, address: a, display_name: [p.name, p.district, p.city, p.county, p.state, p.country].filter(Boolean).join(', ') };
  });
}

// ===== TAREEQA 1: OpenStreetMap + Wikidata =====
async function method1(raw, sock, jid, msg, send) {
  const cleaned = raw.split(/[\s,]+/).filter(w => w && !STOP.has(w.toLowerCase())).join(' ');
  let res = [];
  const base = cleaned || raw;
  for (const t of [...new Set([raw, cleaned, base + ' goth', 'goth ' + base].filter(Boolean))]) {
    res = await get('https://nominatim.openstreetmap.org/search', { q: t, format: 'jsonv2', addressdetails: 1, limit: 8, 'accept-language': 'en' });
    if (res.length) break;
    await sleep(1100);
  }
  if (!res.length) { try { res = await photon(base); } catch {} }
  const seen = new Set();
  res = res.filter(r => !seen.has(r.display_name) && seen.add(r.display_name)).slice(0, 3);
  if (!res.length) return false;
  let i = 0;
  for (const r of res) {
    const a = r.address || {};
    const cc = (a.country_code || '').toUpperCase();
    const L = cc ? await langs(cc, pick(a, ['state', 'region', 'province'])) : [];
    i++;
    await send([
      `*${i}. ${r.name || pick(a, ['hamlet', 'village', 'town', 'city']) || raw}* (${r.type})`,
      `🏘️ Gaon/Muhalla: ${pick(a, ['hamlet', 'village', 'suburb', 'neighbourhood', 'quarter']) || '-'}`,
      `🏙️ Shehr/Town: ${pick(a, ['city', 'town', 'municipality']) || '-'}`,
      `📌 Taluka/Tehsil/County: ${a.county || '-'}`,
      `🗺️ District: ${pick(a, ['state_district', 'district']) || '-'}`,
      `🏛️ Province/State: ${pick(a, ['state', 'region', 'province']) || '-'}`,
      `🌍 Country: ${a.country || '-'}`,
      `📮 Postcode: ${a.postcode || '-'}`,
      `🗣️ Zubanen: ${L.join(', ') || '-'}`,
      `📍 ${r.lat}, ${r.lon}`,
      `🧾 ${r.display_name}`,
      `https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=14/${r.lat}/${r.lon}`
    ].join('\n'));
    if (i === 1) await sock.sendMessage(jid, { location: { degreesLatitude: +r.lat, degreesLongitude: +r.lon, name: r.name || raw, address: r.display_name } }, { quoted: msg });
  }
  await send('📚 Data: OpenStreetMap + Wikidata');
  return true;
}

// ===== TAREEQA 2: Google (Serper) + AI (Groq) =====
const gkey = () => {
  if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY.trim();
  for (const p of [path.join(process.cwd(), 'groq.key'), path.join(__dirname, 'groq.key'), path.join(os.homedir(), 'groq.key')]) {
    try { const k = fs.readFileSync(p, 'utf8').trim(); if (k) return k; } catch {}
  }
  return CFG.groq || '';
};
const MODELS = ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
async function ai(system, user) {
  const key = gkey();
  if (!key) return '';
  for (const model of MODELS) {
    try {
      const r = await axios.post('https://api.groq.com/openai/v1/chat/completions',
        { model, temperature: 0.2, max_tokens: 800, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] },
        { headers: { Authorization: 'Bearer ' + key }, timeout: 45000 });
      const t = r.data?.choices?.[0]?.message?.content;
      if (t) return t.trim();
    } catch {}
  }
  return '';
}
const sp = (ep, body) => axios.post('https://google.serper.dev/' + ep, body, { headers: { 'X-API-KEY': CFG.serper, 'Content-Type': 'application/json' }, timeout: 20000 }).then(r => r.data);

async function gemini(q) {
  const key = CFG.gemini;
  if (!key) return '';
  const base = 'https://generativelanguage.googleapis.com/v1beta';
  let ms = [];
  try {
    const d = (await axios.get(base + '/models', { params: { pageSize: 100 }, headers: { 'x-goog-api-key': key }, timeout: 20000 })).data;
    ms = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /flash/.test(m.name) && !/image|tts|live|embed|audio|thinking|robotics|computer|exp/.test(m.name)).map(m => m.name);
  } catch {}
  ms.sort((a, b) => (/lite/.test(b) ? 1 : 0) - (/lite/.test(a) ? 1 : 0) || a.localeCompare(b));
  if (!ms.length) ms = ['models/gemini-flash-lite-latest', 'models/gemini-flash-latest'];
  const prompt = `Sawal: ${q}\n\nGoogle Search se dhoond kar jawab do. Har jagah ke liye ye fields do: Village/Place, Nearest City/Town, Taluka/Tehsil, District, Province/State, Country, Primary Languages. Agar naam ki ek se zyada jagahen hon to sab alag likho. Jo pata na ho wo "maloom nahi" likho. Jawab chhota rakho (WhatsApp ke liye), bold ke liye sirf *ek star* use karo, English labels rakho.`;
  for (const m of ms.slice(0, 5)) {
    try {
      const r = await axios.post(`${base}/${m}:generateContent`, { contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }] }, { headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, timeout: 45000 });
      const t = (r.data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (t) return t;
    } catch {}
  }
  return '';
}

async function ddg(q) {
  const html = (await axios.get('https://html.duckduckgo.com/html/', { params: { q }, headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' }, timeout: 20000 })).data;
  const strip = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").trim();
  const L = [...String(html).matchAll(/class="result__a"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g)].slice(0, 6);
  return { ctx: L.map(m => `- ${strip(m[1])}: ${strip(m[2])}`).join('\n') };
}

async function method2(raw, send) {
  let ctx = '', web = false, plain = '';
  if (CFG.gemini) { try { const g = await gemini(raw); if (g) { await send(g.replace(/\*\*/g, '*') + '\n\n🔎 Source: Google Search + Gemini'); return true; } } catch {} }
  if (CFG.serper) {
    try {
      const d = await sp('search', { q: raw, num: 6 });
      web = true;
      if (d.answerBox) ctx += `ANSWER: ${d.answerBox.answer || d.answerBox.snippet || ''}\n`;
      if (d.knowledgeGraph) ctx += `KG: ${d.knowledgeGraph.title} - ${d.knowledgeGraph.description || ''} ${JSON.stringify(d.knowledgeGraph.attributes || {})}\n`;
      ctx += (d.organic || []).map(x => `- ${x.title}: ${x.snippet || ''}`).join('\n');
      plain = (d.organic || []).slice(0, 5).map((x, i) => `*${i + 1}. ${x.title}*\n${x.snippet || ''}\n${x.link}`).join('\n\n');
    } catch {}
    try {
      const p = (await sp('places', { q: raw })).places || [];
      if (p.length) { web = true; ctx += '\nPLACES:\n' + p.slice(0, 4).map(x => `- ${x.title}, ${x.address || ''}`).join('\n'); }
    } catch {}
  }
  if (!web) { try { const r = await ddg(raw); if (r.ctx) { ctx = r.ctx; web = true; } } catch {} }
  const sys = 'Tum ek geography assistant ho. Sirf diye gaye search context aur apni pakki maloomat se jawab do. Jo pata na ho wo "maloom nahi" likho, andaza mat lagao. Har jagah ke liye ye fields do: Village/Place, Nearest City/Town, Taluka/Tehsil, District, Province/State, Country, Primary Languages. Agar naam ki ek se zyada jagahen hon to sab alag alag likho. Jawab chhota rakho, WhatsApp ke liye, bold ke liye sirf *ek star* use karo.';
  const out = await ai(sys, `Sawal: ${raw}\n\nSearch context:\n${ctx || '(koi context nahi)'}`);
  if (out) {
    await send(out.replace(/\*\*/g, '*') + '\n\n' + (web ? (CFG.serper ? '🔎 Source: Google (Serper) + AI' : '🔎 Source: Web (DuckDuckGo) + AI') : '⚠️ Ye AI ki apni maloomat se hai, verify zaroor karein'));
    return true;
  }
  if (plain) { await send(plain + '\n\n🔎 Source: Google (Serper)'); return true; }
  return false;
}

module.exports = async (sock, msg, text) => {
  const jid = msg.key.remoteJid;
  const send = t => sock.sendMessage(jid, { text: t }, { quoted: msg });
  const raw = (text || '').trim();
  if (!raw) return send('Naam likhein, jaise: .google Matli Badin');
  let done = false;
  try { done = await method1(raw, sock, jid, msg, send); } catch (e) { console.log('[google find m1]', e.message); }
  if (done) return;
  try { done = await method2(raw, send); } catch (e) { console.log('[google find m2]', e.message); }
  if (!done) send('😕 Dono tareeqon se jawab nahi mila.\n• Naam ke sath shehr/district likhein: .google Matli Badin\n• google.json mein Serper key aur groq.key check karein');
};
