import { createPatchModel, kindLabels } from "./patch-model.js";
import { createContextCards, makePatchNode, makePatchDelta, patchLink } from "./patch-context.js";
import { createPatchCompare } from "./patch-compare.js";
import { getPatchRowLead, groupPatchRows, renderPatchSectionLead } from "./patch-sections.js";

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
  { id: "all", label: "Полный патчноут" },
];
const atlasPages = new Map(atlasTabs.map(page => [page.id, page]));
const atlasFormat = new Intl.NumberFormat("ru-RU");
const atlasPageSize = 100;
const atlasGet = id => document.getElementById(id);
const atlasUpdateAnchor = "updated-patch-notes";
const atlasPartId = group => "part-" + group.id.replace(/\s/gu, "_");

function atlasMatchesPage(page, row) {
  if (page.id === "updates") return row.anchor === atlasUpdateAnchor;
  if (page.kind) return page.kind === row.kind;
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
  const more = atlasGet("patch-more");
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
  let limit = atlasPageSize;
  let sectionLeadFor;
  let savedSubsectionKey;
  let liveMode;

  function readParams() {
    const params = new URLSearchParams(location.search);
    const page = params.get("tab");
    selected = shownTabs.some(tab => tab.id === page) ? page : "overview";
    query.value = params.get("q") || "";
    kind.value = Object.hasOwn(kindLabels, params.get("kind")) ? params.get("kind") : "";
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
    for (const [key, title] of Object.entries(kindLabels)) {
      const option = makePatchNode("option", title);
      option.value = key;
      kind.append(option);
    }
    const opening = renderPatchSectionLead({ section: "overview", model, omitHeading: true });
    if (opening) atlasGet("patch-highlights").append(opening);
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

  function buildRow(row, shownIds, showSourceLabel) {
    const article = makePatchNode("article", null, "p-row");
    article.id = "change-" + row.id;
    article.tabIndex = -1;
    if (shownIds.has(row.parent)) article.classList.add("p-child");
    const title = makePatchNode("div", null, "p-row-name");
    const content = makePatchNode("div", null, "p-row-content");
    if (row.name) {
      const label = makePatchNode("div", null, "p-entity");
      label.append(localContext.richText(row.name, row.id));
      title.append(label);
    }
    title.append(makePatchNode("span", kindLabels[row.kind], "p-badge p-kind-" + row.kind));
    if (row.lang === "en") title.append(makePatchNode("span", "EN", "p-language"));
    if (showSourceLabel) {
      title.append(makePatchNode("span", sections.get(row.anchor)?.title ?? row.group, "p-result-context"));
    }
    const lead = getPatchRowLead(row, model);
    const englishPrefix = row.name && row.lang === "en" && row.text.toLowerCase().startsWith(row.name.toLowerCase() + ":") ? row.name.length + 1 : 0;
    const text = makePatchNode("p", null, lead ? "p-row-lead" : "");
    text.lang = lead ? "ru" : row.lang;
    text.append(localContext.richText(lead || row.text.slice(englishPrefix).trimStart(), row.id));
    content.append(text);
    if (row.delta.length && compareToggle.checked) content.append(makePatchDelta(row.delta));
    const links = model.summaryLinks?.get(row.id) ?? [];
    if (links.length) {
      const foot = makePatchNode("nav", null, "p-row-backlinks");
      foot.setAttribute("aria-label", "Пояснения к этому пункту");
      for (const { title: label, hash } of links) {
        const backlink = makePatchNode("a", label + " →");
        backlink.href = (document.body.dataset.summaryUrl || "./summary/") + hash;
        foot.append(backlink);
      }
      content.append(foot);
    }
    const jump = atlasLink("#", article.id, "p-jump");
    jump.setAttribute("aria-label", "Ссылка на этот пункт");
    article.append(title, content, jump);
    return article;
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

  function display(target = "") {
    if (target.startsWith("change-") && !model.points.has(target.slice(7))) target = "";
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
      const lead = leadKey && renderPatchSectionLead({ section: active, model });
      sectionLead.replaceChildren(...(lead ? [lead] : []));
    }
    atlasGet("patch-count").textContent = atlasFormat.format(matches.length) + " · " +
      (queryText ? "по всем разделам" : kind.value ? kindLabels[kind.value] : "в разделе");
    const canCompare = !queryText && (active === "skills" || active === "supports");
    atlasGet("patch-modes").hidden = !canCompare;
    liveMode = canCompare && modes.get(active) === "compare" ? "compare" : "list";
    listButton.setAttribute("aria-pressed", String(liveMode === "list"));
    compareButton.setAttribute("aria-pressed", String(liveMode === "compare"));
    compareToggle.closest("label").hidden = liveMode === "compare";
    renderNeighbors(queryText ? "all" : active);

    if (liveMode === "compare") {
      subtoc.hidden = true;
      more.hidden = true;
      const compareRows = active === "skills"
        ? [...matches, ...canonicalRows.filter(row => (!kind.value || row.kind === kind.value) && (atlasMatchesPage(atlasPages.get("duelist"), row) || atlasMatchesPage(atlasPages.get("shadow"), row)))]
        : matches;
      results.replaceChildren(compareView.render(compareRows, { kind: active }));
      return;
    }

    const groups = groupPatchRows(matches, active, model);
    renderSubsections(groups, active);
    const sequence = groups.flatMap(group => group.rows);
    let soughtIndex = -1;
    if (target.startsWith("change-")) soughtIndex = sequence.findIndex(row => row.id === target.slice(7));
    else if (target.startsWith("section-")) soughtIndex = sequence.findIndex(row => row.anchor === target.slice(8));
    else if (target.startsWith("part-")) {
      const group = groups.find(group => atlasPartId(group) === target);
      if (group) soughtIndex = sequence.indexOf(group.rows[0]);
    }
    if (soughtIndex >= limit) limit = soughtIndex + 1;

    const shownIds = new Set(sequence.slice(0, limit).map(row => row.id));
    const view = document.createDocumentFragment();
    const renderedSections = new Set();
    const showSourceLabel = Boolean(queryText) || active === "added" || active === "removed";
    for (const group of groups) {
      const shown = group.rows.filter(row => shownIds.has(row.id));
      if (!shown.length) continue;
      const { block, body } = atlasGroupNode(group.title, model.officialUrl + "#" + group.anchor, atlasPartId(group));
      for (const row of shown) {
        if (!renderedSections.has(row.anchor)) {
          renderedSections.add(row.anchor);
          const anchor = makePatchNode("div", null, "p-section-anchor");
          anchor.id = "section-" + row.anchor;
          anchor.tabIndex = -1;
          if (shown[0] === row) view.append(anchor);
          else body.append(anchor);
        }
        body.append(buildRow(row, shownIds, showSourceLabel));
      }
      view.append(block);
    }
    if (!shownIds.size) {
      view.append(makePatchNode("p", queryText ? "Нет совпадений. Попробуйте другое название или снимите фильтр." : "В этом разделе нет правок выбранного типа.", "empty"));
    }
    results.replaceChildren(view);
    more.hidden = shownIds.size >= matches.length;
  }

  function focusTarget(target) {
    const el = atlasGet(target);
    if (!el) return false;
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return true;
  }

  function navigate(initial = false) {
    const hash = atlasReadHash();
    if (hash.startsWith("tab-") && shownTabs.some(page => page.id === hash.slice(4))) {
      selected = hash.slice(4);
      query.value = "";
      kind.value = "";
      limit = atlasPageSize;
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
          limit = atlasPageSize;
        }
        const nextActive = query.value.trim() ? "all" : selected;
        if (modes.get(nextActive) === "compare") modes.set(nextActive, "list");
      }
      if (!initial && !row && !hash.startsWith("part-")) readParams();
      display(hash);
      if (hash && !focusTarget(hash) && row) focusTarget("change-" + row.id);
    }
    if (mobile.matches) toc.open = false;
    storeParams();
  }

  function resetList() {
    limit = atlasPageSize;
    storeParams(true);
    display();
  }
  setupNavigation();
  readParams();
  query.addEventListener("input", resetList);
  clear.addEventListener("click", () => { query.value = ""; resetList(); query.focus(); });
  kind.addEventListener("change", resetList);
  compareToggle.addEventListener("change", () => display(atlasReadHash()));
  listButton.addEventListener("click", () => { modes.set(selected, "list"); resetList(); });
  compareButton.addEventListener("click", () => { modes.set(selected, "compare"); resetList(); });
  more.addEventListener("click", () => { limit += atlasPageSize; display(); });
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
