
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createPatchModel } from "../public/patch-model.js";
import { getPatchRowLead, groupPatchRows, renderPatchSectionLead } from "../public/patch-sections.js";

const read = (file) => JSON.parse(readFileSync(new URL("../public/" + file, import.meta.url), "utf8"));
const model = createPatchModel(
  read("patch-data.local.json"),
  read("patch-notes-editorial.json"),
  read("search-aliases.json"),
  read("patch-game-cards.local.json"),
  read("patch-card-overrides.json"),
);

assert.equal(read("patch-data.json").sections.find(({id}) => id === "primal-skill-changes")?.title,
  "Первобытные умения");
assert.equal(read("index.json").sectionAnchors.s10.find(({id}) => id === "primal-skill-changes")?.title,
  "Первобытные умения");

const closedExploit = "bug-fixes-endgame:001";
assert.equal(model.points.get(closedExploit).kind, "fix");
const pustulesExploit = "bow-skill-changes:009";
assert.equal(model.points.get(pustulesExploit).kind, "change");
const twisterExploit = "bug-fixes-skill-gems:054";
assert.equal(model.points.get(twisterExploit).kind, "fix");
assert.deepEqual(new Set(model.search("", "exploit-closed").map(({id}) => id)), new Set([closedExploit, pustulesExploit]));
assert.ok(model.search("Абуз закрыт").some(({id}) => id === pustulesExploit));
assert.ok(model.search("Абуз закрыт").some(({id}) => id === closedExploit));

const generalSkills = model.rows.filter(({anchor}) => anchor === "skill-changes");
assert.equal(generalSkills.length, 34);
assert.deepEqual(generalSkills.filter(({kind}) => kind === "buff").map(({id}) => Number(id.split(":").at(-1))),
  [9, 12, 15, 20, 21, 26, 28, 29, 31, 33, 34]);
assert.deepEqual(generalSkills.filter(({kind}) => kind === "nerf").map(({id}) => Number(id.split(":").at(-1))),
  [5, 10, 16, 17, 18, 22, 25, 30, 32]);
assert.deepEqual(model.search("", "qol").filter(({anchor}) => anchor === "skill-changes").map(({id}) => id),
  ["skill-changes:004", "skill-changes:006", "skill-changes:008", "skill-changes:027"]);
for (const n of ["002", "003", "007", "014", "019", "024"]) {
  assert.equal(model.points.get("skill-changes:" + n).kind, "change");
}

function checkSectionGroups(section, rows, titles) {
  const groups = groupPatchRows(rows, section, model);
  const output = groups.flatMap((group) => group.rows).map((row) => row.id);
  assert.deepEqual(new Set(output), new Set(rows.map((row) => row.id)), section + " lost or duplicated rows");
  assert.equal(output.length, rows.length, section + " duplicated rows");
  if (titles) assert.deepEqual(groups.map((group) => group.title), titles);
  return groups;
}

const duelist = model.rows.filter((row) => row.anchor === "new-class-the-duelist");
const shadow = model.rows.filter((row) => row.anchor === "new-class-the-shadow");
const sections = ["О классе", "Восхождения в патчноуте", "Экипировка", "Новые умения"];
assert.equal(checkSectionGroups("duelist", duelist, sections).at(-1).rows.length, 23);
assert.equal(checkSectionGroups("shadow", shadow, sections).at(-1).rows.length, 29);

const uniques = model.rows.filter((row) => row.anchor === "unique-items");
const ug = checkSectionGroups("uniques", uniques, [
  "Новые уникальные предметы",
  "Переработанные уникальные предметы",
  "Баланс уникальных предметов",
  "Другие изменения уникальных предметов",
]);
assert.equal(ug[0].rows.length, 66);
assert.equal(groupPatchRows([model.points.get("unique-items:069")], "uniques", model)[0].id, "uniques-reworked");
assert.equal(groupPatchRows([model.points.get("unique-items:307")], "uniques", model)[0].id, "uniques-rebalanced");

const supports = model.rows.filter((row) => row.anchor === "support-gem-changes");
const sg = checkSectionGroups("supports", supports, [
  "Новые камни поддержки",
  "Общие изменения поддержки",
  "Изменения камней",
]);
assert.equal(sg[0].rows.length, 84);
const expectedNewSupports = sg[0].rows.map(row => row.id);
assert.equal(expectedNewSupports[0], "support-gem-changes:001");
for (const tab of ["all", "added"]) {
  const input = tab === "all" ? model.rows : model.rows.filter(row => row.kind === "new");
  const groups = groupPatchRows(input, tab, model);
  const added = groups.find(group => group.id === "supports-new");
  assert.deepEqual(added.rows.map(row => row.id), expectedNewSupports, tab);
  assert.equal(added.title, sg[0].title);
  assert.equal(groups.flatMap(group => group.rows).filter(row => row.id === expectedNewSupports[0]).length, 1);
}

