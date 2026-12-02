const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

module.exports = {
    name: 'vv',
    alias: ['viewonce', 'readviewonce'],
    category: 'tools',
    desc: 'Download view once media',
    async execute(sock, msg, args, { store }) {
        try {
            const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
            const stanzaId = msg.message?.extendedTextMessage?.contextInfo?.stanzaId;

            if (!quoted) {
                return await sock.sendMessage(msg.key.remoteJid, { text: '❌ Kisi View Once photo ya video ko reply karein.' }, { quoted: msg });
            }

            // 1. Quoted message se viewOnce nikalne ki koshish
            let viewOnce = quoted?.viewOnceMessageV2?.message 
                        || quoted?.viewOnceMessageV2Extension?.message 
                        || quoted?.viewOnceMessage?.message 
                        || quoted;

            let mediaData = viewOnce?.imageMessage || viewOnce?.videoMessage;

            // 2. Agar key missing ho to store/cache se load karein
            if ((!mediaData || !mediaData.mediaKey) && store && stanzaId) {
                const savedMsg = await store.loadMessage(msg.key.remoteJid, stanzaId);
                if (savedMsg?.message) {
                    const cachedViewOnce = savedMsg.message?.viewOnceMessageV2?.message 
                                        || savedMsg.message?.viewOnceMessageV2Extension?.message 
                                        || savedMsg.message?.viewOnceMessage?.message 
                                        || savedMsg.message;
                    mediaData = cachedViewOnce?.imageMessage || cachedViewOnce?.videoMessage;
                }
            }

            if (!mediaData || !mediaData.mediaKey) {
                return await sock.sendMessage(msg.key.remoteJid, { 
                    text: '❌ Is media ki key nahi mili (Shayad ye pehle open ho chuki hai ya bot offline tha).' 
                }, { quoted: msg });
            }

            const isVideo = Boolean(mediaData.seconds || mediaData.mimetype?.includes('video'));
            const mediaType = isVideo ? 'video' : 'image';

            const stream = await downloadContentFromMessage(mediaData, mediaType);
            let buffer = Buffer.from([]);
            for await (const chunk of stream) {
                buffer = Buffer.concat([buffer, chunk]);
            }

            if (isVideo) {
                await sock.sendMessage(msg.key.remoteJid, { video: buffer, caption: mediaData.caption || '' }, { quoted: msg });
            } else {
                await sock.sendMessage(msg.key.remoteJid, { image: buffer, caption: mediaData.caption || '' }, { quoted: msg });
            }

        } catch (err) {
            console.error('VV Error:', err);
            await sock.sendMessage(msg.key.remoteJid, { text: '❌ Media download karne mein error aaya.' }, { quoted: msg });
        }
    }
};
