import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
const read = file => JSON.parse(fs.readFileSync(new URL("../public/" + file + ".json", import.meta.url)));
const model = createPatchModel(read("patch-data"), read("patch-notes-editorial"), read("search-aliases"),
  read("patch-game-cards"), read("patch-card-overrides"));
const section="kalguuran-skill-changes";
assert.equal(model.sections.find(s=>s.id===section)?.title,"Калгууранские умения");
assert.equal(read("index").sectionAnchors.s10.find(s=>s.id===section)?.title,"Калгууранские умения");
const rows = model.rows.filter(row => row.anchor === section);
const names = ["Мрачные столпы","Силовые линии","Отвержение","Реликты Калгуура","Отталкивание","Падение небес"];
assert.deepEqual(rows.map(row=>row.kind),["nerf","buff","removed","buff","change","change"]);
const links=(row,h=false)=>model.tokens(h?row.name:row.text,row.id,h).filter(t=>t.id).map(t=>model.termCards.get(t.id));
for (const [i,row] of rows.entries()) {
  const [card]=links(row,true);
  assert.equal(card.title,names[i]);
  assert.ok(card.game.icon&&card.game.description&&card.game.url.startsWith("https://poe2db.tw/ru/"));
  assert.equal(card.game.version,"1.0-delta");
  assert.ok(!card.game.changedDescription&&!(card.game.variants??[]).some(v=>v.changedDescription));
  assert.ok(card.related.includes(row.id));
  assert.ok(model.search(card.en).some(r=>r.id===row.id));
  assert.ok(!row.exploitClosed&&!/[a-z]/i.test(row.name+row.text));
}
const game=en=>model.termFor(en).game;
const part=(en,title)=>game(en).variants.find(v=>v.title===title);
assert.equal(game("Grim Pillars").previousProperties["Время сотворения: 1,00 сек."],"0,70 сек.");
assert.equal(part("Grim Pillars","Столпы").previousMods["Урон извержения от холода на 20-м уровне: 74–111"],"99–149");
assert.equal(part("Grim Pillars","Взрыв").previousMods["Урон взрыва от холода на 20-м уровне: 128–191"],"159–239");
assert.ok(!game("Leylines").description.includes("чар"));
assert.ok(game("Leylines").quality.some(s=>s.includes("от чар")));
assert.equal(links(rows[1])[0].title,"Силовые линии");
assert.ok(game("Refutation").newProperties.includes("Доступность в 1.0: больше нельзя получить"));
assert.deepEqual(links(rows[3]).map(c=>c.title),["Обездвиженность","Рунический барьер","Передовое волшебство"]);
assert.ok(game("Remnants of Kalguur").mods.some(s=>s.includes("25% шанс")&&s.includes("при убийстве")));
assert.ok(!game("Remnants of Kalguur").previousQuality);
assert.ok(game("Remnants of Kalguur").quality.some(s=>s.startsWith("До 1.0:")));
assert.ok(part("Repulsion","Отталкивание").previousMods["Длительность проклятия: (8–9) сек. на 3–20-м уровнях камня"]);
assert.equal(part("Repulsion","Отталкивающая волна").previousProperties["За каждый взрыв расходуется рунический барьер"],"0 ед.");
assert.equal(game("Skyfall").previousProperties["Базовое время сотворения: 2,4 сек."],"1 сек.");
for (const v of game("Skyfall").variants) {
  assert.ok(!v.mods.some(s=>s.includes("итоговому времени")));
  assert.ok(v.removedMods.some(({text})=>text.includes("итоговому времени")));
}
const fix=model.points.get("bug-fixes-skill-gems:005");
assert.equal(fix.kind,"fix");
assert.ok(!fix.exploitClosed);
assert.deepEqual(links(fix).map(c=>c.title),["Мрачные столпы","Колдующий тотем"]);
console.log("Kalguuran: Russian section title, all six cards, deltas and scoped references verified.");
