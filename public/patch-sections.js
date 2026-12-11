const overviewHeading = "content-update-100-path-of-exile-2-full-release";
const nestedSections = new Set(["ascendancy-changes", "skill-changes", "bug-fixes"]);

export function buildReadingSections(sectionAnchors, cards, catalog) {
  const tree = [];
  const byId = new Map();
  for (const [category, headings] of Object.entries(sectionAnchors)) {
    let parent;
    for (const heading of headings) {
      const section = { ...heading, category, children: [], cards: [], names: [] };
      byId.set(section.id, section);
      if (parent) {
        parent.children.push(section);
      } else {
        tree.push(section);
        if (nestedSections.has(section.id)) parent = section;
      }
    }
  }

  for (const row of cards) byId.get(new URL(row.url).hash.slice(1))?.cards.push(row);
  for (const row of catalog) {
    for (const id of new Set((row.sections ?? []).map((section) => section.id))) {
      byId.get(id)?.names.push(row);
    }
  }

  // The GGG H1 is represented by our own page title. Keep its section only if it has content.
  return tree.filter(({ id, count, cards, names }) =>
    id !== overviewHeading || count || cards.length || names.length
  );
}


const sectionClassConfig = {
  duelist: {
    anchor: "new-class-the-duelist",
    title: "Мечи, парирование и стойки",
    intro: "Дуэлянт держит врагов в ближнем бою мечом. Парирование открывает контратаки, а стойки крови и песка меняют действие отдельных умений.",
    highlights: [
      ["Кровавая контратака", "Bloodied Blade вызывает кровавый взрыв по цели после парирования. С зарядом ярости взрыв срабатывает на всех задетых врагах.", "new-class-the-duelist:010"],
      ["Вихрь перенимает стихию", "Cyclone движется вместе с персонажем, перенимает эффект стихийной поверхности и выпускает волны или диски из соответствующей стойки.", "new-class-the-duelist:012"],
      ["Волна и похищение маны", "Arcane Parry заряжается со временем: при полной зарядке успешное парирование выпускает волну и временно даёт оружию похищение маны.", "new-class-the-duelist:007"],
    ],
    trees: ["knight", "master"],
  },
  shadow: {
    anchor: "new-class-the-shadow",
    title: "Кинжалы, ловушки и скрытность",
    intro: "Тень может действовать через засаду, ловушки или призванные тени. Некоторые умения отдельно меняются при применении из скрытности.",
    highlights: [
      ["Подрыв всей цепочки", "Detonate подрывает ловушки в порядке установки. Если использовать из скрытности, каждый подрыв считается атакой из засады.", "new-class-the-shadow:014"],
      ["Отход в скрытность", "Shroud даёт рывок и оставляет на старом месте тень, которая наносит урон и ослепляет врагов.", "new-class-the-shadow:030"],
      ["Извлечение пронзаний", "Blade Vortex извлекает пронзания из целей и превращает их во вращающиеся клинки. Созданные клинки продолжают вращаться после окончания поддержания.", "new-class-the-shadow:008"],
    ],
    trees: ["assassin", "infiltrator"],
  },
};

export const sectionHighlights = [
  ["Кампания завершена", "Акты 5 и 6 добавляют 24 области и 18 уникальных боссов. Интерлюдии убрали, но их содержимое распределили по игре.", [
    ["Новые области", "the-complete-six-act-campaign:002"], ["Что стало с интерлюдиями", "the-complete-six-act-campaign:005"],
  ]],
  ["Карты можно поручать армии", "В лиге набирайте войска и отдавайте командиру камни пути. Отряд зачистит карту и соберёт награды.", [
    ["Как работает поручение", "conquerors-of-wraeclast-league:009"],
  ]],
  ["Два новых класса", "Дуэлянт играет мечами и стойками; Тень использует кинжалы, ловушки и скрытность. У каждого два восхождения.", [
    ["Дуэлянт", "new-class-the-duelist:002"], ["Тень", "new-class-the-shadow:002"],
  ]],
  ["Кровотечение быстрее и дольше", "От того же удара одно кровотечение по монстру наносит в 3,2 раза больше базового урона за полную длительность, без модификаторов.", [
    ["Урон в секунду", "player-changes:008"], ["Длительность на монстрах", "player-changes:009"],
  ]],
  ["Пересчитайте крит-связки", "Критическая уязвимость прибавляет к итоговому шансу, не к базовому. У умения «Сотворение чар при критическом попадании» убрали скрытый множитель набора энергии.", [
    ["Критическая уязвимость", "player-changes:017"], [null, "spirit-skill-changes:005"],
  ]],
  ["Атлас не требует всех карт крепости", "Для полного основного дерева нужно 75 очков. Большинство карт со значками необязательны: очки дают и цели заданий.", [
    ["Дерево Атласа", "endgame-changes:001"], ["Где взять очки", "endgame-changes:002"],
  ]],
];

