import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
import {getPatchRowLead} from "../public/patch-sections.js";

const read=file=>JSON.parse(fs.readFileSync("public/"+file,"utf8"));
const editorial=read("patch-notes-editorial.json");
const model=createPatchModel(read("patch-data.json"),editorial,read("search-aliases.json"),read("patch-game-cards.json"),read("patch-card-overrides.json"));
const effects=[...model.termCards.values()].filter(card=>card.effect);
const targets=(value,from,heading=false)=>model.tokens(value,from,heading)
  .filter(part=>part.id).map(part=>model.termCards.get(part.id));
const titleCard=(id,title)=>targets(model.points.get(id).name,id,true).find(card=>card.title===title);
assert.ok(effects.length>=57);
for(const card of effects){
  assert.ok(card.game?.description||card.game?.mods?.length||card.description,card.en);
  for(const id of card.related)assert.ok(model.points.has(id),id);
  if(card.game){
    if(card.game.source==="official-patch"){
      assert.ok(card.related.length&&card.game.version==="1.0-delta",card.en);
    }else assert.match(card.game.url,/^https:\/\/poe2db\.tw\/(ru|us)\//);
    if(card.game.icon)assert.match(card.game.icon,/^https:\/\/cdn\.poe2db\.tw\/image\/Art\/2DArt\/(BuffIcons|SkillIcons)\/.*\.webp$/);
  }
  if(card.contextRows?.length){
    assert.notEqual(model.termFor(card.en)?.id,card.id,card.en);
    assert.ok(card.contextRows.some(row=>targets(card.title,row).includes(card)),card.en);
  }else assert.equal(model.termFor(card.en)?.id,card.id,card.en);
}

const stanceRow="skill-changes:034";
const stance=model.points.get(stanceRow);
assert.equal(titleCard(stanceRow,"Разбитая стойка").effect,true);
assert.deepEqual(targets(stance.text,stanceRow).map(card=>[card.en,card.effect]),[
  ["Broken Stance",true],["Daze",true],["Daze",true],
]);
assert.doesNotMatch(stance.text,/Broken Stance|Daze/);
for(const [id,en] of [["quarterstaff-skill-changes:011","Broken Stance"],["passive-skill-tree-changes:030","Daze"]]){
  const row=model.points.get(id);
  assert.doesNotMatch(row.text,/Broken Stance|Daze/);
  assert.ok(targets(row.text,id).some(card=>card.en===en&&card.effect));
}

const danceRow="passive-skill-tree-changes:024";
const danceTerms=targets(model.points.get(danceRow).text,danceRow);
assert.equal(danceTerms.filter(card=>card.en==="Parry").length,4);
assert.equal(danceTerms.filter(card=>card.en==="Heavy Stun").length,4);
assert.equal(danceTerms.filter(card=>card.en==="Danced with Death").length,2);
assert.equal(danceTerms.find(card=>card.en==="Danced with Death").game,undefined);
const monsterPower=danceTerms.find(card=>card.en==="Monster Power");
assert.equal(monsterPower.url,"https://poe2db.tw/ru/Monster_Power");
assert.deepEqual(monsterPower.facts,[["Обычный","×1"],["Волшебный","×2"],["Редкий","×5"],["Уникальный","Всегда 20"]]);
assert.equal(model.termFor("Danced with Death"),undefined);

const weak=titleCard("player-changes:017","Критическая уязвимость");
assert.equal(weak.game.url,"https://poe2db.tw/ru/Critical_Weakness#critical_weaknessbuff");
assert.match(weak.game.icon,/\/criticalweakness\.webp$/);
assert.match(weak.game.description,/итоговому.*8 секунд.*10 зарядов/u);
assert.doesNotMatch(weak.game.description,/0,5|20 зарядов/u);
assert.equal(model.termFor("Necrotic Poison").game.source,"official-patch");
assert.equal(model.termFor("Necrotic Poison").game.icon,undefined);
assert.equal(model.termFor("Decay").title,"Разложение");
assert.equal(model.termFor("Разложения").id,model.termFor("Decay").id);
assert.equal(model.points.get("support-gem-changes:029").name,"Decay");
const ancestralAdvantage=titleCard("support-gem-changes:016","Ancestral Advantage");
assert.equal(ancestralAdvantage.game.url,"https://poe2db.tw/us/Ancestral_Advantage");
assert.equal(ancestralAdvantage.game.kind,"Камень поддержки");
assert.ok(ancestralAdvantage.game.properties.includes("Требования камня поддержки: +5 силы"));
assert.match(ancestralAdvantage.game.description,/поглощать эффект парирования/u);
assert.match(ancestralAdvantage.game.mods[0],/удар или удар по земле.*не чаще одного раза в 2 секунды/u);
const occultIntro=model.points.get("occult-skill-changes:001");
assert.deepEqual(targets(occultIntro.text,occultIntro.id).map(card=>card.en),["Essence Drain","Soul Extraction","Decaying Hex"]);
assert.match(occultIntro.text,/Новое умение Soul Extraction и переработанный камень поддержки Разлагающая порча/u);
const triggeredRow=model.points.get("skill-changes:020");
const triggeredList=triggeredRow.text.split("Изменение касается: ")[1];
assert.doesNotMatch(triggeredList,/[«»]/u);
const triggeredParts=model.tokens(triggeredList,triggeredRow.id);
assert.ok(triggeredParts.filter(part=>!part.id).every(part=>/^(?:, | и |\.)$/u.test(part.text)));
const triggeredNames=triggeredParts.filter(part=>part.id).map(part=>part.text);
assert.equal(triggeredNames.length,59);
const triggeredTerms=triggeredNames.map(name=>{
  const [card,...other]=targets(name,triggeredRow.id);
  assert.ok(card&&!other.length,name);
  return card;
});
assert.ok(triggeredTerms.every(card=>card.game?.url),triggeredTerms.filter(card=>!card.game?.url).map(card=>card.title).join(", "));
const triggerOwners={
  "Тёмные последствия": "Doedre's Undoing",
  "Укрепляющий клич": "Fortifying Cry",
  "Взрывная болотная жаба": "Murkshaft",
  "Сокрушающая молния": "Apocalypse",
  "Град": "Apocalypse",
  "Метеор": "Apocalypse",
  "Разложение": "Corpsewade",
  "Всплеск стихии": "Elemental Surge",
  "Жуткий костёр": "His Winnowing Flame",
  "Железный барьер": "Iron Ward",
  "Расплавленный ливень": "Brutus' Lead Sprinkler",
  "Взрыв чумы": "Bursting Plague",
  "Возмездие Тахоа": "Tawhoa's Tending",
  "Порочный договор": "Paquate's Pact",
  "Натиск Валако": "Lightning Coil",
  "Вулканический шаг": "Ancestral Cry",
  "Мрачное воскрешение": "Grim Feast",
  "Расколотое я": "Trickster's Shard",
  "Осквернённый клич": "Corrupting Cry II",
  "Призыв волка": "Pounce",
  "Ходячий камень": "Skittering Stone I",
  "Звездопад": "The Stars Answer",
  "Куски льда": "Ice Fragments"
};
for(const [label,owner] of Object.entries(triggerOwners)){
  assert.equal(targets(label,triggeredRow.id)[0]?.en,owner,label);
}
const [iceFragments]=targets("Куски льда",triggeredRow.id);
assert.equal(iceFragments.game.kind,"Атака");
assert.match(iceFragments.game.icon,/iconbasicattack\.webp$/u);
assert.ok(iceFragments.game.properties.includes("Урон от атаки: (45–140)% от базового"));
assert.ok(iceFragments.game.mods.includes("Время детонации: 2,5 сек."));
assert.ok(iceFragments.game.mods.includes("Выпускает снарядов: 3"));
assert.equal(iceFragments.game.sources.length,2);
const [empoweredSparks]=targets("Заряженные искры",triggeredRow.id);
assert.deepEqual(empoweredSparks.game.descriptionCardLinks,["Charged Sparks","Polar Sparks"]);
for(const name of empoweredSparks.game.descriptionCardLinks){
  assert.equal(targets(name,"")[0]?.game.current.name,name);
}
assert.match(empoweredSparks.game.variants[0].title,/до 1\.0/u);
assert.ok(empoweredSparks.game.variants[0].properties.includes("Шанс крит. попадания: 9%"));
assert.deepEqual(empoweredSparks.game.variants[1].mods,["Заряженные искры I: (4–9) снарядов","Заряженные искры II: (6–11) снарядов"]);
assert.ok(empoweredSparks.related.includes("support-gem-changes:161") && empoweredSparks.related.includes("support-gem-changes:162"));
const apocalypse=targets("Град",triggeredRow.id)[0];
assert.equal(apocalypse,targets("Метеор",triggeredRow.id)[0]);
assert.equal(apocalypse,targets("Сокрушающая молния",triggeredRow.id)[0]);
assert.equal(apocalypse.game.variants.filter(v=>v.properties?.includes("Расход ресурсов при срабатывании: отсутствует")).length,3);
const boots=targets("Разложение",triggeredRow.id)[0];
assert.equal(boots.title,"Ядоброды");
assert.ok(boots.game.variants.some(v=>v.title==="Разложение"&&v.properties.includes("Расход ресурсов при срабатывании: отсутствует")));
assert.equal(model.termFor("Разложение").en,"Decay");
assert.ok(model.termFor("Pounce").game.variants.find(v=>v.title==="Призыв волка").properties.includes("Расход ресурсов при срабатывании: отсутствует"));
assert.equal(triggeredTerms.find(card=>card.en==="Decaying Hex"),model.termFor("Нечестивое разложение"));
assert.ok(triggeredTerms.some(card=>card.en==="Catalysing Elements"));
assert.ok(triggeredTerms.some(card=>card.en==="Bone Shrapnel"));
assert.ok(triggeredTerms.some(card=>card.en==="Wind Dancer"));
const [bloodExplosion]=targets("Кровавый взрыв",triggeredRow.id);
assert.equal(bloodExplosion.title,"Метка кровавой гончей");
assert.ok(bloodExplosion.game.properties.includes("Расход ресурсов: (39–79) маны"));
assert.ok(bloodExplosion.game.variants.find(variant=>variant.title==="Кровавый взрыв").properties.includes("Расход ресурсов при срабатывании: отсутствует"));
assert.ok(![...model.termCards.values()].some(card=>card.en==="Blood Explosion"));

const undeadRow=model.points.get("skill-changes:023");
const undeadNames=["Поднятие зомби", "Кристалл души", "Скелет-поджигатель", "Скелет-громила", "Скелет-клерик", "Скелет-маг льда", "Скелет-разоритель", "Скелет-снайпер", "Призрак", "Скелет-маг молний", "Приспешник скелет-воин", "Эксгумация"];
for(const name of undeadNames)assert.equal(targets(name,undeadRow.id)[0]?.title,name);
assert.match(targets("Призрак",undeadRow.id)[0].game.url,/Spectre%3A_%7B0%7D$/u);
for(const id of ["skill-changes:026","monster-changes:002"]){
  const cards=targets(model.points.get(id).text,id);
  assert.equal(cards.find(card=>card.en==="Mighty Silverfist")?.game.url,"https://poe2db.tw/ru/Mighty_Silverfist");
}
const profaneRow=model.points.get("support-gem-changes:151");
const decayingHex=titleCard(profaneRow.id,"Разлагающая порча");
assert.equal(model.termFor("Profane Decay"),decayingHex);
assert.equal(model.termFor("Нечестивое разложение"),decayingHex);
assert.deepEqual(targets(profaneRow.text,profaneRow.id),[decayingHex,model.termFor("Decay")]);
assert.ok(![...model.termCards.values()].some(card=>card.en==="Profane Decay"));
assert.match(decayingHex.game.current.description,/Нечестивого разложения/u);
const profaneVariant=decayingHex.game.current.variants.find(variant=>variant.title==="Нечестивое разложение");
assert.ok(profaneVariant.properties.includes("Расход ресурсов: отсутствует"));
assert.ok(profaneVariant.mods.length===1 && profaneVariant.mods[0].includes("со временем накладывает Разложение"));
const decaySupport=model.points.get("support-gem-changes:029");
assert.equal(decaySupport.text,"Добавлен новый камень поддержки.");
assert.equal(getPatchRowLead(decaySupport,model),null);
assert.ok(!decaySupport.plainTerms.includes("Decay"));
assert.equal(model.tokens(decaySupport.name,decaySupport.id,true)[0].id,model.termFor("Decay").id);
assert.equal(model.termFor("Decay").game.kind,"Отрицательный эффект");
assert.equal(model.termFor("Decay").game.url,"https://poe2db.tw/ru/Decay#decaybuff");
assert.equal(model.termFor("Freeze").game.icon,undefined);
assert.equal(model.termFor("Chilled Ground").game.icon,undefined);
const shockedGround=model.termFor("Shocked Ground");
assert.equal(shockedGround.title,"Заряженная земля");
for(const term of ["заряженной земли","заряженную землю","заряженной землёй"]){
  assert.equal(model.termFor(term),shockedGround);
}
const bladeConduit=model.termFor("Blade Conduit");
assert.match(bladeConduit.game.description,/заряженную землю/u);
assert.ok(bladeConduit.game.mods.some(mod=>mod.includes("заряженной земли")));
for(const row of model.rows)assert.doesNotMatch(row.text,/шокирующ\p{L}* земл\p{L}*/iu);
assert.match(model.termFor("Poison").game.icon,/\/iconpoisoned\.webp$/);
assert.notEqual(model.termFor("Armour Break").game.icon,model.termFor("Fully Broken Armour").game.icon);
assert.notEqual(model.termFor("Sundered Armour").game.icon,model.termFor("Riven Armour").game.icon);

assert.equal(titleCard("support-gem-changes:101","Колдовской выброс").type,"Камень поддержки");
assert.equal(titleCard("player-changes:012","Колдовской выброс").type,"Положительный эффект");
assert.ok(targets(model.points.get("support-gem-changes:101").text,"support-gem-changes:101")
  .some(card=>card.en==="Arcane Surge"&&card.effect));
assert.equal(titleCard("support-gem-changes:199","Разрез").type,"Камень поддержки");
for(const id of ["item-changes:146","item-changes:151","passive-skill-tree-changes:029"]){
  const incision=targets(model.points.get(id).text,id).find(card=>card.en==="Incision");
  assert.equal(incision.type,"Отрицательный эффект");
  assert.match(incision.game.icon,/\/IncisionDebuff\.webp$/);
}
const control=targets(model.points.get("player-changes:024").name,"player-changes:024",true);
assert.deepEqual(control.map(card=>card.en),["Freeze","Pinned"]);
assert.ok(control.every(card=>card.effect&&!card.game.icon));
for(let point=34;point<=42;point++){
  const id="player-changes:"+String(point).padStart(3,"0");
  assert.equal(titleCard(id,model.points.get(id).name).type,"Положительный эффект");
}
console.log(effects.length+" effect and mechanics cards verified.");

const triggeredSupportRow=model.points.get("support-gem-changes:083");
assert.deepEqual(targets(triggeredSupportRow.text,triggeredSupportRow.id).map(card=>[card.game?.previous?.name??card.title,card.game?.url]),[
  ["Ускоренный рост","https://poe2db.tw/ru/Accelerated_Growth"],
  ["Ускоренный рост II","https://poe2db.tw/ru/Accelerated_Growth_II"],
  ["Катализирующие стихии","https://poe2db.tw/ru/Catalysing_Elements"],
  ["Электромагнетизм","https://poe2db.tw/ru/Electromagnetism"],
  ["Раздувшееся пламя","https://poe2db.tw/ru/Fan_The_Flames"],
  ["Раздувшееся пламя II","https://poe2db.tw/ru/Fan_The_Flames_II"],
  ["Вспышка маны","https://poe2db.tw/ru/Mana_Flare"],
  ["Живая молния","https://poe2db.tw/ru/Living_Lightning"],
  ["Живая молния II","https://poe2db.tw/ru/Living_Lightning_II"],
  ["Статический шок","https://poe2db.tw/ru/Static_Shocks"],
]);

const nonHittingAttacks=model.points.get("support-gem-changes:084");
const hollowForm=model.termFor("Hollow Form");
assert.equal(hollowForm.game.url,"https://poe2db.tw/ru/Hollow_Form");
assert.match(hollowForm.game.icon,/martialartistmantraofillusionsskill[.]webp$/);
assert.equal(targets(nonHittingAttacks.text,nonHittingAttacks.id).filter(card=>card.id===hollowForm.id).length,3);
assert.match(nonHittingAttacks.text,/и бросок ловушки/);
assert.deepEqual(targets("бросок ловушки",nonHittingAttacks.id).filter(card=>!nonHittingAttacks.plainTerms.includes(card.en)),[]);

const supportLinks=(id)=>targets(model.points.get(id).text,id).map(c=>c.game?.previous?.name??c.title);
assert.deepEqual(supportLinks("support-gem-changes:085"),[
  "Шок","Электризация","Скачущее напряжение","Электромагнетизм","Азарт убийства","Статический шок",
]);
assert.deepEqual(supportLinks("support-gem-changes:086"),[
  "Возбуждение","Костяная шрапнель","Замёрзший гнев",
]);
for(const id of ["094","099","100","112","119","131","142","149","154","207","228","251","265","280","291"]) {
  const row=model.points.get("support-gem-changes:"+id);
  assert.ok(row.labels.length>=2,id);
  for(const name of row.labels) assert.ok(targets(name,row.id,true).some(c=>c.title===name&&(c.game?.url||c.url)),id+":"+name);
}

const findWeakness=model.termFor("Find Weakness");
assert.equal(model.termFor("Засада").id,findWeakness.id);
assert.equal(model.termFor("Ambush Support").id,findWeakness.id);
assert.equal(model.points.get("support-gem-changes:096").name,"Засада");
assert.equal(findWeakness.game.previous.name,"Засада");
assert.equal(findWeakness.game.current.presentation,"inline");
assert.match(findWeakness.game.current.newMods[0],/5 зарядов критической уязвимости/);
assert.match(findWeakness.game.current.removedMods[0].text,/100% больше шанса критического удара/);

const ammo=model.termFor("Measured Ammo Conservation");
assert.equal(model.termFor("Сохранение боеприпаса III").id,ammo.id);
assert.match(ammo.game.current.mods[0],/35%/);
assert.equal(ammo.game.current.previousMods[ammo.game.current.mods[0]],"25%");
assert.ok(ammo.game.current.mods.some(mod=>mod.includes("20% меньше скорости перезарядки")));
assert.ok(!ammo.game.current.mods.some(mod=>mod.includes("30%")));
assert.equal(ammo.game.previous.url,"https://poe2db.tw/ru/Ammo_Conservation_III");
const supportNotes=model.rows.filter(row=>row.anchor==="support-gem-changes");
assert.equal(supportNotes.length,303);
const audited=new Set(["support-gem-changes:096",...Object.values(editorial.supportCardChanges).flatMap(change=>change.rows)]);
const source=read("patch-data.local.json");
for(const row of source.patch.filter(row=>row.anchor==="support-gem-changes"&&/renamed|reworked/i.test(row.text))){
  assert.ok(audited.has(row.id),row.id);
}
for(const [en,change] of Object.entries(editorial.supportCardChanges)){
  const card=model.termFor(en);
  assert.equal(card.game.current.presentation,"inline",en);
  for(const id of change.rows){
    assert.ok(card.related.includes(id),en+":"+id);
    assert.equal(card.game.describesRows.includes(id),!change.keepNotes,id);
  }
  const current=card.game.current;
  const sections=[current,...current.variants??[]];
  assert.ok(change.name||sections.some(section=>section.changedDescription||
    Object.keys(section.previousProperties??{}).length||section.removedProperties?.length||section.newProperties?.length||
    Object.keys(section.previousMods??{}).length||section.removedMods?.length||section.newMods?.length),en);
  if(change.name) {
    assert.equal(card.title,change.name,en);
    assert.ok(change.rows.some(id=>targets(change.name,id).some(c=>c.id===card.id)),change.name);
  }
}

const finisherI=model.termFor("Combo Finisher I");
const finisherII=model.termFor("Combo Finisher II");
assert.deepEqual(Object.values(finisherI.game.current.previousMods),["4 секунды","25%","3 комбо"]);
assert.deepEqual(Object.values(finisherII.game.current.previousMods),["40%","5 комбо"]);
assert.ok(finisherI.game.current.mods.some(mod=>mod.includes("в течение 6 секунд")));
assert.ok(finisherII.game.current.mods.some(mod=>mod.includes("в течение 4 секунд")));
assert.equal(targets("Охлаждение","support-gem-changes:160",true)[0].en,"Embitter");
assert.equal(model.termFor("Охлаждение").en,"Chill");
assert.ok(model.termFor("Accelerated Growth I").related.includes("support-gem-changes:083"));
assert.ok(model.termFor("Wardbound Minions").game.properties[0].includes("Холод"));
assert.ok(!model.termFor("Wardbound Minions").game.properties[0].includes("Повторяемое"));
console.log("Support gem highlights, related notes, and scoped name collisions verified.");
