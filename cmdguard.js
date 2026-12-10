const EE = require('events');
let cfg = {};
try { cfg = require('./config.js'); } catch (e) {}
const PREFIXES = [cfg.prefix, cfg.PREFIX, cfg.prefixes, '.'].flat().filter(x => typeof x === 'string' && x);

function textOf(m) {
  let x = m.message || {};
  for (let i = 0; i < 4; i++) {
    const inner = x.ephemeralMessage?.message || x.viewOnceMessage?.message || x.viewOnceMessageV2?.message || x.documentWithCaptionMessage?.message;
    if (!inner) break;
    x = inner;
  }
  return x.conversation || x.extendedTextMessage?.text || x.imageMessage?.caption || x.videoMessage?.caption || x.documentMessage?.caption || '';
}

function isCmd(m) {
  const t = textOf(m).trim();
  return PREFIXES.some(p => t.startsWith(p) && /^[a-z0-9]/i.test(t.slice(p.length)));
}

function keep(m) {
  try {
    const key = m.key || {};
    if (key.remoteJid === 'status@broadcast') return true;
    if (!key.fromMe && isCmd(m)) return false;
  } catch (e) {}
  return true;
}

function filter(u) {
  if (u && Array.isArray(u.messages)) u.messages = u.messages.filter(keep);
}

const origEmit = EE.prototype.emit;
EE.prototype.emit = function (name, ...args) {
  try {
    if (name === 'messages.upsert') filter(args[0]);
    else if (name === 'event' && args[0] && args[0]['messages.upsert']) filter(args[0]['messages.upsert']);
  } catch (e) {}
  return origEmit.call(this, name, ...args);
};
console.log('[cmdguard] har chat mein command sirf likhne wale ke apne bot par chalegi');
