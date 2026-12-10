const { downloadMediaMessage } = require('@whiskeysockets/baileys')
const { execFile } = require('child_process')
const fs = require('fs'), path = require('path'), os = require('os')

const ff = (args) => new Promise((res, rej) =>
  execFile('ffmpeg', ['-y', ...args], e => e ? rej(e) : res()))

async function handle(sock, m) {
  const text = m.message?.conversation || m.message?.extendedTextMessage?.text || ''
  const cmd = text.trim().toLowerCase()
  if (cmd !== '.toaudio' && cmd !== '.tovid') return

  const jid = m.key.remoteJid
  const ctx = m.message?.extendedTextMessage?.contextInfo
  if (!ctx?.quotedMessage) {
    return sock.sendMessage(jid, { text: 'Video/audio par reply karke command likhein.' }, { quoted: m })
  }
  const q = {
    key: { remoteJid: jid, id: ctx.stanzaId, participant: ctx.participant },
    message: ctx.quotedMessage
  }
  const qm = q.message
  const id = Date.now(), tmp = os.tmpdir()
  const inp = path.join(tmp, `in_${id}`), out = path.join(tmp, `out_${id}`)

  try {
    if (cmd === '.toaudio') {
      if (!(qm.videoMessage || qm.documentMessage))
        return sock.sendMessage(jid, { text: 'Ye command sirf video par chalti hai.' }, { quoted: m })
      fs.writeFileSync(inp, await downloadMediaMessage(q, 'buffer', {}))
      await ff(['-i', inp, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', out + '.mp3'])
      await sock.sendMessage(jid, { audio: fs.readFileSync(out + '.mp3'), mimetype: 'audio/mpeg' }, { quoted: m })
    } else {
      if (!qm.audioMessage)
        return sock.sendMessage(jid, { text: 'Ye command sirf audio/song par chalti hai.' }, { quoted: m })
      fs.writeFileSync(inp, await downloadMediaMessage(q, 'buffer', {}))
      await ff([
        '-i', inp,
        '-filter_complex',
        "[0:a]showwaves=s=640x360:mode=cline:colors=cyan|magenta:rate=15,format=yuv420p[v]",
        '-map', '[v]', '-map', '0:a',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-shortest', out + '.mp4'
      ])
      await sock.sendMessage(jid, { video: fs.readFileSync(out + '.mp4'), mimetype: 'video/mp4' }, { quoted: m })
    }
  } catch (e) {
    console.error(e)
    await sock.sendMessage(jid, { text: 'Convert nahi ho saka.' }, { quoted: m })
  } finally {
    for (const f of [inp, out + '.mp3', out + '.mp4']) fs.existsSync(f) && fs.unlinkSync(f)
  }
}

exports.install = (sock) => {
  sock.ev.on('messages.upsert', ({ messages }) => {
    for (const m of messages) if (m?.message) handle(sock, m).catch(console.error)
  })
}
