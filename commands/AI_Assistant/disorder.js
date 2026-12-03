const fs = require('fs');
const path = require('path');

// ===== BIMARIYON KA DATA (nano se edit kar sakte ho) =====
const D = [
  {
    n: 'Fever (Bukhar)',
    wajah: 'Bukhar khud bimari nahi, infection ka nishan hai: viral (flu, cold), bacterial (typhoid, UTI), malaria, dengue wagaira. Jism ka temperature 38°C se upar.',
    ilaj: 'Paracetamol (Panadol/Calpol), aram, bohat paani aur ORS. Ibuprofen (Brufen) sirf khane ke baad, aur dengue ka shak ho to NA lein. Aspirin bachon ko kabhi nahi. Antibiotic sirf doctor ke kehne par.',
    parhez: 'Oily/tali hui cheezein, mirch masala, thanday cold drinks aur bazari khana na khayein. Khichdi, yakhni, soup, daliya, phal aur paani lein.',
    asar: 'Poore jism par: sar dard, jism dard, kamzori, paani ki kami (dehydration). Bohat tez bukhar mein bachon ko dora (febrile seizure) pad sakta hai.',
    phailti: 'Wajah par depend: viral/flu wala bukhar phailta hai (khansi chheenk se), typhoid ganday paani/khane se. Dengue/malaria machhar se hota hai (seedha insan se insan nahi). Ghar walon ko ho sakta hai.',
    doctor: '3 din se zyada, 39.5°C se upar, rash (dane), gardan akarna, behoshi/ulti, ya 3 mahine se chhote bachay ko bukhar ho to foran doctor.',
  },
  {
    n: 'Flu (Influenza)',
    wajah: 'Influenza virus se hota hai. Nazla, gala kharab, tez bukhar, jism dard. Sardiyon mein zyada aam.',
    ilaj: 'Aram, garam paani/chai/yakhni, paracetamol (Panadol), cetirizine (Cetrizine) nazle ke liye. Oseltamivir (Tamiflu) sirf doctor dete hain, khaas kar kamzor/buzurg logon ko. Antibiotic flu par kaam nahi karta.',
    parhez: 'Thanda paani, ice cream, cold drinks, tali hui aur mithai zyada na khayein. Garam soup, phal (malta/kinnu), shehad aur haldi wala doodh theek hai.',
    asar: 'Naak, gala aur phephron (lungs) par. Bigar jaye to bronchitis ya pneumonia (phephron ki sozish) ho sakta hai.',
    phailti: 'HAAN, bohat phailti hai (khansi/chheenk, haath milane se). Ek ko ho to ghar walon ko jaldi ho sakti hai. Alag kamra, mask aur haath dhona zaroori. Saal mein ek dafa flu vaccine lagwa sakte hain.',
    doctor: 'Saans phoolna, seene mein dard, 3 din se zyada tez bukhar, ya diabetes/dil/dama ka marez ho to doctor.',
  },
  {
    n: 'Cough (Khansi)',
    wajah: 'Cold/flu virus, allergy, dust/dhuan, sigret, asthma (dama), acidity (reflux), pneumonia ya TB. Sukhi ya balgham wali ho sakti hai.',
    ilaj: 'Sukhi khansi: dextromethorphan syrup, shehad garam paani mein (1 saal se bade ke liye). Balgham wali: ambroxol, bromhexine ya guaifenesin syrup. Allergy ki khansi: cetirizine. Bachon ka syrup doctor se poochh kar.',
    parhez: 'Thanda paani, ice cream, cold drinks, tali cheezein, bohat mirch, dhuan aur dust se door rahein. Garam paani, adrak, shehad, yakhni lein.',
    asar: 'Gala, saans ki nali aur phephron par. Lambi khansi mein bronchitis (sozish), seene ke muscles mein dard, neend kharab.',
    phailti: 'Infection (flu, TB, pneumonia) wali khansi phailti hai. Allergy aur asthma wali NAHI phailti, lekin family mein chal sakti hai.',
    doctor: '3 hafte se lambi, khoon aana, bukhar ke sath wazan kam hona (TB ka test), saans ki takleef ho to doctor.',
  },
  {
    n: 'Cancer',
    wajah: 'Jism ke cells ka qabu se bahar barhna. Wajah: tambaku/gutka/paan/sigret, shisha, family history (genes), radiation, HPV/hepatitis B-C virus, motapa, alcohol, ghalat khana.',
    ilaj: 'Sirf oncologist (cancer doctor) ke zere ilaj: surgery, chemotherapy, radiation, targeted/immunotherapy, hormone therapy. Dawaiyan cancer ki qism par depend (jaise tamoxifen, imatinib, cisplatin). Khud se koi dawai ya totka na karein.',
    parhez: 'Processed/jala hua/smoked gosht, zyada laal gosht, alcohol, tambaku, gutka, zyada cheeni aur junk food. Chemotherapy ke dauran kacha/adh pakka khana na khayein. Taza sabziyan aur phal fayda mand.',
    asar: 'Jis organ mein ho wahan bigar: phephron, jigar (liver), chhati, hadiyon, khoon (leukemia). Phail jaye (metastasis) to dosre organs bhi, wazan kam hona, kamzori.',
    phailti: 'NAHI, cancer chhoot se nahi phailta. Lekin family history se kuch qismon ka khatra barhta hai (chhati, aant), aur HPV/hepatitis jaise virus se cancer ka khatra barhta hai jo khud phail sakte hain.',
    doctor: 'Gilti, na bharne wala zakhm, wazan bila wajah kam hona, khoon aana, lambi khansi ya awaz bhari ho to foran test karwayen. Jaldi pakar mein ilaj behtar.',
  },
  {
    n: 'Headache (Sar dard)',
    wajah: 'Tension/stress, neend ki kami, paani ki kami, aankhon ki kamzori, BP, sinus, migraine. Kabhi kabhi dimagh ki bimari (meningitis, rasauli) bhi wajah hoti hai.',
    ilaj: 'Paracetamol (Panadol), ibuprofen (Brufen) khane ke baad. Migraine mein andhere kamre mein aram, aur sumatriptan doctor ke kehne par. Roz roz dard ki goliyan na khayein.',
    parhez: 'Zyada chai/coffee, chocolate, cheese, processed gosht, alcohol aur khana chhorna (migraine trigger). Paani zyada piyein aur waqt par khayein.',
    asar: 'Sar, nasen, aankhein. Migraine mein ulti, roshni/awaz se takleef. Aam sar dard se organ ko nuqsan nahi hota.',
    phailti: 'NAHI phailta. Migraine family mein chal sakta hai (genetic).',
    doctor: 'Achanak sab se shadeed dard, bukhar aur gardan akarna, chot ke baad dard, nazar dhundli, kamzori ya bolne mein masla ho to foran hospital.',
  },
  {
    n: 'Bones Pain (Haddiyon ka dard)',
    wajah: 'Vitamin D/calcium ki kami, chot ya fracture, arthritis (jorron ki sozish), osteoporosis (kamzor haddi), gout (uric acid), infection.',
    ilaj: 'Paracetamol, ibuprofen ya diclofenac (Voltral) thore din khane ke baad. Calcium + Vitamin D3 supplement (doctor ke mashware se), dhoop, physiotherapy. X-ray aur Vitamin D test karwayen.',
    parhez: 'Cold drinks, zyada namak, bohat chai/coffee, sigret, fast food kam karein. Gout ho to laal gosht, kaleji, machli kam. Doodh, dahi, anda, hari sabziyan lein.',
    asar: 'Haddiyan, jor aur muscles. Osteoporosis mein haddi aasani se toot sakti hai, chalna phirna mushkil.',
    phailti: 'NAHI phailti. Osteoporosis aur arthritis family mein chal sakte hain.',
    doctor: 'Chot ke baad sujan, raat ko dard, bukhar ke sath dard, chalne mein na-qabil hona ho to doctor.',
  },
  {
    n: 'Ear Pain (Kaan dard)',
    wajah: 'Kaan ka infection (otitis), maila (wax), nahane/tairne se paani, gale ya daant ka infection, hawai safar ya zukam se pressure.',
    ilaj: 'Paracetamol ya ibuprofen, kaan par garam sekai. Drops ya antibiotic (jaise amoxicillin) sirf doctor ke kehne par. Kaan mein tel, cotton bud ya paani na daalein.',
    parhez: 'Thanda paani/cold drinks aur dhuan se bachein. Zukam ka ilaj saath karein. Meethi cheezein kam.',
    asar: 'Kaan ka parda (eardrum) phat sakta hai, sunne ki kami, bohat bigre to haddi ya dimagh tak infection.',
    phailti: 'Kaan ka infection khud nahi phailta, lekin zukam/flu jis ki wajah se hota hai wo phailti hai. Bachon mein zyada aam, family mein bhi ho sakta hai.',
    doctor: 'Kaan se peep ya khoon, tez dard 2 din se zyada, bukhar, sunai kam dene lage to doctor.',
  },
  {
    n: 'Inflammation (Sozish)',
    wajah: 'Jism ka immune system chot ya infection par react karta hai (acute). Lambi sozish: autoimmune bimari (arthritis, Crohn), motapa, sigret, ghalat khana.',
    ilaj: 'Ibuprofen, diclofenac ya naproxen thore din; zyada sozish mein prednisolone (steroid) sirf doctor ke kehne par. Infection ho to antibiotic. Barf/garam sekai, aram. Haldi madadgar, lekin doctor ka ilaj na chhorein.',
    parhez: 'Cheeni, tali cheezein, processed gosht, maida, cold drinks, alcohol. Machli, zaitoon ka tel, sabziyan, phal, badam/akhrot lein.',
    asar: 'Kisi bhi organ par: phephron (bronchitis, asthma), jigar (hepatitis), jor (arthritis), dil, aant, jild. Nishan: laali, garmi, sujan, dard.',
    phailti: 'Sozish khud nahi phailti, lekin infection wali ho to phail sakti hai. Autoimmune sozish family mein chal sakti hai.',
    doctor: 'Sujan jo kam na ho, bukhar ke sath dard, jor akar jana ya sozish mahinon tak rahe to doctor.',
  },
  {
    n: 'Acne (Muhase)',
    wajah: 'Hormones, jild ke oil glands ka zyada tel banana, band pores, bacteria, stress, cosmetics, gharana (genetics), kabhi kabhi zyada doodh/cheeni.',
    ilaj: 'Benzoyl peroxide, adapalene, salicylic acid, clindamycin gel. Zyada hon to doxycycline ya isotretinoin (Roaccutane) sirf skin specialist ke kehne par (hamal mein nahi). Muhase phorein nahi, chehra din mein 2 dafa dhoyein.',
    parhez: 'Cheeni wali cheezein, tali hui, junk food, bohat doodh/chocolate kam karein. Paani zyada, sabziyan aur phal lein.',
    asar: 'Chehre, seene aur peeth ki jild. Daagh, nishan (scars), aitmaad mein kami.',
    phailti: 'NAHI phailte. Family mein chal sakte hain (genetics).',
    doctor: 'Dard wale gehre daane, nishan chhorne wale, ya 2-3 mahine ke gharelu ilaj se faida na ho to skin specialist.',
  },
  {
    n: 'Heart Attack (Dil ka daura)',
    emergency: true,
    wajah: 'Dil ki nali (coronary artery) band ho jana: cholesterol, BP, diabetes, sigret/tambaku, motapa, stress, family history.',
    ilaj: 'Hospital mein: angioplasty/stent, clot todne wali dawaiyan. Baad mein: aspirin, clopidogrel, atorvastatin (statin), beta-blocker, ACE inhibitor wagaira cardiologist ke mashware se. Intezar mein aspirin chabane ke bare mein emergency staff se poochh lein, khud se na karein.',
    parhez: 'Ghee, tala hua, chikna gosht, bazari fast food, zyada namak, cheeni, sigret, shisha. Oats, machli, sabziyan, phal, badam/akhrot, kam tel.',
    asar: 'Dil ke muscle ko nuqsan, dil kamzor (heart failure), dhadkan ki kharabi. Phephron mein paani bhar sakta hai, saans phoolta hai.',
    phailti: 'NAHI phailta. Family history ho (walid ya bhai ko jaldi dil ka masla) to khatra zyada hai.',
    doctor: 'Seene mein dabao/dard, baen bazu ya jabray mein dard, pasina, saans phoolna, ulti. Foran 1122 (Pakistan) ya qareebi hospital, der na karein!',
  },
];
// ===== YAHAN SE NEECHE KUCH MAT BADLO =====