const sectionTreeSpec = {
  knight: {
    name: "The Knight",
    row: "new-class-the-duelist:003",
    images: [["Knight1_RU","https://web.poecdn.com/public/news/2026-12-08/Knight1.png"],["Knight2_RU","https://web.poecdn.com/public/news/2026-12-08/Knight2.png"]],
    nodes: [
      ["Honourbound", "Открывает Honourbound Blade. В присутствии редкого или уникального монстра даёт 4 доблести каждые 2 секунды, а также 4 доблести за каждые 10 потраченных единиц славы."],
      ["Lead the Crusade", "Умения, требующие славу, получают 3 славы каждые 2 секунды. Выберите один из четырёх бонусов к урону или защите: против одиночного редкого или уникального врага либо в окружении."],
      ["Oathsworn", "Когда срабатывает Honourbound, даёт случайный эффект святилища без урона на 20 секунд."],
      ["Righteous Bastion", "Блокирование даёт защитный эффект Guard на 4 секунды в размере 25% заблокированного урона."],
      ["Glorious Entrance", "Открывает Liberator’s Chariot: атаки накапливают славу, максимум позволяет начать натиск на колеснице. Во время движения действует аура знамени; после натиска знамя остаётся на месте."],
      ["Esteemed Mentor", "Открывает Summon Squire: можно призвать оруженосца-компаньона и дать ему снаряжение."],
      ["Bannerlord", "Даёт выбор одного из пяти знамён: Maraketh, Karui, Vaal, Ezomyte или Kalguuran."],
    ],
  },
  master: {
    name: "The Master at Arms",
    row: "new-class-the-duelist:004",
    images: [["Master1_RU","https://web.poecdn.com/public/news/2026-12-10/Master1.png"],["Master2_RU","https://web.poecdn.com/public/news/2026-12-10/Master2.png"],["Master3_RU","https://web.poecdn.com/public/news/2026-12-10/Master3.png"],["Master4_RU","https://web.poecdn.com/public/news/2026-12-10/Master4.png"],["Master5_RU","https://web.poecdn.com/public/news/2026-12-10/Master5.png"]],
    nodes: [],
  },
  assassin: {
    name: "The Assassin",
    row: "new-class-the-shadow:003",
    images: [["Assassin1_RU","https://web.poecdn.com/public/news/2026-12-08/Assassin_Tree_Part1.png"],["Assassin2_RU","https://web.poecdn.com/public/news/2026-12-08/Assassin_Tree_Part2.png"]],
    nodes: [
      ["Reaper’s Touch", "За убийство редкого или уникального врага даёт по одному накоплению Reaper’s Touch за единицу его силы. Узел также даёт на 15% больше урона против уникальных врагов."],
      ["Soul Collector", "Даёт одно накопление серии убийств за каждую единицу силы убитого врага. После 8 секунд без убийств серия откатывается к последнему достигнутому порогу."],
      ["Lethal Venom", "Ваши отравления наносят урон на 30% быстрее. Обычный яд больше не накладывается на уже поражённую им цель; когда он истекает, есть 20% шанс повторно наложить его как некротическое отравление с немодифицируемой длительностью 20 секунд."],
      ["Prospero’s Blade", "Открывает Soul Contracts. При гибели боссы роняют Prospero’s Coins; можно экипировать до двух таких монет."],
      ["Veil of Night", "Открывает Into the Shadows. Попадания, которые вы отразили, не снимают скрытность."],
      ["Elusive Shade", "Открывает Into the Shadows. Пока вы скрыты, отражаете все попадания."],
      ["First Blood", "Открывает Bloodstalker: переход в скрытность и выбор добычи. Убийство добычи восстанавливает здоровье и выпускает кинжал по другим задетым целям."],
      ["Marked for Death", "Открывает Assassin’s Mark: цель легче обездвижить, а обездвиживание активирует метку и накладывает критическую уязвимость."],
      ["Dark Fortune", "Восстанавливает 3 единицы тьмы в секунду. Созданные вами остатки тьмы также дают 5 накоплений Shadowcloak."],
    ],
  },
  infiltrator: {
    name: "The Infiltrator",
    row: "new-class-the-shadow:004",
    images: [["Infiltrator1_RU","https://web.poecdn.com/public/news/2026-12-08/Infiltrator_Part1.png"],["Infiltrator2_RU","https://web.poecdn.com/public/news/2026-12-08/Infiltrator_Part2.png"]],
    nodes: [
      ["Stolen Sight", "У ослеплённых вами врагов на 30% уменьшен шанс критического удара. Пока ослеплённый враг находится в вашем присутствии, действует Stolen Sight."],
      ["Perfect Crime", "Открывает Scapegoat. 20% урона от попаданий сначала снимается со здоровья ближайшей тени."],
      ["Leave No Trace", "Непостоянные умения огня по области становятся детонаторами. Умения, подорванные детонатором, наносят на 20% больше урона."],
      ["Expert Planning", "Скорость восстановления перезарядки увеличена на 30%. Немгновенные умения получают одно дополнительное применение перезарядки."],
      ["Target: Maligaro’s Workshop", "Проколы становятся призрачными. Урон хаосом по области, нанесённый при их извлечении, накапливает нейротоксин."],
      ["The Grand Heist", "Даёт выбор: предмет Maligaro’s Perfection либо одно из умений Izaro’s Prototype или Cadigan’s Masterwork."],
      ["Target: The Lord’s Labyrinth", "Открывает Dart Traps: когда детонирует одна из ваших помех, умение выпускает дротики с отравлением и увечьем."],
      ["Target: Cadigan’s Forge", "Повышает максимум рунического барьера в зависимости от защиты на нагруднике. Выбранное умение не резервирует ресурсы и эффективнее расходует барьер."],
    ],
  },
};

