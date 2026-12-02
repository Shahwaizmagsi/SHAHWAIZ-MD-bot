const fs = require('fs');

// 1. Force IPv4 globally in index.js so fetch never fails on mobile networks
let idx = fs.readFileSync('index.js', 'utf8');
if (!idx.includes('setDefaultResultOrder')) {
  idx = "require('dns').setDefaultResultOrder('ipv4first');\n" + idx;
  fs.writeFileSync('index.js', idx);
}

// 2. Replace fetch with reliable https JSON getter in islamic.js
if (fs.existsSync('commands/islamic.js')) {
  let isl = fs.readFileSync('commands/islamic.js', 'utf8');
  const httpsHelper = `const https = require('https');
const getJ = (u) => new Promise((res, rej) => {
  https.get(u, { family: 4 }, (r) => {
    let d = '';
    r.on('data', chunk => d += chunk);
    r.on('end', () => {
      try { res(JSON.parse(d)); } catch (e) { rej(e); }
    });
  }).on('error', rej);
});`;
  isl = isl.replace(/const getJ = async \(u\) => \(await fetch\(u\)\)\.json\(\);/, httpsHelper);
  fs.writeFileSync('commands/islamic.js', isl);
}

console.log('✅ Network IPv4 & Quran API fixed!');
