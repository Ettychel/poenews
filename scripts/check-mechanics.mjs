import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mechanics } from "../public/summary.js";

const compact = (value) => value.replace(/\s/gu, "");
const text = (kind, fields, key) => compact(mechanics[kind](fields)[key]);

assert.equal(text("bleed", { hit: 1000, seconds: 2 }, "total"), "300→600");
assert.equal(text("bleed", { hit: 1000, seconds: 8 }, "total"), "750→2400");
assert.equal(text("ward", { defence: 30000 }, "absorbed"), "9000→5000");
assert.equal(text("ward", { defence: 1000000 }, "absorbed"), "32000→5000");
assert.match(mechanics.ward({ defence: 16667 }).explain, /на потолке/u);
assert.equal(text("derange", { intelligence: 500, mana: 60 }, "multiplier"), "×1,40→×1,30");
assert.equal(text("derange", { intelligence: 500, mana: 60 }, "cost"), "500→60");
assert.equal(text("blood", { life: 1000, blood: 150, hit: 200 }, "total"), "200+150=350");
assert.equal(text("blood", { life: 1000, blood: 600, hit: 350 }, "cap"), "500");
assert.equal(text("blood", { life: 600, blood: 600, hit: 350 }, "total"), "350+300=650");
assert.equal(text("freeze", { rarity: "unique", spent: 1 }, "left"), "2");
assert.equal(text("freeze", { rarity: "rare", spent: 2 }, "effect"), "Снята");
assert.equal(text("weakness", { stacks: 20, increase: 100 }, "added"), "40п.п.→10п.п.");
assert.equal(text("nightguard", { level: 80, hit: 1000 }, "overflow"), "100");
assert.equal(text("energy", { threshold: 150, power: 10 }, "base"), "10");
assert.equal(text("energy", { threshold: 45, power: 10 }, "base"), "4,5");
assert.equal(text("charges", { charges: 3 }, "damage"), "×1,3→×1,6");

const html = readFileSync("public/summary/index.html", "utf8");
const index = JSON.parse(readFileSync("public/index.json", "utf8"));
const headingCounts = new Map(Object.values(index.sectionAnchors).flat().map(({ id, count }) => [id, count]));
const ids = [...html.matchAll(/\bid="([^"]+)"/gu)].map(([, id]) => id);
assert.equal(ids.length, new Set(ids).size);
const models = [...html.matchAll(/<form[^>]+data-model="([^"]+)"/gu)].map(([, key]) => key);
assert.deepEqual(models.sort(), Object.keys(mechanics).sort());
assert.ok(html.includes('id="bleed-seconds" name="seconds" type="range" min="0" max="8"'));
const opening = html.match(/id="mechanic-opening"[^>]*>([\s\S]*?)<\/article>/u)?.[1];
assert.ok(opening && !opening.includes("<form"));
for (const value of [65, 80, 90, 95]) {
  assert.ok(opening.includes(`≥ ${value}%`));
}

const cards = [...html.matchAll(/<article class="brief-card mechanic" id="([^"]+)" data-source="([^"]+)">([\s\S]*?)<\/article>/gu)];
assert.ok(cards.length >= 50);
for (const [, id, refs, card] of cards) {
  for (const ref of refs.split(" ")) {
    const [anchor, ordinal] = ref.split(":");
    assert.ok(headingCounts.has(anchor) && Number(ordinal) >= 1 && Number(ordinal) <= headingCounts.get(anchor), `${id}: ${ref}`);
    assert.ok(card.includes(index.officialUrl + "#" + anchor), `${id}: missing source link`);
  }
}
console.log(`Verified ${models.length} calculators and ${cards.length} GGG-sourced explanations.`);