const sectionFold = (value) => String(value ?? "").normalize("NFKC").toLowerCase().replace(/ё/g, "е").replace(/[‘’]/g, "'");
const sectionRu = /[а-яё]/iu;
const classSkillRow = (row) => row.category === "s2" && /^New (?:.+? )?Skill:/i.test(row.raw);
const classAscendancyRow = (row) => row.category === "s2" && /^New Ascendancy:/i.test(row.raw);
const sectionCollator = new Intl.Collator(["ru", "en"], { sensitivity: "base", numeric: true });
const descriptionSegmenter = new Intl.Segmenter("ru", { granularity: "sentence" });
const sectionGameIndex = new WeakMap();

function sectionGameCards(model) {
  if (sectionGameIndex.has(model)) return sectionGameIndex.get(model);
  const index = new Map();
  for (const card of model.termCards.values()) {
    if (!card.game || card.effect) continue;
    for (const name of [card.en, card.title, card.game.name]) {
      if (name && !index.has(sectionFold(name))) index.set(sectionFold(name), card.game);
    }
  }
  sectionGameIndex.set(model, index);
  return index;
}

function sectionGameSummary(description) {
  const clean = description?.trim();
  if (!clean || !sectionRu.test(clean)) return null;
  const sentences = [];
  let length = 0;
  for (const part of descriptionSegmenter.segment(clean)) {
    const sentence = part.segment.trim();
    if (!sentence) continue;
    if (sentences.length && length + sentence.length > 255) break;
    sentences.push(sentence);
    length += sentence.length + 1;
    if (sentences.length >= 2 && length >= 100) break;
  }
  return sentences.join(" ") || null;
}

export function getPatchRowLead(row, model) {
  const isNewSkill = classSkillRow(row);
  const isNewItem = row.category === "s12" && /^New Unique item:/i.test(row.raw);
  const isNewSupport = row.category === "s11" && /^New (?:Lineage )?Support:/i.test(row.raw);
  if (!isNewSkill && !isNewItem && !isNewSupport) return null;
  const english = row.raw.slice(row.raw.indexOf(":") + 1).trim().replace(/\.$/, "");
  const gameCards = sectionGameCards(model);
  const game = gameCards.get(sectionFold(english)) ?? gameCards.get(sectionFold(row.name));
  const lead = sectionGameSummary(game?.description);
  if (lead) return lead;
  return isNewSkill ? "Появление подтверждено. Проверенного игрового описания пока нет." : null;
}

