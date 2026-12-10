import { readFileSync, writeFileSync } from "node:fs";

const [officialPath, localePath, indexPath = "public/index.json", ledgerPath] = process.argv.slice(2);
if (!officialPath || !localePath) {
  throw new Error("Usage: node scripts/build-official-index.mjs post-683.json official-index-names.json [index.json] [private-coverage.json]");
}

const load = (path) => JSON.parse(readFileSync(path, "utf8"));
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
const url = "https://pathofexile2.com/community/post/683";
const post = load(officialPath).data;
if (post?.author?.staff !== true || !post.title.includes("1.0.0") || post.content.type !== "doc") {
  throw new Error("Expected GGG's staff-authored 1.0.0 patch notes.");
}

const sections = {
  "content-update-100-path-of-exile-2-full-release": ["s1", "Полный релиз и ранний доступ"],
  "the-complete-six-act-campaign": ["s1", "Кампания из шести актов"],
  "conquerors-of-wraeclast-league": ["s3", "Лига «Завоеватели Рэкласта»"],
  "new-platforms-and-languages": ["s2", "Новые платформы и языки"],
  "new-class-the-duelist": ["s2", "Новый класс: Дуэлянт"],
  "new-class-the-shadow": ["s2", "Новый класс: Тень"],
  "other-new-skills": ["s2", "Другие новые умения"],
  "unique-items": ["s12", "Уникальные предметы"],
  "player-changes": ["s7", "Персонаж и бой"],
  "ascendancy-changes": ["s8", "Общие изменения восхождений"],
  "passive-skill-tree-changes": ["s9", "Дерево пассивных умений"],
  "skill-changes": ["s10", "Общие изменения умений"],
  "support-gem-changes": ["s11", "Камни поддержки"],
  "item-changes": ["s13", "Предметы"],
  "endgame-changes": ["s4", "Эндгейм"],
  "league-changes": ["s5", "Механики лиг"],
  "monster-changes": ["s14", "Монстры"],
  "quest-changes": ["s15", "Задания"],
  "user-interface-changes": ["s16", "Интерфейс"],
  "microtransaction-changes": ["s17", "Косметические эффекты"],
  "general-changes-and-improvements": ["s6", "Общие улучшения"],
  "bug-fixes": ["s18", "Исправления ошибок"],
};
const skillSections = {
  bow: "Луки", crossbow: "Арбалеты", elemental: "Стихийные умения", mace: "Булавы",
  occult: "Оккультные умения", primal: "Первобытные умения", spear: "Копья",
  quarterstaff: "Боевые посохи", kalguuran: "Калгууранские умения", spirit: "Умения духа",
  item: "Умения от предметов",
};
const bugSections = {
  character: "Персонаж", "skill-gems": "Камни умений", monsters: "Монстры",
  "support-gems": "Камни поддержки", "ascendancy-classes": "Классы восхождения",
  "passive-skill-tree": "Дерево пассивных умений", items: "Предметы", campaign: "Кампания",
  endgame: "Эндгейм", leagues: "Лиги", "user-interface": "Интерфейс",
  microtransactions: "Косметические эффекты", audio: "Звук",
};
const headings = {};
const ledger = [];
const rows = new Map();
const locale = load(localePath);
const normalize = (value) => value.replaceAll("’", "'").toLowerCase();
const slug = (value) => normalize(value).replace(/[^a-z0-9 -]/g, "").trim().replace(/ +/g, "-").replace(/-+/g, "-");
const clean = (value) => value.replace(/\s+/gu, " ").trim();
const getText = (node) => {
  if (node.type === "text") return node.text;
  if (node.type === "hardBreak") return " ";
  const value = (node.content ?? []).map(getText).join("");
  return node.type === "paragraph" ? value + " " : value;
};
const isList = (node) => node.type === "bulletList" || node.type === "orderedList";
let anchor;
let top;
const addedSupportOrdinals = new Map([
  ["New Lineage Support: Sin's Lament.", 304],
  ["New Support: Sand and Death.", 305],
]);
let insertedSupportCount = 0;

