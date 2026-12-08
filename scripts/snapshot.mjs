import fs from "node:fs";
const read=(path)=>fs.readFileSync("public/"+path,"utf8");
const escape=(s)=>s.replaceAll("<","\\u003c");
const json=escape(JSON.stringify({data:JSON.parse(read("data.json")),index:JSON.parse(read("index.json")),aliases:JSON.parse(read("search-aliases.json"))}));
const inlineSocialIcons=(html)=>html.replace(
 /src="\.\/(social\/[a-z-]+\.(svg|png))"/gu,
 (_, path, ext)=>'src="data:image/'+(ext==="svg"?"svg+xml":ext)+';base64,'+fs.readFileSync("public/"+path).toString("base64")+'"'
);
const app=read("app.js").replace('import { createSearch } from "./search.js";', "")
 .replace('import { buildReadingSections } from "./patch-sections.js";', "");
const html=read("index.html")
 .replace('<link rel="stylesheet" href="./styles.css">',()=>'<style>'+read("styles.css")+'</style>')
 .replace('<script type="module" src="./app.js"></script>',"")
 .replace('</body>',()=>'<script type="application/json" id="embedded-data">'+json+'</script><script type="module">'+read("search.js")+"\n"+read("patch-sections.js")+"\n"+app+'</script></body>');
fs.writeFileSync("atlas.html",inlineSocialIcons(html));

const summary=read("summary.html")
 .replace('<link rel="stylesheet" href="./styles.css">',()=>'<style>'+read("styles.css")+'</style>')
 .replace('<link rel="stylesheet" href="./summary.css">',()=>'<style>'+read("summary.css")+'</style>')
 .replace('<script type="module" src="./summary.js"></script>',()=>'<script type="module">'+read("summary.js")+'</script>')
 .replace(/src="\.\/(ascendancy\/[a-z0-9-]+\.webp)"/gu, (_, path)=>'src="data:image/webp;base64,'+fs.readFileSync("public/"+path).toString("base64")+'"')
 .replaceAll('href="./#changes"', 'href="./atlas.html#changes"')
 .replaceAll('href="./"', 'href="./atlas.html"');
fs.writeFileSync("summary.html",inlineSocialIcons(summary));