const DISC = '\n\n⚠️ _Ye sirf maloomat hai. Dawai khud se na len, doctor se mashwara lazmi karein._';

const fmt = (d, i) => {
  let t = '╭━━〔 *🩺 ' + (i + 1) + '. ' + d.n + '* 〕━━╮\n';
  if (d.emergency) t += '🚨 *EMERGENCY BIMARI*\n';
  t += '\n❓ *Wajah:* ' + d.wajah + '\n\n';
  t += '💊 *Ilaj (dawaiyan):* ' + d.ilaj + '\n\n';
  t += '🚫 *Parhez (khana):* ' + d.parhez + '\n\n';
  t += '🫁 *Jism par asar:* ' + d.asar + '\n\n';
  t += '👨‍👩‍👧 *Phailti hai?:* ' + d.phailti + '\n\n';
  t += '👨‍⚕️ *Doctor kab:* ' + d.doctor;
  return t + DISC;
};

const readKey = () => {
  if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY.trim();
  try { return fs.readFileSync(path.join(process.cwd(), 'groq.key'), 'utf8').trim(); } catch (e) { return ''; }
};

const SYS =
  'You are a health information assistant who writes in Roman Urdu (Urdu using English letters). ' +
  'For the disease or condition given, reply with exactly these labeled sections, short and clear: ' +
  '🩺 *Naam*, ❓ *Wajah*, 💊 *Ilaj* (medicine names only, NO doses), 🚫 *Parhez* (foods to avoid), ' +
  '🫁 *Jism par asar* (organs affected), 👨‍👩‍👧 *Phailti hai?* (contagious or not, family risk), 👨‍⚕️ *Doctor kab*. ' +
  'Keep it under 1300 characters. If the input is not a disease or health topic, reply exactly: Ye bimari ka naam nahi lagta.';