function heading(node) {
  const title = clean(getText(node));
  anchor = slug(title);
  if (headings[anchor]) throw new Error(`Duplicate official anchor: ${anchor}`);
  const skill = anchor.match(/^(.*)-skill-changes$/)?.[1];
  const bug = anchor.match(/^bug-fixes-(.*)$/)?.[1];
  const rule = sections[anchor] ?? (skillSections[skill] && ["s10", skillSections[skill]])
    ?? (bugSections[bug] && ["s18", bugSections[bug]])
    ?? (node.attrs.level === 3 && top === "ascendancy-changes" && ["s8", title]);
  if (!rule) throw new Error(`Unclassified patch heading: ${title}`);
  if (node.attrs.level < 3) top = anchor;
  const [category, translatedTitle] = rule;
  headings[anchor] = { id: anchor, title: translatedTitle, category, count: 0 };
}

function add(raw, path, parent, type) {
  const text = clean(raw);
  if (!text) return parent;
  const section = headings[anchor];
  let ordinal = ++section.count;
  // GGG inserted Ravenous Swarm before two previously published links.
  if (anchor === "spirit-skill-changes") {
    if (text.startsWith("Ravenous Swarm:")) ordinal = 19;
    else if (text.startsWith("Trail of Caltrops:")) ordinal = 17;
    else if (text.startsWith("Wind Dancer:")) ordinal = 18;
  }
  // New support entries occupy fresh IDs without shifting the original 303.
  if (anchor === "support-gem-changes") {
    const newOrdinal = addedSupportOrdinals.get(text);
    if (newOrdinal) {
      ordinal = newOrdinal;
      insertedSupportCount++;
    } else {
      ordinal -= insertedSupportCount;
    }
  }
  const id = `${anchor}:${String(ordinal).padStart(3, "0")}`;
  ledger.push({ id, anchor, path, parent, category: section.category, type, text, entries: [] });
  return id;
}

function readList(node, path, parent = null) {
  for (const [index, item] of node.content.entries()) {
    if (item.type !== "listItem") throw new Error(`Unexpected list content: ${item.type}`);
    const itemPath = [...path, index];
    const id = add(item.content.filter((part) => !isList(part)).map(getText).join(""), itemPath, parent, "list");
    for (const [childIndex, part] of item.content.entries()) {
      if (isList(part)) readList(part, [...itemPath, childIndex], id);
    }
  }
}

function readNode(node, path) {
  if (node.type === "heading") heading(node);
  else if (isList(node)) readList(node, path);
  else if (node.type === "paragraph" || node.type === "blockquote") add(getText(node), path, null, "prose");
  else for (const [index, child] of (node.content ?? []).entries()) readNode(child, [...path, index]);
}

for (const [index, child] of post.content.content.entries()) readNode(child, [index]);

const classifications = {
  class: "Игровой класс",
  ascendancy: "Класс восхождения",
  ascendancyPassive: "Пассивное умение восхождения",
  passive: "Пассивное умение",
  support: "Камень поддержки",
  lineage: "Камень поддержки наследия",
  skill: "Умение",
  unique: "Уникальный предмет",
  item: "Предмет",
  area: "Область",
  atlas: "Атлас",
  league: "Лига",
  monster: "Монстр",
  quest: "Задание",
  effect: "Косметический эффект",
  platform: "Платформа",
};
const descriptors = {
  new: "Добавлено в 1.0.",
  changed: "Изменения в 1.0.",
  reworked: "Переработано в 1.0.",
  rebalanced: "Изменён баланс в 1.0.",
  unavailable: "Больше нельзя получить.",
  fix: "Исправление в 1.0.",
  rename: "Переименовано:",
};
const nameWord = "(?:\\.{3})?[A-Z][\\p{L}\\p{N}'’+.!–-]*";
const nameGrammar = `(?:\\.\\.\\.and|${nameWord}|[IVX]+|[0-9]+)(?: (?:${nameWord}|of|the|to|on|at|and|in|a|an|for|by|from|with|or|[IVX]+|[0-9]+))*`;
const properName = new RegExp(`^${nameGrammar}$`, "u");
const deniedNames = new Set(["Quality", "Previously", "Now", "Damage", "Mac", "Player", "Mana", "Life", "Reminder", "Note", "Skills", "New", "Attack Speed", "Energy Shield", "Cooldown Reduction", "Old", "New Values", "Players", "General", "Desecrated Modifiers", "Fine Belt Implicit Modifier", "Iron Rune Bonded Modifiers on Wand or Staff", "Poison", "Impale"]);

