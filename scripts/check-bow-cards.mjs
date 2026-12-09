import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = filename => JSON.parse(fs.readFileSync(new URL("../public/" + filename, import.meta.url), "utf8"));
const patches = read("patch-notes-editorial.json");
const model = createPatchModel(read("patch-data.json"), patches, read("search-aliases.json"), read("patch-game-cards.json"), read("patch-card-overrides.json"));
const rows = model.rows.filter(row => row.anchor === "bow-skill-changes");
assert.equal(rows.length, 18);

const byId = new Map(rows.map(row => [row.id, model.tokens(row.name, row.id, true)
  .filter(token => token.id).map(token => model.termCards.get(token.id))]));
for (const [id, cards] of byId) {
  assert.equal(cards.length, id.endsWith(":009") ? 2 : 1, id);
  for (const card of cards) {
    assert.equal(card.game.version, "1.0-delta", card.title);
    assert.ok(card.related.includes(id), card.title + " does not point back to " + id);
  }
}
assert.equal(new Set([...byId.values()].flat().map(card => card.id)).size, 17);
const active = label => model.termFor(label).game;
assert.equal(active("Lightning Arrow").previousProperties["Скорость атаки: 100% от базовой"], "90%");
assert.ok(!active("Lightning Arrow").properties.some(line => line.includes("Скорость атаки: 90%")));
const venom = active("Poisonburst Arrow").variants.find(variant => variant.title === "Вспышка яда");
assert.ok(venom.mods.includes("Длительность отравления: 4 сек."));
assert.equal(venom.previousMods["Длительность отравления: 4 сек."], "3 сек.");
assert.equal(active("Gas Arrow").variants[1].previousProperties["Урон от атаки на уровнях 7–20: (273–779)% от базового"], "(115–218)%");
assert.equal(active("Toxic Growth").variants[0].newQuality.length, 1);
assert.ok(active("Snipe").variants[2].removedMods.some(line => line.text.includes("уникального врага")));
assert.equal(active("Ice Shot").variants.at(-1).title, "Осколки");
console.log("18 bow notes and all 17 relevant cards verified.");
