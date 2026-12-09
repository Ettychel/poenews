import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
import {collectPatchComparisons} from "../public/patch-compare.js";
import {gemMetricsFor} from "../public/patch-gem-metrics.js";

const read = filename => JSON.parse(fs.readFileSync(new URL("../public/"+filename+".json",import.meta.url),"utf8"));
const source=read("patch-data.local");
const model=createPatchModel(source,read("patch-notes-editorial"),read("search-aliases"),read("patch-game-cards.local"),read("patch-card-overrides"));
const skills=collectPatchComparisons(model,model.rows.filter(p=>p.category==="s10"),"skills");
const supports=collectPatchComparisons(model,model.rows.filter(p=>p.category==="s11"),"supports");

assert.ok(skills.length>140,"named active gem groups");
assert.ok(supports.length>280,"named support gem groups");
assert.equal(new Set(skills.map(g=>g.key)).size,skills.length);
assert.equal(new Set(supports.map(g=>g.key)).size,supports.length);
const lightningArrow=model.points.get("bow-skill-changes:007");
const poisonburst=model.points.get("bow-skill-changes:008");
assert.deepEqual(lightningArrow.delta,[["Скорость атаки от базовой","90%","100%"]]);
assert.deepEqual(poisonburst.delta,[["Длительность отравления","3 с","4 с"]]);
assert.deepEqual(model.points.get("primal-skill-changes:003").delta,[
  ["Перезарядка","10 с","6 с"],["Штраф к скорости передвижения при применении","40%","30%"],
]);
assert.ok(model.points.get("bow-skill-changes:003").delta.every(([label])=>!/время атаки/u.test(label)));

const arc=skills.find(g=>g.en==="Arc");
assert.equal(arc.title,"Цепь молний");
assert.equal(arc.kind,"mixed");
assert.ok(arc.tags.includes("Молния"));
assert.deepEqual(arc.metrics.map(m=>[m.before,m.after]),[["2–39","3–59"],["20–386","31–585"],["200%","100%"],["3%","2%"]]);
assert.match(arc.metrics[2].label,/насыщении молнией/iu);
assert.match(arc.metrics[3].label,/качество Легионера/iu);
assert.deepEqual(new Set(arc.notes.map(p=>p.id)),new Set(["elemental-skill-changes:003","gemling-legionnaire:003"]));
const ed=skills.find(g=>g.en==="Essence Drain");
assert.ok(ed.metrics.every(m=>!m.label.endsWith("ур. 3")));
assert.deepEqual(ed.metrics.map(m=>m.after),["454,8","2 368,1"]);

const com=skills.find(g=>g.en==="Comet");
assert.deepEqual(com.metrics.map(m=>[m.label,m.before,m.after]),[["Базовое время сотворения","1 с","2,4 с"]]);
const rebased=supports.find(g=>g.en==="Crescendo II");
assert.equal(rebased.metrics.length,0,"increased attack speed is not directly comparable to more attack speed");
assert.match(rebased.notes[0].raw,/25% increased Attack Speed.*15% more Attack Speed/u);
const sc=supports.find(g=>g.en==="Supercritical");
assert.deepEqual(sc.metrics.map(m=>[m.before,m.after]),[["100%","75%"]]);
assert.match(sc.metrics[0].label,/бонуса критического урона/iu,"one modifier, not overall damage");
assert.ok(gemMetricsFor(model.points.get("bow-skill-changes:003")).every(m=>!/время атаки/u.test(m.label)),"added and total attack time are not directly comparable");
const incompatible={id:"test",raw:"Test: Now grants 20% increased Area of Effect (previously +1m to Radius)."};
assert.deepEqual(gemMetricsFor(incompatible),[],"different dimensions are not paired");
const inf=skills.find(g=>g.en==="Contagion");
assert.ok(inf.notes.some(row=>row.id==="occult-skill-changes:008"));
assert.ok(inf.notes.every((row,index,list)=>list.findIndex(x=>x.raw.replace(/^\(NEW\)\s*/i,"")===row.raw.replace(/^\(NEW\)\s*/i,""))===index),"addendum is not repeated as comparison");
const invalidatedArc={...model.points.get("elemental-skill-changes:003"),raw:"Arc: Current source no longer matches."};
assert.deepEqual(gemMetricsFor(invalidatedArc),[],"a curated pair never outlives its source text");
for(const group of [...skills,...supports])for(const metric of group.metrics){
  assert.ok(group.notes.includes(metric.from),"every pair links to a GGG point in the expanded note");
  assert.notEqual(metric.before,metric.after);
}
console.log("Gem comparison passed. Skill groups: "+skills.length+"; support groups: "+supports.length+"; verified comparison pairs: "+[...skills,...supports].flatMap(g=>g.metrics).length+".");
