const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const AdmZip = require('adm-zip');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

const VT_API_KEY = 'ef0f86ac125fa7542b5c601704e1d265f477f68019649b195dcd84bce7ebdb11';
const VT_BASE = "https:" + "//www.virustotal.com/api/v3";
const BANNER_PATH = path.join(__dirname, '..', 'hacker47.jpg');

function curlUpload(url, filePath) {
    return new Promise((resolve, reject) => {
        execFile('curl', ['-s', '-L', '-X', 'POST', url, '-H', `x-apikey: ${VT_API_KEY}`, '-H', 'Accept: application/json', '-F', `file=@${filePath}`], { maxBuffer: 1024 * 1024 * 10 }, (err, stdout) => {
            if (err) return reject(err);
            try { resolve(JSON.parse(stdout)); } catch (e) { reject(new Error('VT Upload Output: ' + stdout.slice(0, 150))); }
        });
    });
}
function extractApkPermissions(buffer) {
    try {
        const zip = new AdmZip(buffer);
        const manifestEntry = zip.getEntry('AndroidManifest.xml');
        if (!manifestEntry) return [];
        const rawText = manifestEntry.getData().toString('utf8').replace(/[^\x20-\x7E]/g, ' ');
        const checks = [
            { key: 'CAMERA', label: '📷 Camera Access' },
            { key: 'ACCESS_FINE_LOCATION', label: '📍 Exact GPS Location' },
            { key: 'ACCESS_COARSE_LOCATION', label: '📍 Approximate Location' },
            { key: 'RECORD_AUDIO', label: '🎤 Microphone' },
            { key: 'READ_CONTACTS', label: '👥 Contacts' },
            { key: 'READ_SMS', label: '📩 Read SMS / OTP' },
            { key: 'SEND_SMS', label: '📤 Send SMS' },
            { key: 'READ_CALL_LOG', label: '📞 Call Logs' },
            { key: 'READ_EXTERNAL_STORAGE', label: '📁 Storage Access' },
            { key: 'MANAGE_EXTERNAL_STORAGE', label: '📂 Full File Access' },
            { key: 'SYSTEM_ALERT_WINDOW', label: '🪟 Screen Overlay' },
            { key: 'REQUEST_INSTALL_PACKAGES', label: '📦 Install Apps silently' }
        ];
        return checks.filter(i => rawText.includes(i.key)).map(i => i.label);
    } catch (e) { return []; }
}

