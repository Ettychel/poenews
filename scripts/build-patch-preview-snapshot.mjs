import fs from "node:fs";

const read = path => fs.readFileSync("public/" + path, "utf8");
const readJson = path => JSON.parse(read(path));
const localCards = "public/patch-game-cards.local.json";
const editorial = readJson("patch-notes-editorial.json");
const patchPayload = [readJson("patch-data.local.json"), editorial, readJson("search-aliases.json"),
  fs.existsSync(localCards) ? JSON.parse(fs.readFileSync(localCards, "utf8")) : {},
  readJson("patch-card-overrides.json")];
const inlineJson = (id, value) => '<script type="application/json" id="' + id + '">' +
  JSON.stringify(value).replaceAll("<", "\\u003c") + "</script>";
const mediaTypes = {svg:"svg+xml", png:"png", webp:"webp", jpg:"jpeg"};
const asset = path => {
  const format = path.split(".").at(-1);
  return "data:image/" + mediaTypes[format] + ";base64," + fs.readFileSync("public/" + path).toString("base64");
};
const embedAssets = html => html.replace(/src="\.\/((?:social|ascendancy-ru)\/[A-Za-z0-9_-]+\.(?:svg|png|webp))"/gu, (_, path) => 'src="' + asset(path) + '"');
const inlineStyles = html => html.replace(/<link rel="stylesheet" href="\.\/([a-z0-9-]+\.css)">/gu, (_, path) => "<style>" + read(path) + "</style>");
const escapeScript = code => code.replace(/<\/script/gi, "<\\/script");

/** Bundle our local named imports in isolated scopes for direct file:// browsing. */
function bundle(entry) {
  const chunks = new Map();
  function visit(path) {
    if (chunks.has(path)) return;
    if (!/^[\w.-]+\.js$/u.test(path)) throw Error("Unexpected module: " + path);
    let code = read(path);
    code = code.replace(/^import\s*\{([^}]+)\}\s*from\s*["']\.\/([^"']+)["'];?\s*$/gmu, (line, names, dependency) => {
      visit(dependency);
      const destructuring = names.split(",").filter(v => v.trim()).map(v => v.trim().replace(/\s+as\s+/u, ":")).join(",");
      return "const {" + destructuring + "} = modules[" + JSON.stringify(dependency) + "];";
    });
    const exports = [];
    code = code.replace(/^export\s+(?=(?:const|let|function|class)\s+([A-Za-z_$][\w$]*))/gmu, (match, name) => {
      exports.push(name);
      return "";
    });
    code = code.replace(/^export\s*\{([^}]+)\}\s*;?\s*$/gmu, (match, names) => {
      for (const word of names.split(",").map(s => s.trim()).filter(Boolean)) exports.push(word);
      return "";
    });
    if (/^\s*(import |export )/mu.test(code)) throw Error("Unsupported module syntax in " + path);
    const inner = path === entry ? code : "modules[" + JSON.stringify(path) + "]=(()=>{\n" + code + "\nreturn {" + exports.join(",") + "};\n})();";
    chunks.set(path, inner);
  }
  visit(entry);
  return escapeScript("const modules=Object.create(null);\n" + [...chunks.values()].join("\n"));
}

const localTrees = Object.fromEntries(fs.readdirSync("public/ascendancy-ru")
  .filter(name => /^(?:Knight|Master|Assassin|Infiltrator)[1-5]_RU\.webp$/u.test(name))
  .map(name => [name, asset("ascendancy-ru/" + name)]));
const standalonePatch = embedAssets(inlineStyles(read("index.html")))
  .replace(/^<link rel="(?:modulepreload|preload)"[^>]*>\r?\n/gmu, "")
  .replace('<script type="module" src="./patch-reader.js"></script>', "")
  .replaceAll('href="./"', 'href="./patch-1.0.html"')
  .replace(/<script src="\.\/patch-route\.js(?:\?v=\d+)?"><\/script>/u, "")
  .replaceAll('href="./summary/"', 'href="./summary.html"')
  .replaceAll('href="./drops/"', 'href="./drops.html"')
  .replace('<body class="patch-page">', '<body class="patch-page" data-summary-url="./summary.html">')
  .replace("</body>", () => inlineJson("patch-section-assets", localTrees) +
    inlineJson("patch-embedded", patchPayload) + '<script type="module">' + bundle("patch-reader.js") + "</script></body>");
fs.writeFileSync("patch-1.0.html", standalonePatch);

const standaloneSummaryHtml = read("summary/index.html")
  .replaceAll('href="../drops/"', 'href="./drops.html"')
  .replaceAll('href="../"', 'href="./patch-1.0.html"')
  .replaceAll('href="./"', 'href="./summary.html"')
  .replace(/(href|src)="\.\.\//gu, '$1="./');
const standaloneSummary = embedAssets(inlineStyles(standaloneSummaryHtml))
  .replaceAll('href="./ascendancy-ru/', 'href="./public/ascendancy-ru/')
  .replace('<script type="module" src="./summary.js"></script>', "")
  .replace('<body class="brief">', '<body class="brief" data-patch-reader="./patch-1.0.html">')
  .replace("</body>", () => inlineJson("summary-links", {summaryLinks:editorial.summaryLinks, sectionTitles:editorial.sectionTitles}) +
    '<script type="module">' + bundle("summary.js") + "</script></body>");
fs.writeFileSync("summary.html", standaloneSummary);
const standaloneDropsHtml = read("drops/index.html")
  .replaceAll('href="../summary/"', 'href="./summary.html"')
  .replaceAll('href="../"', 'href="./patch-1.0.html"')
  .replaceAll('href="./"', 'href="./drops.html"')
  .replace(/(href|src)="\.\.\//gu, '$1="./')
  .replace(/src="\.\/([a-z0-9-]+\.(?:jpg|webp))"/gu, (_, name) => 'src="' + asset("drops/" + name) + '"');
const standaloneDrops = embedAssets(inlineStyles(standaloneDropsHtml))
  .replace('<script defer src="./drops-time.js"></script>', "")
  .replace("</body>", () => "<script>" + escapeScript(read("drops-time.js")) + "</script></body>");
fs.writeFileSync("drops.html", standaloneDrops);
console.log("Standalone previews: patch-1.0.html, summary.html, and drops.html");
