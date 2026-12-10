import assert from "node:assert/strict";
import fs from "node:fs";
import {sectionHighlights} from "../public/patch-sections.js";
const base = new URL("../public/",import.meta.url);
const read = file => fs.readFileSync(new URL(file,base),"utf8");
const html = read("index.html");
const head = html.split("</head>")[0];
const staticHighlights = html.match(/<div id="patch-highlights" class="p-highlights">([\s\S]*?)<div class="p-home-links">/u)?.[1];
assert.ok(staticHighlights, "Render usable overview in initial HTML");
const patch = JSON.parse(read("patch-data.json"));
const ids = new Set(patch.patch.map(p => p.id));
assert.equal([...staticHighlights.matchAll(/<li class="p-section-key">/gu)].length,sectionHighlights.length);
for (const [title,,links] of sectionHighlights) {
  assert.ok(staticHighlights.includes(title));
  for (const [,id] of links) { assert.ok(ids.has(id)); assert.ok(staticHighlights.includes('href="#change-' + id + '"')); }
}
const moduleGraph = new Set();
function visit(file) {
  for (const [,dep] of read(file).matchAll(/^import .+ from "\.\/([a-z0-9.-]+\.js)";/gmu)) {
    if (moduleGraph.has(dep)) continue;
    moduleGraph.add(dep);
    visit(dep);
  }
}
visit("patch-reader.js");
const modules = [...head.matchAll(/<link rel="modulepreload" href="\.\/([^"]+)">/gu)].map(match=>match[1]);
assert.deepEqual([...modules].sort(),[...moduleGraph].sort(),"Preload each module required for reader startup once");
const data = [...head.matchAll(/<link rel="preload" as="fetch" href="\.\/([^"]+)" crossorigin>/gu)].map(match=>match[1]);
const startup = [...read("patch-reader.js").slice(read("patch-reader.js").indexOf("const atlasPayload =")).matchAll(/atlasFetchPayload\("\.\/([^"]+(?<!\.local)\.json)"/gu)].map(match=>match[1]);
assert.deepEqual([...data].sort(),startup.sort(),"Preload each primary data request, not local fallback files");
const standalone = new URL("../patch-1.0.html",import.meta.url);
if (fs.existsSync(standalone)) assert.doesNotMatch(fs.readFileSync(standalone,"utf8"),/<link rel="(?:modulepreload|preload)"/u);
console.log("Startup: all module/data preloads match real requests; no hints in standalone preview.");
