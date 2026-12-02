module.exports = (H) => {
  const { pick, many, mk } = H;
  const W = [['abundant','plentiful','scarce'],['benevolent','kind','malevolent'],['candid','frank','deceitful'],['diligent','hardworking','lazy'],['ephemeral','temporary','permanent'],['frugal','economical','wasteful'],['brave','courageous','cowardly'],['rapid','quick','slow'],['huge','enormous','tiny'],['ancient','old','modern'],['generous','liberal','stingy'],['honest','truthful','dishonest'],['sad','unhappy','happy'],['brief','short','lengthy'],['ignorant','uninformed','knowledgeable'],['victory','triumph','defeat'],['fragile','delicate','sturdy'],['obscure','unclear','clear'],['expand','enlarge','shrink'],['conceal','hide','reveal'],['accurate','correct','inaccurate'],['reluctant','unwilling','eager'],['tranquil','calm','turbulent'],['vacant','empty','occupied'],['rigid','stiff','flexible'],['genuine','real','fake'],['hostile','unfriendly','friendly'],['humble','modest','arrogant'],['fertile','productive','barren'],['cautious','careful','reckless'],['destroy','demolish','create'],['increase','grow','decrease'],['begin','start','end'],['difficult','hard','easy'],['wealthy','rich','poor'],['silent','quiet','noisy'],['strange','odd','familiar'],['arrive','reach','depart'],['buy','purchase','sell'],['smart','intelligent','foolish']];

  const V = [['go','went','gone'],['eat','ate','eaten'],['write','wrote','written'],['take','took','taken'],['see','saw','seen'],['begin','began','begun'],['break','broke','broken'],['choose','chose','chosen'],['drive','drove','driven'],['give','gave','given'],['speak','spoke','spoken'],['swim','swam','swum'],['fly','flew','flown'],['know','knew','known'],['ring','rang','rung'],['sing','sang','sung'],['drink','drank','drunk'],['do','did','done'],['grow','grew','grown'],['throw','threw','thrown'],['wear','wore','worn'],['steal','stole','stolen'],['forget','forgot','forgotten'],['fall','fell','fallen'],['draw','drew','drawn'],['ride','rode','ridden'],['rise','rose','risen'],['shake','shook','shaken'],['bring','brought','brought'],['buy','bought','bought'],['catch','caught','caught'],['teach','taught','taught'],['think','thought','thought'],['build','built','built'],['send','sent','sent'],['spend','spent','spent'],['lose','lost','lost'],['keep','kept','kept']];
  const reg = (b) => (b.endsWith('e') ? b + 'd' : b + 'ed');

  const P = [['child','children'],['man','men'],['woman','women'],['tooth','teeth'],['foot','feet'],['mouse','mice'],['person','people'],['goose','geese'],['ox','oxen'],['leaf','leaves'],['knife','knives'],['wolf','wolves'],['city','cities'],['hero','heroes'],['potato','potatoes'],['church','churches']];

  const englishtest = [
    () => { const [w, s, a] = pick(W); const o = many(W.filter((x) => x[0] !== w), 2); return mk(`Choose the synonym of "${w}".`, s, [a, o[0][1], o[1][2]]); },
    () => { const [w, s, a] = pick(W); const o = many(W.filter((x) => x[0] !== w), 2); return mk(`Choose the antonym of "${w}".`, a, [s, o[0][2], o[1][1]]); },
    () => { const [b, p, pp] = pick(V); const o = many(V.filter((x) => x[0] !== b), 2); return mk(`What is the past simple of the verb "${b}"?`, p, [reg(b), pp, o[0][1], o[0][2], o[1][1]]); },
    () => { const [b, p, pp] = pick(V); const o = many(V.filter((x) => x[0] !== b), 2); return mk(`What is the past participle of the verb "${b}"?`, pp, [reg(b), p, o[0][2], o[0][1], o[1][2]]); },
    () => { const [s, pl] = pick(P); const o = many(P.filter((x) => x[0] !== s), 2); return mk(`What is the plural of "${s}"?`, pl, [s + 's', s + 'es', o[0][1], o[1][1]]); }
  ];

  return { englishtest };
};
