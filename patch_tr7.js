const fs = require('fs');
const f = 'commands/AI_Assistant/translate.js';
let s = fs.readFileSync(f, 'utf8');

const re = /  if \(jid\.endsWith\('@g\.us'\)\) \{\n    const gname[\s\S]*?return;\n  \}\n  await sock\.sendMessage\(jid, \{ text: IN_MARK[^\n]*\n/;
if (!re.test(s)) { console.log('Block nahi mila, patch nahi laga'); process.exit(1); }

const nw = [
  "  const isG = jid.endsWith('@g.us');",
  "  const p = isG ? (m.key.participant || '') : jid;",
  "  const who = p.endsWith('@s.whatsapp.net') ? ' (+' + p.split('@')[0] + ')' : '';",
  "  let head = IN_MARK + ' *Roman Urdu* (' + r.lang + ')\\n';",
  "  if (isG) head += '👥 ' + (await groupName(sock, jid)) + '\\n';",
  "  head += '👤 ' + (m.pushName || 'Unknown') + who + '\\n\\n';",
  "  await sock.sendMessage(selfJid(sock), { text: head + r.tr });",
  ""
].join('\n');

s = s.replace(re, () => nw);
fs.writeFileSync(f, s);
console.log('Patched');
