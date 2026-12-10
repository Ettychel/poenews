import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../public/" + file + ".json", import.meta.url)));
const model = createPatchModel(read("patch-data"), read("patch-notes-editorial"), read("search-aliases"),
  read("patch-game-cards"), read("patch-card-overrides"));
const section = "spirit-skill-changes";
const id = n => section + ":" + String(n).padStart(3, "0");
const rows = model.rows.filter(row => row.anchor === section);
const order = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,19,17,18];
assert.deepEqual(rows.map(row => row.id), order.map(id));
assert.equal(model.sections.find(s => s.id === section).count, 19);
assert.equal(read("index").sectionAnchors.s10.find(s => s.id === section).count, 19);

const expected = {
  buff:[2,4,10,17,19], nerf:[5,7,13,18], qol:[], fix:[6,9], rework:[3,11,15], change:[1,8,12,14,16],
};
for (const [kind, numbers] of Object.entries(expected)) {
  assert.deepEqual(rows.filter(row => row.kind === kind).map(row => row.id), order.filter(n => numbers.includes(n)).map(id));
  assert.deepEqual(new Set(model.search("",kind).filter(row => row.anchor === section).map(row => row.id)), new Set(numbers.map(id)));
}
assert.ok(!rows.some(row => row.exploitClosed));
const links = (row, heading = false) => model.tokens(heading ? row.name : row.text, row.id, heading)
  .filter(t => t.id).map(t => model.termCards.get(t.id));
const row = n => model.points.get(id(n));
const game = en => model.termFor(en).game;
const bannerNames = ["War Banner","Defiance Banner","Dread Banner"];
for (const n of order) {
  const point = row(n);
  const cards = n === 1 ? links(point).filter(c => bannerNames.includes(c.en)) : links(point,true);
  assert.equal(cards.length, n === 1 ? 3 : 1, point.id);
  for (const card of cards) {
    const current = card.game.current ?? card.game;
    assert.ok(current.icon && current.description && current.version === "1.0-delta", card.title);
    assert.ok(!current.changedDescription, card.title);
    assert.ok(card.related.includes(point.id), card.title);
    assert.ok(model.search(card.en).some(result => result.id === point.id), card.title);
    if (n !== 13) assert.ok(current.url.startsWith("https://poe2db.tw/ru/"), card.title);
  }
  if (n !== 13) assert.ok(!/[a-z]/i.test((point.name+point.text).replaceAll("GGG", "")), point.id);
}
assert.equal(links(row(13))[0], model.termFor("Projected Mirage"));
assert.equal(model.termFor("Призрачный лучник"), model.termFor("Projected Mirage"));
const mirage = game("Mirage Archer").current;
assert.ok(!mirage.mods.some(mod => mod.includes("удержания")));
const gemlingQuality = mirage.variants.find(v => v.title === "Легионер каменитов: Передовое волшебство");
assert.deepEqual(gemlingQuality.previousMods,{["При 20% качества: 20% увеличение эффективности удержания ресурсов"]:"40% увеличение эффективности удержания ресурсов"});
assert.ok(mirage.variants.find(v => v.title === "Призрак").quality.some(mod => mod.includes("длительности иллюзии")));
assert.ok(links(row(13)).some(c => c.en === "Advanced Thaumaturgy"));
assert.ok(row(13).delta[1][0].includes("Передового волшебства"));
assert.equal(game("Mirage Archer").previous.name,"Призрачный лучник");
assert.ok(!/стихиями/i.test(links(row(10)).map(c => c.title).join(" ")));
assert.equal(links(row(18))[0].en, "Wind Dancer");
assert.ok(game("Wind Dancer").variants.find(v => v.title === "Ураганная мощь").newMods[0].includes("не считается уроном"));
assert.ok(game("Cast on Critical").variants[0].newMods.some(mod => mod.includes("Скрытый множитель")));
assert.ok(game("Herald of Blood").variants.find(v => v.title === "Взрыв").removedMods.some(({text}) => text.includes("усугубить")));
assert.ok(game("Herald of Plague").newMods.some(mod => mod.includes("одному врагу")));
assert.ok(game("Plague Bearer").variants.find(v => v.title === "Высвобождение").properties.includes("Расход ресурсов при срабатывании: отсутствует"));
assert.ok(links(row(14)).some(c => c.en === "Necrotic Poison"));
assert.ok(game("Ravenous Swarm").patchRows.includes("occult-skill-changes:013"));
assert.ok(game("Ravenous Swarm").mods.some(mod => mod.includes("(3–5)")));
assert.ok(game("Ravenous Swarm").mods.some(mod => mod.includes("на 40% быстрее")));
console.log("Spirit skills: 19 rows, stable links, 21 updated skill cards and exact category filters verified.");
