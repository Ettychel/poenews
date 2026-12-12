import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = name => JSON.parse(fs.readFileSync("public/" + name + ".json", "utf8"));
const heading = "Передовое волшебство";
const parentId = "gemling-legionnaire:001";
const reports = [];
for (const source of ["patch-data", "patch-data.local"]) {
  const model = createPatchModel(...[source, "patch-notes-editorial", "search-aliases",
    source.endsWith(".local") ? "patch-game-cards.local" : "patch-game-cards",
    "patch-card-overrides",
  ].map(read));
  const links = (text, row, headingOnly = false) => model.tokens(text, row.id, headingOnly)
    .map(token => model.termCards.get(token.id)).filter(card => card?.game);
  const parent = model.points.get(parentId);
  const passive = model.termFor("Advanced Thaumaturgy");
  assert.equal(parent.name, heading);
  assert.equal(links(parent.name, parent, true)[0], passive);
  assert.equal(model.termFor(heading), passive);
  assert.match(parent.text, /20% качества камня/);
  const rows = model.children.get(parentId);
  assert.equal(rows.length, 78);
  const kinds = {};
  for (const row of rows) {
    const card = model.termFor(row.primaryEntity.en);
    const game = card.game.current ?? card.game;
    assert.ok(card.game && links(row.name, row, true).includes(card), row.id);
    assert.ok(model.search(card.en).some(hit => hit.id === row.id), row.id);
    assert.ok(row.delta.some(([, before, after]) => before && after && before !== after), row.id);
    assert.ok(game.statCardLinks.includes("Advanced Thaumaturgy"), row.id);
    assert.ok(card.related.includes(row.id), row.id);
    const bonuses = game.qualityBonuses.filter(bonus => bonus.title === heading);
    assert.equal(bonuses.length, 1, row.id);
    const [effect] = bonuses[0].effects;
    assert.match(effect, /^При 20% качества: /, row.id);
    assert.ok(bonuses[0].previousEffects[effect], row.id);
    assert.ok(!game.quality?.includes(effect), row.id);
    assert.ok(!game.variants?.some(variant => variant.quality?.includes(effect) || variant.title.includes(heading)), row.id);
    assert.ok(!row.exploitClosed, row.id);
    assert.ok(["buff", "nerf", "rework", "change"].includes(row.kind), row.id);
    kinds[row.kind] = (kinds[row.kind] ?? 0) + 1;
  }
  assert.ok(links(model.points.get("gemling-legionnaire:068").text,{id:"gemling-legionnaire:068"}).some(card => card.en === "Aftershock"));
  const arc = model.termFor("Arc").game;
  assert.ok(arc.quality.some(line => line.includes("удара(-ов) по цепи")));
  assert.match(arc.qualityBonuses[0].effects[0], /2% больше урона от попаданий/);
  const snap = model.termFor("Snap").game;
  assert.match(snap.qualityBonuses[0].effects[0], /20% больше области действия/);
  assert.equal(model.termFor("Projected Mirage"), model.termFor("Mirage Archer"));
  const flaskFix = model.points.get("bug-fixes-ascendancy-classes:007");
  assert.equal(flaskFix.kind, "fix");
  assert.ok(links(flaskFix.text, flaskFix).some(card => card.en === "Alchemist's Boon"));
  assert.ok(links(flaskFix.text, flaskFix).includes(passive));
  reports.push(kinds);
}
assert.deepEqual(reports[0], reports[1]);
console.log("Gemling: 78 separate quality comparisons and linked skill cards:", reports[0]);