function makeSectionNode(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function sectionJump(model, row, label) {
  const point = model.points.get(row);
  if (!point) return null;
  const link = makeSectionNode("a", label ?? point.name, "p-section-jump");
  link.href = "#change-" + row;
  return link;
}

function sectionAppend(parent, ...items) {
  parent.append(...items.filter(Boolean));
  return parent;
}

function buildSectionKeyList(items, model) {
  const list = makeSectionNode("ul", null, "p-section-key-list");
  for (const [title, text, links] of items) {
    const row = makeSectionNode("li", null, "p-section-key");
    row.append(makeSectionNode("h3", title), makeSectionNode("p", text));
    const actions = makeSectionNode("div", null, "p-section-key-actions");
    for (const [label, id] of links) sectionAppend(actions, sectionJump(model, id, label));
    if (actions.childElementCount) row.append(actions);
    list.append(row);
  }
  return list;
}

function sectionTreeAsset(asset) {
  return (document.getElementById("patch-embedded") ? "./public/" : "./") + "ascendancy-ru/" + asset;
}

function sectionTreeImage(asset) {
  try {
    const assets = document.getElementById("patch-section-assets");
    const inline = assets && JSON.parse(assets.textContent)[asset];
    if (inline) return inline;
  } catch {
    // The local thumbnail still works if no inline assets are supplied.
  }
  return sectionTreeAsset(asset);
}

function buildSectionTreeCard(data, model) {
  const article = makeSectionNode("article", null, "p-section-tree-card");
  article.append(makeSectionNode("h4", data.name));
  if (data.images.length) {
    const figs = makeSectionNode("div", null, "p-section-tree-images");
    const sources = makeSectionNode("p", null, "p-section-tree-sources");
    sources.append(makeSectionNode("span", "Оригиналы GGG: "));
    data.images.forEach(([asset, original], index) => {
      const link = makeSectionNode("a", null, "p-section-tree-image");
      link.href = sectionTreeAsset(asset + ".png");
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", data.name + ", часть " + (index + 1) + ": открыть перевод в полном размере");
      const image = makeSectionNode("img");
      image.src = sectionTreeImage(asset + ".webp");
      image.alt = "Дерево " + data.name + ", часть " + (index + 1);
      image.loading = "lazy";
      image.decoding = "async";
      image.width = 768;
      image.height = 432;
      link.append(image);
      figs.append(link);
      const source = makeSectionNode("a", String(index + 1));
      source.href = original;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      source.setAttribute("aria-label", data.name + ", оригинал GGG, часть " + (index + 1));
      if (index) sources.append(makeSectionNode("span", " · "));
      sources.append(source);
    });
    article.append(figs, sources);
    if (data.nodes.length) {
      const details = makeSectionNode("details", null, "p-section-tree-text");
      details.append(makeSectionNode("summary", "Узлы со схемы: главное"));
      const dl = makeSectionNode("dl");
      for (const [term, summary] of data.nodes) {
        dl.append(makeSectionNode("dt", term), makeSectionNode("dd", summary));
      }
      details.append(dl);
      article.append(details);
    }
  } else {
    article.append(makeSectionNode("p", "Восхождение подтверждено. Дерево и эффекты узлов пока не опубликованы в патчноуте GGG."));
  }
  sectionAppend(article, sectionJump(model, data.row, "К пункту патчноута"));
  return article;
}

function buildSectionTrees(ids, model) {
  const block = makeSectionNode("div", null, "p-section-tree-block");
  block.append(makeSectionNode("h3", "Новые восхождения"));
  const grid = makeSectionNode("div", null, "p-section-trees");
  for (const id of ids) grid.append(buildSectionTreeCard(sectionTreeSpec[id], model));
  block.append(grid);
  return block;
}

function buildSectionItemJump(model, onPointJump) {
  const options = new Map();
  for (const row of model.rows) {
    if (row.anchor !== "unique-items" || row.parent || !sectionUniqueKind(row)) continue;
    const en = row.raw.slice(row.raw.indexOf(":") + 1).trim().replace(/\.$/, "");
    const label = row.name && sectionFold(row.name) !== sectionFold(en) ? row.name + " (" + en + ")" : en;
    if (label) options.set(label, row.id);
  }
  if (!options.size) return null;
  const block = makeSectionNode("form", null, "p-section-pick");
  block.append(makeSectionNode("label", "Перейти к предмету"));
  const input = makeSectionNode("input");
  input.type = "search";
  input.id = "p-section-unique-query";
  input.placeholder = "Название предмета";
  input.setAttribute("list", "p-section-unique-options");
  input.required = true;
  block.firstElementChild.htmlFor = input.id;
  const datalist = makeSectionNode("datalist");
  datalist.id = "p-section-unique-options";
  for (const label of [...options.keys()].sort(sectionCollator.compare)) {
    const option = makeSectionNode("option");
    option.value = label;
    datalist.append(option);
  }
  const jump = makeSectionNode("button", "К правке");
  jump.type = "submit";
  input.addEventListener("input", () => input.setCustomValidity(""));
  block.addEventListener("submit", (event) => {
    event.preventDefault();
    let id = options.get(input.value);
    if (!id) {
      const query = sectionFold(input.value.trim());
      const matches = [...options].filter(([label]) => sectionFold(label).includes(query));
      if (matches.length === 1) id = matches[0][1];
    }
    if (id) {
      onPointJump(id);
    } else {
      input.setCustomValidity("Выберите точное название из списка.");
      input.reportValidity();
    }
  });
  block.append(input, datalist, jump);
  return block;
}

export function renderPatchSectionLead({ section, model, omitHeading = false, onPointJump }) {
  const lead = makeSectionNode("section", null, "p-section-lead");
  if (section === "overview") {
    if (!omitHeading) lead.append(makeSectionNode("h2", "Главное в 1.0"));
    lead.append(buildSectionKeyList(sectionHighlights, model));
  } else if (sectionClassConfig[section]) {
    const entry = sectionClassConfig[section];
    const rows = model.rows.filter((row) => row.anchor === entry.anchor);
    const count = rows.filter(classSkillRow).length;
    lead.append(
      makeSectionNode("h2", entry.title),
      makeSectionNode("p", entry.intro, "p-section-intro"),
      buildSectionKeyList(entry.highlights.map(([name, text, id]) => [name, text, [["К правке", id]]]), model),
      buildSectionTrees(entry.trees, model),
    );
    const menu = makeSectionNode("div", null, "p-section-class-menu");
    const gear = rows.find((row) => /Added over .* base item types/i.test(row.raw));
    const skill = rows.find(classSkillRow);
    sectionAppend(menu,
      gear && sectionJump(model, gear.id, "Новые базы экипировки"),
      skill && sectionJump(model, skill.id, "Новые умения · " + count));
    if (menu.childElementCount) lead.append(menu);
  } else if (section === "ascendancies") {
    lead.append(buildSectionTrees(["knight", "master", "assassin", "infiltrator"], model));
  } else if (section === "uniques") {
    sectionAppend(lead, buildSectionItemJump(model, onPointJump));
  } else {
    return null;
  }
  return lead;
}

function sectionUniqueKind(row) {
  return row.raw.match(/^(New|Reworked|Rebalanced) Unique items?:/i)?.[1]?.toLowerCase() ?? null;
}

function sectionBaseGroups(input, keyFor) {
  const groups = new Map();
  for (const row of input) {
    const { id, title, order } = keyFor(row);
    const existing = groups.get(id) ?? { id, title, anchor: row.anchor, rows: [], order: order ?? 0 };
    existing.rows.push(row);
    groups.set(id, existing);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order);
}

function sectionCanonicalGroup(row, model) {
  return {
    id: row.anchor + (row.group ? "::" + row.group : ""),
    title: row.group ?? model?.sections.find((topic) => topic.id === row.anchor)?.title ?? row.anchor,
  };
}

function sectionSortSupports(rows) {
  const families = new Map();
  for (const row of rows) {
    const key = row.parent ?? row.id;
    const family = families.get(key) ?? [];
    family.push(row);
    families.set(key, family);
  }
  return [...families.values()].sort((a, b) => {
    const left = a[0].raw.split(":")[0].trim();
    const right = b[0].raw.split(":")[0].trim();
    return sectionCollator.compare(left, right);
  }).flat();
}

// Search and filters can return a bullet without its heading. Keep that heading and
// the rename alongside it, but preserve matching counts and links to every bullet.
export function groupPatchNotes(rows, model) {
  const shown = new Set(rows.map(row => row.id));
  const roots = new Map();
  for (const row of rows) {
    let root = row;
    while (model.points.has(root.contextFor??root.parent)) root = model.points.get(root.contextFor??root.parent);
    roots.set(root.id, root);
  }
  function branch(row, includeAll) {
    const children = (model.children.get(row.id) ?? [])
      .map(child => branch(child, includeAll));
    const visible = children.filter(child => child.visible);
    return {
      row,
      children: visible,
      visible: includeAll || shown.has(row.id) || Boolean(row.rename) || visible.some(child=>child.matched),
      matched: shown.has(row.id) || visible.some(child=>child.matched),
    };
  }
  return [...roots.values()].map(root => branch(root, shown.has(root.id)));
}

export function groupPatchSummaryLinks(note, summaryLinks) {
  const linksByRow = new Map();
  const byTarget = new Map();
  function visit({row, children}) {
    const links = [...new Map((summaryLinks.get(row.id) ?? []).map(link => [link.hash, link])).values()];
    linksByRow.set(row.id, links);
    for (const link of links) {
      const match = byTarget.get(link.hash);
      if (match) match.count++;
      else byTarget.set(link.hash, {link, count: 1});
    }
    children.forEach(visit);
  }
  visit(note);
  return {
    shared: [...byTarget.values()].filter(({count}) => count > 1).map(({link}) => link),
    forRow: id => (linksByRow.get(id) ?? []).filter(({hash}) => byTarget.get(hash).count === 1),
  };
}

export function hasNewUniqueCard(card) {
  const game = card?.game?.current ?? card?.game;
  if (card?.type !== "Уникальный предмет" || !game || game.version === "historical") return false;
  return Boolean(game.description || ["properties", "implicit", "mods", "variants"].some(field => game[field]?.length));
}

function newUniqueGroup(row) {
  return row.anchor === "unique-items" && sectionUniqueKind(row) === "new"
    ? { id: "uniques-new", title: "Новые уникальные предметы", order: 0 }
    : null;
}

export function groupPatchRows(rows, section, model) {
  if (sectionClassConfig[section]) {
    return sectionBaseGroups(rows, (row) => {
      const type = classSkillRow(row) ? ["skills", "Новые умения", 3]
        : classAscendancyRow(row) ? ["ascendancies", "Восхождения в патчноуте", 1]
          : /Added over .* base item types/i.test(row.raw) ? ["equipment", "Экипировка", 2]
            : ["class", "О классе", 0];
      return { id: row.anchor + "::" + type[0], title: type[1], order: type[2] };
    });
  }
  if (section === "supports" || section === "all" || section === "added") {
    const groups = sectionBaseGroups(rows, (row) => {
      const basis = (row.parent && model?.points.get(row.parent)) || row;
      if (basis.anchor === "support-gem-changes" && /^New (?:Lineage )?Support:/i.test(basis.raw)) {
        return { id: "supports-new", title: "Новые камни поддержки", order: 0 };
      }
      if (section !== "supports") return newUniqueGroup(basis) ?? sectionCanonicalGroup(row, model);
      if (!basis.entities?.length) return { id: "supports-common", title: "Общие изменения поддержки", order: 1 };
      return { id: "supports-az", title: "Изменения камней", order: 2 };
    });
    for (const group of groups) if (group.id === "supports-az") group.rows = sectionSortSupports(group.rows);
    if (section === "all") {
      const changesIndex = groups.findIndex(group => group.id === "unique-items");
      const newIndex = groups.findIndex(group => group.id === "uniques-new");
      if (changesIndex >= 0 && newIndex > changesIndex) {
        const [added] = groups.splice(newIndex, 1);
        groups.splice(changesIndex, 0, added);
      }
    }
    return groups;
  }
  if (section === "uniques") {
    return sectionBaseGroups(rows, (row) => {
      const basis = (row.parent && model?.points.get(row.parent)) || row;
      const added = newUniqueGroup(basis);
      if (added) return added;
      switch (sectionUniqueKind(basis)) {
        case "reworked": return { id: "uniques-reworked", title: "Переработанные уникальные предметы", order: 1 };
        case "rebalanced": return { id: "uniques-rebalanced", title: "Баланс уникальных предметов", order: 2 };
        default: return { id: "uniques-other", title: "Другие изменения уникальных предметов", order: 3 };
      }
    });
  }
  return sectionBaseGroups(rows, (row) => sectionCanonicalGroup(row, model));
}