function extractHiddenLinks(buffer) {
    const text = buffer.toString('utf8').replace(/[^\x20-\x7E]/g, ' ');
    const matches = text.match(/(https?:\/\/[^\s"'<>]+|\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b)/g) || [];
    return [...new Set(matches)].filter(u => !u.includes('://android.com') && !u.includes('w3.org') && !u.includes('xmlpull.org') && !u.includes('apache.org')).slice(0, 5);
}

async function sendReport(c, text) {
    if (fs.existsSync(BANNER_PATH)) {
        return c.sock.sendMessage(c.from, { image: fs.readFileSync(BANNER_PATH), caption: text }, { quoted: c.msg || c.m });
    }
    return c.reply(text);
}
module.exports = ({ cmd }) => {
    const scanHandler = async (c) => {
        let tempFile = null;
        try {
            const m = c.msg || c.m;
            const ctxInfo = m?.message?.extendedTextMessage?.contextInfo;
            const quotedMsg = ctxInfo?.quotedMessage;
            const rawText = c.text || c.args?.join(' ') || '';
            const quotedText = quotedMsg?.conversation || quotedMsg?.extendedTextMessage?.text || quotedMsg?.imageMessage?.caption || quotedMsg?.videoMessage?.caption || '';
            const targetMsgObj = quotedMsg ? { key: { remoteJid: c.from, id: ctxInfo.stanzaId, participant: ctxInfo.participant }, message: quotedMsg } : m;
            const msgContent = quotedMsg || m?.message || {};
            const mediaKey = Object.keys(msgContent).find(k => ['imageMessage', 'videoMessage', 'documentMessage', 'documentWithCaptionMessage'].includes(k));
            const linkMatch = (quotedText + ' ' + rawText).match(/https?:\/\/[^\s"']+/);

            if (!mediaKey && !linkMatch) return c.reply('⚠️ Kisi bhi *Photo, Video, APK, File, ya Link* ko reply karke `.detect` ya `.scan` likhein.');
            await c.reply('🔍 *𝐒𝐂𝐀𝐍𝐍𝐈𝐍𝐆......*');

            let stats = null;
            let targetLabel = '';
            let extraInfo = '';

            if (!mediaKey && linkMatch) {
                const targetUrl = String(linkMatch).replace(/["']+$/g, '').trim();
                targetLabel = `🔗 *Target Link:* ${targetUrl}`;
                const urlId = Buffer.from(targetUrl).toString('base64url');
                const existingRes = await fetch(`${VT_BASE}/urls/${urlId}`, { headers: { 'x-apikey': VT_API_KEY, 'Accept': 'application/json' } });
                if (existingRes.ok) {
                    stats = (await existingRes.json())?.data?.attributes?.last_analysis_stats;
                } else {
                    const submitRes = await fetch(`${VT_BASE}/urls`, { method: 'POST', headers: { 'x-apikey': VT_API_KEY, 'Accept': 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: `url=${encodeURIComponent(targetUrl)}` });
                    const analysisId = (await submitRes.json())?.data?.id;
                    if (!analysisId) throw new Error('URL submission failed.');
                    for (let i = 0; i < 6; i++) {
                        await new Promise(r => setTimeout(r, 4000));
                        const checkData = await (await fetch(`${VT_BASE}/analyses/${analysisId}`, { headers: { 'x-apikey': VT_API_KEY, 'Accept': 'application/json' } })).json();
                        if (checkData?.data?.attributes?.status === 'completed') { stats = checkData.data.attributes.stats; break; }
                    }
                }
            } else {
                const buffer = await downloadMediaMessage(targetMsgObj, 'buffer', {}, { logger: console, reuploadRequest: c.sock.updateMediaMessage });
                if (!buffer) return c.reply('❌ File download nahi ho saki.');
                const hash = crypto.createHash('sha256').update(buffer).digest('hex');
                const docMsg = msgContent.documentMessage || msgContent.documentWithCaptionMessage?.message?.documentMessage;
                const fileName = docMsg?.fileName || `file_${Date.now()}`;
                const isApk = fileName.toLowerCase().endsWith('.apk') || (docMsg?.mimetype || '').includes('android.package-archive');
                targetLabel = `📁 *Target File:* ${fileName} (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`;

                const hashRes = await fetch(`${VT_BASE}/files/${hash}`, { headers: { 'x-apikey': VT_API_KEY, 'Accept': 'application/json' } });
                if (hashRes.ok) {
                    stats = (await hashRes.json())?.data?.attributes?.last_analysis_stats;
                } else {
                    tempFile = path.join(os.tmpdir(), `scan_${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
                    fs.writeFileSync(tempFile, buffer);
                    let uploadEndpoint = `${VT_BASE}/files`;
                    if (buffer.length > 32 * 1024 * 1024) {
                        const urlData = await (await fetch(`${VT_BASE}/files/upload_url`, { headers: { 'x-apikey': VT_API_KEY, 'Accept': 'application/json' } })).json();
                        if (urlData?.data) uploadEndpoint = urlData.data;
                    }
                    const uploadData = await curlUpload(uploadEndpoint, tempFile);
                    const analysisId = uploadData?.data?.id;
                    if (!analysisId) throw new Error(uploadData?.error?.message || 'Upload failed.');
                    for (let i = 0; i < 6; i++) {
                        await new Promise(r => setTimeout(r, 5000));
                        const checkData = await (await fetch(`${VT_BASE}/analyses/${analysisId}`, { headers: { 'x-apikey': VT_API_KEY, 'Accept': 'application/json' } })).json();
                        if (checkData?.data?.attributes?.status === 'completed') { stats = checkData.data.attributes.stats; break; }
                    }
                }

                if (isApk) {
                    const perms = extractApkPermissions(buffer);
                    extraInfo += `\n🔐 *APK Hidden Permissions:*\n` + (perms.length > 0 ? perms.map(p => `  • ${p}`).join('\n') : `  • Koi khatarnak permission nahi mili.`);
                }
                const hiddenLinks = extractHiddenLinks(buffer);
                if (hiddenLinks.length > 0) extraInfo += `\n🌐 *Hidden IPs / URLs:*\n` + hiddenLinks.map(l => `  • ${l}`).join('\n');
            }

            if (!stats) return c.reply('⏳ Scan mein zyada waqt lag raha hai. 30 second baad dobara `.detect` karein.');

            const total = stats.harmless + stats.malicious + stats.suspicious + stats.undetected;
            const bad = stats.malicious + stats.suspicious;
            const maliciousPercent = total > 0 ? Math.round((bad / total) * 100) : 0;
            const safePercent = 100 - maliciousPercent;

            const advice = bad > 0
                ? `🚨 *WARNING:* This is harmful! You are prohibited to click or open this.`
                : `✅ *VERIFIED:* This is Safe, you can click on it.`;

            const report =
`╔══════════════════════════╗
   🛡️ *CYBERSECURITY SCANNER* 🛡️
╚══════════════════════════╝

⚙️ *BOT WORK* = CYBERSECURITY SCANNER
👑 *BOT OWNER* = SHAHWAIZ BHAI
📞 *OWNER NUMBER* = 03153064231

──────────────────────────
${targetLabel}

✅ *Safe:* ${safePercent}%
☣️ *Malicious:* ${maliciousPercent}% (${bad}/${total} Engines)

📢 *Status:*
${advice}${extraInfo}
──────────────────────────
╔══════════════════════════╗
  👑 *𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐛𝐲 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑
╚══════════════════════════╝`;

            return sendReport(c, report);
        } catch (error) {
            console.error('[DETECT ERROR]', error.message);
            return c.reply(`❌ Scan failed: ${error.message}`);
        } finally {
            if (tempFile && fs.existsSync(tempFile)) { try { fs.unlinkSync(tempFile); } catch {} }
        }
    };
    cmd('detect', 'Tools', 'Cybersecurity Scanner for links & files', scanHandler);
    cmd('scan', 'Tools', 'Cybersecurity Scanner for links & files', scanHandler);
};
