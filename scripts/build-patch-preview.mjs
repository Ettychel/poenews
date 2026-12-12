import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {foldDecember10Addendum} from "./fold-december-10-addendum.mjs";
import {foldDecember11Addendum} from "./fold-december-11-addendum.mjs";
import { execFileSync } from "node:child_process";

const [input = ".git/patch-683-latest.json", out = "public/patch-data.local.json", addendumInput = ".git/patch-683-dec10.json", launchInput = ".git/patch-683-dec11.json"] = process.argv.slice(2);
const post = JSON.parse(fs.readFileSync(input, "utf8"));
const source = post.data;
if (source?.author?.staff !== true || !source.title.includes("1.0.0") || source.content?.type !== "doc") {
  throw new Error("Expected GGG's staff-authored 1.0.0 post.");
}

const textOf = node => node.type === "hardBreak" ? " " : node.text ?? (node.content ?? []).map(textOf).join(node.type === "listItem" ? " " : "");
const clean = value => value.replace(/\s+/g, " ").trim();
const root = source.content.content;
const updateIndex = root.findIndex(n => n.type === "heading" && /^Updated Patch Notes:?$/i.test(textOf(n)));
const base = updateIndex === -1 ? root : root.slice(0, updateIndex);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "poe-ggg-"));
let index, ledger;
try {
  const cleanInput = path.join(temp, "base.json");
  const indexFile = path.join(temp, "index.json");
  const ledgerFile = path.join(temp, "ledger.json");
  fs.writeFileSync(cleanInput, JSON.stringify({ ...post, data: { ...source, content: { ...source.content, content: base } } }));
  execFileSync(process.execPath, ["scripts/build-official-index.mjs", cleanInput, "scripts/official-index-names.json", indexFile, ledgerFile]);
  index = JSON.parse(fs.readFileSync(indexFile, "utf8"));
  ledger = JSON.parse(fs.readFileSync(ledgerFile, "utf8"));
} finally {
  if (path.basename(temp).startsWith("poe-ggg-") && path.dirname(temp) === os.tmpdir()) fs.rmSync(temp,{recursive:true,force:true});
}
const sections = Object.entries(index.sectionAnchors).flatMap(([category, items]) => items.map(item => ({ ...item, category })));
const updates = [];
const replacements = new Map([
  ["Keeper's Oblation", "Benevolence"], ["Dead Ringer", "Graveturn Bell"],
  ["Rod of Enervation", "Sable Edge"], ["Feast of Entropy", "Vile Communion"],
  ["Aerisvane's Wings", "Pledge of Absolution"],
]);
const updateTitle = "Уточнения от 8 декабря";
const slug = s => clean(s).toLowerCase().replace(/[^a-z0-9 -]/g, "").trim().replace(/ +/g, "-").replace(/-+/g,"-");
const scopes = new Map(sections.map(s => [s.id,s]));
let group = "";
function readUpdate(node, parent = null) {
  if (node.type === "spoiler") {
    for (const child of node.content ?? []) readUpdate(child);
    return;
  }
  if (node.type === "paragraph" || node.type === "heading") {
    const name=clean(textOf(node));
    if (name && !/^Updates for /i.test(name)) group=name;
    return;
  }
  if (node.type !== "bulletList" && node.type !== "orderedList") return;
  for (const item of node.content ?? []) {
    const label=clean(item.content.filter(x=>!["bulletList","orderedList"].includes(x.type)).map(textOf).join(" "));
    if(!label) continue;
    const id="updated-patch-notes:"+String(updates.length+1).padStart(3,"0");
    const anchor = slug(group);
    const section = scopes.get(anchor);
    updates.push({id,anchor:"updated-patch-notes",scope:anchor, group:section?.title ?? group,category:section?.category ?? "updates",parent,type:"list",text:label,entries:[]});
    for(const nested of item.content) if(nested.type==="bulletList" || nested.type==="orderedList") readUpdate(nested,id);
  }
}
for(const node of updateIndex < 0 ? [] : root.slice(updateIndex+1)) readUpdate(node);
if(updates.length) sections.push({id:"updated-patch-notes",title:updateTitle,category:"updates",count:updates.length});

const originalPoints = new Map(ledger.points.map(point => [point.id, point]));
function getItemRename(point) {
  const parent = originalPoints.get(point.parent);
  if (parent?.anchor !== "unique-items") return null;
  const from = parent.text.match(/^Reworked Unique item: (.+?)\.?$/i)?.[1];
  const to = point.text.match(/^Has been renamed to (.+?)(?:, and |\.$|$)/i)?.[1];
  return from && to && from !== to ? {from, to} : null;
}

const patch = [...ledger.points, ...updates].map(({id,anchor,parent,category,text,group,scope,entries}) => {
  const included = sanitize(text,anchor);
  const rename = getItemRename({parent,text});
  return {id,anchor,parent,category,text:included,group,scope,entities:entries,...(rename ? {rename} : {})};
});
function sanitize(text,anchor) {
  if(anchor==="updated-patch-notes") return text;
  if(anchor==="unique-items"||anchor==="item-changes"){
    for(const [old,name] of replacements) text=text.replaceAll(old,name);
  }
  return text;
}
// In the earlier paragraph arc/snap were not the new Gemling variants; preserve distinct effects.
const entities=index.entries.map(r=>{
  const en=replacements.get(r.en)??r.en;
  return {id:r.id,en,title:en===r.en?r.title:en,type:r.typeLabel,sourceIds:r.sourceIds,
    locale:en===r.en?r.locale:null, aliases:en===r.en?[]:[r.en]};
});
if (fs.existsSync(addendumInput)) {
  const addendum=JSON.parse(fs.readFileSync(addendumInput,"utf8")).data;
  if (!addendum?.author?.staff || addendum.id !== source.id) throw Error("Invalid GGG addendum source");
  foldDecember10Addendum(addendum,{sections,patch,entities},textOf);
}
if (fs.existsSync(launchInput)) {
  const launch = JSON.parse(fs.readFileSync(launchInput,"utf8")).data;
  if (!launch?.author?.staff || launch.id !== source.id) throw Error("Invalid GGG launch addendum source");
  foldDecember11Addendum(launch,{sections,patch,entities},textOf);
}
const anchors = new Set(sections.map(s=>s.id));
if(new Set(patch.map(p=>p.id)).size!==patch.length || patch.some(p=>!anchors.has(p.anchor)||!p.text)) throw Error("Invalid patch ledger");
fs.writeFileSync(out,JSON.stringify({sections,patch,entities,officialUrl:ledger.officialUrl,relatedLanguages:source.relatedLanguages??[],updateCount:updates.length}));
console.log(patch.length+" text units; "+updates.length+" December 8 addenda; "+sections.length+" sections.");
for(const p of patch)if(/^(?:Armour Break and Fully|Armour Breaker:|Essence Drain:|Cast on Critical:)|Opening Blows|Updated/i.test(p.text)&&p.text.length<620)console.log(p.id,p.text.slice(0,175));
