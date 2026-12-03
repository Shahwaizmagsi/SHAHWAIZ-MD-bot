const fs = require('fs'), path = require('path');
const DB = path.join(__dirname, '../../poetry.json');
const CATS = {
  mohabat: '💕 Mohabat', sad: '💔 Sad', sham: '🌇 Sham', yaad: '🥀 Yaad',
  bewafa: '😢 Bewafa', urdu: '📜 Urdu', dosti: '🤝 Dosti',
  judai: '🥺 Judai', intezar: '⏳ Intezar'
};
const SEED = {
  mohabat: ['Tera naam likha hai dil ki har dhadkan pe,\nbas ek tu hi tu hai meri har dua pe.'],
  sad: ['Muskurahat ke peeche chupa hai dard bohat,\nlog samjhe khush hoon, hum samjhe nahi.'],
  sham: ['Sham dhali to teri yaad ne dastak di,\ndil ne kaha aaj phir tanhai achi lagi.'],
  yaad: ['Tujhe bhoolna chaha to aur yaad aaya,\nye dil tera sauda har baar kar aaya.'],
  bewafa: ['Wafa ka naam le kar bewafai ki,\nus ne meri mohabat ki rusvai ki.'],
  urdu: ['Ishq mein har dard bhi ek nemat hai,\nbas dil ko sabr ki aadat chahiye.'],
  dosti: ['Dost wo nahi jo hansne mein saath de,\ndost wo hai jo ronay se pehle haath de.'],
  judai: ['Judai ka mausam bhi ajeeb hota hai,\naankhon mein barsaat, dil mein sannata hota hai.'],
  intezar: ['Intezar mein guzri har raat hai,\nshayad kal woh aa jaye, yehi aas hai.']
};
function load() {
  try { return JSON.parse(fs.readFileSync(DB, 'utf8')); }
  catch { fs.writeFileSync(DB, JSON.stringify(SEED, null, 2)); return JSON.parse(JSON.stringify(SEED)); }
}
function save(d) { fs.writeFileSync(DB, JSON.stringify(d, null, 2)); }
function findKey(t) {
  t = (t || '').toLowerCase().trim();
  const keys = Object.keys(CATS);
  if (/^\d+$/.test(t)) return keys[parseInt(t) - 1];
  return keys.find(k => k === t || k.startsWith(t)) && keys.find(k => k === t || k.startsWith(t));
}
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

module.exports = ({ cmd }) => {
  cmd('poetry', 'POETRY', 'Poetry dekho', async (c) => {
    const d = load(); const a = (c.text || '').trim().split(/\s+/);
    if (!a[0]) {
      const list = Object.keys(CATS).map((k, i) => `${i + 1}. ${CATS[k]} (${(d[k] || []).length})`).join('\n');
      return c.reply(box('📖 *POETRY MENU*', list + '\n\nUse: *.poetry mohabat*  ya  *.poetry 1*'));
    }
    const k = findKey(a[0]);
    if (!k) return c.reply('❌ Category nahi mili. *.poetry* likh kar list dekho.');
    const arr = d[k] || [];
    if (!arr.length) return c.reply(`${CATS[k]} me abhi poetry nahi hai.`);
    const n = parseInt(a[1]);
    const i = n >= 1 && n <= arr.length ? n - 1 : Math.floor(Math.random() * arr.length);
    c.reply(box(`${CATS[k]} *POETRY*`, arr[i] + `\n\n_(${i + 1}/${arr.length})_`));
  });

  cmd('addpoetry', 'POETRY', 'Poetry add karo (owner)', async (c) => {
    if (!isOwner(c)) return c.reply('❌ Sirf owner add kar sakta hai.');
    const m = (c.text || '').trim().match(/^(\S+)\s+([\s\S]+)$/);
    if (!m) return c.reply('Use:\n*.addpoetry mohabat*\nPehli line\nDusri line');
    const k = findKey(m[1]);
    if (!k) return c.reply('❌ Category galat. *.poetry* se list dekho.');
    const d = load(); (d[k] = d[k] || []).push(m[2].trim()); save(d);
    c.reply(`✅ ${CATS[k]} me add ho gayi. Total: ${d[k].length}`);
  });

  cmd('delpoetry', 'POETRY', 'Poetry delete karo (owner)', async (c) => {
    if (!isOwner(c)) return c.reply('❌ Sirf owner.');
    const a = (c.text || '').trim().split(/\s+/);
    const k = findKey(a[0]); const n = parseInt(a[1]);
    const d = load();
    if (!k || !d[k] || !(n >= 1 && n <= d[k].length)) return c.reply('Use: *.delpoetry mohabat 2*');
    d[k].splice(n - 1, 1); save(d);
    c.reply('🗑️ Delete ho gayi.');
  });
};
