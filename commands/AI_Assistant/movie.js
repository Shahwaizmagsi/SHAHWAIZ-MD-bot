const { spawn } = require('child_process')
const fs = require('fs'), path = require('path'), os = require('os')
const { pipeline } = require('stream/promises')
const { Readable } = require('stream')

const OWNER_ONLY = true               // false karein to group ka har member use kar sakega
const MAX_BYTES = 1.9 * 1024 ** 3     // WhatsApp limit 2GB
const DIR = path.join(os.tmpdir(), 'moviedl')
fs.mkdirSync(DIR, { recursive: true })
let busy = false
const found = new Map()

const FMT = 'bv*[height<=360][ext=mp4]+ba[ext=m4a]/b[height<=360][ext=mp4]/bv*[height<=360]+ba/b[height<=360]/worst'

const run = (cmd, args) => new Promise((res, rej) => {
  const p = spawn(cmd, args)
  let out = '', err = ''
  p.stdout.on('data', d => out += d)
  p.stderr.on('data', d => err += d)
  p.on('error', rej)
  p.on('close', c => c === 0 ? res(out) : rej(new Error((err || out).trim().split('\n').slice(-2).join(' ') || 'exit ' + c)))
})

async function sendFile(sock, jid, m, file, name, caption) {
  if (fs.statSync(file).size > MAX_BYTES) throw new Error('File 2GB se bari hai')
  await sock.sendMessage(jid, { document: { url: file }, mimetype: 'video/mp4', fileName: name, caption }, { quoted: m })
}

async function ytmp4(sock, m, jid, arg, id) {
  const src = /^https?:\/\//i.test(arg) ? arg : 'ytsearch1:' + arg
  const tpl = path.join(DIR, `yt_${id}_%(title).60B.%(ext)s`)
  const out = await run('yt-dlp', ['-q', '--no-warnings', '--no-playlist', '--restrict-filenames',
    '-f', FMT, '--merge-output-format', 'mp4', '--max-filesize', '1900M',
    '-o', tpl, '--print', 'after_move:filepath', '--no-simulate', src])
  const file = out.trim().split('\n').pop()
  if (!file || !fs.existsSync(file)) throw new Error('Download nahi hui (video 1.9GB se bari ho sakti hai)')
  await sock.sendMessage(jid, { text: '📤 Upload ho rahi hai, thora intezar karein...' }, { quoted: m })
  await sendFile(sock, jid, m, file, path.basename(file).replace(/^yt_\d+_/, ''), '🎬 360p')
}

async function search(q) {
  const u = 'https://archive.org/advancedsearch.php?q=' + encodeURIComponent(`title:(${q}) AND mediatype:movies`) +
    '&fl[]=identifier&fl[]=title&fl[]=year&sort[]=downloads+desc&rows=5&output=json'
  const j = await (await fetch(u)).json()
  return j.response.docs
}

async function archiveGet(sock, m, jid, doc, id) {
  const meta = await (await fetch('https://archive.org/metadata/' + doc.identifier)).json()
  const vids = (meta.files || [])
    .filter(f => /\.(mp4|m4v|mkv|avi|mov|mpg|mpeg|ogv|webm)$/i.test(f.name) && Number(f.size) > 30e6)
    .sort((a, b) => Number(a.size) - Number(b.size))
  if (!vids.length) throw new Error('Is item me video file nahi mili')
  const pick = vids.find(f => /\.(mp4|m4v)$/i.test(f.name)) || vids[0]
  const size = Number(pick.size)
  await sock.sendMessage(jid, { text: `⬇️ Download: ${doc.title}\nSize: ${(size / 1048576).toFixed(0)} MB` }, { quoted: m })

  const raw = path.join(DIR, `ar_${id}_raw` + path.extname(pick.name))
  const r = await fetch('https://archive.org/download/' + doc.identifier + '/' + pick.name.split('/').map(encodeURIComponent).join('/'))
  if (!r.ok) throw new Error('Archive.org download fail: ' + r.status)
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(raw))

  let file = raw
  if (!/\.(mp4|m4v)$/i.test(raw) || size > MAX_BYTES) {
    await sock.sendMessage(jid, { text: '🔄 360p me convert ho rahi hai (movie lambi ho to bohat time lagta hai)...' }, { quoted: m })
    file = path.join(DIR, `ar_${id}_360.mp4`)
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-vf', 'scale=-2:360', '-c:v', 'libx264',
      '-preset', 'ultrafast', '-crf', '30', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', file])
  }
  await sock.sendMessage(jid, { text: '📤 Upload ho rahi hai, thora intezar karein...' }, { quoted: m })
  const name = doc.title.replace(/[^\w\- ]+/g, '').trim().slice(0, 60) + '.mp4'
  await sendFile(sock, jid, m, file, name, '🎬 ' + doc.title)
}

