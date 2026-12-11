import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
import {getPatchRowLead} from "../public/patch-sections.js";

const read=file=>JSON.parse(fs.readFileSync("public/"+file,"utf8"));
const editorial=read("patch-notes-editorial.json");
const model=createPatchModel(read("patch-data.json"),editorial,read("search-aliases.json"),read("patch-game-cards.json"),read("patch-card-overrides.json"));
assert.equal(model.termFor("Executioner").title,"Палач");
for(const [query,id] of [["Executioner","unique-items:079"],["Executioner","unique-items:340"],["Radiant Grief","unique-items:196"],["Runemastered Verisium","unique-items:196"]]){
  assert.ok(model.search(query).some(row=>row.id===id),query+" must find "+id);
}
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
    }else if(card.en==="Surprised"){
      assert.equal(card.game.url,"https://www.youtube.com/watch?v=EbDVFY13mvw&t=65s");
      assert.equal(card.game.version,"1.0-preview");
    }else assert.match(card.game.url,/^https:\/\/poe2db\.tw\/(ru|us)\//);
    if(card.game.icon)assert.match(card.game.icon,/^https:\/\/cdn\.poe2db\.tw\/image\/Art\/2DArt\/(BuffIcons|SkillIcons)\/.*\.webp$/);
  }
  if(card.contextRows?.length){
    if (card.globalTerms?.includes(card.en)) {
      assert.equal(model.termFor(card.en)?.id,card.id,card.en);
    } else {
      assert.notEqual(model.termFor(card.en)?.id,card.id,card.en);
    }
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
const previewSupports = [
  ["033", "Durability II", "Durability_II", /ещё 3 попадания/u],
  ["042", "Galvanising Blades I", "Galvanising_Blades", /на 3% больше урона/u],
  ["051", "Impaling Blade III", "Impaling_Blade_III", /Прокалывает 5 раз/u],
];
for (const [ordinal, name, slug, mod] of previewSupports) {
  const id = "support-gem-changes:" + ordinal;
  const row = model.points.get(id);
  const card = titleCard(id, name);
  assert.equal(row.name, name);
  assert.equal(card.game.kind, "Камень поддержки");
  assert.equal(card.game.url, "https://poe2db.tw/us/" + slug);
  assert.equal(card.game.sourceLang, "en");
  assert.match(card.game.mods.join(" "), mod);
  assert.ok(getPatchRowLead(row, model));
}
assert.ok(!model.termFor("Galvanising Blades II").game, "Do not reuse the tier I card for tier II");
assert.ok(!model.termFor("Impaling Blade I").game, "Do not substitute another tier or Rending Blade");
const remnantSupport=titleCard("support-gem-changes:013","Abundant Remnants I");
assert.ok(remnantSupport.game.properties.includes("Сгусток"));
assert.match(remnantSupport.game.mods[0],/25%.*дополнительный сгусток/u);
assert.doesNotMatch(remnantSupport.game.description,/остат/u);
const verifiedNewSupports=[13,15,16,28,33,34,35,41,42,44,45,50,51,52,57,58,59,66,70,73,80,81,82];
for(const ordinal of verifiedNewSupports) {
  const id="support-gem-changes:"+String(ordinal).padStart(3,"0");
  const row=model.points.get(id);
  const card=titleCard(id,row.name);
  assert.equal(card?.type,"Камень поддержки",id);
  assert.ok(card.game?.description && card.game.mods?.length,id);
  assert.match(card.game.url,/^https:\/\/poe2db\.tw\/us\//u);
}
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
const undeadNames=["Поднятие зомби", "Неистовые духи", "Кристалл души", "Скелет-поджигатель", "Скелет-громила", "Скелет-клерик", "Скелет-маг льда", "Скелет-разоритель", "Скелет-снайпер", "Призрак", "Скелет-маг молний", "Приспешник скелет-воин", "Эксгумация"];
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
assert.ok(profaneVariant.properties.includes("Расход ресурсов при срабатывании: отсутствует"));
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

const demolishRow=model.points.get("support-gem-changes:100");
const hitDamage=model.termFor("Hit Damage");
assert.equal(hitDamage.game.url,"https://poe2db.tw/ru/Hit_Damage");
assert.deepEqual(targets(demolishRow.text,demolishRow.id),[hitDamage]);
for(const name of ["Armour Demolish I","Armour Demolish II"]){
  const game=model.termFor(name).game.current;
  assert.deepEqual(game.descriptionCardLinks,["удары"]);
  assert.equal(model.tokens(game.description,game.descriptionCardRow).find(part=>part.text==="удары")?.id,hitDamage.id);
}

const titheRow=model.points.get("support-gem-changes:095");
const tithe=titleCard(titheRow.id,"Десятина Аманаму");
const culling=model.termFor("Culling Strike");
assert.ok(culling.effect);
assert.deepEqual(targets(titheRow.text,titheRow.id),[culling]);
assert.ok(tithe.game.current.statCardLinks.includes(culling.en));
const cullingMod=tithe.game.current.mods.find(mod=>mod.startsWith("Добивание"));
assert.ok(cullingMod);
assert.deepEqual(targets(cullingMod,titheRow.id),[culling]);

const verifiedSupportKinds=[
  "buff","buff","removed","buff","buff","change","nerf","nerf","removed","nerf",
  "rework","removed","rework","removed","change","removed","rework","change","buff","rework",
];
for(const [i,kind] of verifiedSupportKinds.entries()){
  const id="support-gem-changes:"+(104+i);
  const row=model.points.get(id);
  assert.equal(row.kind,kind,id);
  for(const name of row.labels.length?row.labels:[row.name]){
    assert.ok(targets(name,id,true).some(card=>card.game&&card.type.startsWith("Камень поддержки")),id+" "+name);
  }
}
const behead=model.termFor("Behead I").game.current;
assert.deepEqual(targets(behead.description,behead.descriptionCardRow).map(card=>card.en),["Strike"]);
assert.deepEqual(targets(model.points.get("support-gem-changes:107").text,"support-gem-changes:107").map(card=>card.en),["Strike"]);
assert.equal(model.termFor("Blindside").title,"Удар врасплох");
assert.equal(model.termFor("Surprise Attack").en,"Blind I");
assert.equal(model.termFor("Master’s Will").en,"Bidding III");
assert.ok(model.termFor("Break Endurance").game.current.mods[0].includes("10% превосходящего шанса"));
assert.ok(model.termFor("Brutality I").game.current.removedMods.some(mod=>mod.text.includes("хаосом")));
for(const name of ["Battershout","Brambleslam"]){
  assert.ok(model.termFor(name).game.current.variants.some(v=>v.properties.includes("Расход ресурсов при срабатывании: отсутствует")));
}

const verifiedSupportKinds124=[
  "rework","nerf","removed","change","buff","removed","removed","buff","change","change",
  "removed","change","change","removed","buff","buff","buff","nerf","rework","removed",
];
for(const [i,kind] of verifiedSupportKinds124.entries()){
  const id="support-gem-changes:"+(124+i);
  const row=model.points.get(id);
  assert.equal(row.kind,kind,id);
  assert.equal(row.exploitClosed,false,id);
  for(const name of row.labels.length?row.labels:[row.name]){
    assert.ok(targets(name,id,true).some(card=>card.game&&card.type.startsWith("Камень поддержки")),id+" "+name);
  }
}
const supportNote124=i=>model.points.get("support-gem-changes:"+i);
for(const id of [123,124]){
  assert.deepEqual(supportNote124(id).delta.at(-1),["Урон хаосом","не наносят","запрет снят"]);
}
assert.match(supportNote124(130).text,/Все существующие экземпляры будут удалены при входе/);
assert.ok(targets(supportNote124(134).text,supportNote124(134).id).some(c=>c.en==="Elemental Penetration"));
assert.ok(targets(supportNote124(135).text,supportNote124(135).id).some(c=>c.en==="Combo"));
assert.deepEqual([127,128,131,132,133,135,136,138,139,140,141].map(i=>supportNote124(i).delta.length),[1,1,1,2,1,3,2,1,1,1,1]);
assert.ok(model.termFor("Catalysing Elements").game.current.variants.slice(2).every(v=>v.mods.length===1&&v.mods[0].includes("2 м")));
const cryI=model.termFor("Corrupting Cry I").game.current;
const cryII=model.termFor("Corrupting Cry II").game.current;
assert.ok(cryI.variants[0].mods.some(x=>x.startsWith("На 30% меньше")));
assert.ok(!cryII.variants[0].mods.some(x=>x.startsWith("На 30% меньше")));
for(const cry of [cryI,cryII]){
  assert.ok(cry.variants[1].mods.some(x=>x.includes("от 21 до 1 033")));
  assert.ok(cry.variants[1].properties.includes("Расход ресурсов при срабатывании: отсутствует"));
  assert.ok(!cry.variants[1].mods.some(x=>x.includes("физического урона в секунду")));
}

const supportKinds244=[
 "nerf","removed","change","change","buff","buff","nerf","removed","change","change",
 "removed","removed","rework","rework","buff","change","change","buff","buff","change",
];
const id244=i=>"support-gem-changes:"+i;
const note244=i=>model.points.get(id244(i));
const cards244=i=>targets(note244(i).name,id244(i),true).filter(c=>c.game&&!c.effect);
const cur244=i=>cards244(i)[0].game.current;
const inline244=i=>targets(note244(i).text,id244(i)).map(c=>c.en);
for(const [offset,kind] of supportKinds244.entries()){
 const i=244+offset,row=note244(i);
 assert.equal(row.kind,kind,row.id);
 assert.equal(cards244(i).length,i===251?2:1,row.id);
 assert.equal(Boolean(row.delta.length),kind!=="removed",row.id);
}
assert.equal(cards244(245)[0].id,cards244(246)[0].id);
assert.deepEqual(cards244(246)[0].game.patchRows,[id244(245),id244(246)]);
assert.match(cur244(244).mods[0],/20% увеличение скорости атаки/);
assert.ok(cur244(247).properties.includes("Категория: Два ствола"));
assert.match(cur244(247).removedMods[0].text,/10%/);
for(const [i,pct] of [[248,25],[249,35]]){
 assert.deepEqual(inline244(i),["Hazard","Chance can Surpass 100%"]);
 assert.match(cur244(i).mods[0],new RegExp(pct+"% превосходящим шансом"));
}
assert.equal(cards244(250)[0].title,"Subjugation");
assert.match(cur244(250).mods[0],/2%.*1 000.*50%/);
assert.match(cur244(250).removedMods[0].text,/Преломляющий распад.*80%/);
assert.ok(inline244(250).includes("Refractive Dissolution"));
assert.match(cur244(252).mods[0],/25% увеличение эффекта сгустков/);
assert.match(cur244(253).mods.join(" "),/5 секунд после сбора.*40% увеличение эффекта/);
assert.ok(cur244(253).properties.includes("Ранг: 5"));
assert.match(cur244(257).mods.join(" "),/сильного оглушения.*40% больше.*шкала оглушения не пуста/);
assert.deepEqual(inline244(258),["Recently"]);
assert.doesNotMatch(cur244(258).mods[0],/в ближнем бою от атаки/);
for(const [i,chance] of [[259,75],[260,100]]){
 assert.deepEqual(inline244(i),["Chain Mechanic"]);
 assert.match(cur244(i).mods[0],new RegExp(chance+"% шансом.*дополнительный удар по цепи"));
 assert.ok(cur244(i).properties.includes("Множитель расхода ресурсов: 120%"));
}
assert.deepEqual(inline244(261),["Remnant"]);
assert.match(cur244(261).mods.join(" "),/сгустки существуют в течение 8 секунд.*10% на 8 секунд.*100%/);
assert.match(cur244(262).mods[0],/12% больше.*последние 8 секунд/);
assert.match(cur244(263).mods.join(" "),/10% меньше урона ударами.*50% больше силы поджога/);

const supportKinds224=[
  "change","removed","removed","removed","removed","change","buff","change","removed","buff",
  "change","nerf","rework","removed","buff","buff","change","buff","change","nerf",
];
const id224=i=>"support-gem-changes:"+i;
const note224=i=>model.points.get(id224(i));
const cards224=i=>targets(note224(i).name,id224(i),true).filter(card=>card.game&&!card.effect);
const cur224=i=>cards224(i)[0].game.current;
const inline224=i=>targets(note224(i).text,id224(i)).map(card=>card.en);
for(const [offset,kind] of supportKinds224.entries()){
  const i=224+offset,row=note224(i);
  assert.equal(row.kind,kind,row.id);
  assert.equal(cards224(i).length,i===228?3:1,row.id);
  assert.equal(Boolean(row.delta.length),kind!=="removed",row.id);
}
assert.equal(cards224(224)[0].title,"Pin");
assert.equal(cards224(224)[0].game.previous.url,"https://poe2db.tw/ru/Pin_I");
assert.ok(cur224(224).statCardLinks.includes("Pinned"));
assert.ok(cur224(229).properties.includes("Перезарядка: 1 сек."));
assert.ok(cur224(229).variants[1].properties.includes("Расход ресурсов при срабатывании: отсутствует"));
assert.doesNotMatch(cur224(229).variants[1].mods.join(" "),/194[.,]2/);
assert.match(cur224(229).variants[2].mods.join(" "),/получает урон от отравлений/);
assert.match(cur224(229).variants[2].properties.join(" "),/38–110/);
assert.match(cur224(230).mods[0],/30% увеличение эффекта восприимчивости/);
assert.deepEqual(inline224(231),["Heavy Stun"]);
assert.match(cur224(231).mods[0],/15% больше урона чарами на 8 секунд/);
assert.deepEqual(inline224(233),["Combo"]);
assert.equal(cards224(234)[0].title,"Pervasive Profanity");
assert.match(cur224(235).mods[0],/40% увеличение скорости снарядов/);
assert.equal(cards224(236)[0].title,"Phasing");
assert.match(cur224(236).mods.join(" "),/не сталкиваются с врагами в пределах 6 м/);
assert.ok(cur224(236).removedMods.some(({text})=>text.includes("пронзить")));
for(const [i,less,more] of [[238,25,10],[239,30,15]]){
  assert.match(cur224(i).mods.join(" "),new RegExp(less+"% меньше скорости.*"+more+"% больше урона"));
}
assert.deepEqual(inline224(240),["Easy Target"]);
assert.match(cur224(240).mods[0],/Лёгкую мишень с силой 15% при отбрасывании/);
assert.deepEqual(inline224(241),["Recently"]);
assert.match(cur224(241).mods[0],/35% больше.*вы недавно/);
assert.ok(cur224(242).properties.includes("Категория: Enraged Warcry"));
assert.ok(inline224(243).includes("Empower"));
assert.match(cur224(243).mods[0],/сопротивления стихиям.*противоположное/);

const verifiedSupportKinds204=[
  "buff","change","removed","buff","nerf","rework","rework","rework","buff","nerf",
  "rework","rework","buff","change","change","removed","buff","nerf","nerf","removed",
];
const supportId204=i=>"support-gem-changes:"+i;
const note204=i=>model.points.get(supportId204(i));
const cards204=i=>targets(note204(i).name,supportId204(i),true).filter(card=>card.game&&!card.effect);
const cur204=i=>cards204(i)[0].game.current;
const inline204=i=>targets(note204(i).text,supportId204(i)).map(card=>card.en);
for(const [offset,kind] of verifiedSupportKinds204.entries()){
  const i=204+offset,row=note204(i);
  assert.equal(row.kind,kind,row.id);
  assert.equal(cards204(i).length,i===207?2:1,row.id);
  assert.equal(Boolean(row.delta.length),![219,223].includes(i),row.id);
}
assert.match(cur204(204).mods.join(" "),/8 секунд/);
assert.match(cur204(205).mods.join(" "),/4 секунд/);
assert.equal(cards204(205)[0].title,"Tectonic Ground");
assert.deepEqual(inline204(206),["Elemental Penetration"]);
assert.equal(model.termFor("Elemental Penetration").game.url,"https://poe2db.tw/us/Elemental_Penetration");
assert.deepEqual(inline204(207),["Detonation Time"]);
for(const [index,card] of cards204(207).entries()){
  const now=card.game.current;
  assert.ok(now.mods.some(mod=>mod.includes((index?35:30)+"% больше урона")));
  assert.ok(now.removedMods.some(({text})=>text.includes("не могут взорваться")));
}
assert.match(cur204(208).description,/атаки и чары.*используете сами/);
assert.ok(cur204(208).variants[1].properties.includes("Расход ресурсов при срабатывании: отсутствует"));
assert.match(cur204(208).variants[1].mods[1],/25% от текущего количества маны/);
for(const [i,pct] of [[209,30],[210,40]]){
  assert.match(cur204(i).mods[0],new RegExp(pct+"% увеличения величины разрушения брони"));
  assert.equal(cur204(i).removedMods.length,1);
  assert.ok(inline204(i).includes("Armour Break"));
}
assert.match(cur204(211).mods.join(" "),/заплатить.*20%.*5% увеличения/);
assert.match(cur204(212).mods.join(" "),/25% меньше области/);
assert.doesNotMatch(cur204(212).mods.join(" "),/35% меньше/);
assert.match(cur204(213).mods[0],/приспешники-нежить.*7%.*возрождающихся приспешников-нежити/);
for(const i of [214,215]){
  assert.match(cur204(i).mods[0],/15% больше урона чарами.*затраты маны преобразуются/);
  assert.ok(inline204(i).includes("Mysticism"));
}
assert.ok(cur204(215).mods.some(mod=>mod.includes("35%")));
assert.equal(cards204(216)[0].title,"Burst Nova");
assert.ok(cur204(216).properties.includes("Перезарядка: 4 сек."));
assert.match(cur204(217).mods[0],/500 рунического барьера/);
assert.ok(cur204(217).mods.some(mod=>mod.includes("улучшают 2")));
assert.equal(cards204(218)[0].title,"Overamplification");
assert.deepEqual(inline204(220),["Perfection Buff"]);
assert.match(cur204(220).mods.join(" "),/Совершенства: 3.*8% больше/);
assert.ok(cur204(221).properties.includes("Ранг: 3"));
assert.ok(cur204(222).properties.includes("Ранг: 5"));

const verifiedSupportKinds184=[
  "change","nerf","rework","buff","change","buff","nerf","buff","buff","buff",
  "buff","change","change","change","rework","removed","removed","removed","rework","buff",
];
const supportNote184=i=>model.points.get("support-gem-changes:"+i);
const supportCard184=(i,title)=>titleCard(supportNote184(i).id,title);
const currentSupport184=(i,title)=>supportCard184(i,title).game.current;
const inlineSupport184=i=>targets(supportNote184(i).text,supportNote184(i).id).map(card=>card.en);
for(const [offset,kind] of verifiedSupportKinds184.entries()){
  const row=supportNote184(184+offset);
  assert.equal(row.kind,kind,row.id);
  assert.ok(targets(row.name,row.id,true).some(card=>card.game),row.id);
  assert.equal(Boolean(row.delta.length),kind!=="removed",row.id);
}
assert.deepEqual(inlineSupport184(185),["Combo Finisher Category","Combo"]);
const garukhan184=currentSupport184(185,"Решимость Гарухан");
assert.match(garukhan184.mods.join(" "),/50%.*разветвление критических попаданий.*12 Комбо/);
const crystal184=currentSupport184(186,"Гемокристаллы");
assert.match(crystal184.variants[0].mods.join(" "),/без поглощения кровотечения/);
assert.ok(crystal184.variants[1].properties.includes("Расход ресурсов при срабатывании: отсутствует"));
assert.ok(crystal184.variants[1].properties.includes("Тип умения: Fragment"));
assert.doesNotMatch(crystal184.variants[1].mods.join(" "),/8%|2[.,]5 м/);
assert.ok(crystal184.variants[1].removedMods.some(({text})=>text.includes("8%")));
for(const i of [187,188])assert.ok(inlineSupport184(i).includes("Remnant"));
assert.equal(currentSupport184(188,"Бренные останки II").removedMods.length,1);
assert.ok(inlineSupport184(192).includes("Consecrated Ground"));
for(const [i,roman,pct] of [[193,"I",25],[194,"II",30]]){
  const card=currentSupport184(i,"Укус льда "+roman);
  assert.match(card.description,/срабатывание которых вы сами вызываете/);
  assert.match(card.mods[0],new RegExp(pct+"% урона в виде дополнительного урона холодом на 6 секунд"));
  assert.match(card.mods[1],/уникального врага.*на 50% больше/);
  assert.equal(supportNote184(i).delta.at(-1).at(-1),"9 с");
}
for(const [i,roman,magnitude,faster] of [[195,"I",30,20],[196,"II",40,25],[197,"III",50,30]]){
  assert.deepEqual(inlineSupport184(i),["Flammability","Ignite"]);
  const card=currentSupport184(i,"Поджог "+roman);
  assert.ok(card.mods.some(mod=>mod.includes(magnitude+"% больше силы")));
  assert.ok(card.mods.some(mod=>mod.includes(faster+"% быстрее")));
}
assert.deepEqual(inlineSupport184(198),["Impending Doom"]);
assert.match(currentSupport184(198,"Обречённость").variants[0].mods[0],/при убийстве врага/);
assert.deepEqual(inlineSupport184(202),["Inhibitor","Inhibitor"]);
assert.equal(supportCard184(202,"Charge Inhibitor").game.previous.name,"Ингибитор");
assert.doesNotMatch(currentSupport184(202,"Charge Inhibitor").mods.join(" "),/4%|насыщени/);
assert.deepEqual(inlineSupport184(203),["Shock","Electrocute","Shock"]);
assert.doesNotMatch(currentSupport184(203,"Возбуждение").mods[0],/поражения током|убийств/);

const verifiedSupportKinds164=[
  "rework","rework","buff","change","buff","removed","removed","change","buff","buff",
  "change","removed","removed","buff","buff","nerf","buff","change","rework","buff",
];
const supportNote164=i=>model.points.get("support-gem-changes:"+i);
const supportCard164=(i,title)=>titleCard(supportNote164(i).id,title);
const currentSupport164=(i,title)=>supportCard164(i,title).game.current;
for(const [offset,kind] of verifiedSupportKinds164.entries()){
  const row=supportNote164(164+offset);
  assert.equal(row.kind,kind,row.id);
  assert.ok(targets(row.name,row.id,true).some(card=>card.game),row.id);
  if(![169,170,176].includes(164+offset))assert.ok(row.delta.length,row.id);
}
for(const [i,title,pct] of [[164,"Выносливый удар I",10],[165,"Выносливый удар II",15]]){
  const row=supportNote164(i);
  assert.deepEqual(targets(row.text,row.id).map(card=>card.en),
    ["Heavy Stun","Chance can Surpass 100%","Endurance Charge","Monster Power"]);
  const card=currentSupport164(i,title);
  assert.match(card.mods[0],new RegExp(pct+"% превосходящего шанса"));
  assert.equal(card.removedMods.length,2);
}
const eonyr164=currentSupport164(166,"Гром Эонира").variants.find(variant=>variant.title==="Бушующий гром");
assert.ok(eonyr164.properties.includes("Перезарядка: нет"));
assert.ok(eonyr164.properties.every(line=>!line.includes("уровень")));
assert.match(eonyr164.mods.join(" "),/радиус взрыва равен 2 м.*15%.*не участвует/iu);
assert.ok(!eonyr164.newMods?.some(value=>value.includes("электризации")));
assert.equal(currentSupport164(168,"Inferno").url,undefined);
assert.match(supportCard164(168,"Inferno").game.previous.url,/Eternal_Flame_III/);
const fan164=currentSupport164(173,"Раздувшееся пламя");
for(const v of fan164.variants){
  assert.equal(v.previousProperties["Максимум зарядов перезарядки: 10"],"5");
  assert.equal(v.previousProperties["Время восстановления заряда: 0,2 сек."],"0,5 сек.");
}
assert.ok(targets(supportNote164(175).text,supportNote164(175).id).some(card=>card.en==="Elemental Penetration"));
assert.doesNotMatch(supportNote164(176).text,/Elemental Penetration/);
assert.ok(targets(supportNote164(177).text,supportNote164(177).id).some(card=>card.en==="Ancestral Boost"));
const riposte164=currentSupport164(179,"Яростное парирование");
assert.match(riposte164.mods[0],/поглощают эффект Парирован.*заряд ярости/);
assert.match(riposte164.mods[1],/не могут накладывать эффект Парирован/);
assert.doesNotMatch(riposte164.mods.join(" "),/Неустойчивость/);
assert.match(currentSupport164(180,"Fresh Clip").mods[0],/1%.*8 секунд/);
assert.match(currentSupport164(181,"Rapid Clip").mods[0],/2%.*4 секунды/);
assert.equal(currentSupport164(182,"Из холода в жар").removedMods.length,3);
const frozen164=currentSupport164(183,"Замёрзший гнев");
assert.match(frozen164.description,/наносящие удары.*тотемов.*приспешников/);
assert.match(frozen164.variants[0].mods[0],/при убийстве.*ударом/);
assert.ok(frozen164.variants[1].properties.includes("Скорость снарядов: 3,2 м/с"));

const verifiedSupportKinds144=[
  "change","buff","buff","change","change","nerf","buff","rework","change","rework",
  "buff","change","change","buff","rework","change","buff","rework","rework","change",
];
const supportNote144=i=>model.points.get("support-gem-changes:"+i);
for(const [i,kind] of verifiedSupportKinds144.entries()){
  const row=supportNote144(144+i);
  assert.equal(row.kind,kind,row.id);
  assert.equal(row.exploitClosed,false,row.id);
  for(const name of row.labels.length?row.labels:[row.name]){
    assert.ok(targets(name,row.id,true).some(card=>card.game&&card.type.startsWith("Камень поддержки")),row.id+" "+name);
  }
}
for(const [i,en] of [[145,"Recently"],[147,"Final Strike"],[152,"Hazard"]]){
  assert.ok(targets(supportNote144(i).text,supportNote144(i).id).some(card=>card.en===en));
}
assert.deepEqual([144,145,147,153,155,158,163].map(i=>supportNote144(i).delta.length),[2,2,1,2,3,2,2]);
assert.equal(model.termFor("Elemental Conflux").en,"Elemental Armament III");
assert.match(model.termFor("Elemental Conflux").game.previous.url,/Elemental_Armament_III$/);
assert.equal(model.termFor("Elemental Conflux").game.current.url,undefined);
assert.match(model.termFor("Dreamer’s Knell").game.current.variants[0].mods[0],/\(40–125\)% урона оружия/);
assert.doesNotMatch(profaneVariant.description,/урона хаосом/);
for(const [i,name] of [[161,"Charged Sparks"],[162,"Polar Sparks"]]){
  assert.match(supportNote144(i).text,/3 сотворения чар/);
  assert.ok(model.termFor(name).game.current.removedMods.some(mod=>mod.text.includes("улучшало следующие 3 атаки")));
}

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
assert.equal(targets(nonHittingAttacks.text,nonHittingAttacks.id).filter(card=>card.id===hollowForm.id).length,2);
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

const supportBatchKinds=[
  "change","qol","buff","qol","change","change","buff","removed","buff","buff","change",
  "removed","rework","rework","buff","buff","removed","nerf","buff","buff","buff",
];
const batchId=n=>"support-gem-changes:"+String(n).padStart(3,"0");
for(const [i,kind] of supportBatchKinds.entries()) {
  const id=batchId(83+i);
  assert.equal(model.points.get(id).kind,kind,id);
  assert.equal(model.points.get(id).exploitClosed,false,id);
  assert.ok(model.search("",kind).some(row=>row.id===id),id);
}
assert.equal(model.points.get(batchId(87)).delta.length,2);
assert.equal(model.points.get(batchId(88)).delta.length,4);
assert.equal(model.points.get(batchId(101)).delta.length,2);
assert.match(model.points.get(batchId(98)).text,/получают оборону/u);
assert.match(findWeakness.game.current.sourceLabel,/10 зарядов.*GGG.*5/u);
for(const tier of ["I","II","III"]){
  const game=model.termFor("Armour Break "+tier).game.current;
  assert.ok(game.properties.includes("Категория: Разрушительная выносливость"));
  assert.deepEqual(game.mods,model.termFor("Break Endurance").game.current.mods);
  assert.ok(game.removedMods.some(stat=>stat.text.startsWith("Разрушает броню в размере")));
}
for(const en of ["Coursing Current","Electromagnetism","Static Shocks"]){
  const trigger=model.termFor(en).game.current.variants.find(v=>v.title==="Поддержка");
  assert.match(trigger.mods.join(" "),/шок[а]? или электризаци[юи]/u,en);
}
assert.match(model.termFor("Electromagnetism").game.current.variants[0].mods[0],/как минимум 3 врага под шоком/u);
assert.match(model.termFor("Thrill of the Kill").game.current.mods[0],/шока или электризации.*8 секунд/u);
assert.match(model.termFor("Bone Shrapnel").game.current.variants[0].mods.join(" "),/пригвождённого врага попаданием/u);
const armourExplosion=model.termFor("Armour Explosion").game.current.variants.find(v=>v.title==="Взрыв");
assert.deepEqual(model.points.get("support-gem-changes:102").delta,[
  ["Урон взрыва","30% от урона обычной атаки","(75–365)% урона от атаки (ур. 1–20)"],
  ["Радиус взрыва","1,4 м","1,6 м"],
]);
assert.ok(armourExplosion.properties.includes("Уровень взрыва равен уровню камня усиленного умения"));
assert.ok(armourExplosion.mods.includes("Урон от атаки на уровнях 1–20: (75–365)%"));
assert.ok(armourExplosion.mods.includes("Радиус взрыва равен 1,6 м"));
assert.match(model.points.get("support-gem-changes:102").text,/30% от урона обычной атаки, который зависит от уровня персонажа/u);
const supportNotes=model.rows.filter(row=>row.anchor==="support-gem-changes");
assert.equal(supportNotes.length,305);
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
  const wordingOnly=change.keepNotes&&change.rows.every(id=>model.points.get(id).kind==="qol");
  assert.ok(change.name||wordingOnly||sections.some(section=>section.changedDescription||
    Object.keys(section.previousProperties??{}).length||section.removedProperties?.length||section.newProperties?.length||
    Object.keys(section.previousMods??{}).length||section.removedMods?.length||section.newMods?.length),en);
  if(change.name) {
    assert.equal(card.title,change.name,en);
    assert.ok(change.rows.some(id=>targets(change.name,id).some(c=>c.id===card.id)),change.name);
  }
}

const finisherI=model.termFor("Combo Finisher I");
const finisherII=model.termFor("Combo Finisher II");
assert.deepEqual(Object.values(finisherI.game.current.previousMods),["4 секунды","25%","3 Комбо"]);
assert.deepEqual(Object.values(finisherII.game.current.previousMods),["40%","5 Комбо"]);
assert.ok(finisherI.game.current.mods.some(mod=>mod.includes("в течение 6 секунд")));
assert.ok(finisherII.game.current.mods.some(mod=>mod.includes("в течение 4 секунд")));
assert.equal(targets("Охлаждение","support-gem-changes:160",true)[0].en,"Embitter");
assert.equal(model.termFor("Охлаждение").en,"Chill");
assert.ok(model.termFor("Accelerated Growth I").related.includes("support-gem-changes:083"));
assert.ok(model.termFor("Wardbound Minions").game.properties[0].includes("Холод"));
assert.ok(!model.termFor("Wardbound Minions").game.properties[0].includes("Повторяемое"));
console.log("Support gem highlights, related notes, and scoped name collisions verified.");

const supportKinds264 = [
  "change","change","nerf","change","buff","buff","rework","rework","buff","buff",
  "change","buff","buff","change","nerf","nerf","buff","change","removed","change",
];
const note264 = n => model.points.get(batchId(n));
const cards264 = n => targets(note264(n).name,batchId(n),true).filter(card => card.game && !card.effect);
const tooltip264 = n => targets(note264(n).text,batchId(n)).filter(card => card.effect).map(card => card.en);
const current264 = n => cards264(n)[0].game.current;
for (const [offset,kind] of supportKinds264.entries()) {
  const n=264+offset,row=note264(n),cards=cards264(n);
  assert.equal(row.kind,kind,row.id);
  assert.equal(row.exploitClosed,false,row.id);
  assert.ok(model.search("",kind).some(match => match.id===row.id),row.id);
  assert.equal(cards.length,n===265?3:n===280?2:1,row.id);
  assert.equal(row.delta.length>0,n!==265&&n!==282,row.id);
  for (const card of cards) {
    assert.ok(card.en && card.game.icon,card.title);
    if(n!==282) assert.ok(card.game.patchRows.includes(row.id) && card.game.current,card.title);
  }
}
assert.deepEqual(tooltip264(264),["Hit Damage","Ignite"]);
for(const {game} of cards264(265)) {
  assert.match(game.current.description,/немгновенные умения с перезарядкой.*сами/);
  assert.deepEqual(game.current.mods,game.mods);
}
assert.match(cards264(265)[2].game.current.description,/восстанавливает здоровье/);
assert.deepEqual(tooltip264(266),["Remnant"]);
assert.equal(current264(267).removedMods.length,1);
assert.deepEqual(Object.values(current264(267).previousMods),["на 20% больше урона"]);
for(const n of [268,269]) {
  const card=current264(n);
  assert.equal(card.removedMods.length,2);
  assert.match(card.mods.join(" "),/меньше области действия.*меньше урона/);
  assert.doesNotMatch(card.mods.join(" "),/скорости умений|максимума здоровья/);
}
for(const n of [270,271]) {
  const [support,minion]=current264(n).variants;
  assert.match(support.mods[0],/при разрушении/);
  assert.match(support.removedMods[0].text,/убийства 5 врагов в радиусе 4 м/);
  assert.ok(minion.mods.includes("Длительность приспешника: 20 секунд"));
  assert.ok(minion.mods.includes("Призывает ходячих камней: 1"));
  assert.ok(minion.properties.includes("Расход ресурсов при срабатывании: отсутствует"));
  assert.deepEqual(tooltip264(n),["Earthen Formation"]);
}
assert.deepEqual(tooltip264(274),["Default Attack Damage"]);
assert.match(current264(274).variants[1].mods[0],/1–20-м уровнях камня усиленного умения.*50–156/);
assert.deepEqual(tooltip264(275),["Ignite","Shock"]);
assert.deepEqual(tooltip264(276),["Reload Speed"]);
assert.equal(cards264(277)[0].title,"Relentless Stun");
assert.equal(cards264(281)[0].title,"Acute Affliction");
assert.ok(tooltip264(278).includes("Heavy Stun"));
assert.deepEqual(tooltip264(279),["Critical Damage Bonus"]);
assert.deepEqual(tooltip264(280),["Damaging Ailments"]);
for(const {game} of cards264(280)) {
  assert.match(game.current.mods.join(" "),/меньше длительности/);
  assert.equal(game.current.newMods.length,1);
}
assert.deepEqual(tooltip264(283),["Perfect Timing"]);
assert.deepEqual(Object.values(current264(283).previousMods),["10%","30%","5"]);
assert.match(current264(283).mods.at(-1),/100% большее окно идеального момента/);
console.log("Support gems :264–:283, card deltas, and tooltips verified.");

const supportKinds284 = [
  "buff","buff","buff","buff","nerf","change","change","removed","removed","nerf",
  "rework","rework","removed","change","buff","buff","change","change","buff","buff",
];
const note284 = n => model.points.get(batchId(n));
const cards284 = n => targets(note284(n).name,batchId(n),true).filter(card => card.game && !card.effect);
const tooltip284 = n => targets(note284(n).text,batchId(n)).filter(card => card.effect).map(card=>card.en);
const current284 = n => cards284(n)[0].game.current;
for (const [offset,kind] of supportKinds284.entries()) {
  const n=284+offset,row=note284(n),cards=cards284(n);
  assert.equal(row.kind,kind,row.id);
  assert.equal(row.exploitClosed,false,row.id);
  assert.ok(model.search("",kind).some(match => match.id===row.id),row.id);
  assert.equal(cards.length,n===291?2:1,row.id);
  assert.equal(row.delta.length>0,kind!=="removed",row.id);
  for (const card of cards) {
    assert.ok(card.en && card.game.icon,card.title);
    if(kind!=="removed" && n!==300)assert.ok(card.game.patchRows.includes(row.id) && card.game.current,card.title);
  }
}
assert.deepEqual(tooltip284(284),["Aftershock"]);
for(const n of [285,286]){
 const card=current284(n);
 assert.deepEqual(tooltip284(n),["Culling Strike"]);
 assert.match(card.mods[0],/При добивании.*8 секунд.*25%/);
 assert.equal(card.previousMods[card.mods[0]],"только для атак");
}
assert.match(current284(286).mods[1],/40% увеличение шанса наложения шока/);
assert.deepEqual(tooltip284(287),["Empower"]);
assert.match(current284(287).mods[0],/25% шансом/);
assert.ok(current284(288).properties.includes("Множитель расхода ресурсов: 150%"));
assert.equal(current284(289).mods.filter(stat=>stat.includes("за последние 8 секунд")).length,2);
assert.equal(cards284(290)[0].title,"Seismic Upheaval");
assert.deepEqual(tooltip284(293),["Armour Break"]);
for(const [n,bounds,old] of [[294,"10–200",4],[295,"15–300",6]]) {
 const card=current284(n);
 assert.ok(tooltip284(n).includes("Guard"));
 assert.ok(tooltip284(n).includes("Heavy Stun"));
 assert.ok(card.mods[1].includes(bounds));
 assert.equal(card.previousMods[card.mods[1]],"ещё "+old+" за каждые 10 силы");
 assert.ok(card.mods.includes("Длительность обороны: 4 секунды"));
}
assert.match(note284(296).text,/удалены при входе/);
assert.doesNotMatch(note284(292).text,/при входе/);
assert.deepEqual(tooltip284(297),["Default Attack Damage"]);
assert.match(current284(297).variants[1].mods[1],/20-м уровне усиленного умения.*20–62.*урона оружия/);
assert.deepEqual(tooltip284(298),["Chain Mechanic"]);
assert.match(current284(298).newMods[0],/1 дополнительный удар по цепи за каждые 40/);
assert.deepEqual(tooltip284(299),["Isolated"]);
assert.equal(cards284(300)[0].type,"Умение");
assert.deepEqual(note284(300).delta,[["Метки умения","Повторяемое","Холод"]]);
assert.deepEqual(tooltip284(301),["Perfect Timing"]);
assert.match(current284(301).removedMods[0].text,/15% от уклонения/);
assert.match(current284(301).mods[0],/35% более короткое окно/);
assert.deepEqual(tooltip284(302),["Withered"]);
assert.match(current284(302).removedMods[0].text,/25% меньше урона/);
for (const n of [297,303]) assert.ok(current284(n).variants[1].properties.includes("Расход ресурсов при срабатывании: отсутствует"));
assert.ok(current284(303).variants[1].mods.includes("Радиус взрыва равен 2 м"));
assert.ok(current284(303).variants[1].mods.includes("Взрывает трупы в радиусе 3,5 м"));
console.log("Support gems :284–:303, card deltas, and verified in-game terms checked.");
