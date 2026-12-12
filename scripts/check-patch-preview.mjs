import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read=name=>JSON.parse(fs.readFileSync("public/"+name));
const source=read("patch-data.local.json");
const manual=read("patch-notes-editorial.json");
const catalogOnly={...manual,supportCardChanges:undefined};
const model=createPatchModel(source,catalogOnly,read("search-aliases.json"));

const skillQuoteExceptions=new Set(["Удар","Нежить","Детонатор","Огонь","Холод","Молния","На 100% больше силы накладываемого кровотечения"]);
for(const entry of source.patch.filter(row=>row.category==="s10")){
  for(const [,quote] of model.points.get(entry.id).text.matchAll(/«([^»]+)»/gu)){
    assert.ok(skillQuoteExceptions.has(quote),entry.id+": "+quote);
  }
}
assert.equal(model.points.size,source.patch.length);
assert.ok(model.points.size>=1700);
assert.equal(source.updateCount,12);
assert.ok(source.patch.filter(r=>r.anchor==="updated-patch-notes").every(r=>r.group));
assert.equal(model.points.get("updated-patch-notes:011").raw,model.points.get("occult-skill-changes:008").raw);
for(const id of Object.keys(manual.entries))assert.ok(model.points.has(id),id);
for(const card of manual.glossary)for(const id of card.related)assert.ok(model.points.has(id),id);

assert.match(model.points.get("player-changes:018").raw,/15 seconds \(previously 12\)/);
assert.deepEqual(model.points.get("player-changes:018").delta,[["Длительность на врагах","12 с","15 с"]]);
assert.match(model.points.get("mace-skill-changes:003").raw,/80%/);
assert.match(model.points.get("mace-skill-changes:003").raw,/0\.15 seconds Added Attack Time/);
assert.match(model.points.get("mace-skill-changes:003").raw,/0-20% more Armour \(previously 0-20% increased\)/);
assert.match(model.points.get("updated-patch-notes:012").raw,/three times/);

for(const q of ["CoC","кок","Cast on Critical"]){
  assert.ok(model.search(q,"","").some(r=>r.id==="spirit-skill-changes:005"),q);
}
for(const q of ["Разрушение брони","Armour Break"]){
  assert.ok(model.search(q,"","").some(r=>r.id==="player-changes:018"),q);
}
const quoted="Игрок читает про разрушения брони через умение Armour Breaker.";
const toks=model.tokens(quoted);
assert.equal(toks.map(p=>p.text).join(""),quoted);
assert.deepEqual(toks.filter(p=>p.id).map(p=>model.termCards.get(p.id).title),["Разрушение брони","Разрушитель брони"]);
for(const t of toks.filter(p=>p.id))assert.ok(model.termCards.get(t.id).related.length);
assert.ok(model.search("Contagion","","updates").some(r=>r.id==="updated-patch-notes:011"));
assert.ok(!model.search("Броня","fix","").some(r=>r.kind!=="fix"));
console.log("Patch corpus, terminology, deltas, hover card links, RU/EN aliases and addendum verified.");

const ascendancies = model.rows.filter(row => row.category === "s8");
assert.ok(ascendancies.length >= 172);
assert.ok(ascendancies.every(row => row.lang === "ru" && /[А-Яа-яЁё]/u.test(row.text)));
assert.ok(model.sections.filter(s=>s.category==="s8").every(s=>/[А-Яа-яЁё]/u.test(s.title)));
for (const q of ["Оберег черепахи", "Turtle Charm"]) {
  assert.ok(model.search(q,"","s8").some(row=>row.id==="warbringer:001"),q);
}
assert.deepEqual(model.points.get("warbringer:001").delta,[["Урон от заблокированного удара","20%","15%"]]);
assert.equal(manual.glossary.find(card=>card.en==="Answered Call").related.length,4);

assert.ok(model.rows.every(row=>row.lang==="ru"),"English descriptions remaining");
const cards=read("patch-game-cards.local.json");
const withCards=createPatchModel(source,catalogOnly,read("search-aliases.json"),cards);
const infection=Array.from(withCards.termCards.values()).find(card=>card.en==="Contagion");
assert.ok(infection?.game?.properties.some(line=>line.startsWith("Расход ресурсов")));
assert.ok(infection.game.description.includes("постепенный урон"));
assert.ok(infection.game.quality.length);
for(const id of ["player-changes:003","gemling-legionnaire:017","occult-skill-changes:008","bug-fixes-skill-gems:046"]){
  assert.ok(infection.related.includes(id),id);
  assert.equal(withCards.points.get(id).lang,"ru");
}
const relatedFalse=Array.from(withCards.termCards.values()).find(card=>card.en==="Bristleboar");
if(relatedFalse) assert.ok(!relatedFalse.related.includes("item-changes:019"));
console.log("Full Russian coverage and verified game-card assembly: "+Object.keys(cards).length+" base cards.");

