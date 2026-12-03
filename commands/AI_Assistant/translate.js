const fs = require('fs');
const path = require('path');
const os = require('os');

// ===== Groq key =====
const readKey = () => {
  if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY.trim();
  const paths = [
    path.join(process.cwd(), 'groq.key'),
    path.join(__dirname, '..', '..', 'groq.key'),
    path.join(os.homedir(), 'groq.key'),
  ];
  for (const p of paths) {
    try { const k = fs.readFileSync(p, 'utf8').trim(); if (k) return k; } catch (e) {}
  }
  return '';
};

let modelCache = null;
const pickModels = async (key) => {
  if (modelCache) return modelCache;
  try {
    const r = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + key } });
    const j = await r.json();
    let ids = ((j && j.data) || []).map(x => x.id).filter(id => id && !/whisper|guard|tts|playai|embed|orpheus|safeguard/i.test(id));
    const rank = id => /gpt-oss-120b/i.test(id) ? 0 : /gpt-oss-20b/i.test(id) ? 1 : /qwen/i.test(id) ? 2 : /allam/i.test(id) ? 3 : 4;
    ids.sort((x, y) => rank(x) - rank(y));
    if (ids.length) { modelCache = ids.slice(0, 4); return modelCache; }
  } catch (e) {}
  return ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
};
const ask = async (system, user) => {
  const key = readKey();
  if (!key) return '';
  const models = await pickModels(key);
  for (const model of models) {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 20000);
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({
          model,
          temperature: 0.2, ...(/gpt-oss/.test(model) ? { reasoning_effort: 'low' } : {}),
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
      });
      clearTimeout(t);
      const j = await r.json();
      const out = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      const clean = (out || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      if (clean) return clean;
    } catch (e) {}
  }
  return '';
};

// ===== helpers =====
const getText = (m) => {
  let x = m.message || {};
  if (x.ephemeralMessage) x = x.ephemeralMessage.message || {};
  if (x.viewOnceMessage) x = x.viewOnceMessage.message || {};
  return x.conversation
    || (x.extendedTextMessage && x.extendedTextMessage.text)
    || (x.imageMessage && x.imageMessage.caption)
    || (x.videoMessage && x.videoMessage.caption)
    || '';
};