const askAI = async (name) => {
  const key = readKey();
  if (!key) return '';
  for (const model of ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']) {
    try {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          reasoning_effort: 'low',
          max_tokens: 1500,
          messages: [{ role: 'system', content: SYS }, { role: 'user', content: name }],
        }),
        signal: AbortSignal.timeout(25000),
      });
      const j = await r.json();
      const out = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      const clean = (out || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      if (clean) return clean;
    } catch (e) {}
  }
  return '';
};

module.exports = ({ cmd }) => {
  cmd('disorder', 'Disorder', 'Bimariyon ki detail: .disorder / .disorder 1 / .disorder <naam>', async (c) => {
    const a = (c.text || '').trim();

    if (!a) {
      let m = '╭━━〔 *🩺 𝐃𝐈𝐒𝐎𝐑𝐃𝐄𝐑 🩺* 〕━━╮\n';
      D.forEach((d, i) => { m += '│ *' + (i + 1) + '. ' + d.n + '*\n'; });
      m += '│ *' + (D.length + 1) + '. Koi bhi aur bimari*\n';
      m += '╰━━━━━━━━━━━━━━━━━━╯\n\n';
      m += '👉 *.disorder 1* = us ki poori detail\n';
      m += '👉 *.disorder diabetes* = koi bhi bimari ka naam likho (AI banayega)';
      return c.reply(m);
    }

    if (/^\d+$/.test(a)) {
      const n = parseInt(a);
      if (n >= 1 && n <= D.length) return c.reply(fmt(D[n - 1], n - 1));
      if (n === D.length + 1) return c.reply('✍️ Bimari ka naam likho, jaise:\n*.disorder diabetes*\n*.disorder asthma*\n*.disorder typhoid*');
      return c.reply('Ye number nahi hai. *.disorder* likh kar list dekho.');
    }

    const low = a.toLowerCase();
    const hit = D.findIndex(d => d.n.toLowerCase().includes(low));
    if (hit >= 0) return c.reply(fmt(D[hit], hit));

    await c.reply('⏳ Detail bana raha hoon...');
    const out = await askAI(a);
    if (!out) return c.reply('Abhi detail nahi mil saki. Thori der baad dobara try karein.');
    return c.reply('╭━━〔 *🩺 ' + a.toUpperCase() + '* 〕━━╮\n\n' + out + DISC);
  });
};
