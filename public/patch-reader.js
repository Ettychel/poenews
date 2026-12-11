import { createPatchModel, exploitClosedLabel, kindLabels, matchesPatchKind } from "./patch-model.js";
import { createContextCards, makePatchBadge, makePatchNode, makePatchDelta, patchLink } from "./patch-context.js";
import { createPatchCompare } from "./patch-compare.js";
import { createPatchHighlight } from "./patch-highlight.js";
import { getPatchRowLead, groupPatchNotes, groupPatchRows, groupPatchSummaryLinks, hasNewUniqueCard, renderPatchSectionLead } from "./patch-sections.js";

const filterLabels = {...kindLabels, "exploit-closed":exploitClosedLabel};

const atlasTabs = [
  { id: "overview", label: "Главное", categories: ["s1", "s3", "s2"], exclude: ["new-class-the-duelist", "new-class-the-shadow", "other-new-skills"] },
  { id: "duelist", label: "Дуэлянт", anchors: ["new-class-the-duelist"] },
  { id: "shadow", label: "Тень", anchors: ["new-class-the-shadow"] },
  { id: "skills", label: "Камни умений", categories: ["s10"], anchors: ["other-new-skills"] },
  { id: "supports", label: "Камни поддержки", categories: ["s11"] },
  { id: "uniques", label: "Уникальные предметы", categories: ["s12"] },
  { id: "ascendancies", label: "Восхождения", categories: ["s8"] },
  { id: "passives", label: "Древо пассивов", categories: ["s9"] },
  { id: "combat", label: "Персонаж и бой", categories: ["s7"] },
  { id: "craft", label: "Предметы и ремесло", categories: ["s13"] },
  { id: "endgame", label: "Атлас и лиги", categories: ["s4", "s5"] },
  { id: "world", label: "Мир, квесты и интерфейс", categories: ["s14", "s15", "s16", "s17", "s6"] },
  { id: "fixes", label: "Исправления", categories: ["s18"] },
  { id: "updates", label: "Дополнения GGG" },
  { id: "added", label: "Добавлено", kind: "new", standalone: true },
  { id: "removed", label: "Удалено", kind: "removed" },
  { id: "buffs", label: kindLabels.buff, kind: "buff" },
  { id: "nerfs", label: kindLabels.nerf, kind: "nerf" },
  { id: "reworks", label: kindLabels.rework, kind: "rework" },
  { id: "qol", label: kindLabels.qol, kind: "qol" },
  { id: "exploit-closed", label: exploitClosedLabel, kind: "exploit-closed" },
  { id: "all", label: "Полный патчноут" },
];
const atlasPages = new Map(atlasTabs.map(page => [page.id, page]));
const atlasFormat = new Intl.NumberFormat("ru-RU");
const atlasGet = id => document.getElementById(id);
const atlasUpdateAnchor = "updated-patch-notes";
const atlasPartId = group => "part-" + group.id.replace(/\s/gu, "_");

function atlasMatchesPage(page, row) {
  if (page.id === "updates") return row.anchor === atlasUpdateAnchor;
  if (page.kind) return matchesPatchKind(row, page.kind);
  if (page.id === "all") return true;
  return !page.exclude?.includes(row.anchor) &&
    (page.categories?.includes(row.category) || page.anchors?.includes(row.anchor));
}

function atlasLink(text, fragment, css) {
  const link = makePatchNode("a", text, css);
  link.href = "#" + fragment;
  return link;
}

function atlasReadHash() {
  const hash = location.hash.slice(1);
  try {
    return decodeURIComponent(hash);
  } catch {
    return hash;
  }
}

function atlasGroupNode(title, source, id) {
  const block = makePatchNode("section", null, "p-group");
  block.id = id;
  block.tabIndex = -1;
  const heading = makePatchNode("header", null, "p-group-head");
  heading.append(
    makePatchNode("h2", title),
    patchLink("Раздел GGG ↗", source, "p-source"),
  );
  const body = makePatchNode("div", null, "p-rows");
  block.append(heading, body);
  return { block, body };
}

