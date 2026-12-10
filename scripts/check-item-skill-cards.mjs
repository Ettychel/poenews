import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel, kindLabels} from "../public/patch-model.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../public/" + file + ".json", import.meta.url)));
const model = createPatchModel(read("patch-data"), read("patch-notes-editorial"), read("search-aliases"),
  read("patch-game-cards"), read("patch-card-overrides"));
const section = "item-skill-changes";
const rows = model.rows.filter(row => row.anchor === section);
const kinds = ["buff","buff","buff","qol"];
assert.deepEqual(rows.map(row => row.kind), kinds);
assert.deepEqual(kinds.map(kind => kindLabels[kind]), ["Усиление","Усиление","Усиление","QoL"]);
const en = ["Galvanic Field","Parry","Parry","Sigil of Power"];
const tokens = (row, heading = true) => model.tokens(heading ? row.name : row.text, row.id, heading)
  .filter(t => t.id).map(t => model.termCards.get(t.id));
for (const [i,row] of rows.entries()) {
  const [card] = tokens(row);
  assert.equal(card.en,en[i]);
  assert.ok(card.game.url.startsWith("https://poe2db.tw/ru/"));
  assert.ok(card.game.icon && card.game.version === "1.0-delta");
  assert.ok(!card.game.changedDescription && /\p{Script=Cyrillic}/u.test(card.title));
  assert.ok(card.related.includes(row.id) && row.delta.length && !row.exploitClosed);
  assert.ok(model.search(en[i]).some(r => r.id === row.id));
  assert.ok(model.search("",kinds[i]).some(r => r.id === row.id));
}
assert.deepEqual(tokens(rows[1]),tokens(rows[2]));
const field = model.termFor("Galvanic Field").game;
assert.equal(field.variants.find(v => v.title === "Сфера").previousMods["Длительность сферы: 8 сек."],"6 сек.");
assert.ok(field.implicit.includes("Источник умения: Электризующий жезл"));
assert.ok(field.statCardLinks.includes("Galvanic Wand"));
const parry = model.termFor("Parry").game;
assert.equal(parry.previousProperties["Урон от атаки: (65–171)% от базовой на уровнях 1–20"],"65% на всех уровнях");
assert.match(parry.previousMods["Добавляет физический урон в зависимости от брони и уклонения экипированного щита"],/за каждые 5 уклонения/);
assert.match(parry.sourceNote,/коэффициенты.*не указаны/);
assert.ok(parry.statCardLinks.includes("Parried"));
assert.notEqual(model.termFor("Parried"),model.termFor("Parry"));
const sigil = model.termFor("Sigil of Power").game;
assert.ok(sigil.mods.includes("Максимум стадий: 4"));
assert.equal(sigil.previousMods["Базовый лимит одновременно действующих печатей: 1"],"Лимит был, но не отображался в описании");
const fix = model.points.get("bug-fixes-skill-gems:025");
assert.equal(fix.kind,"fix");
assert.ok(!fix.exploitClosed && sigil.patchRows.includes(fix.id));
assert.ok(sigil.statCardLinks.includes("Chiming Staff"));
assert.equal(tokens(fix)[0].en,"Sigil of Power");
console.log("Item skills: four GGG rows, three integrated cards, glossary, deltas and filters verified.");
