const { spawn } = require('child_process')
const fs = require('fs'), path = require('path'), os = require('os')
const { pipeline } = require('stream/promises')
const { Readable } = require('stream')
const OWNER_ONLY = true
const MAX_BYTES = 1.9 * 1024 ** 3
const DIR = path.join(os.tmpdir(), 'moviedl')
fs.mkdirSync(DIR, { recursive: true })
let busy = false
const found = new Map()
let cfg = {}
try { cfg = require('./config.js') } catch (e) {}
function infoBox() {
  const now = new Date(), z = { timeZone: 'Asia/Karachi' }
  const time = now.toLocaleTimeString('en-US', { ...z, hour: '2-digit', minute: '2-digit', hour12: true })
  const day = now.toLocaleDateString('en-US', { ...z, weekday: 'long' })
  const date = now.toLocaleDateString('en-GB', { ...z, day: '2-digit', month: 'long', year: 'numeric' })
  return '━━━━━━━━━━━━━━━━━━\n🤖 ' + (cfg.botName || 'Bot') + '\n🕒 ' + time + '\n📅 ' + day + ', ' + date +
    '\n👤 Owner: ' + (cfg.ownerName || '') + '\n📞 ' + (cfg.ownerNumber || '') + '\n━━━━━━━━━━━━━━━━━━'
}
const FMT = 'b[height<=360][ext=mp4]/bv*[height<=360][ext=mp4]+ba[ext=m4a]/b[height<=360]/bv*[height<=360]+ba/worst'
const run = (cmd, args) => new Promise((res, rej) => {
  const p = spawn(cmd, args)
  let out = '', err = ''
  p.stdout.on('data', d => out += d)
  p.stderr.on('data', d => err += d)
  p.on('error', rej)
  p.on('close', c => c === 0 ? res(out) : rej(new Error((err || out).trim().split('\n').slice(-2).join(' ') || 'exit ' + c)))
})
async function sendOne(sock, jid, m, file, name, caption) {
  let err
  for (let i = 1; i <= 3; i++) {
    try {
      const asVideo = true
      if (asVideo) await sock.sendMessage(jid, { video: { url: file }, mimetype: 'video/mp4', caption }, { quoted: m })
      else await sock.sendMessage(jid, { document: { url: file }, mimetype: 'video/mp4', fileName: name, caption }, { quoted: m })
      return
    } catch (e) {
      err = e
      if (i < 3) {
        await sock.sendMessage(jid, { text: '⚠️ Upload fail hua, dobara koshish (' + (i + 1) + '/3)...' }, { quoted: m }).catch(() => {})
        await new Promise(r => setTimeout(r, 5000 * i))
      }
    }
  }
  throw err
}
const hms = t => {
  t = Math.round(t)
  const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), x = t % 60
  return h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0')
}
const dur = async f => Number((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
  '-of', 'default=nw=1:nk=1', f])).trim()) || 0

