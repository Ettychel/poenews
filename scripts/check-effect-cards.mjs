import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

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
assert.equal(model.termFor("Decay").game.url,"https://poe2db.tw/ru/Decay");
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
for(const id of ["item-changes:146","item-changes:151"]){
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
