const { execFile } = require('child_process');
const https = require('https');
const fs = require('fs');
const path = require('path');

function searchTikTokFast(keywords) {
    return new Promise((resolve) => {
        const url = `https://tikwm.com{encodeURIComponent(keywords)}&count=10&cursor=0&web=1&hd=0`;
        const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 5000 }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    const videos = json?.data?.videos || [];
                    const valid = videos.filter(v => (v.duration >= 10 && v.duration <= 360));
                    const pool = valid.length > 0 ? valid : videos;
                    if (pool.length > 0) {
                        const pick = pool[Math.floor(Math.random() * Math.min(pool.length, 6))];
                        const playUrl = pick.play || pick.wmplay;
                        resolve({
                            url: playUrl.startsWith('http') ? playUrl : `https://tikwm.com${playUrl}`,
                            title: pick.title || keywords,
                            author: pick.author?.nickname || "Creator",
                            duration: pick.duration || "N/A"
                        });
                    } else {
                        resolve(null);
                    }
                } catch {
                    resolve(null);
                }
            });
        });
        req.on('timeout', () => { req.destroy(); resolve(null); });
        req.on('error', () => resolve(null));
    });
}

async function sendVideoWithRetry(sock, chatId, videoBuffer, caption, quotedMsg) {
    try { if (sock.refreshMediaConn) await sock.refreshMediaConn(true); } catch {}
    const opts = quotedMsg ? { quoted: quotedMsg } : {};
    // Attempt 1: Normal Video Send
    try {
        await sock.sendMessage(chatId, { video: videoBuffer, mimetype: 'video/mp4', caption }, opts);
        return;
    } catch (e1) {
        // Attempt 2: Retry after 1.5s
        await new Promise(r => setTimeout(r, 1500)); try { if (sock.refreshMediaConn) await sock.refreshMediaConn(true); } catch {}
        try {
            await sock.sendMessage(chatId, { video: videoBuffer, mimetype: 'video/mp4', caption }, opts);
            return;
        } catch (e2) {
            // Attempt 3: Send as MP4 Document (Bypasses WhatsApp video server block)
            await sock.sendMessage(chatId, {
                document: videoBuffer,
                mimetype: 'video/mp4',
                fileName: `SHAHWAIZ_MD_${Date.now()}.mp4`,
                caption
            }, opts);
        }
    }
}

module.exports = ({ cmd }) => {
    async function ultraFastReelHandler(c) {
        const rawText = c.body || c.text || c.args?.join(" ") || "";
        const query = rawText.replace(/^[.!#/](status|shortvideo|svideo|reels|tiktok|tt|shorts)\s*/i, "").trim();

        if (!query) {
            return c.reply(`🎬 *Video ka naam likhein!*\n*Misal:* \`.status Ali Hyderabadi\` ya \`.shortvideo Babar Azam\``);
        }

        const sock = c.sock || global.sock;
        const chatId = c.from;
        const quotedMsg = c.msg || c.m || c.raw || undefined;

        if (quotedMsg?.key) {
            sock.sendMessage(chatId, { react: { text: "⚡", key: quotedMsg.key } }).catch(() => {});
        }

        // Step 1: TikTok Direct Check
        const ttResult = await searchTikTokFast(query);
        if (ttResult && ttResult.url) {
            try {
                await sock.sendMessage(chatId, {
                    video: { url: ttResult.url },
                    mimetype: 'video/mp4',
                    caption: `🎬 *${ttResult.title}*\n👤 *Creator:* ${ttResult.author} | ⏱️ *${ttResult.duration}s*\n⚡ *SHAHWAIZ-MD ULTRA FAST*`
                }, quotedMsg ? { quoted: quotedMsg } : {});
                if (quotedMsg?.key) sock.sendMessage(chatId, { react: { text: "✅", key: quotedMsg.key } }).catch(() => {});
                return;
            } catch {}
        }

        // Step 2: Fast YouTube / Shorts / Reels via yt-dlp
        const outFile = path.join(process.cwd(), `reel_${Date.now()}.mp4`);
        const ytArgs = [
            `ytsearch1:${query} short video`,
            "--force-ipv4",
            "--no-playlist",
            "--no-warnings",
            "--geo-bypass",
            "--extractor-args", "youtube:player_client=tv_embedded,web,android",
            "-f", "best[ext=mp4][height<=360]/best[ext=mp4][height<=480]/best[ext=mp4]",
            "--max-filesize", "40M",
            "-o", outFile
        ];

        execFile("yt-dlp", ytArgs, { timeout: 45000 }, async (err, stdout, stderr) => {
            if (!fs.existsSync(outFile) || fs.statSync(outFile).size === 0) {
                const reason = (stderr || err?.message || "").split("\n").filter(Boolean).slice(-1) || "Not found";
                return c.reply(`❌ *Video download nahi ho saki.*\n*Wajah:* ${reason}`);
            }

            try {
                const videoBuffer = fs.readFileSync(outFile);
                const caption = `🎬 *${query}*\n⚡ *SHAHWAIZ-MD ULTRA FAST*`;
                await sendVideoWithRetry(sock, chatId, videoBuffer, caption, quotedMsg);
                if (quotedMsg?.key) sock.sendMessage(chatId, { react: { text: "✅", key: quotedMsg.key } }).catch(() => {});
            } catch (sendErr) {
                await c.reply("❌ Send Error: " + (sendErr.message || "Media upload failed"));
            } finally {
                try { if (fs.existsSync(outFile)) fs.unlinkSync(outFile); } catch {}
            }
        });
    }

    cmd("status", "Media", "Ultra-fast status & reels downloader", ultraFastReelHandler);
    cmd("shortvideo", "Media", "Ultra-fast short video downloader", ultraFastReelHandler);
    cmd("tiktok", "Media", "Ultra-fast TikTok search & download", ultraFastReelHandler);
    // cmd("reels", "Media", "Ultra-fast viral reels downloader", ultraFastReelHandler);
};