const overrides=read("patch-card-overrides.json");
const styled=createPatchModel(source,manual,read("search-aliases.json"),cards,overrides);
const cyclone=Array.from(styled.termCards.values()).find(card=>card.en==="Cyclone");
const gas=Array.from(styled.termCards.values()).find(card=>card.en==="Gas Arrow");
assert.equal(cyclone.game.sourceLang,"en");
assert.equal(cyclone.game.url,"https://poe2db.tw/Cyclone");
assert.ok(cyclone.game.variants.map(s=>s.title).includes("Усиление кровью"));
assert.equal(gas.game.maxGemLevel,20);
assert.equal(gas.game.url,"https://poe2db.tw/ru/Gas_Arrow");
assert.ok(gas.game.variants.map(s=>s.title).includes("Облако яда"));

assert.match(cyclone.game.icon,/^https:\/\/web\.poecdn\.com\/.*\/GemSkill_DuelistSwordCyclone\.png\?key=/u);
assert.equal(gas.game.icon,"https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/GasCloudArrowSkillGem.webp");
assert.equal(infection.game.icon,"https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/WitchContagionSkillGem.webp");
assert.ok(Object.values(cards).filter(card=>card.icon).length>100);
console.log("Game card icon sources verified.");

const resolved = new Map(Array.from(styled.termCards.values(),card=>[card.en,card]));
if(cards.Arc){
  assert.equal(resolved.get("Arc").game.name,"Цепь молний");
  assert.ok(styled.search("Цепь молний","","").some(row=>row.raw.includes("Arc")));
}
if(cards["Turtle Charm"]){
  const turtle=resolved.get("Turtle Charm");
  assert.equal(turtle.game.url,"https://poe2db.tw/ru/Turtle_Charm");
  assert.ok(turtle.game.mods.some(line=>line.includes("75%")));
  assert.ok(turtle.related.includes("warbringer:001"));
}
if(cards["Arcane Parry"]){
  const parry=resolved.get("Arcane Parry");
  assert.equal(parry.game.sourceLang,"en");
  assert.equal(parry.game.url,"https://poe2db.tw/us/Arcane_Parry");
  assert.match(parry.game.icon,/Arcane_Parry\.webp$/u);
  assert.match(parry.game.description,/парирован/u);
  assert.ok(parry.related.length);
}
assert.ok(!cards.Requiem || cards.Requiem.name!=="Реквием" || cards.Requiem.kind!=="Атака");
console.log("Newly resolved game cards and verified English fallback checked.");

const newSkills=new Map(source.entities.filter(entry=>entry.type==="Умение"&&entry.sourceIds.some(id=>id.startsWith("new-class-the-"))).map(entry=>[entry.en,resolved.get(entry.en)]));
assert.equal(newSkills.size,52);
assert.equal([...newSkills.values()].filter(card=>card?.game).length,43);
assert.ok(overrides["Blade Plunge"].variants.some(section=>section.title==="Песчаные диски"));
assert.ok(overrides["Blade Vortex"].variants.some(section=>section.title==="Клинки"));
console.log("New class skill coverage, localized cards and variants checked.");

const fireTrap = resolved.get("Fire Trap").game;
assert.equal(fireTrap.url,"https://poe2db.tw/us/Fire_Trap");
assert.equal(fireTrap.sourceLang,"en");
assert.equal(fireTrap.quality.length,0,"The preview has no quality value");
assert.equal(fireTrap.variants.length,2);
assert.match(fireTrap.variants[0].properties.join(" "),/352%/u);
assert.match(fireTrap.variants[0].mods.join(" "),/2,4 м/u);
assert.ok(!resolved.get("Sandblast").game&&!resolved.get("Cobra Lash").game);
const wardbound=resolved.get("Wardbound Minions");
assert.equal(wardbound.type,"Умение");
assert.equal(wardbound.game.kind,"Чары");
assert.equal(wardbound.game.version,"1.0-delta");
assert.equal(wardbound.game.url,"https://poe2db.tw/ru/Wardbound_Minions");
assert.ok(wardbound.related.includes("support-gem-changes:300"));
assert.equal(resolved.get("Headhunter").game.current.version,"1.0-delta");
console.log("Fire Trap variants and historical-incompatible card guard checked.");

