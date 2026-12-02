const fs = require('fs');
const path = require('path');
const axios = require('axios');

module.exports = ({ cmd }) => {
    function getAllCommandsList() {
        let commandList = [];
        const commandsDir = path.join(__dirname, '..');

        function scanDir(dir) {
            const files = fs.readdirSync(dir);
            for (const file of files) {
                const fullPath = path.join(dir, file);
                if (fs.statSync(fullPath).isDirectory()) {
                    scanDir(fullPath);
                } else if (file.endsWith('.js')) {
                    const content = fs.readFileSync(fullPath, 'utf8');
                    const regex = /cmd\(\s*["']([^"']+)["']\s*,\s*["'][^"']+["']\s*,\s*["']([^"']+)["']/g;
                    let match;
                    while ((match = regex.exec(content)) !== null) {
                        commandList.push(`.${match} : ${match}`);
                    }
                }
            }
        }
        scanDir(commandsDir);
        return commandList.join('\n');
    }

    const ALL_COMMANDS = getAllCommandsList();

    async function findCommandHandler(c) {
        const m = c.msg || c.m;
        const text = c.body || c.text || m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
        const query = text.split(' ').slice(1).join(' ').trim();

        if (!query) {
            return c.reply("❓ Likhein ke aap kya karna chahte hain.\n*Example:* `.find mujhe status save karna hai`");
        }

        let apiKey = "";
        try {
            apiKey = fs.readFileSync(path.join(process.cwd(), 'groq.key'), 'utf8').trim();
        } catch (e) {
            return c.reply("❌ Bot folder mein groq.key file nahi mili.");
        }

        await c.reply("🔍 *Command dhoond raha hoon...*");

        const prompt = `Tum ek WhatsApp Bot ke helper ho. User Roman Urdu mein pooch raha hai ke usay kaunsi command use karni chahiye.
Neechay bot ki saari commands aur unka kaam likha hai:

${ALL_COMMANDS}

User ka sawal: "${query}"

Instructions:
1. Sirf upar di gayi list mein se sabse behtareen 1 ya 2 commands batao.
2. Roman Urdu mein simple aur short tareeqe se samjhao ke command kaise use karni hai.
3. Agar list mein aisi koi command nahi hai, to saaf keh do ke ye feature bot mein nahi hai.`;

        try {
            const response = await axios.post(
                'https://groq.com',
                {
                    model: "llama-3.1-8b-instant",
                    messages: [{ role: "user", content: prompt }],
                    temperature: 0.3
                },
                {
                    headers: {
                        'Authorization': `Bearer ${apiKey}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            const replyText = response.data.choices.message.content;
            return c.reply(replyText);

        } catch (error) {
            console.error("Groq Error:", error?.response?.data || error.message);
            return c.reply("❌ Command dhoondne mein masla aa raha hai, shayad commands ki list bohat lambi hai ya API limit full hai.");
        }
    }

    cmd("find", "AI_Assistant", "Bot ki koi bhi command dhoondne ke liye", findCommandHandler);
    cmd("cmdfind", "AI_Assistant", "Bot ki koi bhi command dhoondne ke liye", findCommandHandler);
};
