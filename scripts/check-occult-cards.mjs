import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../public/" + file + ".json", import.meta.url)));
const model = createPatchModel(read("patch-data"), read("patch-notes-editorial"), read("search-aliases"),
  read("patch-game-cards"), read("patch-card-overrides"));
for (const query of ["Profane Ritual", "Нечестивый ритуал"]) {
  assert.ok(model.search(query).some(row => row.id === "occult-skill-changes:012"), query);
}
const rows = model.rows.filter(row => row.anchor === "occult-skill-changes");
assert.equal(rows.length, 18);
const expectedKinds = {buff:[5,6,9,10,12,13,14,15,17,18], change:[1,2,7,8,11,16], new:[3,4], fix:[]};
for (const [kind, numbers] of Object.entries(expectedKinds)) {
  assert.deepEqual(rows.flatMap((note, i) => note.kind === kind ? [i + 1] : []), numbers);
  assert.deepEqual(model.search("",kind).filter(note=>note.anchor==="occult-skill-changes").map(note=>note.id),
    rows.filter(note=>note.kind===kind).map(note=>note.id));
}
assert.deepEqual(rows.filter(note => /[a-z]/i.test(note.name + note.text)).map(note => note.id),
  []);
for (const n of [2,7,9,10,11,13,15,16,17,18]) assert.ok(rows[n-1].delta.length, rows[n-1].id);
const row = n => rows[n - 1];
function tokens(n, text, heading = false) {
  return model.tokens(text, row(n).id, heading).filter(token => token.id)
    .map(token => [token.text, model.termCards.get(token.id)]);
}
function game(en) { return model.termFor(en).game; }
function variant(card, name) { return card.variants.find(part => part.title === name); }

assert.deepEqual(tokens(1, row(1).name, true), []);
const names = ["Похищение сущности","Извлечение души","Разрыв души","Поимка призрака","Подношение костей",
  "Подношение костей","Инфекция","Слабость","Тёмное чучело","Взрыв порчи","Нечестивый ритуал","Прожорливый рой",
  "Скелет-поджигатель","Скелет-громила","Скелет-маг льда","Скелет-снайпер","Беззащитность"];
const checked = new Set();
for (const [i, name] of names.entries()) {
  const n = i + 2;
  const cards = tokens(n, row(n).name, true);
  assert.equal(cards.length, 1, row(n).id);
  const [[,card]] = cards;
  assert.equal(card.title, name);
  assert.equal(card.game.version, [3,4].includes(n) ? "catalog" : "1.0-delta");
  assert.ok(card.game.description && card.related.includes(row(n).id), name);
  if (n !== 4) assert.ok(card.game.icon && card.game.url, name);
  if (![3,4].includes(n)) {
    assert.ok(!card.game.changedDescription, name);
    for (const part of card.game.variants ?? []) assert.ok(!part.changedDescription, part.title);
  }
  checked.add(card.id);
}
assert.equal(checked.size, 16);
const aliases = [[1,"Похищения сущности","Похищение сущности"],[1,"Извлечение души","Извлечение души"],
  [1,"Разлагающая порча","Разлагающая порча"],[3,"Разложение","Разложение"],[4,"Раздирающий посох","Раздирающий посох"],
  [8,"Разложения","Разложение"],[12,"Разложения","Разложение"],[14,"Взрывная погибель","Скелет-поджигатель"],
  [14,"детонаторами","Детонатор"],[15,"Сокрушающий рёв","Скелет-громила"],[16,"Ледяная броня","Скелет-маг льда"],
  [17,"Газовая стрела","Скелет-снайпер"]];
for (const [n, text, title] of aliases) assert.equal(tokens(n, row(n).text).find(([s]) => s === text)?.[1].title, title);
assert.equal(model.termFor("Gas Arrow").title, "Газовая стрела");
assert.equal(game("Soul Rend").kind, "Чары");
assert.match(game("Soul Rend").url,/\/ru\/Soulrend$/u); assert.ok(game("Soul Rend").variants.some(v=>v.title==="Постепенный урон"));
assert.equal(game("Rending Staff").name, "Раздирающий посох");
assert.ok(game("Soul Extraction").description.includes("увеличенный урон"));
assert.equal(row(6).kind, "buff");
assert.equal(row(7).kind, "change");

