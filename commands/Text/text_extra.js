module.exports = ({ cmd }) => {
  const toSmall = (t) => {
    const m = { a:'ᵃ',b:'ᵇ',c:'ᶜ',d:'ᵈ',e:'ᵉ',f:'ᶠ',g:'ᵍ',h:'ʰ',i:'ⁱ',j:'ʲ',k:'ᵏ',l:'ˡ',m:'ᵐ',n:'ⁿ',o:'ᵒ',p:'ᵖ',q:'ᵠ',r:'ʳ',s:'ˢ',t:'ᵗ',u:'ᵘ',v:'ᵛ',w:'ʷ',x:'ˣ',y:'ʸ',z:'ᶻ' };
    return t.toLowerCase().split('').map(c => m[c] || c).join('');
  };
  const toBig = (t) => [...t].map(c => {
    const n = c.charCodeAt(0);
    return (n >= 33 && n <= 126) ? String.fromCharCode(n + 65248) : c;
  }).join('');

  cmd('fancy', 'Text', 'Stylish text', (c) => {
    if (!c.text) return c.reply('Text likhein! Example: .fancy Shahwaiz');
    c.reply(
      '✨ *FANCY STYLES:*\n\n' +
      '• *Bold:* ' + [...c.text].map(ch => { const n = ch.charCodeAt(0); return n>=65&&n<=90 ? String.fromCodePoint(0x1D400+n-65) : n>=97&&n<=122 ? String.fromCodePoint(0x1D41A+n-97) : ch; }).join('') + '\n' +
      '• *Italic:* ' + [...c.text].map(ch => { const n = ch.charCodeAt(0); return n>=65&&n<=90 ? String.fromCodePoint(0x1D434+n-65) : n>=97&&n<=122 ? String.fromCodePoint(0x1D44E+n-97) : ch; }).join('') + '\n' +
      '• *Small:* ' + toSmall(c.text) + '\n' +
      '• *Big:* ' + toBig(c.text) + '\n' +
      '• *Frame:* ꧁༒☬ ' + c.text + ' ☬༒꧂'
    );
  });

  cmd('small', 'Text', 'Small letters', (c) => c.text ? c.reply(toSmall(c.text)) : c.reply('Text likhein!'));
  cmd('big', 'Text', 'Big text', (c) => c.text ? c.reply(toBig(c.text)) : c.reply('Text likhein!'));
  cmd('uppercase', 'Text', 'Capital letters', (c) => c.text ? c.reply(c.text.toUpperCase()) : c.reply('Text likhein!'));
  cmd('lowercase', 'Text', 'Small letters', (c) => c.text ? c.reply(c.text.toLowerCase()) : c.reply('Text likhein!'));
  cmd('say', 'Text', 'Bot speaks/repeats text', (c) => c.text ? c.reply(c.text) : c.reply('Kya bulwana hai? Text likhein!'));
  cmd('quote', 'Text', 'Create quote', (c) => c.text ? c.reply('❝ _' + c.text + '_ ❞\n— *' + (c.pushName || 'Author') + '*') : c.reply('Quote ke liye text likhein!'));
  cmd('emoji', 'Text', 'Text to emoji style', (c) => {
    if (!c.text) return c.reply('Text likhein!');
    const res = c.text.toLowerCase().split('').map(ch => (ch >= 'a' && ch <= 'z') ? String.fromCodePoint(0x1F1E6 + (ch.charCodeAt(0) - 97)) + ' ' : ch).join('');
    c.reply(res);
  });

  cmd('translatetext', 'Text', 'Translate text (.translate ur hello)', async (c) => {
    if (!c.text) return c.reply('🌍 *Format:* .translate <lang> <text>\n*Example:* .translate ur How are you?\n*(ur = Urdu, en = English, sd = Sindhi, ar = Arabic, hi = Hindi)*');
    const parts = c.text.trim().split(/\s+/);
    const lang = parts.length > 1 && parts[0].length <= 5 ? parts.shift() : 'ur';
    const q = parts.join(' ');
    try {
      const r = await fetch('https://googleapis.com&sl=auto&tl=' + encodeURIComponent(lang) + '&dt=t&q=' + encodeURIComponent(q));
      const d = await r.json();
      c.reply('🌍 *Translation (' + lang.toUpperCase() + '):*\n\n' + d[0].map(x => x[0]).join(''));
    } catch { c.reply('❌ Translate nahi ho saka, language code check karein (e.g. ur, en, sd, ar).'); }
  });
};
