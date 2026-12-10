const fs = require('fs'), path = require('path');
const DB = path.join(__dirname, '../../poetry.json');
const RESERVED = ['poetry', 'addpoetry', 'delpoetry'];
const EMO = {
  mohabat: '💕', nafrat: '😡', din: '☀️', raat: '🌙', yaad: '🥀',
  sham: '🌇', mulaqat: '🤝', eid: '🎉', bicharna: '💔', barish: '🌧️',
  neend: '😴', aansu: '😢', khwaish: '✨', tamanna: '🌸', aarzoo: '🌹',
  sad: '💔', bewafa: '😢', dosti: '🤝', judai: '🥺', intezar: '⏳', urdu: '📜',
  gharibi: '🍞', paisa: '💰', dard: '🩹'
};
const emo = k => EMO[k] || '📜';
const norm = t => (t || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function load() {
  try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; }
}
function save(d) { fs.writeFileSync(DB, JSON.stringify(d, null, 2)); }

function isOwner(c) {
  try {
    if (!c.msg.key.fromMe) return false;
    const cfg = require('../../config.js');
    const own = String(cfg.OWNER_NUMBER || cfg.ownerNumber || '').replace(/\D/g, '');
    const me = String(c.sock.user.id).split(':')[0].split('@')[0];
    return !own || own === me;
  } catch { return true; }
}

const box = (title, body) =>
`╔═══════════════════╗
${title}
╚═══════════════════╝

${body}

━━━━━━━━━━━━━━━━━━━
✍️ *SHAHWAIZ-MD* ✨`;

// 1 => .mohabat , 2 => .mohabat2 , 3 => .mohabat3 ...
const cname = (k, n) => (n === 1 ? k : k + n);

module.exports = ({ cmd }) => {
  const registered = new Set();

  const showCat = (c, k, n) => {
    const arr = load()[k] || [];
    if (!arr.length) return c.reply(`${emo(k)} *${k}* me abhi poetry nahi hai.`);
    if (!(n >= 1 && n <= arr.length)) {
      return c.reply(`❌ *${k}* me sirf ${arr.length} poetry hain. *.${k}* se *.${cname(k, arr.length)}* tak likho.`);
    }
    const nxt = n >= arr.length ? 1 : n + 1;
    const foot = `\n\n📚 Total: ${arr.length} | Agli poetry ke liye *.${cname(k, nxt)}* likho`;
    return c.reply(box(`${emo(k)} *${k.toUpperCase()}* (${n}/${arr.length})`, arr[n - 1] + foot));
  };

  // category ki har poetry ke liye command banao: .k, .k2, .k3 ...
  const reg = (k) => {
    if (RESERVED.includes(k)) return;
    const len = (load()[k] || []).length;
    for (let i = 1; i <= Math.max(len, 1); i++) {
      const name = cname(k, i);
      if (registered.has(name) || RESERVED.includes(name)) continue;
      registered.add(name);
      cmd(name, 'POETRY', `${k} poetry ${i}`, async (c) => {
        let n = i;
        if (i === 1) {                      // ".mohabat 5" (space ke saath) bhi chale
          const x = parseInt((c.text || '').trim().split(/\s+/)[0]);
          if (x >= 1) n = x;
        }
        showCat(c, k, n);
      });
    }
  };

  Object.keys(load()).forEach(reg);

  cmd('poetry', 'POETRY', 'Poetry ki categories', async (c) => {
    const d = load();
    const a = (c.text || '').trim().split(/\s+/).filter(Boolean);
    if (a[0]) {
      const k = norm(a[0]);
      if (d[k]) return showCat(c, k, parseInt(a[1]) || 1);
      return c.reply('❌ Category nahi mili. *.poetry* likh kar list dekho.');
    }
    const keys = Object.keys(d).filter(k => (d[k] || []).length).sort();
    if (!keys.length) return c.reply('Abhi koi poetry nahi hai.');
    const list = keys.map(k => `${emo(k)} *.${k}*  (${d[k].length})`).join('\n');
    const tip = `Pehli poetry: *.${keys[0]}*\nDoosri: *.${keys[0]}2*\nTeesri: *.${keys[0]}3*`;
    return c.reply(box('📖 *POETRY MENU*', list + '\n\n' + tip));
  });

  cmd('addpoetry', 'POETRY', 'Poetry add karo (owner)', async (c) => {
    if (!isOwner(c)) return c.reply('❌ Sirf owner add kar sakta hai.');
    const m = (c.text || '').trim().match(/^(\S+)\s+([\s\S]+)$/);
    if (!m) return c.reply('Use:\n*.addpoetry mohabat*\nPehli line\nDusri line');
    const k = norm(m[1]);
    if (!k || RESERVED.includes(k) || /\d$/.test(k)) return c.reply('❌ Category ka naam sahi nahi (aakhir me number na ho).');
    const d = load();
    const isNew = !d[k];
    (d[k] = d[k] || []).push(m[2].trim());
    save(d);
    reg(k);
    c.reply(`✅ ${emo(k)} *${k}* me add ho gayi${isNew ? ' (nayi category bani)' : ''}. Total: ${d[k].length}\nCommand: *.${cname(k, d[k].length)}*`);
  });

  cmd('delpoetry', 'POETRY', 'Poetry delete karo (owner)', async (c) => {
    if (!isOwner(c)) return c.reply('❌ Sirf owner.');
    const a = (c.text || '').trim().split(/\s+/);
    const k = norm(a[0]); const n = parseInt(a[1]);
    const d = load();
    if (!k || !d[k] || !(n >= 1 && n <= d[k].length)) return c.reply('Use: *.delpoetry mohabat 2*');
    d[k].splice(n - 1, 1); save(d);
    c.reply('🗑️ Delete ho gayi.');
  });
};
