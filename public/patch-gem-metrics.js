// Static before/after metrics extracted only from clearly paired GGG wording.
// More complex rewrites, mechanics whose basis changed, and implied old values stay in the note.
const gemNumber = "[+−-]?[0-9]+(?:[.,][0-9]+)?";
const gemPair = gemNumber+"(?:\\s*(?:[–—-]|\\bto\\b)\\s*"+gemNumber+")?";
const gemLevel = "[0-9]+(?:\\s*[-–—]\\s*[0-9]+)?";
const gemOld = String.raw`\s*\(previously\s+`;
const gemNum = (asRange=true) => "("+(asRange?gemPair:gemNumber)+")";
const gemCleanValue = value=>value.replace(/(\d)\s*(?:[—–-]|\bto\b)\s*(?=[+-]?\d)/gi,"$1–").replace(/(?<=\d)\.(?=\d)/g,",").trim();
const gemFmt = (value,unit="") => gemCleanValue(value)+unit;
const gemLevelLabel=level=>level ? " · ур. "+gemCleanValue(level) : "";
const gemElemental = {
  lightning: "молнией", cold: "холодом", fire: "огнём", physical: "физический", chaos: "хаосом",
};
const gemDamageKind = type=> type==="physical" ? "Физический урон" : "Урон "+gemElemental[type];
const gemMatcher=expression=>new RegExp(expression,"giu");
const gemMetric = (kind,label,before,after,from) => ({kind,label,before,after,from});
const gemMetricRules=[
  {
    test: gemMatcher(gemNum()+"\\s+(Lightning|Cold|Fire|Physical|Chaos) Damage per second (?:from|at) Gem levels? ("+gemLevel+")"+gemOld+gemNum()+"\\)"),
    map: ([,now,type,level,old])=>["damage",gemDamageKind(type.toLowerCase())+" в секунду"+gemLevelLabel(level),old,now,""],
  },
  {
    test: gemMatcher("(Debuff Duration)\\s+is\\s+"+gemNum(false)+"\\s+seconds?\\s*\\(from\\s+"+gemNum(false)+"\\s+seconds?\\)"),
    map: ([,,now,old])=>["time","Длительность отрицательного эффекта",old,now," с"],
  },
  {
    test: gemMatcher("only has one Cooldown Use"+gemOld+"("+gemNumber+")\\)"),
    map: ([,old])=>["time","Заряды перезарядки",old,"1",""],
  },
  {
    test: gemMatcher(gemNum(false)+"%\\s+base attack speed"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,old])=>["time","Скорость атаки от базовой",old,now,"%"],
  },
  {
    test: gemMatcher(gemNum(false)+"\\s+seconds?\\s+cooldown"+gemOld+gemNum(false)+"(?:\\s+seconds?)?\\)"),
    map: ([,now,old])=>["time","Перезарядка",old,now," с"],
  },
  {
    test: gemMatcher(gemNum(false)+"%\\s+movement speed penalty during (?:skill )?use"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,old])=>["time","Штраф к скорости передвижения при применении",old,now,"%"],
  },
  {
    test: gemMatcher("costs?\\s+"+gemNum(false)+"\\s+rage per second"+gemOld+gemNum(false)+"(?:\\s+rage per second)?\\)"),
    map: ([,now,old])=>["cost","Затраты ярости в секунду",old,now,""],
  },
  {
    test: gemMatcher("stores\\s+"+gemNum(false)+"%\\s+of the hit's physical damage"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,old])=>["damage","Доля физического урона от удара",old,now,"%"],
  },
  {
    test: gemMatcher("Ice Fragments now deal\\s+"+gemNum()+"%\\s+damage"+gemOld+gemNum()+"%\\)"),
    map: ([,now,old])=>["damage","Урон Кусков льда",old,now,"%"],
  },
  {
    test: gemMatcher(gemNum()+"\\s+(Lightning|Cold|Fire|Physical|Chaos) Damage at (?:Gem )?level ("+gemLevel+")"+gemOld+gemNum()+"\\)"),
    map: ([,now,type,level,old])=>["damage",gemDamageKind(type.toLowerCase())+gemLevelLabel(level),old,now,""],
  },
  {
    test: gemMatcher("(?:The )?(Explosion|Detonation|Bolts?|Artillery|Icy Blast Explosions?|Toxic Pustule explosion|Pustule Explosion|Gas Cloud)?\\s*(?:now (?:deals?|has)|deals?)\\s+"+gemNum()+"%\\s+(?:of (?:base|default) )?(Attack Damage|Added Attack Damage effectiveness)\\s*(?:at (?:gem )?levels? ("+gemLevel+"))?"+gemOld+gemNum()+"%\\)"),
    map: ([,part,now,type,level,old])=>{
      const component=(part??"").toLowerCase();
      const names={explosion:"Взрыв",detonation:"Детонация",bolt:"Болт",bolts:"Болты",artillery:"Артиллерия","gas cloud":"Газовое облако","icy blast explosion":"Ледяной взрыв","icy blast explosions":"Ледяной взрыв","toxic pustule explosion":"Взрыв пустулы","pustule explosion":"Взрыв пустулы"};
      const name=type.toLowerCase().startsWith("added")?"Эффективность добавленного урона атаки":"Урон от атаки";
      return ["damage",name+(names[component]?" · "+names[component]:"")+gemLevelLabel(level),old,now,"%"];
    },
  },
  {
    test: gemMatcher("(?:Attack speed (?:is now|now|is)|now has (?:an )?Attack Speed of)\\s+"+gemNum(false)+"%\\s+of base"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,old])=>["time","Скорость атаки от базовой",old,now,"%"],
  },
  {
    test: gemMatcher("(?:(Base Cast Time|Cast Time|Cooldown|Cooldown Time)(?:\\s+of|\\s+is|\\s+is now)?\\s+"+gemNum()+"\\s+seconds?(\\s+at all levels)?"+gemOld+gemNum()+"(?:\\s+seconds?)?|"+gemNum()+"\\s+seconds?\\s+(Base Cast Time|Cast Time)(\\s+at all levels)?"+gemOld+gemNum()+"(?:\\s+seconds?)?)\\)"),
    map: ([,pre,nowA,allA,oldA,nowB,post,allB,oldB])=>{
      const k=(pre??post).toLowerCase();
      const name=k==="base cast time"?"Базовое время сотворения":k==="cast time"?"Время сотворения":"Перезарядка";
      return ["time",name+(allA||allB?" · все уровни":""),oldA??oldB,nowA??nowB," с"];
    },
  },
  {
    test: gemMatcher("(?:\\b(Poison|Vines|Ignite|Base)\\s+)?\\bDuration\\s+(?:is(?: now)?|of|now)\\s+"+gemNum()+"\\s+seconds?(?:\\s+at (?:gem )?levels? ("+gemLevel+"))?"+gemOld+gemNum()+"(?:\\s+seconds?)?\\)"),
    map: ([,scope,now,level,old])=>{
      const names={poison:"Длительность отравления",vines:"Длительность лоз",ignite:"Длительность поджога",base:"Базовая длительность"};
      return ["time",(names[scope?.toLowerCase()]??"Длительность")+gemLevelLabel(level),old,now," с"];
    },
  },
  {
    test: gemMatcher("(?:no more than )?once every\\s+"+gemNum(false)+"\\s+seconds?"+gemOld+"(?:no more than once every\\s+)?"+gemNum(false)+"\\s+seconds?\\)"),
    map: ([,now,old])=>["time","Минимальный интервал между попаданиями одновременно выпущенных снарядов по одной цели",old,now," с"],
    guard: text=>/same time.*same (?:enemy|target).*once every/iu.test(text),
  },
  {
    test: gemMatcher("Cost Multiplier\\s+(?:of|is now)\\s+"+gemNum(false)+"%"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,old])=>["cost","Множитель затрат",old,now,"%"],
  },
  {
    test: gemMatcher("Mana Cost\\s+(?:of|is now)\\s+"+gemNum()+gemOld+gemNum()+"\\)"),
    map: ([,now,old])=>["cost","Затраты маны",old,now,""],
  },
  {
    test: gemMatcher(gemNum(false)+"%\\s+(increased|reduced) Cooldown Recovery rate"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,dir,old])=>["time",(dir.toLowerCase()==="increased"?"Увеличение":"Уменьшение")+" скорости восстановления перезарядки",old,now,"%"],
  },
  {
    test: gemMatcher("(?:(Minions from Supported Skills (?:deal|take))\\s+)?"+gemNum()+"%\\s+(more|less)\\s+(non-Ailment Damage over Time|Damage when Lightning Infused|Damage with Hits for each remaining Chain|Damage per Frenzy Charge Consumed|Hit Damage|Damage)"+gemOld+gemNum()+"%\\)"),
    map: ([,scope,now,dir,kind,old])=>{
      if(scope?.toLowerCase().endsWith("take"))return ["damage","Больше получаемого урона приспешниками",old,now,"%"];
      if(scope?.toLowerCase().endsWith("deal"))return ["damage","Больше наносимого урона приспешниками",old,now,"%"];
      const names={
        "non-ailment damage over time":"постепенного урона не от состояний",
        "damage when lightning infused":"урона при насыщении молнией",
        "damage with hits for each remaining chain":"урона от попаданий за каждый оставшийся переход по цепи",
        "damage per frenzy charge consumed":"урона за поглощённый заряд ярости",
        "hit damage":"урона от попаданий",damage:"урона",
      };
      return ["damage",(dir.toLowerCase()==="more"?"Больше ":"Меньше ")+names[kind.toLowerCase()],old,now,"%"];
    },
  },
  {
    test: gemMatcher(gemNum(false)+"%\\s+(increased|reduced)\\s+(Critical Damage Bonus|Area of Effect|duration of Ignites on Enemies)"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,dir,kind,old])=>{
      const names={"critical damage bonus":"бонуса критического урона","area of effect":"области действия","duration of ignites on enemies":"длительности поджога на врагах"};
      const family=kind.toLowerCase().startsWith("area")?"area":"effect";
      return [family,(dir.toLowerCase()==="increased"?"Увеличение ":"Уменьшение ")+names[kind.toLowerCase()],old,now,"%"];
    },
  },
  {
    test: gemMatcher("(Explosion|Base)?\\s*Radius\\s+(?:of|is now)\\s+"+gemNum()+"\\s+metres?(?:\\s+at all (?:gem )?levels)?"+gemOld+gemNum()+"(?:\\s+metres?)?\\)"),
    map: ([,scope,now,old])=>["area",scope?(scope.toLowerCase()==="base"?"Базовый радиус":"Радиус взрыва"):"Радиус",old,now," м"],
  },
  {
    test: gemMatcher("(?:Is now a|Now offered as a|now has)\\s+Tier\\s+("+gemLevel+")\\s+(?:Skill|Support)(?:\\s+Gem)?"+gemOld+"(?:Tier\\s+)?("+gemLevel+")\\)"),
    map: ([,now,old])=>["requirements","Ранг",old,now,""],
  },
  {
    test: gemMatcher(gemNum(false)+"%\\s+(more|less)\\s+(chance to Shock|chance to Freeze|chance to Ignite|chance to Poison)"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,dir,kind,old])=>{
      const names={"chance to shock":"шока","chance to freeze":"заморозки","chance to ignite":"поджога","chance to poison":"отравления"};
      return ["effect",(dir.toLowerCase()==="more"?"Больше шанса ":"Меньше шанса ")+names[kind.toLowerCase()],old,now,"%"];
    },
  },
  {
    test: gemMatcher(gemNum(false)+"%\\s+(increased|reduced)\\s+(Effect of (?:Chill|Shock|Freeze)|Magnitude of (?:Chill|Shock|Flammability)|Life regeneration rate|Movement Speed|Attack Speed)"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,dir,kind,old])=>{
      const names={"effect of chill":"эффекта охлаждения","effect of shock":"эффекта шока","effect of freeze":"эффекта заморозки","magnitude of chill":"силы охлаждения",
        "magnitude of shock":"силы шока","magnitude of flammability":"силы горючести","life regeneration rate":"скорости регенерации здоровья","movement speed":"скорости передвижения","attack speed":"скорости атаки"};
      const type=kind.toLowerCase();
      return [type.endsWith("speed")?"time":"effect",(dir.toLowerCase()==="increased"?"Увеличение ":"Уменьшение ")+names[type],old,now,"%"];
    },
  },
  {
    test: gemMatcher("after spending\\s+"+gemNum(false)+"% of your maximum Mana on Supported Skills"+gemOld+gemNum(false)+"% of your maximum Mana\\)"),
    map: ([,now,old])=>["cost","Порог срабатывания · затраты маны на усиленные умения от максимума",old,now,"%"],
  },
  {
    test: gemMatcher("for the default duration of\\s+"+gemNum(false)+"\\s+seconds?"+gemOld+gemNum(false)+"(?:\\s+seconds?)?\\)"),
    map: ([,now,old])=>["time","Базовая длительность эффекта",old,now," с"],
  },
  {
    test: gemMatcher("Supported Skills Require\\s+"+gemNum(false)+"\\s+Combo to use"+gemOld+gemNum(false)+"\\)"),
    map: ([,now,old])=>["requirements","Требуется комбо для применения",old,now,""],
  },
  {
    test: gemMatcher("Consumes\\s+"+gemNum(false)+"\\s+heat"+gemOld+gemNum(false)+"(?:\\s+heat)?\\)"),
    map: ([,now,old])=>["cost","Расход жара",old,now,""],
  },
  {
    test: gemMatcher("requires level\\s+"+gemNum(false)+gemOld+gemNum(false)+"\\)"),
    map: ([,now,old])=>["requirements","Требуемый уровень",old,now,""],
  },
  {
    test: gemMatcher("has a Critical Hit Chance of\\s+"+gemNum(false)+"%"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,old])=>["effect","Шанс критического попадания",old,now,"%"],
  },
  {
    test: gemMatcher("fires\\s+"+gemNum(false)+"\\s+(Projectiles|Shard Projectiles per second|Pustules)"+gemOld+gemNum(false)+"\\)"),
    map: ([,now,object,old])=>{
      const names={projectiles:"Снаряды",pustules:"Пустулы","shard projectiles per second":"Снаряды-осколки в секунду"};
      return ["area",names[object.toLowerCase()],old,now,""];
    },
  },
  {
    test: gemMatcher("Breaks Armour equal to\\s+"+gemNum(false)+"% of Poison Damage"+gemOld+gemNum(false)+"%\\)"),
    map: ([,now,old])=>["effect","Разрушение брони · доля урона от отравления",old,now,"%"],
  },
];
// Editorial cases from the specified notes. Unclear coefficients or contradictory level-3 numbers are not converted.
const gemCuratedMetrics={
  "elemental-skill-changes:003":{need:/3-59 Lightning Damage at Gem level 5 \(previously 2-39\).*31-585 Lightning damage at Gem level 20 \(previously 20-386\).*100% more Damage when Lightning Infused \(previously 200%\)/iu,data:[
    ["damage","Урон молнией · ур. 5","2–39","3–59"],
    ["damage","Урон молнией · ур. 20","20–386","31–585"],
    ["damage","Больше урона при насыщении молнией","200%","100%"],
  ]},
  "gemling-legionnaire:003":{need:/2% more Damage with Hits for each remaining Chain \(previously 3%\)/iu,data:[
    ["quality","Больше урона от попаданий за каждый оставшийся переход по цепи · качество Легионера каменитов","3%","2%"],
  ]},
  "bow-skill-changes:016":{need:/89-138% damage at Gem levels 13-20 \(previously 84-119%\).*52\.87-81\.67 life per second \(previously 27\.27[–—-]41\.67\)/iu,data:[
    ["damage","Урон взрыва пустулы · ур. 13–20","84–119%","89–138%"],
    ["effect","Регенерация внутри поля","27,27–41,67 жизни/с","52,87–81,67 жизни/с"],
  ]},
  "bow-skill-changes:005":{need:/7 Projectiles at all levels \(previously 8-11 at gem levels 9-20\)/iu,data:[
    ["area","Снаряды-осколки · ур. 9–20","8–11","7"],
  ]},
  "occult-skill-changes:002":{need:/16\.5-454\.8 Chaos Damage per second from levels 3-20 \(previously 19\.3-443\.5\).*level 30 it now deals 2368\.1 Chaos Damage per second \(previously 1955\.8\)/iu,data:[
    ["damage","Постепенный урон хаосом/с · ур. 20","443,5","454,8"],
    ["damage","Постепенный урон хаосом/с · ур. 30","1 955,8","2 368,1"],
  ]},
  "mace-skill-changes:003":{need:/Attack Speed of 100% of Base \(previously 80%\).*30% more Attack Speed while Dual Wielding \(previously 40%\)/iu,data:[
    ["time","Скорость атаки от базовой","80%","100%"],
    ["time","Больше скорости атаки с парным оружием","40%","30%"],
  ]},
};

export function gemMetricsFor(row) {
  if(row.release) return row.release.gemMetrics.map(metric=>({...metric,from:row}));
  const curated=gemCuratedMetrics[row.id];
  if(curated) return curated.need.test(row.raw)
    ?curated.data.map(values=>gemMetric(...values,row))
    :[];
  let result=[];
  // Only short, named clauses can provide pairing; this avoids extracting numbers from examples or unrelated explanations.
  for(const entry of gemMetricRules) {
    if(entry.guard&&!entry.guard(row.raw))continue;
    for(const match of row.raw.matchAll(entry.test)) {
      const [kind,label,before,after,unit]=entry.map(match);
      // A paired value can be scalar → range at explicit gem levels, but not a bare change of a modifier's basis.
      if(before==null||after==null||gemFmt(before,unit)===gemFmt(after,unit))continue;
      result.push(gemMetric(kind,label,gemFmt(before,unit),gemFmt(after,unit),row));
    }
  }
  return result.filter((item,index)=>result.findIndex(other=>other.label===item.label&&other.before===item.before&&other.after===item.after)===index);
}
