import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
import {groupPatchNotes} from "../public/patch-sections.js";
import {december11Ammo} from "./fold-december-11-addendum.mjs";

const load = file => JSON.parse(fs.readFileSync(file,"utf8"));
const read = file => load("public/" + file + ".json");
const m = createPatchModel(read("patch-data"),read("patch-notes-editorial"),read("search-aliases"),read("patch-game-cards"),read("patch-card-overrides"));
const ammoParent = m.points.get("crossbow-skill-changes:003");
const nested = groupPatchNotes([ammoParent],m)[0].children;
assert.equal(nested.length,december11Ammo.length);
for (const [[en,title,first,last],{row}] of december11Ammo.map((gem,i)=>[gem,nested[i]])) {
  const card=m.termFor(en);
  assert.equal(card.title,title,en);
  assert.equal(m.termFor(title).id,card.id,en);
  assert.ok(m.tokens(row.name,row.id,true).some(t=>t.id===card.id),en + " heading");
  assert.ok(m.search(en).includes(row),en + " search");
  assert.ok(card.related.includes(row.id),en + " reference");
  assert.match(row.text,new RegExp(first+" на 1-м уровне камня, "+last+" на 20-м"));
  assert.deepEqual(row.delta,[],en + " levels are not a patch comparison");
  assert.ok(!card.game.properties?.some(prop=>prop.startsWith("Расход ресурсов:")),en);
  const variants = card.game.variants.filter(v=>v.properties?.some(prop=>prop.startsWith("Расход ресурсов:")));
  assert.equal(variants.length,1,en);
  assert.notEqual(variants[0].title,"Боеприпас",en);
  assert.ok(variants[0].newProperties.some(prop => prop.includes("–"+last+")")),en);
}
const prefixRows=m.rows.filter(({parent})=>["item-changes:181","item-changes:197","item-changes:213"].includes(parent));
assert.equal(prefixRows.length,35);
for (const row of prefixRows) {
  assert.match(row.name,/^[А-ЯЁа-яё]+$/u,row.id);
  const en=row.terms.find(term=>/^[A-Z]/.test(term??""));
  assert.ok(en,row.id);
  assert.ok(m.search(en).includes(row),en);
  assert.ok(m.search(row.name).includes(row),row.name);
}
assert.notEqual(m.termFor("Shockburst Shards").id,m.termFor("Galvanic Rounds").id);
assert.equal(m.termFor("Rupture").id,m.termFor("Compound Fracture").id);
assert.equal(m.termFor("Compound Fracture").game.kind,"Камень поддержки");
assert.ok(m.termFor("Original Sin").game.newMods.some(t=>t.includes("в вашем присутствии равно 0")));
assert.ok(m.termFor("Sunsplinter").game.newMods.some(t=>t.includes("+2 / +1 / +1")));
assert.equal(m.points.get("item-changes:104").kind,"removed");
assert.match(m.points.get("item-changes:081").text,/15–25.*перезарядки/u);
assert.match(m.points.get("item-changes:083").text,/20% больше длительности поджога/u);
assert.match(m.points.get("item-changes:084").text,/25–35.*перезарядки/u);
assert.ok(m.termFor("Trarthan Cannon").game.implicit.some(t=>t.includes("25–35")));
assert.ok(m.termFor("Bleak Crossbow").game.implicit.some(t=>t.includes("15–25")));
assert.ok(m.termFor("Double Limb Bow").game.implicit.some(t=>t.includes("20–25")));
for (const id of ["bug-fixes-character:009","bug-fixes-items:010","bug-fixes-user-interface:028"]) {
  const row=m.points.get(id);
  assert.equal(row.kind,"fix");
  assert.equal(row.exploitClosed,false);
}

// Independent check against the consolidated official text, excluding dated copies.
function paragraphs(file) {
  const body=load(file).data.content.content;
  const textOf=node=>node.type==="hardBreak"?" ":node.text??(node.content??[]).map(textOf).join(node.type==="listItem"?" ":"");
  const values=new Set();
  function visit(node) {
    if(node.type==="paragraph") values.add(textOf(node).replace(/\s+/gu," ").trim());
    for(const child of node.content??[]) visit(child);
  }
  for(const node of body) {
    if(node.type==="heading" && /^Updated Patch Notes/i.test(textOf(node))) break;
    visit(node);
  }
  return values;
}
const old=paragraphs(".git/patch-683-dec10.json");
const latest=paragraphs(process.argv[2]??".git/patch-683-dec11.json");
const local=read("patch-data.local");
const sourceRows=new Set(local.patch.map(row=>row.text));
const changes=[...latest].filter(t=>t&&!old.has(t));
for(const source of changes) {
  if(source==="Their mana costs are now as follows:") assert.ok(local.patch.find(x=>x.id===ammoParent.id).text.endsWith(source));
  else assert.ok(sourceRows.has(source),"Missing from local source: "+source);
}
console.log("GGG launch addendum: "+changes.length+" official source paragraphs; 15 firing costs and links, no conflicting base values.");
