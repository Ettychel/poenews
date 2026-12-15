import fs from "node:fs";
import assert from "node:assert/strict";
import {createPatchModel} from "../public/patch-model.js";

const read = name => JSON.parse(fs.readFileSync("public/" + name + ".json", "utf8"));
for (const file of ["patch-data", "patch-data.local"]) {
  const model = createPatchModel(...[file, "patch-notes-editorial", "search-aliases", "patch-game-cards", "patch-card-overrides"].map(read));
  const section = model.rows.filter(row => row.anchor === "player-changes");
  assert.equal(section.length, 55);
  assert.ok(section.every(row => row.lang === "ru" && !row.exploitClosed));
  const row = n => model.points.get("player-changes:" + n);
  const links = r => [...model.tokens(r.name,r.id,true), ...model.tokens(r.text,r.id)]
    .flatMap(token => token.id && model.termCards.get(token.id).game ? [model.termCards.get(token.id).en] : []);
  for (const [n, names] of Object.entries({
    "004": ["Opening Blow", "Marohi Erqi", "Decimating Strike", "Heavy Stun"],
    "006": ["Necrotic Poison"], "007": ["Necrotic Poison", "Gaseous Poison"], "011": ["Wildfire"],
    "015": ["Runic Ward"], "016": ["Charms"], "022": ["Festering Wounds"],
    "023": ["Dreadfist"], "024": ["Freeze", "Pinned"], "025": ["Flasks"],
    "029": ["Archon of Undeath"], "030": ["Combo"], "033": ["Rite of Passage"],
    "045": ["Tempest Bell"], "048": ["Hazard"], "055": ["Seven Pillars"],
  })) {
    for (const name of names) assert.ok(links(row(n)).includes(name), n + ": " + name);
  }
  for (const n of ["044","045","053","054"]) assert.equal(row(n).kind,"qol");
  for (const n of ["015","029","039","042","047","049","051"]) assert.equal(row(n).kind,"nerf");
  for (const n of ["028","052"]) assert.equal(row(n).kind,"buff");
  for (const [term,n] of [["Marohi Erqi","004"],["Decimating Strike","004"],["Opening Blows","004"],["Necrotic Poison","006"],["Dreadfist","023"],["Rite of the Passage","033"],["Hazards","048"],["Alima's Disgrace","055"]]) {
    assert.ok(model.search(term).some(result => result.id === row(n).id), term);
  }
  assert.equal(row("007").kind,"rework");
  for (const [label, heading] of [["Газовые облака", true], ["Газовое облако", false]]) {
    const [token] = model.tokens(label,row("007").id,heading);
    assert.equal(model.termCards.get(token.id)?.en,"Gaseous Poison");
  }
  assert.ok(model.tokens("Газовое облако","pathfinder:017").every(token => !token.id));
  assert.match(model.termFor("Gaseous Poison").game.url,/\/us\/Gaseous_Poison$/);
  assert.match(model.termFor("Necrotic Poison").game.url,/\/us\/Necrotic_Poison$/);
  assert.deepEqual(model.termFor("Necrotic Poison").game.descriptionCardLinks,["Gaseous Poison"]);
  assert.equal(model.termFor("Marohi Erqi").title,"Марохи Эрки");
  assert.equal(model.termFor("Decimating Strike").title,"Истребляющий удар");
  assert.match(model.termFor("Marohi Erqi").game.previousMods["Открывающие удары накладывают сильное оглушение на врагов"],/полным здоровьем/);
  assert.equal(model.termFor("Dreadfist").game.removedMods.length,1);
  assert.ok(row("004").delta.length && row("007").delta.length && row("029").delta.length);
  const primate = model.termFor(row("036").name).game;
  assert.deepEqual(primate.newMods, [
    "30% увеличение урона приспешников",
    "+23% к сопротивлению хаосу",
    "+3% к максимальному сопротивлению хаосу",
  ]);
  assert.equal(primate.removedMods.length,3);
  assert.ok(!primate.descriptionChanged);
  for (let i=34;i<=42;i++) {
    const spirit = row(String(i).padStart(3,"0"));
    assert.equal(model.termFor(spirit.name).game.version,"1.0-delta");
    assert.ok(model.termFor(spirit.name).game.mods.length >= 3);
    if (i !== 40) assert.ok(spirit.delta.length);
  }
}
console.log("55 player and combat notes, English search aliases, contextual tooltips, balance tags and nine spirit cards verified.");