async function ytSearch(q) {
  const query = /full|movie/i.test(q) ? q : q + ' full movie'
  const out = await run('yt-dlp', ['-q', '--no-warnings', '--flat-playlist',
    '--print', '%(id)s|%(title)s|%(duration_string)s', 'ytsearch5:' + query])
  return out.trim().split('\n').filter(Boolean).map(l => {
    const [vid, title, dur] = l.split('|')
    return { type: 'yt', url: 'https://youtu.be/' + vid, title, dur }
  })
}

async function handle(sock, m) {
  const text = (m.message?.conversation || m.message?.extendedTextMessage?.text || '').trim()
  const mt = text.match(/^\.(movie|ytmp4)(?:\s+([\s\S]+))?$/i)
  if (!mt) return
  if (OWNER_ONLY && !m.key.fromMe) return
  const jid = m.key.remoteJid
  const arg = (mt[2] || '').trim()
  const reply = t => sock.sendMessage(jid, { text: t }, { quoted: m })

  if (!arg) return reply('Link ya naam likhein:\n.movie https://youtu.be/xxxx\n.movie night of the living dead')
  if (busy) return reply('⏳ Pehle wali movie process ho rahi hai, thora ruken.')

  const id = Date.now()
  busy = true
  try {
    const isUrl = /^https?:\/\//i.test(arg)
    const ar = arg.match(/archive\.org\/(?:details|download)\/([^\/?#\s]+)/i)

    if (isUrl && ar) {
      await archiveGet(sock, m, jid, { identifier: ar[1], title: decodeURIComponent(ar[1]) }, id)
    } else if (isUrl) {
      await reply('⬇️ Link se 360p download ho rahi hai...')
      await ytmp4(sock, m, jid, arg, id)
    } else if (/^\d+$/.test(arg) && found.has(jid)) {
      const item = found.get(jid)[Number(arg) - 1]
      if (!item) return reply('Ye number list me nahi hai.')
      if (item.type === 'yt') {
        await reply('⬇️ YouTube se 360p download ho rahi hai...')
        await ytmp4(sock, m, jid, item.url, id)
      } else {
        await archiveGet(sock, m, jid, item, id)
      }
    } else {
      const [ay, yy] = await Promise.allSettled([search(arg), ytSearch(arg)])
      const list = [
        ...(ay.status === 'fulfilled' ? ay.value.map(d => ({ type: 'ar', ...d })) : []),
        ...(yy.status === 'fulfilled' ? yy.value : [])
      ]
      if (!list.length) return reply('Kuch nahi mila. Doosra naam try karein ya link paste karein.')
      found.set(jid, list)
      const line = (d, i) => `${i + 1}. ${d.title}${d.year ? ' (' + d.year + ')' : ''}${d.dur ? ' [' + d.dur + ']' : ''}`
      const arL = list.filter(d => d.type === 'ar'), ytL = list.filter(d => d.type === 'yt')
      let msg = '🎬 Results:\n'
      if (arL.length) msg += '\n📚 Archive.org\n' + arL.map(d => line(d, list.indexOf(d))).join('\n') + '\n'
      if (ytL.length) msg += '\n▶️ YouTube\n' + ytL.map(d => line(d, list.indexOf(d))).join('\n') + '\n'
      await reply(msg + '\nDownload ke liye number likhein: .movie 1')
    }
  } catch (e) {
    console.error('movie:', e.message)
    await reply('⚠️ Nahi ho saka: ' + e.message).catch(() => {})
  } finally {
    busy = false
    for (const f of fs.readdirSync(DIR)) if (f.includes('_' + id + '_')) fs.unlinkSync(path.join(DIR, f))
  }
}

exports.install = (sock) => {
  sock.ev.on('messages.upsert', ({ messages }) => {
    for (const m of messages) if (m?.message) handle(sock, m).catch(console.error)
  })
}
