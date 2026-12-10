import makeWASocket, {
  useMultiFileAuthState,
  downloadContentFromMessage,
  DisconnectReason
} from '@whiskeysockets/baileys';
import pino from 'pino';

function unwrapViewOnce(messageObj) {
  if (!messageObj) return null;
  const vo =
    messageObj.viewOnceMessage?.message ||
    messageObj.viewOnceMessageV2?.message ||
    messageObj.viewOnceMessageV2Extension?.message;

  const target = vo || messageObj;
  if (target.imageMessage && (vo || target.imageMessage.viewOnce)) {
    return { type: 'image', media: target.imageMessage };
  }
  if (target.videoMessage && (vo || target.videoMessage.viewOnce)) {
    return { type: 'video', media: target.videoMessage };
  }
  if (target.audioMessage && (vo || target.audioMessage.viewOnce)) {
    return { type: 'audio', media: target.audioMessage };
  }
  return null;
}

async function getBuffer(media, type) {
  const stream = await downloadContentFromMessage(media, type);
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth_info');
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: true
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) startBot();
    } else if (connection === 'open') {
      console.log('Bot connected!');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg?.message) return;

    const jid = msg.key.remoteJid;
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      '';
    const quoted = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;

    // 1. View Once ko normal media mein wapas bhejne ke liye (.vv reply karein)
    if (text.trim().toLowerCase() === '.vv' && quoted) {
      const extracted = unwrapViewOnce(quoted);
      if (!extracted) return;

      const buffer = await getBuffer(extracted.media, extracted.type);
      const caption = extracted.media.caption || '';

      if (extracted.type === 'image') {
        await sock.sendMessage(jid, { image: buffer, caption }, { quoted: msg });
      } else if (extracted.type === 'video') {
        await sock.sendMessage(jid, { video: buffer, caption }, { quoted: msg });
      } else if (extracted.type === 'audio') {
        await sock.sendMessage(jid, { audio: buffer, mimetype: 'audio/mp4', ptt: true }, { quoted: msg });
      }
    }

    // 2. Normal image/video ko View Once banakar bhejne ke liye (.sendvo reply karein)
    if (text.trim().toLowerCase() === '.sendvo' && quoted) {
      if (quoted.imageMessage) {
        const buffer = await getBuffer(quoted.imageMessage, 'image');
        await sock.sendMessage(jid, { image: buffer, viewOnce: true, caption: quoted.imageMessage.caption || '' });
      } else if (quoted.videoMessage) {
        const buffer = await getBuffer(quoted.videoMessage, 'video');
        await sock.sendMessage(jid, { video: buffer, viewOnce: true, caption: quoted.videoMessage.caption || '' });
      }
    }
  });
}

startBot();