function mountAtlas(payload, editorial, aliases, gameCatalog, cardOverrides) {
  const model = createPatchModel(payload, editorial, aliases, gameCatalog, cardOverrides);
  const localContext = createContextCards(model, kindLabels);
  const compareView = createPatchCompare(model, localContext);
  const sections = new Map(model.sections.map(section => [section.id, section]));
  const query = atlasGet("patch-query");
  const kind = atlasGet("patch-kind");
  const compareToggle = atlasGet("patch-compare");
  const controls = atlasGet("patch-controls");
  const results = atlasGet("patch-results");
  const toc = atlasGet("patch-toc");
  const tabBar = atlasGet("patch-tabs");
  const subtoc = atlasGet("patch-subtoc");
  const subtocLinks = atlasGet("patch-subsections");
  const neighbors = atlasGet("patch-neighbors");
  const sectionLead = atlasGet("patch-section-lead");
  const listButton = atlasGet("patch-list-view");
  const compareButton = atlasGet("patch-compare-view");
  const clear = atlasGet("patch-clear");
  const modes = new Map();
  const shownTabs = atlasTabs.filter(page => page.id !== "updates" || payload.updateCount);
  const naturalTabs = shownTabs.filter(page => !page.kind && page.id !== "all");
  const normalizeNote = row => row.release?.signature??row.raw.replace(/^\(NEW\)\s*/i, "");
  const baseTexts = new Set(model.rows.filter(row => row.anchor !== atlasUpdateAnchor).map(normalizeNote));
  const canonicalRows = model.rows.filter(row => row.anchor !== atlasUpdateAnchor || !baseTexts.has(normalizeNote(row)));
  const canonicalIds = new Set(canonicalRows.map(row => row.id));
  const mobile = matchMedia("(max-width:860px)");
  let selected = "overview";
  let sectionLeadFor;
  let savedSubsectionKey;
  let liveMode;

  function readParams() {
    const params = new URLSearchParams(location.search);
    const page = params.get("tab");
    selected = shownTabs.some(tab => tab.id === page) ? page : "overview";
    query.value = params.get("q") || "";
    kind.value = Object.hasOwn(filterLabels, params.get("kind")) ? params.get("kind") : "";
    if (params.get("mode") === "compare") modes.set(selected, "compare");
    if (params.get("mode") === "list") modes.set(selected, "list");
  }

  function storeParams(dropHash = false) {
    const url = new URL(location.href);
    const fields = { q: query.value.trim(), tab: selected === "overview" ? "" : selected, kind: kind.value, mode: modes.get(selected) === "compare" ? "compare" : "" };
    for (const [key, value] of Object.entries(fields)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (dropHash) url.hash = "";
    try {
      if (url.href !== location.href) history.replaceState(null, "", url);
    } catch {
      // The exact point still has a durable fragment on restricted file viewers.
    }
  }

  function setupNavigation() {
    for (const page of shownTabs) {
      const nav = atlasLink(page.label, "tab-" + page.id);
      nav.dataset.tab = page.id;
      if (page.standalone) nav.classList.add("p-nav-divider");
      if (page.id !== "overview") {
        const source = page.id === "updates" ? model.rows : canonicalRows;
        const count = source.filter(row => atlasMatchesPage(page, row)).length;
        if (count) nav.append(makePatchNode("span", atlasFormat.format(count), "p-nav-count"));
      }
      tabBar.append(nav);
    }
    for (const [key, title] of Object.entries(filterLabels)) {
      const option = makePatchNode("option", title);
      option.value = key;
      kind.append(option);
    }
    const opening = renderPatchSectionLead({ section: "overview", model, omitHeading: true });
    if (opening) atlasGet("patch-highlights").replaceChildren(opening);
    toc.open = !mobile.matches;
    toc.hidden = false;
    mobile.addEventListener("change", () => { toc.open = !mobile.matches; });
    toc.addEventListener("toggle", () => { if (!mobile.matches && !toc.open) toc.open = true; });
    controls.hidden = false;
    atlasGet("patch-result-bar").hidden = false;
    if ("ResizeObserver" in window) {
      new ResizeObserver(() => {
        atlasGet("patch-main").style.setProperty("--p-scroll-offset", (controls.offsetHeight + 10) + "px");
      }).observe(controls);
    }
  }

  function visibleRows() {
    const active = query.value.trim() ? "all" : selected;
    const page = atlasPages.get(active);
    const matches = model.search(query.value, kind.value, "").filter(row => {
      if (active !== "updates" && !canonicalIds.has(row.id)) return false;
      return atlasMatchesPage(page, row);
    });
    return { active, page, matches };
  }

  function buildSummaryLinks(links, label) {
    if (!links.length) return null;
    const nav = makePatchNode("nav", null, "p-row-backlinks");
    nav.setAttribute("aria-label", label);
    for (const {title, hash} of links) {
      const backlink = makePatchNode("a", title + " →");
      backlink.href = (document.body.dataset.summaryUrl || "./summary/") + hash;
      nav.append(backlink);
    }
    return nav;
  }

  function buildTriggeredSkillsList(row, text) {
    if (row.id !== "skill-changes:020") return null;
    const separator = "Изменение касается: ";
    const start = row.text.indexOf(separator);
    const lastJoin = row.text.lastIndexOf(" и ");
    if (start < 0 || lastJoin <= start + separator.length || !row.text.endsWith(".")) return null;

    text.append(localContext.richText(row.text.slice(0, start + separator.length).trimEnd(), row.id));
    const names = row.text.slice(start + separator.length, lastJoin).split(", ");
    names.push(row.text.slice(lastJoin + 3, -1));
    return buildNameList(names.map(name => ({ name, id: row.id })));
  }

  function buildNameList(entries, compact = null) {
    const layout = compact ? "p-compact-names p-new-" + compact : "p-triggered-skills";
    const list = makePatchNode("ul", null, "p-name-list " + layout);
    list.setAttribute("role", "list");
    for (const { name, id } of entries) {
      const item = makePatchNode("li");
      const label = makePatchNode("span", null, "p-name-label");
      const showCard = compact !== "uniques" || model.tokens(name, id, true)
        .some(part => part.id && hasNewUniqueCard(model.termCards.get(part.id)));
      if (showCard) label.append(localContext.richText(name, id, Boolean(compact)));
      else label.textContent = name;
      item.append(label);
      if (compact) {
        item.id = "change-" + id;
        item.tabIndex = -1;
        const jump = atlasLink("#", item.id, "p-jump");
        jump.setAttribute("aria-label", (compact === "uniques" ? "Ссылка на предмет " : "Ссылка на камень ") + name);
        item.append(jump);
      }
      list.append(item);
    }
    return list;
  }

  function buildRow(row, { parent = null, grouped = false, showSourceLabel = false, links = [], details = [] } = {}) {
    const nested = Boolean(parent);
    const sameRenamedItem = nested && row.primaryEntity?.id && row.primaryEntity.id === parent.primaryEntity?.id &&
      model.children.get(parent.id)?.some(child => child.rename);
    const showName = !nested || (!sameRenamedItem && row.name !== parent.name);
    const article = makePatchNode(nested ? "li" : "article", null, nested ? "p-row p-child" : "p-row");
    article.id = "change-" + row.id;
    article.tabIndex = -1;
    const title = makePatchNode("div", null, "p-row-name");
    const content = makePatchNode("div", null, "p-row-content");
    if (showName && row.labels.length > 1) {
      const list = makePatchNode("ul", null, "p-entity p-entity-list");
      list.setAttribute("role", "list");
      for (const name of row.labels) {
        const item = makePatchNode("li");
        item.append(localContext.richText(name, row.id, true));
        list.append(item);
      }
      title.append(list);
    } else if (showName && row.name) {
      const label = makePatchNode("div", null, "p-entity");
      label.append(localContext.richText(row.name, row.id, true));
      title.append(label);
    }
    // A grouped note can contain bullets with opposite balance effects.
    const showKind = !nested || ["buff", "nerf", "qol"].includes(row.kind);
    if (showKind && kindLabels[row.kind]) title.append(makePatchBadge(row.kind, kindLabels[row.kind]));
    if (row.exploitClosed) title.append(makePatchBadge("exploit-closed", exploitClosedLabel));
    if (row.lang === "en") title.append(makePatchNode("span", "EN", "p-language"));
    if (showSourceLabel && !nested) {
      title.append(makePatchNode("span", sections.get(row.anchor)?.title ?? row.group, "p-result-context"));
    }
    const lead = getPatchRowLead(row, model);
    const englishPrefix = row.name && row.lang === "en" && row.text.toLowerCase().startsWith(row.name.toLowerCase() + ":") ? row.name.length + 1 : 0;
    const text = makePatchNode("p", null, lead ? "p-row-lead" : "");
    text.lang = lead ? "ru" : row.lang;
    if (row.rename) {
      text.classList.add("p-rename");
      text.append("Было: ", localContext.richText(row.rename.fromLabel, row.id),
        makePatchNode("span", " → ", "p-arrow"), "стало: ", localContext.richText(row.rename.to, row.id));
      if (row.renameExtra) content.append(text, makePatchNode("p", row.renameExtra));
      else content.append(text);
    } else if (!grouped || row.text !== "Уникальный предмет переработан.") {
      const skillList = buildTriggeredSkillsList(row, text);
      if (skillList) content.append(text, skillList);
      else {
        text.append(localContext.richText(lead || row.text.slice(englishPrefix).trimStart(), row.id));
        content.append(text);
      }
    }
    for (const detail of details) {
      const paragraph = makePatchNode("p", null, "p-inline-detail");
      paragraph.id = "change-" + detail.id;
      paragraph.tabIndex = -1;
      paragraph.lang = detail.lang;
      paragraph.append(localContext.richText(getPatchRowLead(detail, model) || detail.text, detail.id));
      content.append(paragraph);
    }
    const deltas = details.length ? [...row.delta, ...details.flatMap(detail => detail.delta)] : row.delta;
    if (deltas.length && compareToggle.checked) content.append(makePatchDelta(deltas));
    if (row.detailsFor && model.points.has(row.detailsFor)) {
      content.append(atlasLink("К полному описанию правки →", "change-" + row.detailsFor, "p-source"));
    }
    const backlinks = buildSummaryLinks(links, "Пояснения к этому пункту");
    if (backlinks) content.append(backlinks);
    const jump = atlasLink("#", article.id, "p-jump");
    jump.setAttribute("aria-label", "Ссылка на этот пункт");
    if (nested && title.childNodes.length) content.prepend(title);
    if (!nested) article.append(title);
    article.append(content, jump);
    return article;
  }

  function buildNote(branch, showSourceLabel) {
    const {row, children} = branch;
    const links = groupPatchSummaryLinks(branch, model.summaryLinks);
    if (row.inlineDetails && children.every(child => !child.children.length)) {
      return buildRow(row, {
        showSourceLabel,
        details: children.map(child => child.row),
        links: [...links.forRow(row.id), ...children.flatMap(child => links.forRow(child.row.id)), ...links.shared],
      });
    }
    const heading = buildRow(row, {grouped: Boolean(children.length), showSourceLabel, links: links.forRow(row.id)});
    if (!children.length) return heading;
    const note = makePatchNode("div", null, "p-note");
    note.append(heading, buildBullets(children, row, links));
    const shared = buildSummaryLinks(links.shared, "Пояснения к этому блоку");
    if (shared) {
      shared.classList.add("p-note-backlinks");
      note.append(shared);
    }
    return note;
  }

  function buildBullets(children, parent, links) {
    const list = makePatchNode("ul", null, "p-note-details");
    list.setAttribute("role", "list");
    for (const {row, children: nested} of children) {
      const item = buildRow(row, {parent, links: links.forRow(row.id)});
      if (nested.length) item.append(buildBullets(nested, row, links));
      list.append(item);
    }
    return list;
  }

  function renderSubsections(groups, active) {
    const key = active + ":" + groups.map(group => group.id).join(",");
    subtoc.hidden = groups.length < 2;
    if (subtoc.hidden || key === savedSubsectionKey) return;
    savedSubsectionKey = key;
    subtocLinks.replaceChildren(...groups.map(group =>
      atlasLink(group.title, atlasPartId(group)),
    ));
  }

  function renderNeighbors(active) {
    const index = naturalTabs.findIndex(page => page.id === active);
    neighbors.hidden = index < 0;
    if (neighbors.hidden) return;
    const prev = naturalTabs[index - 1];
    const next = naturalTabs[index + 1];
    neighbors.replaceChildren(
      ...(prev ? [atlasLink("← " + prev.label, "tab-" + prev.id)] : []),
      ...(next ? [atlasLink(next.label + " →", "tab-" + next.id)] : []),
    );
  }

  function display() {
    localContext.hide();
    const { active, page, matches } = visibleRows();
    const queryText = query.value.trim();
    const home = active === "overview" && !queryText && !kind.value;
    atlasGet("patch-home").hidden = !home;
    atlasGet("patch-subpage").hidden = home;
    atlasGet("patch-page-title").textContent = queryText ? "Результаты поиска" : page.label;
    clear.hidden = !queryText;
    for (const tab of tabBar.querySelectorAll("a[data-tab]")) {
      if (tab.dataset.tab === active) tab.setAttribute("aria-current", "location");
      else tab.removeAttribute("aria-current");
    }
    const leadKey = !home && !queryText && !kind.value && (active !== "skills" && active !== "supports" || modes.get(active) !== "compare") ? active : "";
    if (sectionLeadFor !== leadKey) {
      sectionLeadFor = leadKey;
      const lead = leadKey && renderPatchSectionLead({ section: active, model, onPointJump: jumpToPoint });
      sectionLead.replaceChildren(...(lead ? [lead] : []));
    }
    atlasGet("patch-count").textContent = atlasFormat.format(matches.length) + " · " +
      (queryText ? "по всем разделам" : kind.value ? filterLabels[kind.value] : "в разделе");
    const canCompare = !queryText && (active === "skills" || active === "supports");
    atlasGet("patch-modes").hidden = !canCompare;
    liveMode = canCompare && modes.get(active) === "compare" ? "compare" : "list";
    listButton.setAttribute("aria-pressed", String(liveMode === "list"));
    compareButton.setAttribute("aria-pressed", String(liveMode === "compare"));
    compareToggle.closest("label").hidden = liveMode === "compare";
    renderNeighbors(queryText ? "all" : active);

    if (liveMode === "compare") {
      subtoc.hidden = true;
      const compareRows = active === "skills"
        ? [...matches, ...canonicalRows.filter(row => matchesPatchKind(row, kind.value) && (atlasMatchesPage(atlasPages.get("duelist"), row) || atlasMatchesPage(atlasPages.get("shadow"), row)))]
        : matches;
      results.replaceChildren(compareView.render(compareRows, { kind: active }));
      return;
    }

    const groups = groupPatchRows(matches, active, model);
    renderSubsections(groups, active);
    const view = document.createDocumentFragment();
    const renderedSections = new Set();
    const showSourceLabel = Boolean(queryText || page.kind);
    for (const group of groups) {
      const { block, body } = atlasGroupNode(group.title, model.officialUrl + "#" + group.anchor, atlasPartId(group));
      const compact = group.id === "supports-new" ? "supports" : group.id === "uniques-new" ? "uniques" : null;
      const notes = groupPatchNotes(group.rows, model);
      for (const [index, note] of notes.entries()) {
        const {row} = note;
        if (!renderedSections.has(row.anchor)) {
          renderedSections.add(row.anchor);
          const anchor = makePatchNode("div", null, "p-section-anchor");
          anchor.id = "section-" + row.anchor;
          anchor.tabIndex = -1;
          if (!index) view.append(anchor);
          else body.append(anchor);
        }
        if (!compact) body.append(buildNote(note, showSourceLabel));
      }
      if (compact) body.append(buildNameList(group.rows, compact));
      view.append(block);
    }
    if (!matches.length) {
      view.append(makePatchNode("p", queryText ? "Нет совпадений. Попробуйте другое название или снимите фильтр." : "В этом разделе нет правок выбранного типа.", "empty"));
    }
    const highlight = matches.length && createPatchHighlight(queryText);
    if (highlight) {
      for (const field of view.querySelectorAll(
        ".p-entity:not(ul), .p-entity-list > li, .p-row-content > p, .p-name-label, .p-delta, " +
        ".p-row-backlinks > a, .p-group-head > h2, .p-result-context",
      )) highlight(field);
    }
    results.replaceChildren(view);
  }

  function focusTarget(target) {
    const el = atlasGet(target);
    if (!el) return false;
    requestAnimationFrame(() => {
      if (!el.isConnected) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "start", behavior: "instant" });
      if (el.matches(".p-row, .p-inline-detail, .p-compact-names > li")) el.classList.add("p-row-arrival");
    });
    return true;
  }

  function navigate(initial = false) {
    const hash = atlasReadHash();
    if (hash.startsWith("tab-") && shownTabs.some(page => page.id === hash.slice(4))) {
      selected = hash.slice(4);
      query.value = "";
      kind.value = "";
      display();
      if (!initial) {
        const heading = atlasGet(selected === "overview" ? "patch-home" : "patch-page-title");
        heading.tabIndex = -1;
        focusTarget(heading.id);
      }
    } else {
      const row = hash.startsWith("change-") ? model.points.get(hash.slice(7))
        : hash.startsWith("section-") ? model.rows.find(candidate => candidate.anchor === hash.slice(8)) : null;
      if (row) {
        const current = visibleRows().matches.some(match => match.id === row.id);
        if (!current) {
          selected = row.anchor === atlasUpdateAnchor ? "updates" :
            naturalTabs.find(page => atlasMatchesPage(page, row))?.id ?? "all";
          query.value = "";
          kind.value = "";
        }
        const nextActive = query.value.trim() ? "all" : selected;
        if (modes.get(nextActive) === "compare") modes.set(nextActive, "list");
      }
      if (!initial && !row && !hash.startsWith("part-")) readParams();
      display();
      if (hash && !focusTarget(hash) && row) focusTarget("change-" + row.id);
    }
    if (mobile.matches) toc.open = false;
    storeParams();
  }

  function jumpToPoint(id) {
    const target = "change-" + id;
    if (atlasReadHash() === target) navigate();
    else location.hash = target;
  }

  function resetList() {
    storeParams(true);
    display();
  }
  setupNavigation();
  readParams();
  query.addEventListener("input", resetList);
  clear.addEventListener("click", () => { query.value = ""; resetList(); query.focus(); });
  kind.addEventListener("change", resetList);
  compareToggle.addEventListener("change", display);
  listButton.addEventListener("click", () => { modes.set(selected, "list"); resetList(); });
  compareButton.addEventListener("click", () => { modes.set(selected, "compare"); resetList(); });
  window.addEventListener("hashchange", () => navigate());
  // Clicking the same fragment should also work after a mode or filter change.
  document.addEventListener("click", event => {
    const anchor = event.target.closest("a[href^='#']");
    if (!anchor || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (anchor.hash && anchor.hash === location.hash) {
      event.preventDefault();
      navigate();
    }
  });
  navigate(true);
  document.documentElement.classList.remove("patch-opening-detail");
}

async function atlasFetchPayload(url, fallback) {
  try {
    const response = await fetch(url);
    if (response.ok) return await response.json();
  } catch {}
  return fallback;
}

const atlasEmbedded = atlasGet("patch-embedded");
const atlasPayload = atlasEmbedded
  ? JSON.parse(atlasEmbedded.textContent)
  : await Promise.all([
      atlasFetchPayload("./patch-data.json", null).then(result=>result??atlasFetchPayload("./patch-data.local.json",null)),
      atlasFetchPayload("./patch-notes-editorial.json", {}),
      atlasFetchPayload("./search-aliases.json", []),
      atlasFetchPayload("./patch-game-cards.json", null).then(result=>result??atlasFetchPayload("./patch-game-cards.local.json",{})),
      atlasFetchPayload("./patch-card-overrides.json", {}),
    ]);
if (atlasPayload[0]) mountAtlas(...atlasPayload);
else {
  const message = makePatchNode("p", "Не удалось загрузить данные патчноута. ");
  message.append(patchLink("Открыть патчноут у GGG ↗", "https://pathofexile2.com/community/post/683", "p-source"));
  atlasGet("patch-results").replaceChildren(message);
}
