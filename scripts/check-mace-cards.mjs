import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../public/" + file + ".json", import.meta.url)));
const model = createPatchModel(read("patch-data"), read("patch-notes-editorial"), read("search-aliases"),
  read("patch-game-cards"), read("patch-card-overrides"));
const rows = model.rows.filter(row => row.anchor === "mace-skill-changes");
assert.equal(rows.length, 19);
const expectedKinds = {"buff":[1,4,5,7,12,13,14,15,16,17,18],"nerf":[9],"rework":[10],"change":[2,3,6,8,11,19]};
for (const [kind, numbers] of Object.entries(expectedKinds)) {
  assert.deepEqual(rows.flatMap((note, i) => note.kind === kind ? [i + 1] : []), numbers);
  assert.deepEqual(model.search("",kind).filter(note=>note.anchor==="mace-skill-changes").map(note=>note.id),
    rows.filter(note=>note.kind===kind).map(note=>note.id));
}
assert.deepEqual(rows.filter(note => /[a-z]/i.test(note.name + note.text)).map(note => note.id), ["mace-skill-changes:007"]);
const wave = model.termFor("Sunder").game.variants.find(part => part.title === "Волна");
assert.ok(Object.entries(wave.previousMods).some(([now,old]) => now.includes("25%") && old === "20%"));
assert.ok(Object.entries(wave.previousMods).some(([now,old]) => now.includes("наследует её") && old.includes("6 сек.")));

const row = n => rows[n - 1];
function tokens(n, text, heading = false) {
  return model.tokens(text, row(n).id, heading).filter(token => token.id)
    .map(token => [token.text, model.termCards.get(token.id)]);
}
function game(en) { return model.termFor(en).game; }
function variant(card, title) { return card.variants.find(part => part.title === title); }

for (const n of [1, 2]) assert.deepEqual(tokens(n, row(n).name, true), []);
const names = ["Разрушитель брони", "Тотем-воин предков", "Дробление костей", "Землетрясение", "Разлом земли",
  "Молот кузни", "Молот богов", "Клич преисподней", "Наскок", "Магмовый взрыв", "Совершенный удар",
  "Стена щитов", "Сотрясающий тотем", "Натиск", "Раскол", "Сверхмощный удар", "Вулканический разлом"];
for (const [i, name] of names.entries()) {
  const n = i + 3;
  const cards = tokens(n, row(n).name, true);
  assert.equal(cards.length, 1, row(n).id);
  const [[,card]] = cards;
  assert.equal(card.title, name);
  assert.equal(card.game.version, "1.0-delta");
  assert.ok(card.game.description && card.game.icon && card.game.url, name);
  assert.ok(card.related.includes(row(n).id), name);
}
for (const [n, text, name] of [[5, "заряд выносливости", "Заряд выносливости"],
  [6, "Вздыбленную землю", "Вздыбленная земля"], [7, "Earthen Pillars", "Разлом земли"],
  [7, "Вулканического разлома", "Вулканический разлом"], [10, "Сожжение", "Клич преисподней"], [12, "поджог", "Поджог"], [12, "разрушает броню", "Разрушение брони"]]) {
  assert.equal(tokens(n, row(n).text).find(([s]) => s === text)?.[1].title, name);
}
assert.equal(model.termFor("Earthen Pillars"), undefined);

for (const [en, old, time] of [["Armour Breaker",80,"0,15"],["Boneshatter",60,"0,45"],["Earthquake",75,"0,2"],
  ["Earthshatter",80,"0,1"],["Forge Hammer",70,"0,3"],["Molten Blast",75,"0,2"],["Sunder",40,"0,7"],["Volcanic Fissure",80,"0,15"]]) {
  const g = game(en), atk = "Скорость атаки: 100% от базовой";
  assert.equal(g.previousProperties[atk], old + "% от базовой", en);
  assert.equal(g.properties[g.properties.indexOf(atk) + 1], "Добавленное время атаки: " + time + " сек.", en);
}
const breaker = game("Armour Breaker");
assert.equal(breaker.previousMods["На 30% больше скорости атаки с парным оружием в руках"], "40%");
assert.equal(breaker.removedMods.length, 1);
assert.ok(breaker.newQuality[0].includes("больше брони"));
const bones = game("Boneshatter");
assert.match(bones.newMods[0], /заряд выносливости, редких — 2, уникальных — 3/u);
assert.ok(variant(bones, "Первый удар").removedQuality[0].text.includes("скорости атаки"));
const quake = game("Earthquake");
assert.ok(!quake.changedDescription);
assert.deepEqual(quake.newMods, ["Вздыбленную землю можно создать поверх существующего участка"]);
for (const v of quake.variants) assert.ok(v.removedMods.some(({text}) => text.includes("100% увеличение")));
assert.ok(variant(quake, "Воздействие").newMods.some(s => s.includes("Время детонации")));
const earthshatter = game("Earthshatter");
assert.ok(!earthshatter.changedDescription);
assert.match(earthshatter.description, /Боевой клич/u);
assert.deepEqual(earthshatter.newMods, ["При атаке герой делает шаг вперёд"]);
const pillars = variant(earthshatter, "Мощный удар");
assert.equal(pillars.previousMods["Название столбов: Earthen Pillars"], "Шипы");
assert.equal(pillars.previousMods["Длительность столбов: 8 сек."], "6 сек.");
assert.equal(pillars.previousMods["Лимит столбов: (6–9) на 7–20-м уровнях камня"], "6 на всех уровнях");
assert.ok(game("Hammer of the Gods").mods.includes("Длительность Молотопада: 2,5 сек."));
assert.match(game("Hammer of the Gods").newMods[0], /Длительность Молотопада нельзя изменить/u);
assert.equal(row(9).text, "Длительность Молотопада теперь нельзя изменить.");
assert.deepEqual(tokens(9, row(9).text), []);
const combust = variant(game("Infernal Cry"), "Сожжение");
assert.ok(combust.newProperties[0].includes("(61–181)% от базового урона оружия"));
assert.ok(combust.removedMods[0].text.includes("(6—112)"));
assert.match(game("Leap Slam").newProperties[1], /Минимальное время применения: 0,65/u);
assert.ok(game("Leap Slam").removedMods.some(({text}) => text.includes("итоговому времени атаки")));
assert.match(game("Molten Blast").newMods[0], /50% своего урона/u);
assert.equal(game("Shield Wall").previousProperties["Базовое время атаки: 1 сек."], "1,25 сек.");
assert.ok(game("Shockwave Totem").properties.includes("Расход маны: (6–31) маны (расчётно)"));
assert.equal(game("Shockwave Totem").previousProperties["Расход маны: (6–31) маны (расчётно)"], "(20–103) маны");
assert.match(game("Stampede").newMods[0], /на 70% короче и больше не зависит от скорости атаки/u);
assert.ok(!game("Stampede").changedDescription);
assert.match(game("Stampede").description, /После начала разбега/u);
assert.ok(!game("Stampede").description.includes("70%"));
for (const name of ["Perfect Strike","Supercharged Slam"]) {
  const skill = game(name);
  assert.ok(!skill.changedDescription);
  assert.deepEqual(skill.newMods, ["Можно заряжать в движении"]);
  assert.ok(!skill.description.includes("на ходу"));
}
assert.match(game("Ancestral Warrior Totem").description, /поглощает 3 заряда выносливости/u);
assert.ok(game("Ancestral Warrior Totem").properties.includes("Расход маны на установку тотема: отсутствует"));
console.log("Mace: 19 notes, 17 skill cards, scoped inline links and deltas verified.");