const STATE_FILE = path.join(process.cwd(), 'translate_state.json');
let state = { on: true };
try { state = Object.assign(state, JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'))); } catch (e) {}
const saveState = () => { try { fs.writeFileSync(STATE_FILE, JSON.stringify(state)); } catch (e) {} };
const IN_MARK = '🌐';   // incoming translation marker
const OUT_MARK = '🔁';  // outgoing translation marker
const langOf = new Map();   // jid -> last foreign language
const seen = new Set();
const chain = new Map();
const attached = new WeakSet();

const SYS_IN =
  'You translate WhatsApp messages into Roman Urdu (Urdu written with English letters). ' +
  'If the message is in Urdu script or already in Roman Urdu, reply exactly: SKIP. ' +
  'If it has no real words (only emoji, numbers, links), reply exactly: SKIP. ' +
  'Otherwise reply in this exact format: LanguageName||Roman Urdu translation. ' +
  'The translation MUST be in Urdu words (like "kya haal hai", "abhi", "mein", "hain"), NEVER copy the original text. ' +
  'Keep emojis. Example: English "Where are you?" -> English||Aap kahan ho? ' +
  'Example: Swahili "Habari yako" -> Swahili||Aap kaise ho? No explanations.';

const sameAs = (a, b) => {
  const wa = ((a || '').toLowerCase().match(/\p{L}+/gu)) || [];
  const wb = new Set(((b || '').toLowerCase().match(/\p{L}+/gu)) || []);
  if (!wa.length || !wb.size) return true;
  const hit = wa.filter(w => wb.has(w)).length;
  return wa.length >= 3 ? hit / wa.length > 0.7 : wa.join('') === Array.from(wb).join('');
};

const parseIn = (out) => {
  if (!out || /^SKIP/i.test(out)) return null;
  const i = out.indexOf('||');
  if (i < 0) return null;
  const lang = out.slice(0, i).trim();
  const tr = out.slice(i + 2).trim();
  return lang && tr ? { lang, tr } : null;
};

const selfJid = (sock) => (((sock.user && sock.user.id) || '').split(':')[0].split('@')[0]) + '@s.whatsapp.net';
const gcache = new Map();
const groupName = async (sock, jid) => {
  if (gcache.has(jid)) return gcache.get(jid);
  let n = jid;
  try { const g = await sock.groupMetadata(jid); n = g.subject || jid; } catch (e) {}
  gcache.set(jid, n);
  return n;
};

const handleIn = async (sock, m, jid, text) => {
  let out = await ask(SYS_IN, text);
  if (out && /^SKIP/i.test(out)) return;
  let r = parseIn(out);
  if (!r || sameAs(r.tr, text)) {
    const out2 = await ask(SYS_IN + ' Your last answer copied the original. Translate the MEANING into Urdu words now.', text);
    if (out2 && /^SKIP/i.test(out2)) return;
    r = parseIn(out2);
    if (!r || sameAs(r.tr, text)) return;
  }
  langOf.set(jid, r.lang);
  if (jid.endsWith('@g.us')) {
    const gname = await groupName(sock, jid);
    const p = m.key.participant || '';
    const who = p.endsWith('@s.whatsapp.net') ? ' (+' + p.split('@')[0] + ')' : '';
    const head = IN_MARK + ' *Roman Urdu* (' + r.lang + ')\n👥 ' + gname + '\n👤 ' + (m.pushName || 'Unknown') + who + '\n\n';
    await sock.sendMessage(selfJid(sock), { text: head + r.tr });
    return;
  }
  await sock.sendMessage(jid, { text: IN_MARK + ' *Roman Urdu* (' + r.lang + ')\n\n' + r.tr }, { quoted: m });
};

const handleOut = async (sock, m, jid, text) => {
  if (jid.endsWith('@g.us')) return;
  const lang = langOf.get(jid);
  if (!lang) return;
  const sys = 'You are a strict translator. Reply only with the translation, nothing else.';
  const user =
    'Target language: ' + lang + '.\n' +
    'Text from the owner: ' + text + '\n' +
    'If this text is NOT Urdu/Roman Urdu (already in ' + lang + ' or another language), reply exactly: SKIP. ' +
    'Otherwise reply ONLY with the translation in ' + lang + ' using its normal script.';
  const out = await ask(sys, user);
  if (!out || /^SKIP/i.test(out)) return;
  await sock.sendMessage(jid, { text: OUT_MARK + ' *' + lang + '*\n\n' + out }, { quoted: m });
};

const attach = (sock) => {
  if (!sock || !sock.ev || attached.has(sock)) return;
  attached.add(sock);
  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify' && type !== 'append') return;
    for (const m of messages || []) {
      try {
        if (!m.message || !m.key) continue;
        if (!state.on) continue;
        const jid = m.key.remoteJid || '';
        if (!jid.endsWith('@s.whatsapp.net') && !jid.endsWith('@lid') && !jid.endsWith('@g.us')) continue;
        const id = m.key.id;
        if (seen.has(id)) continue;
        seen.add(id);
        if (seen.size > 2000) seen.delete(seen.values().next().value);

        const ts = Number(m.messageTimestamp && m.messageTimestamp.low !== undefined ? m.messageTimestamp.low : m.messageTimestamp) || 0;
        if (ts && Date.now() / 1000 - ts > 30) continue; // purane messages ignore

        const text = getText(m).trim();
        if (!text || text.length < 3 || !/\p{L}/u.test(text)) continue;
        if (text.startsWith('.')) continue;
        if (text.startsWith(IN_MARK) || text.startsWith(OUT_MARK)) continue;

        const me = ((sock.user && sock.user.id) || '').split(':')[0].split('@')[0];
        if (me && jid.startsWith(me)) continue; // apni self chat

        const prev = chain.get(jid) || Promise.resolve();
        const job = m.key.fromMe
          ? () => handleOut(sock, m, jid, text)
          : () => handleIn(sock, m, jid, text);
        chain.set(jid, prev.then(job).catch(() => {}));
      } catch (e) {}
    }
  });
};

if (!global.__translateAttached) {
  global.__translateAttached = true;
  setInterval(() => attach(global.sock), 3000);
}

module.exports = ({ cmd }) => {
  cmd('translate', 'AI Assistant', '[Auto Translator] .translate on / off / status', async (c) => {
    if (!(c.msg && c.msg.key && c.msg.key.fromMe)) return;
    const a = (c.text || '').trim().toLowerCase();
    if (a === 'on') { state.on = true; saveState(); return c.reply('✅ *Translate ON*'); }
    if (a === 'off') { state.on = false; saveState(); return c.reply('🔕 *Translate OFF*'); }
    return c.reply('🌐 *Translate:* ' + (state.on ? 'ON ✅' : 'OFF 🔕') + '\n\nUse: .translate on / .translate off');
  });
};

