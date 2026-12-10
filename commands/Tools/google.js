module.exports = ({ cmd }) => {
  const CATS = ['web', 'img', 'news', 'video', 'place', 'map', 'info', 'country', 'weather'];
  cmd('google', 'Tools', 'Search, photos, news, map, info, mausam, gaon/shehr ki detail', async (c) => {
    const a = c.args;
    if (!a.length || CATS.includes(a[0].toLowerCase())) return require('../../google')(c.sock, c.msg, a);
    const q = a[0].toLowerCase() === 'find' ? a.slice(1).join(' ') : c.text;
    return require('../../finder')(c.sock, c.msg, q);
  }, { usage: '<gaon/shehr/mulk ka naam>', optional: true });
};
