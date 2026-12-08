import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import {createPatchModel} from "../public/patch-model.js";
import {mechanics} from "../public/summary.js";
const read = file => JSON.parse(fs.readFileSync("public/" + file, "utf8"));
const source = read("patch-data.local.json");
const editorial = read("patch-notes-editorial.json");
const model = createPatchModel(source, editorial, read("search-aliases.json"), read("patch-game-cards.local.json"),
  read("patch-card-overrides.json"));
const officialJson = process.argv[2] ?? ".git/patch-683-latest.json";
const dir = fs.mkdtempSync(path.join(tmpdir(), "poe-redesign-audit-"));
const rebuilt = path.join(dir, "patch.json");
try {
  execFileSync(process.execPath, ["scripts/build-patch-preview.mjs", officialJson, rebuilt]);
  const official = JSON.parse(fs.readFileSync(rebuilt, "utf8"));
  assert.deepEqual(source.patch, official.patch, "Rebuilding from GGG must reproduce every source row");
} finally {
  if (path.basename(dir).startsWith("poe-redesign-audit-") && path.dirname(dir) === tmpdir()) fs.rmSync(dir, {recursive:true, force:true});
}
assert.equal(new Set(model.rows.map(row=>row.id)).size, source.patch.length);
assert.ok(model.rows.every(row => row.lang === "ru" && /\p{Script=Cyrillic}/u.test(row.text)));
assert.ok(model.rows.every(row => !row.parent || model.points.has(row.parent)));
const summary = fs.readFileSync("public/summary/index.html","utf8");
const fragments = new Set([...summary.matchAll(/ id="([^"]+)"/gu)].map(match=>match[1]));
let edges=0;
for(const [id,{points,title}] of Object.entries(editorial.summaryLinks)){
  assert.ok(fragments.has(id), "No matching summary element: " + id);
  assert.ok(points.length && new Set(points).size === points.length, id);
  for(const key of points){
    assert.ok(model.points.has(key), "No GGG point " + key);
    assert.ok(model.summaryLinks.get(key).some(x=>x.hash==="#"+id&&x.title===title));
    edges++;
  }
}
for(const alias of ["CoC","кок","Cast on Critical"]){
  const found=model.search(alias,"","");
  assert.ok(found.some(row=>row.id==="spirit-skill-changes:005"),alias);
  assert.ok(!found.some(row=>row.name==="Cocoon"),alias);
}
assert.equal(model.termFor("Арк")?.en,undefined);
assert.equal(model.termFor("Цепь молний")?.en,"Arc");
assert.ok(model.search("цЕпь молний","","").some(row=>row.id==="elemental-skill-changes:003"));
assert.ok(model.summaryLinks.get("player-changes:008").some(x=>x.hash==="#mechanic-bleed"));
assert.match(model.points.get("support-gem-changes:153").raw,/30% more non-Ailment Damage over time/i);
assert.match(model.points.get("endgame-changes:003").raw,/Expedition is not affected/);
assert.match(model.points.get("player-changes:009").raw,/on Monsters.*Players and Minions are not affected/i);
const conversion = [0,2,4,5,8].map(seconds=>{
  const r=mechanics.bleed({hit:1000,seconds});
  assert.equal(r.chartMax,2400,"changing duration must not rescale the meter");
  return r.chart.map(n=>n*100/r.chartMax);
});
assert.deepEqual(conversion,[[0,0],[12.5,25],[25,50],[31.25,62.5],[31.25,100]]);
assert.equal(mechanics.bleed({hit:2000,seconds:4}).chartMax,4800);
console.log("GGG rows verified:",source.patch.length,"across",source.sections.length,"sections;",
  Object.keys(editorial.summaryLinks).length,"analysis blocks with",edges,"checked two-way links.");
