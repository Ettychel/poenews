import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = name => JSON.parse(fs.readFileSync("public/" + name + ".json", "utf8"));
const checks = [
  ["smith-of-kitava:001", "Heat of the Forge", "buff", ["Fire Spell on Hit"]],
  ["smith-of-kitava:002", "Living Weapon", "buff", ["Manifest Weapon"]],
  ["titan:001", "Earthbreaker", "buff", ["Slam", "Surpassing Chance", "Aftershock"]],
  ["oracle:001", "Harmony Within", "buff", ["Efficiency"]],
  ["oracle:002", "Forced Outcome", "nerf", ["Inevitable Critical Hits"]],
  ["oracle:003", "First Sting", "change", ["The Unseen Path", "Poison"]],
  ["tactician:001", "Whoever Pays Best", "buff", ["Glory"]],
  ["witch-hunter:001", "Obsessive Rituals", "nerf", ["Sorcery Ward"]],
];
for (const data of ["patch-data", "patch-data.local"]) {
  const model = createPatchModel(...[data, "patch-notes-editorial", "search-aliases", "patch-game-cards", "patch-card-overrides"].map(read));
  const links = (text,row,heading=false) => model.tokens(text,row.id,heading).flatMap(token => {
    const card = model.termCards.get(token.id);
    return card?.game ? [card.en] : [];
  });
  const game = en => model.termFor(en).game;
  for (const [id,name,kind,terms] of checks) {
    const row = model.points.get(id);
    assert.equal(row.kind,kind,id);
    assert.ok(row.delta.length && !row.exploitClosed,id);
    assert.ok(links(row.name,row,true).includes(name),id);
    assert.ok(model.search(name).some(found => found.id===id),name);
    for (const term of terms) assert.ok(links(row.text,row).includes(term),term);
  }
  for (const [name,nested] of [["Heat of the Forge","Fire Spell on Hit"],["Living Weapon","Manifest Weapon"],["Obsessive Rituals","Sorcery Ward"],["Unleash Hell","Supporting Fire"]]) {
    assert.ok(game(name).statCardLinks.includes(nested));
  }
  const fire = game("Fire Spell on Hit").variants;
  assert.deepEqual(Object.values(fire[0].previousQuality),["0–15%"]);
  assert.deepEqual(Object.values(fire[1].previousMods),["10–200%"]);
  assert.match(game("Manifest Weapon").newMods[0],/50% больше/u);
  assert.match(Object.values(game("Earthbreaker").previousMods)[0],/25% обычного/u);
  assert.match(game("Harmony Within").newMods[0],/50% увеличения/u);
  assert.match(game("Inevitable Critical Hits").mods[0],/каждую повторную проверку/u);
  assert.deepEqual(Object.values(game("First Sting").previousMods),["30%", "80%"]);
  assert.equal(game("Whoever Pays Best").removedMods.length,1);
  assert.deepEqual(Object.values(game("Sorcery Ward").previousMods),["32 000"]);
  for (const [n,term] of [[2,"Sorcery Ward"],[6,"Unleash Hell"],[8,"Align Fate"]]) {
    const row = model.points.get("bug-fixes-ascendancy-classes:00"+n);
    assert.equal(row.kind,"fix");
    assert.ok(links(row.text,row).includes(term));
  }
}
console.log("Eight balance notes, five ascendancies, before/after cards and three associated fixes verified.");
