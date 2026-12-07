import assert from "node:assert/strict";
import fs from "node:fs";
import { createSearch } from "../public/search.js";

const read = (file) => JSON.parse(fs.readFileSync(new URL("../public/" + file, import.meta.url)));
const data = read("data.json");
const index = read("index.json");
const aliases = read("search-aliases.json");
const categories = new Map(data.categories);
const cards = createSearch(data.entries, aliases, categories, true);
const catalog = createSearch(index.entries.filter((row) => !row.placeholder), aliases, categories);

for (const query of ["CoC", "кок", "КОКЕР", "CoC, Комета", "Cast on Cri"]) {
  assert.equal(cards(query).rows[0]?.id, "review-5", query);
}
for (const [query, expected] of [
  ["ED", "review-8"],
  ["хаос дот", "audit-17"],
  ["энергощит", "audit-49"],
  ["хедхантер", "audit-35"],
  ["SSF", "audit-7"],
  ["хк", "audit-7"],
  ["тотем кд", "review-6"],
]) {
  assert.ok(cards(query).rows.some(({id}) => id === expected), query);
}
assert.ok(catalog("фликер").rows.some(({title}) => title === "Внезапный удар"));
assert.ok(cards("плетеный язык").rows.some(({id}) => id === "review-42"));
assert.equal(cards("кок", ({source}) => source === "demo").rows.length, 0);
assert.deepEqual(cards("cocaine").labels, []);

const fixture = createSearch([
  {id: 1, title: "Test", text: "the warmest entrance"},
  {id: 2, title: "Energy Shield"},
  {id: 3, title: "Other", text: "energy shield"},
], aliases, new Map(), true);
assert.deepEqual(fixture("ES").rows.map(({id}) => id), [2, 3]);
assert.deepEqual(fixture("energy—shield").rows.map(({id}) => id), [2, 3]);
console.log("Search passed: aliases, punctuation, Russian spelling, ranking, boundaries, and source filtering.");
