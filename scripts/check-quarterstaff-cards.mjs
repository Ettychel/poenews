import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";

const read = file => JSON.parse(fs.readFileSync(new URL("../public/" + file + ".json", import.meta.url)));
const model = createPatchModel(read("patch-data"), read("patch-notes-editorial"), read("search-aliases"),
  read("patch-game-cards"), read("patch-card-overrides"));
const rows = model.rows.filter(row => row.anchor === "quarterstaff-skill-changes");
assert.equal(rows.length,14);
const kinds = {buff:[1,5,6,10,11,12,14],nerf:[2,7,13],change:[3,4,8,9]};
for (const [kind, numbers] of Object.entries(kinds)) {
  assert.deepEqual(rows.flatMap((note, i) => note.kind === kind ? [i + 1] : []), numbers);
  assert.deepEqual(model.search("",kind).filter(note=>note.anchor==="quarterstaff-skill-changes").map(note=>note.id),
    rows.filter(note=>note.kind===kind).map(note=>note.id));
}
assert.ok(!rows.some(note => note.exploitClosed || /[a-z]/i.test(note.name + note.text)));

const names = ["Раскаты грома","Внезапный удар","Направленная заморозка","Ледяной каскад","Длань Чаюлы","Грядущая буря",
 "Смертельная длань","Мантра разрушения","Вытягивающий удар","Шквал бури","Удар в прыжке","Волна мороза",
 "Вихревой налёт","Порыв ветра"];
function cards(row, heading = false) {
  return model.tokens(heading ? row.name : row.text, row.id, heading)
    .filter(token => token.id).map(token => model.termCards.get(token.id));
}
for (const [i,name] of names.entries()) {
  const row=rows[i], linked=cards(row,true);
  assert.equal(linked.length,1,name);
  const [card]=linked;
  assert.equal(card.title,name);
  assert.equal(card.game.version,"1.0-delta",name);
  assert.ok(card.game.icon&&card.game.description&&card.game.url.startsWith("https://poe2db.tw/ru/"),name);
  assert.ok(card.related.includes(row.id));
  assert.ok(model.search(card.en).some(match=>match.id===row.id),card.en);
  assert.ok(!card.game.changedDescription&&!(card.game.variants??[]).some(v=>v.changedDescription),name);
}
for (const [n,name] of [[1,"Заряд энергии"],[3,"Охлаждение"],[4,"Ледяной каскад"],[7,"Добивание"],[9,"Вытягивающий удар"],
 [9,"Оцепенение"],[11,"Разбитая стойка"]]) assert.ok(cards(rows[n-1]).some(c=>c.title===name),name);

const game = en => model.termFor(en).game;
const part = (en,title) => game(en).variants.find(v=>v.title===title);
assert.ok(part("Falling Thunder","Снаряд").previousQuality["На (0–30)% больше урона за каждый поглощённый заряд энергии"]);
assert.ok(part("Frozen Locus","Взрыв").previousQuality["На (0–20)% больше урона от холода"].includes("охлаждения"));
const final = part("Glacial Cascade","Итоговый взрыв");
assert.equal(Object.keys(final.previousMods).length,1);
assert.ok(Object.values(final.previousMods)[0].includes("425% больше по уникальным"));
assert.ok(!final.mods.some(text=>text.includes("425%")));
assert.equal(part("Hand of Chayula","Удар").previousMods["Добавленное время атаки: 0,5 сек."],"+0,35 сек. к итоговому времени атаки");
assert.equal(part("Gathering Storm","Обычный рывок").previousMods["Добавленное время атаки: 0,8 сек."],"+0,8 сек. к итоговому времени атаки");
assert.ok(Object.values(game("Killing Palm").previousMods).includes("без лимита дополнительных целей"));
assert.equal(game("Mantra of Destruction").kind,"Чары");
for (const title of ["Рывок","Ударная волна"]) assert.ok(part("Siphoning Strike",title).previousQuality["На (0–30)% больше накопления оглушения"].includes("Оцепенение"));
for (const title of ["Третий удар","Четвёртый удар"]) assert.ok(part("Tempest Flurry",title).previousProperties["Урон от атаки: на 15% больше прежнего"]);
assert.ok(!part("Tempest Flurry","Обычные удары").previousProperties);
assert.ok(Object.values(part("Vaulting Impact","Против оцепеневших").previousMods).includes("10%"));
assert.ok(!part("Vaulting Impact","Против оцепеневших").mods.some(text=>text.includes("60 сек")));
assert.ok(model.termFor("Vaulting Impact").related.includes("skill-changes:034"));
assert.ok(game("Whirling Assault").removedMods.some(({text})=>text.includes("Область действия")));
assert.ok(game("Whirling Assault").previousQuality["На (0–30)% больше накопления оглушения"]);
const flicker=model.points.get("bug-fixes-skill-gems:059");
assert.equal(flicker.kind,"qol");
assert.ok(game("Flicker Strike").mods.some(s=>s.includes("185%")));
assert.ok(!Object.values(game("Flicker Strike").previousMods).some(s=>s.includes("285%")));
for (const [fix,list] of [
 ["010",["Грядущая буря","Совершенный удар","Удар щитом","Масляная очередь"]],
 ["040",["Мантра разрушения"]],["041",["Грядущая буря","Колокол бури","Техника пустой длани"]],
 ["059",["Внезапный удар"]],
]) {
  const row=model.points.get("bug-fixes-skill-gems:"+fix);
  assert.deepEqual(cards(row).map(c=>c.title),list);
  assert.ok(cards(row).every(c=>c.game));
}
console.log("Quarterstaves: 14 official notes and cards, scoped deltas, and related fixes verified.");
