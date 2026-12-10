import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../public/" + file + ".json", import.meta.url)));
const model = createPatchModel(read("patch-data"), read("patch-notes-editorial"), read("search-aliases"),
  read("patch-game-cards"), read("patch-card-overrides"));
const rows = model.rows.filter(row => row.anchor === "spear-skill-changes");
assert.equal(rows.length, 16);

const expected = {buff:[1,2,3,4,6,7,9,10,11,16], nerf:[8,13,14], change:[5,12,15]};
for (const [kind, numbers] of Object.entries(expected)) {
  assert.deepEqual(rows.flatMap((note, i) => note.kind === kind ? [i + 1] : []), numbers);
  assert.deepEqual(model.search("",kind).filter(note=>note.anchor==="spear-skill-changes").map(note=>note.id),
    rows.filter(note=>note.kind===kind).map(note=>note.id));
}
assert.ok(!rows.some(note => /[a-z]/i.test(note.name + note.text)));

const names = ["Кровавая охота","Добивание слабых","Отступление","Стихийный раскол","Взрывное копьё",
  "Леденящее копьё","Выпад","Выпад","Копьё Солярис","Штормовое копьё","Грозовой скачок","Смерч",
  "Смерч","Вихревое копьё","Ярость воздушного змея"];
const tokens = (n, heading = false) => model.tokens(heading ? rows[n-1].name : rows[n-1].text, rows[n-1].id, heading)
  .filter(token => token.id).map(token => model.termCards.get(token.id));
const rowCards = names.map((name,i) => {
  const links = tokens(i+2,true);
  assert.equal(links.length, 1, name);
  assert.equal(links[0].title, name);
  assert.ok(links[0].related.includes(rows[i+1].id));
  return links[0];
});
const movement = tokens(1);
assert.deepEqual(movement.map(c => c.title), ["Копьё молнии","Смерч","Леденящее копьё","Взрывное копьё","Вихревое копьё","Штормовое копьё"]);
for (const card of movement) {
  assert.ok(card.related.includes(rows[0].id));
  assert.equal(card.game.previousProperties["Штраф к скорости передвижения при применении: 50%"],"70%");
}
const cards = new Set([...rowCards,...movement]);
assert.equal(cards.size,14);
for (const card of cards) {
  assert.equal(card.game.version,"1.0-delta",card.title);
  assert.ok(card.game.icon && card.game.description && card.game.url.startsWith("https://poe2db.tw/ru/"),card.title);
  assert.ok(!card.game.changedDescription,card.title);
  assert.ok(!(card.game.variants ?? []).some(v=>v.changedDescription),card.title);
}
assert.equal(tokens(3)[0].title,"Добивание");
assert.equal(tokens(5)[0].title,"Стихийный раскол");
assert.ok(tokens(6).some(c=>c.title==="Заряд ярости"));
assert.ok(tokens(11).some(c=>c.title==="Заряд ярости"));
assert.ok(model.search("Spear of Solaris").some(row=>row.id===rows[9].id));
const game = en => model.termFor(en).game;
const variant = (en,title) => game(en).variants.find(v=>v.title===title);
for (const [en,title,s] of [["Blood Hunt","Рывок","0,15"],["Disengage","Первый удар","0,2"],["Rake",null,"0,4"],
    ["Spear of Solaris","Воздействие","1,4"],["Thunderous Leap",null,"1,1"]]) {
  const section = title ? variant(en,title) : game(en);
  assert.equal(section.previousMods["Добавленное время атаки: "+s+" сек."],"+"+s+" сек. к итоговому времени атаки");
}
assert.ok(variant("Elemental Sundering","Холод").removedMods.some(({text})=>text.includes("уникального врага")));
assert.equal(variant("Explosive Spear","Зарядка яростью").previousMods["На 100% больше силы поджога"],"100% увеличение силы поджога");
assert.equal(variant("Glacial Lance","Взрыв").previousProperties["Урон от атаки: (314–755)% от базовой"],"(307–670)% от базовой");
assert.ok(game("Rake").removedMods.some(({text})=>text.includes("кровотечения")));
assert.ok(Object.values(game("Rake").previousQuality).includes("до (0–30)%"));
assert.equal(variant("Spear of Solaris","Импульс").previousProperties["Урон от атаки: (75–122)% от базовой"],"(67–110)% от базовой");
assert.equal(variant("Storm Lance","Детонация").previousProperties["Урон от атаки: (189–531)% от базовой"],"(185–405)% от базовой");
assert.ok(!variant("Storm Lance","Вонзившееся копьё").previousProperties);
assert.ok(game("Thunderous Leap").newMods.some(s=>s.includes("0,7 сек.")));
assert.equal(variant("Whirlwind Lance","Вихрь").previousMods["Схлопывание наносит урон снарядами"],"урон в ближнем бою");
assert.equal(variant("Wind Serpent's Fury","Змеи").previousProperties["Урон от атаки: (258–398)% от базовой"],"(129–199)% от базовой");
assert.ok(!variant("Wind Serpent's Fury","Выпад").previousProperties);
const fix = "bug-fixes-skill-gems:054";
assert.ok(model.termFor("Twister").related.includes(fix));
assert.equal(model.points.get(fix).kind,"fix");
assert.ok(!model.search("", "exploit-closed").some(row=>row.id===fix));
assert.ok(!rows.some(row=>row.exploitClosed));
console.log("Spears: 16 official notes, 14 localized cards, variant-scoped deltas and Twister bug fix verified.");
