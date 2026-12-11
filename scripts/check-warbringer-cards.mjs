import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
import {groupPatchNotes} from "../public/patch-sections.js";

const read = name => JSON.parse(fs.readFileSync("public/" + name + ".json", "utf8"));
const names = [
  "Turtle Charm", "Wooden Wall", "Answered Call", "Ancestral Jadecaster",
  "Ancestral Jade Hulk", "Ancestral Warhorn", "Ancestral Spirit Turtle", "Block Chance",
];
for (const data of ["patch-data", "patch-data.local"]) {
  const model = createPatchModel(...[data, "patch-notes-editorial", "search-aliases", "patch-game-cards", "patch-card-overrides"].map(read));
  const rows = model.rows.filter(row => row.anchor === "warbringer");
  const targets = (value, row, heading = false) => model.tokens(value, row.id, heading)
    .flatMap(token => token.id ? [model.termCards.get(token.id)] : []);
  assert.equal(rows.length, names.length);
  const groups = groupPatchNotes(rows, model);
  assert.equal(groups.length, 4);
  assert.equal(groups[2].row.id, "warbringer:003");
  assert.equal(groups[2].row.inlineDetails, false);
  assert.deepEqual(groups[2].children.map(child => child.row.id), rows.slice(3, 7).map(row => row.id));
  const [filtered] = groupPatchNotes([rows[5]], model);
  assert.equal(filtered.row.id, "warbringer:003");
  assert.deepEqual(filtered.children.map(child => child.row.id), ["warbringer:006"]);
  const primary = rows.map((row, i) => {
    assert.equal(row.kind, "buff");
    assert.ok(!row.exploitClosed);
    assert.ok(model.search(names[i]).some(item => item.id === row.id), names[i]);
    const card = targets(row.name, row, true).find(card => card.en === names[i]);
    assert.ok(card?.game?.mods.length, row.id);
    return card;
  });
  assert.equal(Object.values(primary[0].game.previousMods)[0], "20%");
  assert.equal(Object.values(primary[1].game.previousMods)[0], "20%");
  assert.equal(Object.values(primary[7].game.previousMods)[0], "6%");
  const spirits = model.termFor("Ancestral Spirits");
  assert.deepEqual(spirits.game.variants.map(item => item.title), primary.slice(3,7).map(card => card.title));
  for (const [i, variant] of spirits.game.variants.entries()) {
    assert.deepEqual(variant.newMods, variant.mods);
    assert.deepEqual(variant.mods, primary[i+3].game.mods);
  }
  assert.ok(primary[2].game.statCardLinks.includes(spirits.en));
  assert.deepEqual(targets(rows[5].text, rows[5]).map(card => card.en), ["Splash Damage", "Strike"]);
  const fix = model.points.get("bug-fixes-ascendancy-classes:009");
  assert.ok(targets(fix.text, fix).includes(primary[6]));
}
console.log("Eight Warbringer notes, English search aliases, four spirit deltas and scoped cards verified.");