const acceptedName = (name) => (name === "macOS" || properName.test(name) || /^(?:[A-Z][\p{L}]+), the [A-Z][\p{L}]+$/u.test(name)) && !deniedNames.has(name) && name.length <= 78;
const plainName = (name) => name.trim().replace(/(?<!\.)\.$/u, "");
const splitNames = (value) => {
  const result = [];
  for (const part of value.split(/,\s*(?:and )?| and /u)) {
    const name = plainName(part);
    if (/^[IVX]+$/u.test(name) && result.length > 0) {
      result.push(`${result.at(-1).replace(/ [IVX]+$/u, "")} ${name}`);
    } else result.push(name);
  }
  return result.every(acceptedName) ? result : [];
};
const entryIds = new Set();
const childOf = new Map(ledger.map((entry) => [entry.id, entry]));
const dictionary = Object.entries(locale).filter(([, entry]) => entry.classification !== "class" && entry.en.length > 4)
  .sort((a, b) => b[0].length - a[0].length);

function addEntry(point, name, classification, action = "changed", renamed = "") {
  const en = plainName(name);
  if (!acceptedName(en)) return;
  const key = `${point.category}:${normalize(en)}`;
  const loc = locale[normalize(en)];
  const title = loc?.title || en;
  let row = rows.get(key);
  if (!row) {
    const id = `ggg-683-${point.category}-${slug(en)}`;
    if (entryIds.has(id)) throw new Error(`Catalog slug collision: ${name}`);
    entryIds.add(id);
    row = {
      id, category: point.category, source: "patch", kind: action === "new" ? "new" : "index",
      title, en, text: "", url: `${url}#${point.anchor}`, locale: loc?.url ?? null,
      tags: [], delta: [], placeholder: false, sections: [], typeLabel: classifications[classification] ?? null,
      actions: [], sourceIds: [],
    };
    rows.set(key, row);
  }
  if (action === "new") row.kind = "new";
  if (classification && !row.typeLabel) row.typeLabel = classifications[classification];
  if (!row.sections.some(({ id }) => id === point.anchor)) {
    row.sections.push({ id: point.anchor, title: headings[point.anchor].title });
  }
  if (!row.sourceIds.includes(point.id)) row.sourceIds.push(point.id);
  if (!point.entries.includes(row.id)) point.entries.push(row.id);
  const renamedName = renamed ? plainName(renamed) : "";
  const renameLabel = renamedName ? (locale[normalize(renamedName)]?.title || renamedName) : "";
  if (renamedName && !row.tags.includes(renamedName)) row.tags.push(renamedName);
  const note = action === "rename" ? `${descriptors.rename} ${renameLabel}.` : descriptors[action];
  if (!row.actions.includes(note)) row.actions.push(note);
}

const newPattern = /^(New(?: (?:Ascendancy|(?:[^:]+ )?Skill|Lineage Support|Support(?: Gem)?|Unique item))|(?:Reworked|Rebalanced) Unique item): ([^\n]+)$/iu;
const classPattern = /^Added a new playable character class, the (Duelist|Shadow)\.$/iu;
const suffixItem = /^(?:The Implicit Modifier (?:on |for (?:the )?)|The )?(.+?) (?:now (?:has|have|grants?|deals?|provides?|additionally|no longer)|(?:is|are|has|have) now |has been (?:renamed|replaced)|can no longer|no longer)/u;
const itemType = /\b(?:Amulet|Axe|Belt|Bow|Boots|Circlet|Claw|Coat|Crossbow|Crown|Dagger|Focus|Gloves|Greathammer|Greatclub|Hammer|Hat|Helmet|Hood|Jacket|Maul|Mace|Orb|Pick|Plate|Quiver|Raiment|Ring|Robe|Sabre|Sceptre|Shield|Shoes|Spear|Staff|Sword|Talismans?|Quarterstaff|Wand|Warhammer|Warpick)\b/u;
const ascendancySuffix = / Ascendancy (?:Passive )?Skills?\b/u;
const newAscendancy = /^Added a new (?:multi-choice )?Ascendancy Passive Skill, ([^,.]+)[,.]/u;
const ascendancyLead = /(?:^The | (?:granted by(?: the)?|from the|by the) )/gu;
const namedPassive = new RegExp(`(?:The |a new Passive Skill, )(${nameGrammar})(?: (?:Keystone|Notable) Passive Skill| Keystone|, (?:which|this))`, "u");

