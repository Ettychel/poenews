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
  assert.ok(cards(query).rows.some(({id}) => id === "builds-coc"), query);
}
for (const [query, expected] of [
  ["ED", "builds-ed"],
  ["энергощит", "world-readability"],
  ["хедхантер", "balance-headhunter"],
  ["SSF", "world-league-modes"],
  ["хк", "world-league-modes"],
  ["Сверхкритический удар", "builds-supercritical"],
]) {
  assert.ok(cards(query).rows.some(({id}) => id === expected), query);
}
assert.ok(catalog("фликер").rows.some(({title}) => title === "Внезапный удар"));
assert.ok(cards("дот").rows.length > 0);
assert.deepEqual(cards("cocaine").labels, []);
assert.ok([...data.entries, ...index.entries].every(({source}) => source === "patch"));
assert.ok(data.entries.every(({url}) => url.startsWith("https://pathofexile2.com/community/post/683#")));

const fixture = createSearch([
  {id: 1, title: "Test", text: "the warmest entrance"},
  {id: 2, title: "Energy Shield"},
  {id: 3, title: "Other", text: "energy shield"},
], aliases, new Map(), true);
assert.deepEqual(fixture("ES").rows.map(({id}) => id), [2, 3]);
assert.deepEqual(fixture("energy—shield").rows.map(({id}) => id), [2, 3]);
console.log("Search passed: aliases, punctuation, Russian spelling, ranking, boundaries, and official sources.");
