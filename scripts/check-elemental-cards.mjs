import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
const read = f => JSON.parse(fs.readFileSync(new URL("../public/"+f+".json",import.meta.url)));
const model=createPatchModel(read("patch-data"),read("patch-notes-editorial"),read("search-aliases"),read("patch-game-cards"),read("patch-card-overrides"));
const rows=model.rows.filter(row=>row.anchor==="elemental-skill-changes");
assert.equal(rows.length,18);
const expectedKinds={"qol":[1],"buff":[2,4,6,8,9,11,13,14,18],"nerf":[7,12,15,17],"change":[3,5,10,16]};
for (const [kind,numbers] of Object.entries(expectedKinds)) {
  assert.deepEqual(rows.flatMap((row,i)=>row.kind===kind?[i+1]:[]),numbers);
  assert.deepEqual(model.search("",kind).filter(row=>row.anchor==="elemental-skill-changes").map(row=>row.id),
    rows.filter(row=>row.kind===kind).map(row=>row.id));
}
assert.ok(rows.every(row=>!/[A-Za-z]/u.test(row.name+row.text)));
assert.ok(rows[6].delta.some(([,before,after])=>before==="900%"&&after==="400%"));
assert.ok(rows[8].delta.some(([,before,after])=>before==="100% увеличение"&&after==="на 100% больше"));
assert.ok(rows[13].delta.some(([,before,after])=>before==="1 общий"&&after==="1 на врага"));

function cards(text,id,heading=false) {
  return model.tokens(text,id,heading).filter(t=>t.id).map(t=>[t.text,model.termCards.get(t.id)]);
}
const checked=new Set();
for(const [i,row] of rows.entries()){
  if(i<2)continue;
  const out=cards(row.name,row.id,true);
  assert.equal(out.length,1,row.id);
  const c=out[0][1];
  assert.equal(c.game.version,"1.0-delta",row.id);
  assert.ok(c.related.includes(row.id),row.id);
  checked.add(c.id);
}
const names1=["Живая бомба","Морозная бомба","Сфера бурь"];
const names2=["Пламенный взрыв","Око зимы","Подрыв","Проводник молнии"];
for(const [i,names] of [names1,names2].entries()){
  const row=rows[i];
  const out=cards(row.text,row.id).map(([,card])=>card).filter(card=>card.type==="Умение");
  assert.deepEqual(out.map(c=>c.title),names);
  for(const card of out){
    assert.ok(card.related.includes(row.id));
    if(i===1)assert.ok(card.game.properties.includes("Перезарядка: отсутствует"));
    checked.add(card.id);
  }
}
assert.equal(checked.size,18);
const fire=cards(rows[8].text,rows[8].id);
assert.equal(fire.find(([s])=>s==="Ледяные болты")[1].title,"Огненный шторм");
assert.equal(fire.find(([s])=>s==="Разряды молнии")[1].title,"Огненный шторм");
assert.ok(fire.some(([s,c])=>s==="Насыщение огнём"&&c.en==="Elemental Infusions"));
assert.equal(cards(rows[11].text,rows[11].id).find(([s])=>s==="Расплата")[1].type,"Метка умения");
const arc=model.termFor("Arc").game;
assert.equal(arc.previousMods["Урон молнией на 5-м уровне камня: 3–59"],"2–39");
assert.equal(arc.previousMods["Урон молнией на 20-м уровне камня: 31–585"],"20–386");
const wall=model.termFor("Frost Wall").game;
assert.equal(wall.previousProperties["Заряды перезарядки: 1"],"3");
assert.equal(wall.previousProperties["Перезарядка: 3 сек."],"5 сек.");
assert.ok(rows[9].delta.some(([label,from,to])=>label==="Заряды перезарядки"&&from==="3"&&to==="1"));
assert.ok(rows[10].delta.some(([label,from,to])=>from==="11,2–57,6"&&to==="39–201,4"));
assert.ok(rows[12].delta.some(([label,from,to])=>from==="4 с"&&to==="6 с"));
console.log("18 elemental notes and 18 named cards verified.");