const drain = variant(game("Essence Drain"), "Постепенный урон");
assert.equal(drain.previousMods["Урон хаосом в секунду на 30-м уровне камня: 2 368,1"], "1 955,8");
assert.ok(drain.newMods.includes("Накладывает Разложение"));
const bone = game("Bone Offering");
assert.ok(bone.newMods.includes("Взрыв щита накладывает 3 прокола"));
assert.ok(bone.newMods.includes("Снижение получаемого урона сохраняется 3 секунды после потери щита"));
assert.ok(bone.newQuality.some(s=>s.includes("+2 с")&&s.includes("при 20% качества")));
assert.ok(bone.removedQuality.some(({text})=>text.includes("(0—30)% меньше")));
assert.ok(Object.values(bone.previousMods).some(s => s.includes("25%")));
const contagion = game("Contagion");
assert.ok(contagion.newMods.some(s => s.includes("(1–47) ед. Разложения")));
assert.ok(contagion.newMods.some(s => s.includes("только одному врагу")));
assert.ok(!contagion.changedDescription);
assert.ok(contagion.description.includes("кроме отравлений"));
assert.equal(game("Enfeeble").previousMods["Длительность проклятия: (8–9) сек."], "(6,2–7,4) сек.");
assert.equal(game("Dark Effigy").previousProperties["Расход маны: (12–40) маны (расчётно)"], "(40–133) маны");
assert.ok(!game("Hexblast").description.includes("половину"));
assert.ok(!game("Hexblast").changedDescription);
assert.ok(game("Hexblast").newMods[0].includes("65% меньше урона"));
assert.ok(game("Hexblast").newQuality.some(s=>s.includes("50% больше урона")&&s.includes("больше половины")));
assert.ok(game("Hexblast").removedQuality.some(({text})=>text.includes("10% больше урона")));
assert.ok(game("Profane Ritual").newMods[0].includes("(39–326,1) ед. Разложения"));
assert.ok(game("Ravenous Swarm").removedMods[0].text.includes("Длительность роя"));
assert.ok(game("Ravenous Swarm").newMods.some(s=>s.includes("(3–127) брони")));
assert.ok(game("Ravenous Swarm").mods.some(s=>s.includes("(3–5)")));
assert.ok(variant(game("Skeletal Arsonist"), "Взрывная погибель").newMods[0].includes("детонаторами"));
const roar = variant(game("Skeletal Brute"), "Сокрушающий рёв");
assert.equal(roar.previousProperties["Перезарядка: 3 сек."], "8 сек.");
assert.equal(roar.previousMods["Урон холодом на 20-м уровне камня: 326–489"], "188–282");
assert.ok(variant(game("Skeletal Brute"), "Первый удар").properties.includes("Перезарядка: 4.00 сек."));
const ice = variant(game("Skeletal Frost Mage"), "Ледяная броня");
assert.equal(ice.previousProperties["Перезарядка: 6 сек."], "12 сек.");
assert.equal(ice.previousMods["Длительность Ледяной брони: 4 сек."], "6 сек.");
assert.ok(variant(game("Skeletal Frost Mage"), "Ледяная бомба").properties.includes("Перезарядка: 8.00 сек."));
const sniper = variant(game("Skeletal Snipers"), "Воздействие");
assert.equal(sniper.previousProperties["Перезарядка: 4 сек."], "6 сек.");
assert.ok(sniper.properties.includes("Скорость снарядов: 7,5 м/с"));
assert.ok(!sniper.previousProperties["Скорость снарядов: 7,5 м/с"]);
assert.equal(game("Vulnerability").previousMods["Длительность проклятия: (8,4–9) сек."], "(6,4–7,4) сек.");
console.log("Occult: 18 official notes, 16 distinct skill cards, scoped links and localized deltas verified.");