const ambush = resolved.get("Ambush Support");
assert.equal(ambush.game.previous.url,"https://poe2db.tw/ru/Ambush");
assert.equal(ambush.game.previous.version,"historical");
assert.equal(ambush.game.current.version,"1.0-delta");
assert.ok(ambush.related.includes("support-gem-changes:096"));

const legacyHoghunt = styled.termFor("Legacy of Hoghunt");
assert.equal(legacyHoghunt.game.url,"https://poe2db.tw/ru/Legacy_of_Hoghunt");
assert.notEqual(legacyHoghunt.id,styled.termFor("Hoghunt").id);
assert.ok(legacyHoghunt.related.includes("item-changes:022"));
assert.equal(styled.termFor("Расколотые свойства").url,"https://poe2db.tw/ru/Fractured_Modifiers");
assert.equal(styled.points.get("item-changes:012").name,"Преобразующие расплавы");
assert.equal(styled.points.get("item-changes:013").name,"Раскалывающая сфера");
const essenceOfTheBreach=styled.termFor("Сущность Разлома");
assert.equal(styled.points.get("item-changes:015").name,"Сущность Разлома");
assert.equal(styled.termFor("Essence of the Breach").id,essenceOfTheBreach.id);
assert.equal(essenceOfTheBreach.game.url,"https://poe2db.tw/ru/Essence_of_the_Breach");
assert.deepEqual(essenceOfTheBreach.related,["item-changes:015"]);
const aldursLegacies=styled.termFor("Наследия Альдура");
assert.equal(styled.termFor("Aldur's Legacy").id,aldursLegacies.id);
assert.equal(styled.termFor("Наследий Альдура").id,aldursLegacies.id);
assert.equal(aldursLegacies.url,"https://poe2db.tw/ru/Aldurs_Legacies");
const runicMeridians=styled.termFor("Рунные меридианы");
assert.equal(styled.termFor("Runic Meridian").id,runicMeridians.id);
assert.equal(styled.termFor("Runic Meridians").id,runicMeridians.id);
assert.equal(runicMeridians.game.url,"https://poe2db.tw/ru/Runic_Meridians");
assert.deepEqual(runicMeridians.related,["item-changes:018"]);
assert.match(manual.entries["item-changes:018"].text,/«Рунные меридианы»/u);
assert.match(fs.readFileSync("public/summary/index.html","utf8"),/Runic_Meridians">«Рунные меридианы»<\/a>/u);
for(const id of ["item-changes:016","item-changes:017","item-changes:018"]){
  const point=manual.entries[id];
  assert.match(point.text,/Наследи[еяй] Альдура/u);
  assert.ok(aldursLegacies.related.includes(id));
}
for(const name of ["Chilling Flux","Blazing Flux","Crackling Flux","Void Flux"]){
  const card=styled.termFor(name);
  assert.match(card.game.url,/poe2db\.tw\/ru\/\w+_Flux$/u);
  assert.deepEqual(card.related,["item-changes:012"]);
}
assert.ok(!styled.termFor("Расколотые свойства").related.includes("item-changes:012"));
assert.equal(styled.termFor("Parry").type,"Умение");
const parryCard = styled.termFor("Парирование");
assert.equal(parryCard.game.icon,"https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/huntressbucklerparry.webp");
assert.equal(parryCard.game.version,"1.0-delta");
assert.ok(parryCard.related.includes("item-skill-changes:002"));
assert.ok(parryCard.related.includes("item-skill-changes:003"));
const danceWithDeath = styled.termFor("Танец со смертью");
assert.equal(danceWithDeath,styled.termFor("Dance with Death"));
assert.equal(danceWithDeath.game.version,"historical");
assert.match(danceWithDeath.game.icon,/DancewithDeathKeystone\.webp$/u);
assert.deepEqual(danceWithDeath.related,["passive-skill-tree-changes:024"]);
assert.equal(styled.points.get("passive-skill-tree-changes:024").name,"Танец со смертью");
assert.match(styled.termFor("Engage").game.description,/^Удар вперёд.*Этот навык можно использовать одновременно с другими навыками/u);
assert.doesNotMatch(styled.termFor("Engage").game.description,/выпад/iu);
assert.deepEqual(styled.points.get("new-class-the-duelist:008").plainTerms,["Volt"]);
assert.ok(styled.search("по врагу").some(row=>row.id==="new-class-the-duelist:015"));
assert.ok(styled.search("меч проводит молнию").some(row=>row.id==="new-class-the-duelist:008"));
assert.ok(styled.search("заряженная земля").some(row=>row.id==="new-class-the-duelist:008"));
assert.equal(styled.termFor("разряд").en,"Volt");
const bleedingCard=styled.termFor("Bleeding");
assert.equal(bleedingCard.game.url,"https://poe2db.tw/ru/Bleeding#bleedingbuff");
assert.match(bleedingCard.game.icon,/buffbleed\.webp$/u);
assert.match(bleedingCard.game.description,/8 секунд.*30%/u);
assert.deepEqual(bleedingCard.related,["player-changes:008","player-changes:009"]);
console.log("Hoghunt, fracture, Parry icon, Engage wording, Blade Conduit and Bleeding checked.");

const auditedItemRows=styled.rows.filter(row=>row.anchor==="item-changes");
assert.equal(auditedItemRows.length,256);
for(const [id,en,ru,slug] of [
  ["009","Soul Core of Vizoma","Ядро душ Визомы","Soul_Core_of_Vizoma"],
  ["021","Legacy of Wanderlust","Наследие Странников","Legacy_of_Wanderlust"],
  ["072","Barrier Quarterstaff","Барьерный боевой посох","Barrier_Quarterstaff"],
  ["099","Runeforged Bombard Crossbow","Руннокованый самострел бомбардира","Runeforged_Bombard_Crossbow"],
  ["153","Fine Belt","Тонкий ремень","Fine_Belt"],
]){
  const rowId="item-changes:"+id;
  assert.ok(styled.search(en,"","").some(row=>row.id===rowId),en);
  assert.ok(styled.search(ru,"","").some(row=>row.id===rowId),ru);
  const card=styled.termFor(ru);
  assert.equal(styled.termFor(en).id,card.id);
  const source=new URL(card.game?.url??card.url);
  assert.equal(source.origin+source.pathname,"https://poe2db.tw/ru/"+slug);
  assert.ok(card.related.includes(rowId));
}
assert.equal(styled.termFor("Расколотую броню").en,"Sundered Armour");
assert.notEqual(styled.termFor("Расколотую броню").id,styled.termFor("Расколотые свойства").id);
assert.match(styled.points.get("item-changes:029").text,/Legacy of Eyes of the Runefather/u);
assert.match(styled.points.get("item-changes:031").text,/Rune of Liberation/u);

const trarthanCannon=styled.termFor("Тератновская пушка");
assert.equal(styled.termFor("Trarthan Cannon").id,trarthanCannon.id);
assert.ok(trarthanCannon.related.includes("item-changes:084"));
assert.equal(trarthanCannon.game?.url??trarthanCannon.url,
  "https://poe2db.tw/ru/Trarthan_Cannon#%D0%A2%D0%B5%D1%80%D0%B0%D1%82%D0%BD%D0%BE%D0%B2%D1%81%D0%BA%D0%B0%D1%8F%D0%BF%D1%83%D1%88%D0%BA%D0%B0FourCrossbow14Endgame");

assert.equal(trarthanCannon.game.kind,"Самострелы");
assert.ok(trarthanCannon.game.properties.includes("Физический урон: 58–134"));
assert.match(trarthanCannon.game.icon,/HandCannon\.webp$/u);
assert.deepEqual(trarthanCannon.game.implicit,["Не может загружать или использовать боеприпасы","(25–35)% увеличение скорости перезарядки умений-гранат"]);
assert.match(styled.points.get("item-changes:084").text,/25–35\)%.*гранат/u);

assert.equal(styled.points.get("item-changes:074").labels.length,10);
assert.equal(styled.points.get("item-changes:075").labels.length,6);
assert.deepEqual(styled.points.get("spirit-walker:002").labels,[]);
assert.equal(styled.points.get("spirit-walker:002").name,"Ashar, the Sand Mother");

for(const [side,mod,icon] of [
  ["Dextral","суффиксы","OmenOnPerfectEssenceSuffix.webp"],
  ["Sinistral","префиксы","OmenOnPerfectEssencePrefix.webp"],
]){
  const omen=styled.termFor("Omen of "+side+" Crystallisation");
  assert.equal(omen.game.kind,"Предзнаменования");
  assert.ok(omen.game.mods.some(line=>line.includes(mod)));
  assert.ok(omen.game.icon.endsWith("/"+icon));
  assert.ok(omen.related.includes("item-changes:032"));
}
const morningStarItem=styled.termFor("Моргенштерн");
assert.equal(morningStarItem.game.kind,"Одноручные булавы");
assert.ok(morningStarItem.game.icon.endsWith("/1HMace09.webp"));
assert.match(decodeURIComponent(new URL(morningStarItem.game.url).hash),/МоргенштернFourOneHandMace9/u);
