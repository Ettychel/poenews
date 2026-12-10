import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = filename => JSON.parse(fs.readFileSync(new URL("../public/" + filename, import.meta.url), "utf8"));
const patches = read("patch-notes-editorial.json");
const model = createPatchModel(read("patch-data.json"), patches, read("search-aliases.json"), read("patch-game-cards.json"), read("patch-card-overrides.json"));
const rows = model.rows.filter(row => row.anchor === "bow-skill-changes");
assert.equal(rows.length, 18);
const sectionKinds = kind => rows.filter(row => row.kind === kind).map(row => Number(row.id.split(":").at(-1)));
assert.deepEqual(sectionKinds("buff"), [1, 2, 4, 7, 8, 10, 12, 13, 14, 15, 16, 18]);
assert.deepEqual(sectionKinds("nerf"), [5, 6]);
assert.deepEqual(sectionKinds("change"), [3, 9, 11, 17]);
for (const kind of ["buff", "nerf"]) {
  const visible = model.search("", kind).filter(row => row.anchor === "bow-skill-changes");
  assert.deepEqual(visible.map(row => row.id), rows.filter(row => row.kind === kind).map(row => row.id));
}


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
const escape = model.points.get("bow-skill-changes:003");
assert.equal(escape.name, "Выстрел с отскоком");
assert.match(escape.text, /Куски льда наносят 60–245% урона вместо 60–187%/);
assert.ok(rows.every(row => !/[A-Za-z]/u.test(row.name + row.text)), "Unlocalized name in the bow section");
const iceFragments = model.tokens(escape.text, escape.id).find(token => token.text === "Куски льда");
const escapeCard = model.termCards.get(iceFragments?.id);
assert.equal(escapeCard?.title, "Выстрел с отскоком");
const fragments = escapeCard.game.variants.find(variant => variant.title === "Куски льда");
assert.equal(fragments.previousProperties["Урон от атаки: (60–245)% от базового"], "(60–187)%");
const stormcaller = model.points.get("bow-skill-changes:014");
const bolt = model.tokens(stormcaller.text, stormcaller.id).find(token => token.text === "Болт");
const stormcallerCard = model.termCards.get(bolt?.id);
assert.equal(stormcallerCard?.title, "Стрела призыва бури");
assert.ok(stormcallerCard.game.variants.some(variant => variant.title === "Болт"));
assert.equal(model.termFor("Разряд").type, "Камень поддержки");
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
