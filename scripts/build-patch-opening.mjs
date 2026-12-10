import fs from "node:fs";
import {sectionHighlights} from "../public/patch-sections.js";

const index = new URL("../public/index.html", import.meta.url);
const opening = /(<div id="patch-highlights" class="p-highlights">)[\s\S]*?(<\/div>\s*<div class="p-home-links">)/u;
const escape = text => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export function writePatchOpening(model) {
  const highlights = sectionHighlights.map(([title, text, related]) => {
    const links = related.map(([label, point]) => {
      const row = model.points.get(point);
      if (!row) throw Error("Missing overview link: " + point);
      return '<a href="#change-' + escape(point) + '">' + escape(label ?? row.name) + "</a>";
    }).join("");
    return '<li class="p-section-key"><h3>' + escape(title) + "</h3><p>" + escape(text)
      + '</p><div class="p-section-key-actions">' + links + "</div></li>";
  }).join("");
  const content = '<section class="p-section-lead"><ul class="p-section-key-list">' + highlights + "</ul></section>";
  const html = fs.readFileSync(index, "utf8");
  if (!opening.test(html)) throw Error("Missing patch overview container");
  fs.writeFileSync(index, html.replace(opening, (_, start, end) => start + content + end));
}
