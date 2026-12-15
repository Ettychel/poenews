import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel, kindLabels} from "../public/patch-model.js";
const read = name => JSON.parse(fs.readFileSync(new URL("../public/" + name + ".json", import.meta.url), "utf8"));
const fixtures = [
  [
    "Cross Slash",
    "Крестовой удар",
    "buff"
  ],
  [
    "Ferocious Roar",
    "Свирепый рёв",
    "nerf"
  ],
  [
    "Flame Breath",
    "Пламенное дыхание",
    "buff"
  ],
  [
    "Furious Slam",
    "Яростный удар",
    "change"
  ],
  [
    "Fury of the Mountain",
    "Ярость горы",
    "buff"
  ],
  [
    "Lunar Assault",
    "Лунное нападение",
    "buff"
  ],
  [
    "Oil Barrage",
    "Масляная очередь",
    "nerf"
  ],
  [
    "Pounce",
    "Бросок",
    "change"
  ],
  [
    "Rampage",
    "Буйство",
    "buff"
  ],
  [
    "Rolling Magma",
    "Ползучая магма",
    "buff"
  ],
  [
    "Spell Totem",
    "Колдующий тотем",
    "buff"
  ],
  [
    "Thrashing Vines",
    "Молотящие лианы",
    "buff"
  ],
  [
    "Thunderstorm",
    "Гроза",
    "change"
  ],
  [
    "Tornado",
    "Торнадо",
    "buff"
  ],
  [
    "Volcano",
    "Вулкан",
    "buff"
  ],
  [
    "Wing Blast",
    "Взмах крыльев",
    "buff"
  ]
];
const models = ["patch-data.local", "patch-data"].map(source => createPatchModel(read(source),
  read("patch-notes-editorial"), read("search-aliases"), read("patch-game-cards"), read("patch-card-overrides")));
for (const model of models) {
  const section = "primal-skill-changes";
  const rows = model.rows.filter(row => row.anchor === section);
  assert.equal(rows.length, fixtures.length);
  const tokens = (value, id, heading = false) => model.tokens(value, id, heading)
    .filter(part => part.id).map(part => model.termCards.get(part.id));
  const game = en => model.termFor(en).game;
  const variant = (en, title) => game(en).variants.find(v => v.title === title);
  const sectionsWithEdits = card => [card, ...(card.variants ?? [])];
  for (const [i, [en, ru, kind]] of fixtures.entries()) {
    const row = rows[i];
    assert.equal(row.name, ru);
    assert.equal(row.kind, kind, ru);
    assert.ok(kindLabels[kind]);
    const [card] = tokens(row.name, row.id, true);
    assert.equal(card.en, en, ru);
    assert.equal(card.game.version, "1.0-delta");
    assert.ok(card.game.icon && card.game.description, ru);
    for (const part of sectionsWithEdits(card.game)) assert.ok(!part.changedDescription, en);
    assert.ok(card.game.url.startsWith("https://poe2db.tw/ru/"), ru);
    assert.ok(card.related.includes(row.id));
    assert.ok(model.search(en).some(point => point.id === row.id), en);
    assert.ok(sectionsWithEdits(card.game).some(part => part.previousMods || part.previousProperties ||
      part.newMods || part.previousQuality || part.removedQuality), en);
  }
  assert.equal(model.termFor("Drenched").title, "Промокание");
  assert.ok(tokens(rows[12].text, rows[12].id).some(card => card.en === "Drenched"));
  assert.ok(tokens(rows[1].text, rows[1].id).some(card => card.en === "Armour Break"));
  for (const i of [6, 10]) {
    assert.ok(tokens(rows[i].text, rows[i].id).some(card => card.en === "Power Charge"));
  }
  assert.deepEqual(tokens(rows[6].text, rows[6].id).map(card => card.en), ["Power Charge"]);
  assert.match(rows[6].text, /Во время использования улучшенного варианта умения/u);
  assert.deepEqual(Object.values(game("Flame Breath").previousProperties), ["10 сек.", "40%"]);
  assert.deepEqual(Object.values(game("Rolling Magma").previousProperties), ["80% от базовой", "70%"]);
  assert.ok(!game("Rolling Magma").properties.some(line => line.includes("85% от базовой")));
  assert.equal(game("Fury of the Mountain").previousProperties["Расход ресурсов: (12,73–50,64) маны в секунду (расчётно)"], "(16,97–67,52) маны в секунду");
  assert.equal(Object.values(game("Lunar Assault").previousQuality)[0], "(0–10)%");
  assert.ok(variant("Furious Slam", "Базовый").removedQuality[0].text.includes("увеличение порога оглушения"));
  assert.ok(!variant("Oil Barrage", "Базовый").mods.some(line => line.includes("не можете получать")));
  assert.ok(variant("Oil Barrage", "Усилен").newMods[0].includes("заряды энергии"));
  assert.ok(variant("Pounce", "Бросок").newMods[0].includes("0,5 сек."));
  assert.equal(game("Rampage").previousProperties["Расход свирепости: 4 ед. в секунду"], "5 ед. в секунду");
  assert.equal(Object.values(variant("Spell Totem", "Колдующий тотем").previousMods)[0], "10% больше урона");
  assert.ok(game("Thunderstorm").newQuality[0].includes("Промокания"));
  assert.ok(game("Thunderstorm").removedQuality[0].text.includes("(0–10)%"));
  assert.ok(game("Tornado").mods.some(line => line.includes("(54,6–219,2)")));
  assert.ok(game("Tornado").mods.some(line => line.includes("(72.9—292.2)")));
  assert.equal(game("Volcano").variants.length, 2);
  assert.ok(variant("Volcano", "Извержение").mods.some(line => line.includes("129–194")));
  assert.ok(variant("Volcano", "Снаряды").mods.some(line => line.includes("99–149")));
  assert.ok(!variant("Volcano", "Снаряды").previousMods["Урон огнём от снарядов на 1-м уровне: 3–5"]);
  assert.ok(variant("Volcano", "Снаряды").mods.includes("Урон огнём от снарядов на 1-м уровне: 3–5"));
  assert.equal(Object.values(variant("Pounce", "Бросок").previousMods)[0], "+0,2 сек. к итоговому времени атаки");
  assert.equal(Object.values(variant("Wing Blast", "Взмах крыльев").previousMods)[0], "+0,3 сек. к итоговому времени атаки");
  assert.ok(rows[8].delta.some(delta => delta[2] === "≈106% прежнего урона"));
  assert.ok(rows[15].delta.some(delta => delta[2] === "≈110% прежнего урона"));
}
console.log("Primal: 16 official rows, localized cards and aliases, scoped effects, before/after, and existing change tags verified.");
