module.exports = (H) => {
  const { pick, many, mk, numQ } = H;
  const CAP = [['Pakistan','Islamabad'],['India','New Delhi'],['China','Beijing'],['Japan','Tokyo'],['South Korea','Seoul'],['Bangladesh','Dhaka'],['Afghanistan','Kabul'],['Iran','Tehran'],['Iraq','Baghdad'],['Saudi Arabia','Riyadh'],['Turkey','Ankara'],['Egypt','Cairo'],['United Arab Emirates','Abu Dhabi'],['Qatar','Doha'],['Kuwait','Kuwait City'],['Oman','Muscat'],['Jordan','Amman'],['Lebanon','Beirut'],['Syria','Damascus'],['Nepal','Kathmandu'],['Malaysia','Kuala Lumpur'],['Thailand','Bangkok'],['Vietnam','Hanoi'],['Philippines','Manila'],['Russia','Moscow'],['United Kingdom','London'],['France','Paris'],['Germany','Berlin'],['Italy','Rome'],['Spain','Madrid'],['Portugal','Lisbon'],['Netherlands','Amsterdam'],['Belgium','Brussels'],['Switzerland','Bern'],['Austria','Vienna'],['Greece','Athens'],['Sweden','Stockholm'],['Norway','Oslo'],['Denmark','Copenhagen'],['Finland','Helsinki'],['Poland','Warsaw'],['Ukraine','Kyiv'],['United States','Washington, D.C.'],['Canada','Ottawa'],['Mexico','Mexico City'],['Brazil','Brasilia'],['Argentina','Buenos Aires'],['Chile','Santiago'],['Peru','Lima'],['Colombia','Bogota'],['Cuba','Havana'],['Australia','Canberra'],['New Zealand','Wellington'],['Nigeria','Abuja'],['Kenya','Nairobi'],['Ethiopia','Addis Ababa'],['Morocco','Rabat'],['Libya','Tripoli'],['Algeria','Algiers'],['Tunisia','Tunis'],['Sudan','Khartoum'],['Ghana','Accra'],['Azerbaijan','Baku'],['Kazakhstan','Astana']];
  const CUR = [['Pakistan','Pakistani Rupee'],['India','Indian Rupee'],['Bangladesh','Taka'],['Afghanistan','Afghani'],['Japan','Yen'],['China','Yuan'],['South Korea','Won'],['Saudi Arabia','Riyal'],['United Arab Emirates','Dirham'],['Turkey','Lira'],['Iran','Rial'],['Egypt','Egyptian Pound'],['United Kingdom','Pound Sterling'],['United States','US Dollar'],['Canada','Canadian Dollar'],['Australia','Australian Dollar'],['Russia','Ruble'],['Switzerland','Swiss Franc'],['Germany','Euro'],['France','Euro'],['Italy','Euro'],['Spain','Euro'],['Nepal','Nepalese Rupee'],['Thailand','Baht'],['Malaysia','Ringgit'],['Kuwait','Kuwaiti Dinar'],['Jordan','Jordanian Dinar'],['South Africa','Rand'],['Nigeria','Naira'],['Brazil','Real'],['Mexico','Mexican Peso'],['Sweden','Swedish Krona']];
  const curNames = [...new Set(CUR.map((x) => x[1]))];

  const gk = [
    () => { const [c, k] = pick(CAP); return mk(`What is the capital of ${c}?`, k, many(CAP.filter((x) => x[1] !== k).map((x) => x[1]), 3)); },
    () => { const [c, k] = pick(CAP); return mk(`${k} is the capital of which country?`, c, many(CAP.filter((x) => x[0] !== c).map((x) => x[0]), 3)); },
    () => { const [c, m] = pick(CUR); return mk(`What is the currency of ${c}?`, m, many(curNames.filter((x) => x !== m), 3)); }
  ];

  const AYAT = [['Surah Al-Fatiha',7],['Surah Al-Ikhlas',4],['Surah Al-Falaq',5],['Surah An-Nas',6],['Surah Al-Kausar',3],['Surah Al-Asr',3],['Surah An-Nasr',3],['Surah Al-Fil',5],['Surah Quraysh',4],['Surah Al-Maun',7],['Surah Al-Kafirun',6],['Surah Al-Masad',5],['Surah Al-Baqarah',286],['Surah Yaseen',83],['Surah Ar-Rahman',78],['Surah Al-Mulk',30],['Surah Al-Kahf',110],['Surah Al-Imran',200],['Surah An-Nisa',176],['Surah Al-Maidah',120]];
  const TIT = [['Hazrat Adam (AS)','Safiullah'],['Hazrat Nuh (AS)','Najiyullah'],['Hazrat Ibrahim (AS)','Khalilullah'],['Hazrat Ismail (AS)','Zabeehullah'],['Hazrat Musa (AS)','Kaleemullah'],['Hazrat Isa (AS)','Ruhullah']];
  const KH = ['Hazrat Abu Bakr Siddiq (RA)', 'Hazrat Umar (RA)', 'Hazrat Usman (RA)', 'Hazrat Ali (RA)'];
  const ORD = ['Pehle', 'Doosre', 'Teesre', 'Chauthe'];
  const MO = ['Muharram','Safar','Rabi-ul-Awwal','Rabi-ul-Akhir','Jamadi-ul-Awwal','Jamadi-ul-Akhir','Rajab','Shaban','Ramazan','Shawwal','Zil-Qad','Zil-Hajj'];
  const NM = [['Fajr',2],['Zuhr',4],['Asr',4],['Maghrib',3],['Isha',4]];
  const twelve = [1,2,3,4,5,6,7,8,9,10,11,12];

  const islamiyat = [
    () => { const [s, a] = pick(AYAT); return numQ(`${s} mein kitni ayaat hain?`, a, ''); },
    () => { const [n, t] = pick(TIT); return mk(`${n} ka laqab kya hai?`, t, many(TIT.filter((x) => x[1] !== t).map((x) => x[1]), 3)); },
    () => { const [n, t] = pick(TIT); return mk(`${t} kis Nabi ka laqab hai?`, n, many(TIT.filter((x) => x[0] !== n).map((x) => x[0]), 3)); },
    () => { const i = Math.floor(Math.random() * 4); return mk(`Islam ke ${ORD[i].toLowerCase()} Khalifa kaun thay?`, KH[i], KH.filter((_, j) => j !== i)); },
    () => { const i = Math.floor(Math.random() * 4); return mk(`${KH[i]} Islam ke kaunse Khalifa thay?`, ORD[i], ORD.filter((_, j) => j !== i)); },
    () => { const i = Math.floor(Math.random() * 12); return mk(`Islami calendar ka number ${i + 1} mahina konsa hai?`, MO[i], many(MO.filter((_, j) => j !== i), 3)); },
    () => { const i = Math.floor(Math.random() * 12); return mk(`Islami calendar mein ${MO[i]} ka number kya hai?`, i + 1, many(twelve.filter((x) => x !== i + 1), 3)); },
    () => { const [n, r] = pick(NM); return mk(`${n} namaz mein kitni farz rakatein hain?`, r, many([2,3,4,5,6].filter((x) => x !== r), 3)); }
  ];

  return { gk, islamiyat };
};