for (const [ordinal, next, name] of [
  ["304", "011", "Sin's Lament"],
  ["305", "070", "Sand and Death"],
]) {
  const id = "support-gem-changes:" + ordinal;
  const position = sg[0].rows.findIndex(row => row.id === id);
  assert.ok(position >= 0);
  assert.equal(sg[0].rows[position].name, name);
  assert.equal(sg[0].rows[position].kind, "new");
  assert.equal(sg[0].rows[position + 1].id, "support-gem-changes:" + next);
}
assert.equal(sg[2].rows.findIndex((row) => row.id === "support-gem-changes:090") > 0, true);
const skills = model.rows.filter((row) => row.category === "s10");
const sk = checkSectionGroups("skills", skills);
assert.ok(sk.some((group) => group.title === "Луки"));
assert.ok(sk.some((group) => group.title === "Оккультные умения"));

assert.match(getPatchRowLead(model.points.get("new-class-the-duelist:007"), model), /парирован.*вызывает Arcane Wave/i);
assert.match(getPatchRowLead(model.points.get("new-class-the-shadow:014"), model), /ловушки от первой до последней/i);
assert.match(getPatchRowLead(model.points.get("new-class-the-duelist:016"), model), /проверенного игрового описания пока нет/i);
assert.equal(getPatchRowLead(model.points.get("player-changes:008"), model), null);

class FakeNode {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
  }

  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attrs[name] = value; }
  addEventListener() {}
  get childElementCount() { return this.children.length; }
  get firstElementChild() { return this.children[0]; }
}

globalThis.document = { createElement: (tag) => new FakeNode(tag), getElementById: () => null };
const walk = (n) => [n, ...n.children.flatMap(walk)];
const overview = walk(renderPatchSectionLead({ section: "overview", model }));
const noteLinks = overview.filter((node) => node.href?.startsWith("#change-"));
assert.equal(noteLinks.length, 11);
const cocTitle = "Сотворение чар при критическом попадании";
assert.equal(noteLinks.find((link) => link.href === "#change-spirit-skill-changes:005").textContent, cocTitle);
assert.ok(overview.some((node) => node.tag === "p" && node.textContent?.includes(cocTitle)));
assert.ok(!overview.some((node) => node.textContent?.includes("Cast on Critical")));
for (const query of ["CoC", "кок", cocTitle]) {
  assert.ok(model.search(query, "", "").some((row) => row.id === "spirit-skill-changes:005"), query);
}
for (const link of noteLinks) assert.ok(model.points.has(link.href.slice(8)), link.href);
const knight = walk(renderPatchSectionLead({ section: "duelist", model }));
assert.equal(knight.filter((n) => n.tag === "img").length, 7);
assert.ok(knight.some((n) => n.href?.endsWith("2026-12-10/Master5.png")));
const allTrees = walk(renderPatchSectionLead({ section: "ascendancies", model }));
const previews = allTrees.filter((n) => n.tag === "img");
const translatedTrees = allTrees.filter(n => n.href?.startsWith("./ascendancy-ru/"));
const summary = readFileSync("public/summary/index.html", "utf8");
assert.equal(previews.length, 11);
assert.equal(translatedTrees.length, previews.length);
for (const image of previews) {
  assert.match(image.src, /^\.\/ascendancy-ru\/.+_RU\.webp$/);
  const full = image.src.replace(/webp$/, "png");
  assert.ok(translatedTrees.some(n => n.href === full), full);
  for (const asset of [image.src, full]) {
    assert.ok(existsSync("public/" + asset.slice(2)), asset);
    assert.ok(summary.includes('"../' + asset.slice(2) + '"'), asset + " on summary");
  }
}
assert.equal(allTrees.filter((n) => n.tag === "details").length, 3);
assert.equal(renderPatchSectionLead({ section: "fixes", model }), null);

console.log("Atlas sections: 23 Duelist and 29 Shadow skills, 66 new uniques, 84 new supports, verified deep links and eleven Russian tree previews.");