function actionFor(value) {
  if (/^(can no longer be obtained|is no longer obtainable|can not be obtained)\b/iu.test(value)) return "unavailable";
  if (/^(?:has|have) been reworked\b/iu.test(value)) return "reworked";
  return "changed";
}
function prefixNames(point, classification) {
  const match = point.text.match(/^([^:]{1,140}):\s+(.+)$/u);
  if (!match) return;
  const names = splitNames(match[1]);
  const rename = match[2].match(new RegExp(`^Has been renamed to (${nameGrammar})(?=,|\\.|$)`, "u"));
  for (const name of names) {
    addEntry(point, name, classification, rename ? "rename" : actionFor(match[2]), rename?.[1]);
  }
}
function dictionaryNames(point) {
  // A verified, previously in-game name can match a mention in an official patch statement.
  // Never interpret a patch noun phrase as an entity merely because it uses Title Case.
  const buffer = normalize(point.text).split("");
  for (const [key, entity] of dictionary) {
    let spot = buffer.join("").indexOf(key);
    if (spot === -1) continue;
    const glyph = /[\p{L}\p{N}-]/u;
    if (glyph.test(buffer[spot - 1] ?? "") || glyph.test(buffer[spot + key.length] ?? "")) continue;
    addEntry(point, entity.en, entity.classification, point.category === "s18" ? "fix" : "changed");
    buffer.fill(" ", spot, spot + key.length);
  }
}

