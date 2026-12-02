module.exports = (H) => {
  const { rnd, pick, many, mk, numQ } = H;
  const EL = [['Hydrogen','H',1],['Helium','He',2],['Lithium','Li',3],['Beryllium','Be',4],['Boron','B',5],['Carbon','C',6],['Nitrogen','N',7],['Oxygen','O',8],['Fluorine','F',9],['Neon','Ne',10],['Sodium','Na',11],['Magnesium','Mg',12],['Aluminium','Al',13],['Silicon','Si',14],['Phosphorus','P',15],['Sulphur','S',16],['Chlorine','Cl',17],['Argon','Ar',18],['Potassium','K',19],['Calcium','Ca',20],['Iron','Fe',26],['Copper','Cu',29],['Zinc','Zn',30],['Silver','Ag',47],['Tin','Sn',50],['Gold','Au',79],['Mercury','Hg',80],['Lead','Pb',82]];
  const names = EL.map((x) => x[0]);
  const syms = EL.map((x) => x[1]);
  const small = EL.filter((x) => x[2] >= 3 && x[2] <= 20);
  const CO = [['H2O',18],['CO2',44],['NaOH',40],['CaCO3',100],['O2',32],['N2',28],['CH4',16],['H2SO4',98]];
  const AT = [['H2O',3],['CO2',3],['H2SO4',7],['CH4',5],['NH3',4],['C6H12O6',24],['NaOH',3],['CaCO3',5],['HNO3',5],['HCl',2]];

  const chemistry = [
    () => { const [n, s] = pick(EL); return mk(`What is the chemical symbol of ${n}?`, s, many(syms.filter((x) => x !== s), 3)); },
    () => { const [n, s] = pick(EL); return mk(`Which element has the symbol ${s}?`, n, many(names.filter((x) => x !== n), 3)); },
    () => { const [n, , z] = pick(EL); return numQ(`What is the atomic number of ${n}?`, z, ''); },
    () => { const [n, , z] = pick(EL); return mk(`Which element has atomic number ${z}?`, n, many(names.filter((x) => x !== n), 3)); },
    () => { const [n, , z] = pick(small); const a = 2 * z + rnd(3); return numQ(`${n} has atomic number ${z} and mass number ${a}. How many neutrons does it have?`, a - z, ''); },
    () => { const [f, M] = pick(CO); const k = 2 + rnd(29); return numQ(`How many moles are in ${M * k} g of ${f}? (Molar mass = ${M} g/mol)`, k, ' mol'); },
    () => { const [f, M] = pick(CO); const k = 2 + rnd(19); return numQ(`What is the mass of ${k} moles of ${f}? (Molar mass = ${M} g/mol)`, M * k, ' g'); },
    () => { const n = 1 + rnd(13); return numQ(`What is the pH of a solution with [H+] = 10^-${n} mol/L?`, n, ''); },
    () => { const p = 1 + rnd(13); return numQ(`A solution has pOH = ${p}. What is its pH?`, 14 - p, ''); },
    () => { const [f, a] = pick(AT); return numQ(`How many atoms are there in one molecule of ${f}?`, a, ''); }
  ];

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const VIT = [['Vitamin A','night blindness'],['Vitamin B1','beriberi'],['Vitamin C','scurvy'],['Vitamin D','rickets'],['Vitamin K','delayed blood clotting']];
  const DIS = [['Malaria','Protozoa'],['Tuberculosis','Bacteria'],['Cholera','Bacteria'],['Typhoid','Bacteria'],['Dengue','Virus'],['Polio','Virus'],['Influenza','Virus'],['Hepatitis B','Virus'],['Ringworm','Fungus'],['Amoebic dysentery','Protozoa'],['Tetanus','Bacteria'],['Measles','Virus']];
  const SYS = [['heart','Circulatory'],['lungs','Respiratory'],['kidneys','Excretory'],['stomach','Digestive'],['brain','Nervous'],['femur','Skeletal'],['biceps','Muscular'],['thyroid gland','Endocrine']];
  const TYPES = ['Bacteria', 'Virus', 'Protozoa', 'Fungus'];

  const biology = [
    () => { const [v, d] = pick(VIT); return mk(`Deficiency of ${v} causes which condition?`, d, many(VIT.filter((x) => x[1] !== d).map((x) => x[1]), 3)); },
    () => { const [v, d] = pick(VIT); return mk(`${cap(d)} is caused by the deficiency of which vitamin?`, v, many(VIT.filter((x) => x[0] !== v).map((x) => x[0]), 3)); },
    () => { const [d, t] = pick(DIS); return mk(`${d} is caused by which type of organism?`, t, many(TYPES.filter((x) => x !== t), 3)); },
    () => { const [o, s] = pick(SYS); return mk(`The ${o} belongs to which body system?`, s, many(SYS.filter((x) => x[1] !== s).map((x) => x[1]), 3)); }
  ];

  return { chemistry, biology };
};
