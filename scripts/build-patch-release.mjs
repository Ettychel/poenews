import fs from "node:fs";
import {createHash} from "node:crypto";
import {createPatchModel, foldPatch} from "../public/patch-model.js";
import {collectPatchComparisons} from "../public/patch-compare.js";
import {getPatchRowLead} from "../public/patch-sections.js";
import {gemMetricsFor} from "../public/patch-gem-metrics.js";
import {writePatchOpening} from "./build-patch-opening.mjs";

const read = file => JSON.parse(fs.readFileSync("public/" + file, "utf8"));
const payload = read("patch-data.local.json");
const editorial = read("patch-notes-editorial.json");
const aliases = read("search-aliases.json");
const cards = read("patch-game-cards.local.json");
const overrides = read("patch-card-overrides.json");
const local = createPatchModel(payload, editorial, aliases, cards, overrides);
const prefix = /^(?:\(NEW\)\s*)?((?:New (?:\w+ ){0,3}(?:Skill|Support)|New Ascendancy|(?:New|Reworked|Rebalanced) Unique items?):\s*[^.]{1,120}(?:\.|$))/i;
const related = Object.fromEntries([...local.termCards].map(([id, card]) => [id, card.related ?? []]));
const partial = payload.patch.map(point => {
  const built = local.points.get(point.id);
  if (built.lang !== "ru") throw Error("Missing Russian entry: " + point.id);
  const {text, ...fields} = point;
  const exact = text.match(prefix)?.[1];
  const subject = built.primaryEntity?.en;
  const lead = exact ?? (/^Added over .* base item types/i.test(text) ? "Added over base item types" :
    subject ? subject + (foldPatch(text).startsWith(foldPatch(subject) + ":") ? ":" : "") : "");
  return {...fields, text: lead, release: {
    signature: createHash("sha256").update(text.replace(/^\(NEW\)\s*/i, "")).digest("base64url").slice(0, 20),
    primary: built.primaryEntity, kind: built.kind, delta: built.delta,
    gemMetrics: gemMetricsFor(built).map(({from, ...metric}) => metric),
  }};
});
const published = {...payload, patch:partial, related};
const releaseModel = createPatchModel(published, editorial, aliases, cards, overrides);
for (const row of local.rows) {
  const copy = releaseModel.points.get(row.id);
  const metrics = r => gemMetricsFor(r).map(({from, ...metric})=>metric);
  for (const [a,b] of [[row.text,copy.text],[row.name,copy.name],[row.labels,copy.labels],[row.kind,copy.kind],[row.exploitClosed,copy.exploitClosed],[row.delta,copy.delta],
    [row.primaryEntity,copy.primaryEntity],[metrics(row),metrics(copy)],[getPatchRowLead(row,local),getPatchRowLead(copy,releaseModel)]]) {
    if(JSON.stringify(a)!==JSON.stringify(b)) throw Error("Release output differs at " + row.id);
  }
}
for(const [id, card] of local.termCards) {
  if(JSON.stringify(card.related??[])!==JSON.stringify(releaseModel.termCards.get(id)?.related??[]))
    throw Error("Release links differ at " + id);
}
for(const section of ["skills","supports"]) {
  const shape = model => collectPatchComparisons(model,model.rows,section)
    .map(g=>[g.en,g.kind,g.notes.map(n=>n.id),g.metrics.length]);
  if(JSON.stringify(shape(local))!==JSON.stringify(shape(releaseModel)))
    throw Error("Release comparison differs: " + section);
}
fs.writeFileSync("public/patch-data.json", JSON.stringify(published) + "\n");
fs.writeFileSync("public/patch-game-cards.json", JSON.stringify(cards) + "\n");
writePatchOpening(releaseModel);
console.log(partial.length + " Russian entries verified; original English corpus not included.");
