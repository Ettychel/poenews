import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => fs.readFileSync(path,"utf8");
const page = read("public/drops/index.html");
const hours = [...page.matchAll(/<time datetime="([^"]+)">/gu)].map(match=>new Date(match[1]).toISOString());
assert.deepEqual(hours,[
  "2026-12-11T19:00:00.000Z","2026-12-19T10:59:00.000Z",
  "2026-12-19T11:00:00.000Z","2026-12-26T10:59:00.000Z",
  "2026-12-11T19:00:00.000Z","2026-12-26T10:59:00.000Z",
]);
for (const required of [
  "https://pathofexile2.com/ru/community/post/998",
  "https://ru.pathofexile.com/my-account/twitch",
  "https://www.twitch.tv/drops/inventory",
  "3 часа суммарно","Ещё 3 часа","2 платные подписки Twitch","Prime не засчитывается",
]) assert.ok(page.includes(required),required);
assert.doesNotMatch(page,/dashboard\.twitch\.tv\/drops|Как подключить Twitch Drops на моём канале/u);
assert.ok(fs.statSync("public/drops/release-banner.jpg").size>0);
for (const [id,name] of [["week-1","sumka"],["week-2","kolokol"],["support-a-streamer","pet"]]) {
  const block = page.split('id="' + id + '"')[1].split("</article>")[0];
  assert.ok(block.includes('src="./' + name + '.webp"'),id);
  assert.ok(fs.statSync("public/drops/" + name + ".webp").size < 256_000,name);
}
assert.match(read("public/index.html"),/href="\.\/drops\/">Twitch Drops/u);
assert.match(read("public/summary/index.html"),/href="\.\.\/drops\/">Twitch Drops/u);
if (fs.existsSync("drops.html")) {
  for (const local of ["patch-1.0.html","summary.html"]) assert.match(read(local),/href="\.\/drops\.html">Twitch Drops/u);
  const local = read("drops.html");
  assert.match(local,/src="data:image\/jpeg;base64,/u);
  assert.equal((local.match(/class="drops-reward" src="data:image\/webp;base64,/gu)??[]).length,3);
  assert.match(local,/href="\.\/summary\.html"/u);
  assert.match(local,/href="\.\/patch-1\.0\.html"/u);
}
console.log("Twitch Drops: three reward windows, viewer-only FAQ, navigation and standalone preview verified.");