const ORD = n => n + (['th','st','nd','rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)])
function partBox(i, n, t0, d, name) {
  const title = name.replace(/\.mp4$/i, '').replace(/[_]+/g, ' ').slice(0, 45)
  const bar = '▰'.repeat(i + 1) + '▱'.repeat(n - i - 1)
  return '╭━━━━━━━━━━━━━━━━━━╮\n' +
    '  🎬 ' + title + '\n' +
    '╰━━━━━━━━━━━━━━━━━━╯\n' +
    '🏷️ ➤ *' + ORD(i + 1) + ' PART*  (' + (i + 1) + '/' + n + ')\n' +
    '⏱️ ' + hms(t0) + ' → ' + hms(t0 + d) + '\n' +
    bar + '  ' + Math.round((i + 1) / n * 100) + '%\n' +
    (i + 1 < n ? '⏭️ Agla: ' + ORD(i + 2) + ' part' : '🏁 Ye aakhri part hai') + '\n' + infoBox()
}
async function sendFile(sock, jid, m, file, name, caption) {
  const total = await dur(file)
  if (total <= 1860) return sendOne(sock, jid, m, file, name, caption + '\n\n' + infoBox())
  await sock.sendMessage(jid, { text: '✂️ Movie (' + hms(total) + ') 30-30 minute ke parts me ek ke baad ek aayegi. Agla part tab shuru hoga jab pichla poora ho jaye.' }, { quoted: m })
  const base = path.basename(file).replace(/\.[^.]+$/, '')
  const pat = path.join(DIR, base + '_p%02d.mp4')
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy',
    '-f', 'segment', '-segment_time', '1800', '-reset_timestamps', '1', pat])
  const parts = fs.readdirSync(DIR).filter(f => f.startsWith(base + '_p') && f.endsWith('.mp4')).sort()
  if (!parts.length) throw new Error('Parts nahi ban sake')

  // check: parts ka total time asli movie se milna chahiye (koi hissa gayab na ho)
  const ds = []
  for (const p of parts) ds.push(await dur(path.join(DIR, p)))
  const sum = ds.reduce((x, y) => x + y, 0)
  if (total && Math.abs(sum - total) > total * 0.03) throw new Error('Parts ka time movie se match nahi hua, dobara try karein')

  let t = 0
  for (let i = 0; i < parts.length; i++) {
    const label = 'Part ' + (i + 1) + '/' + parts.length + ' (' + hms(t) + ' - ' + hms(t + ds[i]) + ')'
    try {
      await sendOne(sock, jid, m, path.join(DIR, parts[i]), name.replace(/\.mp4$/, '') + '_part' + (i + 1) + '.mp4', partBox(i, parts.length, t, ds[i], name))
    } catch (e) {
      throw new Error(label + ' send nahi ho saka. Ruk gaya taake sequence na bigre. Parts 1 se ' + i + ' pahunch chuke hain. (' + e.message + ')')
    }
    t += ds[i]
    await new Promise(r => setTimeout(r, 3000))
  }
  await sock.sendMessage(jid, { text: '✅ Movie poori ho gayi: ' + parts.length + ' parts, ' + hms(total) }, { quoted: m })
}
async function ytmp4(sock, m, jid, arg, id) {
  const tpl = path.join(DIR, 'yt_' + id + '_%(title).60B.%(ext)s')
  const out = await run('yt-dlp', ['-q', '--no-warnings', '--no-playlist', '--restrict-filenames',
    '-f', FMT, '-S', 'res:360,+size', '-N', '8', '--http-chunk-size', '10M', '--merge-output-format', 'mp4', '--max-filesize', '1900M',
    '-o', tpl, '--print', 'after_move:filepath', '--no-simulate', arg])
  const file = out.trim().split('\n').pop()
  if (!file || !fs.existsSync(file)) throw new Error('Download nahi hui (video 1.9GB se bari ho sakti hai)')
  await sock.sendMessage(jid, { text: '📤 Upload ho rahi hai, thora intezar karein...' }, { quoted: m })
  await sendFile(sock, jid, m, file, path.basename(file).replace(/^yt_\d+_/, ''), '🎬 360p')
}
async function search(q) {
  const u = 'https://archive.org/advancedsearch.php?q=' + encodeURIComponent('title:(' + q + ') AND mediatype:movies') +
    '&fl[]=identifier&fl[]=title&fl[]=year&sort[]=downloads+desc&rows=5&output=json'
  const j = await (await fetch(u)).json()
  return j.response.docs
}
function fmtDur(d) {
  const h = Math.floor(d / 3600), m = Math.floor(d % 3600 / 60)
  return h + ':' + String(m).padStart(2, '0')
}
async function ytSearch(q) {
  const base = q.replace(/full movie/ig, ' ').trim()
  const qs = [base + ' full movie', base + ' full movie hindi dubbed', base + ' all movies full hd', base + ' superhit full movie']
  const rs = await Promise.allSettled(qs.map(x => run('yt-dlp', ['-q', '--no-warnings', '--flat-playlist',
    '--print', '%(id)s\t%(title)s\t%(duration)s', 'ytsearch60:' + x])))
  const seen = new Set(), out = []
  for (const r of rs) {
    if (r.status !== 'fulfilled') continue
    for (const l of r.value.trim().split('\n')) {
      const [vid, title, dur] = l.split('\t')
      const d = Number(dur)
      if (!vid || !title || seen.has(vid) || !(d >= 3600)) continue
      seen.add(vid)
      out.push({ type: 'yt', url: 'https://youtu.be/' + vid, title: title.slice(0, 70), dur: fmtDur(d) })
    }
  }
  out.sort((x, y) => x.title.localeCompare(y.title, undefined, { numeric: true, sensitivity: 'base' }))
  return out.slice(0, 300)
}
const PAGE = 25
function pageText(st) {
  const s = st.page * PAGE
  const pages = Math.ceil(st.list.length / PAGE)
  return '🎬 ' + st.q + ' - ' + st.list.length + ' movies (page ' + (st.page + 1) + '/' + pages + ')\n\n' +
    st.list.slice(s, s + PAGE).map((d, i) => (s + i + 1) + '. ' + d.title + ' [' + d.dur + ']').join('\n') +
    '\n\nDownload: .movie <number>\nAgla page: .movie next\nPichla page: .movie prev' + '\n\n' + infoBox()
}
async function archiveGet(sock, m, jid, doc, id) {
  const meta = await (await fetch('https://archive.org/metadata/' + doc.identifier)).json()
  const vids = (meta.files || [])
    .filter(f => /\.(mp4|m4v|mkv|avi|mov|mpg|mpeg|ogv|webm)$/i.test(f.name) && Number(f.size) > 30e6)
    .sort((a, b) => Number(a.size) - Number(b.size))
  if (!vids.length) throw new Error('Is item me video file nahi mili')
  const pick = vids.find(f => /\.(mp4|m4v)$/i.test(f.name)) || vids[0]
  const size = Number(pick.size)
  await sock.sendMessage(jid, { text: '⬇️ Download: ' + doc.title + '\nSize: ' + (size / 1048576).toFixed(0) + ' MB' }, { quoted: m })
  const raw = path.join(DIR, 'ar_' + id + '_raw' + path.extname(pick.name))
  const r = await fetch('https://archive.org/download/' + doc.identifier + '/' + pick.name.split('/').map(encodeURIComponent).join('/'))
  if (!r.ok) throw new Error('Archive.org download fail: ' + r.status)
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(raw))
  let file = raw
  if (!/\.(mp4|m4v)$/i.test(raw) || size > MAX_BYTES) {
    await sock.sendMessage(jid, { text: '🔄 360p me convert ho rahi hai (bohat time lagta hai)...' }, { quoted: m })
    file = path.join(DIR, 'ar_' + id + '_360.mp4')
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-vf', 'scale=-2:360', '-c:v', 'libx264',
      '-preset', 'ultrafast', '-crf', '30', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', file])
  }
  await sock.sendMessage(jid, { text: '📤 Upload ho rahi hai, thora intezar karein...' }, { quoted: m })
  const name = doc.title.replace(/[^\w\- ]+/g, '').trim().slice(0, 60) + '.mp4'
  await sendFile(sock, jid, m, file, name, '🎬 ' + doc.title)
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
    } else if (/^(next|prev)$/i.test(arg) && found.has(jid)) {
      const st = found.get(jid)
      const last = Math.ceil(st.list.length / PAGE) - 1
      st.page = Math.max(0, Math.min(last, st.page + (/next/i.test(arg) ? 1 : -1)))
      await reply(pageText(st))
    } else if (/^\d+$/.test(arg) && found.has(jid)) {
      const item = found.get(jid).list[Number(arg) - 1]
      if (!item) return reply('Ye number list me nahi hai.')
      if (item.type === 'yt') {
        await reply('⬇️ YouTube se 360p download ho rahi hai...')
        await ytmp4(sock, m, jid, item.url, id)
      } else {
        await archiveGet(sock, m, jid, item, id)
      }
    } else {
      await reply('🔎 YouTube par dhoond raha hoon, 20-40 second lag sakte hain...')
      const list = await ytSearch(arg)
      if (!list.length) return reply('Kuch nahi mila. Doosra naam try karein ya link paste karein.')
      const st = { list, page: 0, q: arg }
      found.set(jid, st)
      await reply(pageText(st))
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