for (const point of ledger) {
  const { text, category, parent } = point;
  const fresh = text.match(newPattern);
  const playerClass = text.match(classPattern);
  if (playerClass) addEntry(point, playerClass[1], "class", "new");
  else if (fresh && !fresh[2].includes(":")) {
    const prefix = fresh[1].toLowerCase();
    const classification = prefix.includes("unique") ? "unique"
      : prefix.includes("lineage") ? "lineage"
      : prefix.includes("support") ? "support" : prefix.includes("ascendancy") ? "ascendancy" : "skill";
    addEntry(point, fresh[2], classification, prefix.startsWith("rebalanced") ? "rebalanced" : prefix.startsWith("reworked") ? "reworked" : "new");
  } else if (category === "s10" || category === "s11") {
    prefixNames(point, category === "s10" ? "skill" : "support");
  } else if (category === "s8") {
    const freshPassive = text.match(newAscendancy)?.[1];
    if (freshPassive) addEntry(point, freshPassive, "ascendancyPassive", "new");
    const suffix = text.match(ascendancySuffix);
    if (suffix) {
      const prefix = text.slice(0, suffix.index);
      const intro = [...prefix.matchAll(ascendancyLead)].at(-1);
      const label = intro ? prefix.slice(intro.index + intro[0].length) : prefix;
      for (const name of splitNames(label)) {
        const description = text.slice(suffix.index + suffix[0].length).trim();
        addEntry(point, name, "ascendancyPassive", actionFor(description));
      }
    }
    if (parent && point.anchor === "gemling-legionnaire") prefixNames(point, "skill");
  } else if (category === "s9" || point.anchor === "bug-fixes-passive-skill-tree") {
    const match = text.match(namedPassive);
    if (match) addEntry(point, match[1], "passive", category === "s18" ? "fix" : "changed");
  } else if (category === "s13") {
    const match = text.match(suffixItem);
    if (match) {
      for (const name of splitNames(match[1]).filter((name) => itemType.test(name))) addEntry(point, name, "item");
    }
  }
  if (!point.entries.length && parent && category === "s12") {
    const item = childOf.get(parent);
    const match = item.text.match(newPattern);
    if (match?.[1].includes("Unique item")) {
      const label = match[1];
      addEntry(point, match[2], "unique", label.startsWith("Rebalanced") ? "rebalanced" : label.startsWith("New") ? "new" : "reworked");
    }
  }
  if (point.anchor === "new-platforms-and-languages" && /^Added support for macOS,/u.test(text)) {
    // Official casing is meaningful for brand names.
    addEntry(point, "macOS", "platform", "new");
  }
  if (point.anchor === "conquerors-of-wraeclast-league") {
    addEntry(point, "Conquerors of Wraeclast", "league", "new");
  }
  if (category === "s4") {
    const maps = text.match(/^The following Maps can now be failed,.*?: (.+)\.$/u);
    for (const name of maps ? splitNames(maps[1]) : []) addEntry(point, name, "area");
    const option = text.match(/(?:Doryani's|Jado's) (.*?) Atlas Master Option/u);
    if (option) addEntry(point, option[1], "atlas");
    for (const name of ["Core Atlas Tree", "The Immured Fury", "Twilight Reliquary", "Corrupted Precursor Beacon", "Azmeri Bloodline"]) {
      if (text.includes(name)) addEntry(point, name, "atlas");
    }
  }
  if (category === "s5") {
    const omens = text.match(/^The following Ritual Omens are no longer obtainable: (.+)\.$/u);
    for (const name of omens ? splitNames(omens[1]) : []) addEntry(point, name, "item", "unavailable");
    for (const name of ["The Aberration", "Dormant Burrower", "Simulacrum Splinter", "Amanamu's Void Omens", "Summoning Circle", "Audience with the King"]) {
      if (text.includes(name)) addEntry(point, name, null);
    }
  }
  if (category === "s14") {
    const name = text.match(/^(.+?) (?:in the Trial|now has)/u)?.[1];
    if (name) addEntry(point, name, "monster");
  }
  if (category === "s15") {
    const removed = text.match(/^The following Quests have been disabled .*?: (.+)\.$/u);
    for (const name of removed ? splitNames(removed[1]) : []) addEntry(point, name, "quest", "unavailable");
    const quest = text.match(/^The (.+?) Quest in Act/u);
    if (quest) addEntry(point, quest[1], "quest");
  }
  if (category === "s17") {
    const effect = text.match(/^(.+?) Microtransactions have been renamed to (.+?) and now apply/u);
    if (effect) addEntry(point, effect[1], "effect", "rename", effect[2]);
    for (const name of ["ExileCon 2023 Hideout", "Talisman of the Victor"]) {
      if (text.includes(name)) addEntry(point, name, "effect");
    }
  }
  if (point.entries.length === 0 && point.type === "list") dictionaryNames(point);
  point.disposition = point.entries.length ? "catalog" : "official-section";
}

const entries = [...rows.values()].map(({ actions, ...row }) => ({
  ...row,
  text: actions.filter((action) => actions.length === 1 || action !== descriptors.changed).join(" "),
}));
const sectionAnchors = {};
for (const { category, ...section } of Object.values(headings)) (sectionAnchors[category] ??= []).push(section);
const classifiedCount = ledger.filter((point) => point.entries.length).length;
const coverage = {
  total: ledger.length, linkedToCatalog: classifiedCount,
  linkedToSection: ledger.length - classifiedCount, categories: Object.keys(sectionAnchors).length,
  sections: Object.keys(headings).length,
};
writeFileSync(indexPath, JSON.stringify({ officialUrl: url, officialCoverage: coverage, sectionAnchors, entries }) + "\n");
if (ledgerPath) save(ledgerPath, { officialUrl: url, coverage, points: ledger });
console.log(JSON.stringify({ entries: entries.length, ...coverage }));
