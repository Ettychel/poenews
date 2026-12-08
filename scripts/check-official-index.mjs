import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const [indexPath = "public/index.json", ledgerPath] = process.argv.slice(2);
const load = (path) => JSON.parse(readFileSync(path, "utf8"));
const { entries, officialUrl, officialCoverage: coverage, sectionAnchors } = load(indexPath);
assert.equal(officialUrl, "https://pathofexile2.com/community/post/683");

const sections = Object.values(sectionAnchors).flat();
const known = new Map(sections.map((section) => [section.id, section]));
assert.equal(known.size, coverage.sections);
assert.equal(sections.reduce((sum, section) => sum + section.count, 0), coverage.total);
assert.equal(Object.keys(sectionAnchors).length, coverage.categories);
assert.equal(coverage.linkedToCatalog + coverage.linkedToSection, coverage.total);

const rowIds = new Set();
const entities = new Set();
const sourceIds = new Set();
for (const row of entries) {
  assert.ok(!row.placeholder && row.source === "patch" && !row.delta.length);
  assert.ok(row.en && row.title && row.text);
  assert.ok(!rowIds.has(row.id), row.id);
  rowIds.add(row.id);
  const entityKey = `${row.category}:${row.en.toLowerCase()}`;
  assert.ok(!entities.has(entityKey), entityKey);
  entities.add(entityKey);
  assert.ok(row.url.startsWith(officialUrl + "#"), row.url);
  assert.ok(sectionAnchors[row.category].some((section) => row.url.endsWith("#" + section.id)), row.id);
  assert.ok(row.sections.length > 0 && row.sourceIds.length > 0, row.id);
  for (const { id } of row.sections) assert.ok(known.has(id), id);
  for (const sourceId of row.sourceIds) {
    sourceIds.add(sourceId);
    const [anchor, ordinal] = sourceId.split(":");
    assert.ok(known.has(anchor) && Number(ordinal) >= 1 && Number(ordinal) <= known.get(anchor).count, sourceId);
    assert.ok(row.sections.some(({ id }) => id === anchor), row.id);
  }
  if (row.locale) assert.equal(new URL(row.locale).hostname, "poe2db.tw");
}
assert.equal(sourceIds.size, coverage.linkedToCatalog);

assert.equal(entries.find((row) => row.en === "Shadow")?.title, "Тень");
assert.equal(entries.find((row) => row.en === "Duelist")?.title, "Дуэлянт");
assert.equal(entries.find((row) => row.en === "Conquerors of Wraeclast")?.title, "Завоеватели Рэкласта");
assert.ok(entries.some((row) => row.en === "Detonating Arrow" && row.category === "s10"));
assert.ok(entries.some((row) => row.en === "Aerisvane's Wings" && row.category === "s12" && row.sourceIds.length > 1));
assert.ok(entries.some((row) => row.en === "The Brass Dome" && row.category === "s12" && row.text.includes("баланс") && row.sourceIds.length > 1));
assert.ok(entries.some((row) => row.en === "Accelerated Growth II" && row.tags.includes("Malignant Growth")));
assert.ok(entries.some((row) => row.en === "Omen of Chaotic Quantity" && row.category === "s5" && row.text.includes("нельзя")));

if (ledgerPath) {
  const { points } = load(ledgerPath);
  const seen = new Set();
  assert.equal(points.length, coverage.total);
  for (const point of points) {
    assert.ok(!seen.has(point.id) && point.text.length > 0, point.id);
    seen.add(point.id);
    assert.ok(known.has(point.anchor), point.anchor);
    assert.ok(!point.parent || seen.has(point.parent), point.id);
    assert.equal(sourceIds.has(point.id), point.disposition === "catalog", point.id);
    if (/^(New|Reworked|Rebalanced) Unique item:/u.test(point.text)) {
      assert.ok(point.entries.length > 0, point.id);
    }
    for (const id of point.entries) assert.ok(rowIds.has(id), id);
  }
}
console.log(`Verified ${entries.length} directory entries, ${coverage.sections} source anchors, ${coverage.total} accounted official text units.`);
