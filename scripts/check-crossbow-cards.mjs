import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
const read = f => JSON.parse(fs.readFileSync(new URL("../public/"+f+".json",import.meta.url)));
const model=createPatchModel(read("patch-data"),read("patch-notes-editorial"),read("search-aliases"),read("patch-game-cards"),read("patch-card-overrides"));
const rows=model.rows.filter(row=>row.anchor==="crossbow-skill-changes");
assert.equal(rows.length,20);
function cards(text,id,heading=false) {
  return model.tokens(text,id,heading).filter(t=>t.id).map(t=>[t.text,model.termCards.get(t.id)]);
}
for(const [i,row] of rows.entries()){
  const out=cards(row.name,row.id,true);
  assert.equal(out.length,i<4?0:1,row.id);
  if(i>=4){
    const c=out[0][1];
    assert.equal(c.game.version,"1.0-delta",row.id);
    assert.ok(c.related.includes(row.id),row.id);
  }
}
function link(n,term) {
  const {text,id}=rows[n-1];
  return cards(text,id).find(([s])=>s===term)?.[1];
}
const shards=link(10,"Shockburst Shards"), rounds=link(19,"Galvanic Rounds");
assert.equal(shards.game.previous.name,"Электризующие осколки");
assert.equal(rounds.game.previous.name,"Электровспышечные снаряды");
assert.notEqual(shards.id,rounds.id);
assert.equal(link(20,"Galvanic Rounds").id,rounds.id);
assert.equal(link(20,"Детонатор").type,"Метка умения");
assert.equal(link(6,"нагрева").title,"Нагрев");
assert.equal(link(10,"электризации").title,"Электризация");
assert.equal(link(12,"Расщеплённая броня").title,"Расщеплённая броня");
assert.ok(rows[10].delta.some(([label,before,after])=>label==="Базовый радиус"&&before==="1,4–2 м"&&after==="1,8 м"));
const gas=model.termFor("Gas Grenade").game;
assert.ok(gas.variants[1].properties[0].includes("232–779"));
assert.ok(gas.previousProperties["Заряды перезарядки на 20-м уровне: 6"]);
const fast=model.termFor("Rapid Shot").game;
assert.ok(fast.variants[0].mods.some(t=>t.includes("в фоне")));
assert.ok(fast.variants[1].mods.some(t=>t.startsWith("Перегрева нет")));
console.log("20 crossbow notes, 16 skill cards, rename history and contextual links verified.");
