global.__chatKeys = global.__chatKeys || {};
module.exports = (sock) => {
  require("./commands/Tools/antidelete").initAntiDelete(sock);
sock.ev.on('messages.upsert', ({ messages }) => {
    for (const m of messages || []) {
      if (!m.key || !m.key.remoteJid || !m.message) continue;
      const j = m.key.remoteJid;
      if (j === 'status@broadcast') continue;
      const arr = (global.__chatKeys[j] = global.__chatKeys[j] || []);
      arr.push({ key: m.key, ts: m.messageTimestamp });
      if (arr.length > 150) arr.shift();
    }
  });
};
