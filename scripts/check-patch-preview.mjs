import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read=name=>JSON.parse(fs.readFileSync("public/"+name));
const source=read("patch-data.local.json");
const manual=read("patch-notes-editorial.json");
const model=createPatchModel(source,manual,read("search-aliases.json"));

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
const withCards=createPatchModel(source,manual,read("search-aliases.json"),cards);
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
  assert.ok(turtle.game.implicit.some(line=>line.includes("75%")));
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
assert.equal(wardbound.game.version,"historical");
assert.equal(wardbound.game.url,"https://poe2db.tw/ru/Wardbound_Minions");
assert.ok(wardbound.related.includes("support-gem-changes:300"));
assert.equal(resolved.get("Headhunter").game.version,"1.0-delta");
console.log("Fire Trap variants and historical-incompatible card guard checked.");

const ambush = resolved.get("Ambush Support");
assert.equal(ambush.game.url,"https://poe2db.tw/ru/Ambush");
assert.equal(ambush.game.version,"historical");
assert.ok(ambush.related.includes("support-gem-changes:096"));
