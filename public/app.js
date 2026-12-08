import { createSearch } from "./search.js";
import { buildReadingSections } from "./patch-sections.js";

const byId = (id) => document.getElementById(id);
const state = new URLSearchParams(location.search);
const query = byId("query"), more = byId("more");
const OFFICIAL_PATCH = "https://pathofexile2.com/community/post/683";
const changeKinds = { "":"Все типы",new:"Новое",buff:"Усиления",nerf:"Ослабления",closed:"Закрытые абузы",rework:"Переработки",fix:"Исправления",index:"Указатель" };
const pageSize = 32;
let category = state.get("category") ?? "", kind = state.get("kind") ?? "", limit = pageSize;
let view = state.get("view") === "index" || kind === "index" ? "index"
  : category || kind || state.get("q") || state.get("view") === "summary" ? "summary" : "reading";
if(kind==="index") kind="";
query.value = state.get("q") ?? "";
function el(tag, value, className) {
  const node = document.createElement(tag); if (value) node.textContent = value; if (className) node.className = className;
  return node;
}
function makeLink(label, url, className) {
  const a = el("a",label,className);
  a.href = url; a.target="_blank"; a.rel="noopener noreferrer"; return a;
}
function badge(label,tone){const b=el("span",label,"tag");b.dataset.tone=tone;return b;}
function updateURL(){
  const url = new URL(location.href);
  url.searchParams.delete("source");
  if (view !== "reading" && url.hash.startsWith("#patch-")) url.hash = "";
  for(const [k,v] of Object.entries({q:query.value.trim(),category,kind,view:view==="reading"?"":view})) {
    if(v) url.searchParams.set(k,v); else url.searchParams.delete(k);
  }
  if(location.protocol !== "file:") history.replaceState(null,"",url);
}
const indexTypes = new Map([
  ["Добавлен игровой класс.", "Игровой класс"],
  ["Добавлен уникальный предмет.", "Уникальный предмет"],
  ["Добавлен вставляемый предмет.", "Вставляемый предмет"],
  ["Добавлено умение.", "Активное умение"],
  ["Добавлен камень поддержки.", "Камень поддержки"],
  ["Добавлен наследственный камень поддержки.", "Наследственный камень поддержки"],
]);
function separateRows(data,indexData) {
  // Imported names are never explanations, even if the importer attaches a sentence.
  const summary = data.entries.filter(row=>row.source==="patch");
  const catalogNames = new Set();
  const catalog = (indexData.entries ?? []).filter(row=>{
    if(row.source!=="patch" || row.placeholder || !row.title) return false;
    if(/^(?:Added|Fixed|Removed|Reworked|The following|You can)\b/i.test(row.title))return false;
    const key=[row.source,row.category,row.title.toLowerCase(),(row.typeLabel??indexTypes.get(row.text))].join("|");
    if(catalogNames.has(key))return false;
    catalogNames.add(key);
    return true;
  }).map(row=>({...row, typeLabel:row.typeLabel??indexTypes.get(row.text)}));
  return {summary,catalog};
}
async function load(url,fallback) {
  try {const r=await fetch(url,{cache:"no-cache"}); if(!r.ok) return fallback; return await r.json();} catch {return fallback;}
}
function draw(data,indexData,aliases) {
  const {summary,catalog}=separateRows(data,indexData);
  const sectionAnchors=indexData.sectionAnchors ?? {};
  const anchored=Object.values(sectionAnchors).flat();
  const uniqueSections=new Set(anchored.map(v=>typeof v==="string"?v:v.id));
  const linkSection=(section)=>{
    const id=typeof section==="string"?section:section.id;
    const title=typeof section==="string"?null:section.title;
    return makeLink((title||id)+" ↗",OFFICIAL_PATCH+"#"+id,"link");
  };
  if(uniqueSections.size){
    const directory=el("details",null,"official-sections");
    directory.append(el("summary","Быстрые ссылки на официальный патчноут"));
    const list=el("ul");
    const seen=new Set();
    for(const section of anchored){
      const id=typeof section==="string"?section:section.id;
      if(seen.has(id))continue;
      seen.add(id);
      const li=el("li");li.append(linkSection(section));list.append(li);
    }
    directory.append(list);byId("source-sections").append(directory);
  }
  const names = new Map(data.categories ?? []);
  const searchCards=createSearch(summary,aliases,names,true);
  const searchCatalog=createSearch(catalog,aliases,names);
  const allRows=[...summary,...catalog];
  for(const {title, text, label, filter} of data.highlights) {
    const card=el("article",null,"spot");card.append(el("p",label,"eyebrow"),el("h3",title),el("p",text));
    if(filter){
      const a=el("a","Смотреть →","link");a.href="#changes";
      a.addEventListener("click",()=>{category=filter.category ?? "";kind=filter.kind ?? "";query.value=filter.query ?? "";view="summary";reset();});
      card.append(a);
    }
    byId("overview").append(card);
  }
  const sections = buildReadingSections(sectionAnchors, summary, catalog);
  const reading = byId("patch-reading");
  const searchResults = byId("search-results");
  const readingButton = byId("show-reading");
  const readingNav = byId("patch-toc");
  const sectionId = (id) => "patch-" + id;

  function tocRows(nodes) {
    const list = el("ul", null, "patch-toc-list");
    for (const section of nodes) {
      const item = el("li");
      const link = el("a", section.title);
      link.href = "#" + sectionId(section.id);
      if (section.children.length) {
        const children = el("details");
        const summary = el("summary", "Подразделы");
        summary.setAttribute("aria-label", "Подразделы: " + section.title);
        children.append(summary, tocRows(section.children));
        item.append(link, children);
      } else {
        item.append(link);
      }
      list.append(item);
    }
    return list;
  }

  function readingSection(section, level = 2) {
    const panel = el("section", null, level === 2 ? "patch-section" : "patch-subsection");
    const id = sectionId(section.id);
    panel.id = id;
    panel.tabIndex = -1;
    const header = el("header", null, "patch-section-header");
    const title = el("h" + level, section.title);
    title.id = id + "-title";
    panel.setAttribute("aria-labelledby", title.id);
    header.append(title, makeLink("Раздел у GGG ↗", OFFICIAL_PATCH + "#" + section.id, "patch-source"));
    panel.append(header);

    const cards = section.cards.map((row) => rowCard(row, level + 1));
    if (cards.length) panel.append(...cards);
    if (!cards.length && !section.children.length) {
      panel.append(el("p", section.names.length
        ? "Точный текст изменений — в разделе GGG."
        : "Изменения перечислены в разделе GGG.", "patch-source-note"));
    }
    if (section.names.length) {
      const names = el("details", null, "patch-names");
      names.append(el("summary", "Упоминания в этом разделе"));
      const list = el("ul");
      for (const row of section.names) {
        const item = el("li");
        item.append(makeLink(row.title, OFFICIAL_PATCH + "#" + section.id));
        list.append(item);
      }
      names.append(list);
      panel.append(names);
    }
    for (const child of section.children) panel.append(readingSection(child, level + 1));
    return panel;
  }

  function showReading() {
    const active = view === "reading";
    reading.hidden = !active;
    byId("reading-layout").hidden = !active;
    searchResults.hidden = active;
    readingButton.setAttribute("aria-pressed", String(active));
    byId("show-search").setAttribute("aria-pressed", String(!active));
    if (active && !reading.hasChildNodes()) {
      readingNav.append(tocRows(sections));
      reading.append(...sections.map((section) => readingSection(section)));
    }
    return active;
  }

  function revealSection() {
    if (!location.hash.startsWith("#patch-")) return;
    if (view !== "reading") {
      view = "reading";
      reset();
    }
    const target = byId(location.hash.slice(1));
    if (target) {
      for (const link of readingNav.querySelectorAll("a")) {
        if (link.hash === location.hash) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
      target.focus({preventScroll:true});
      target.scrollIntoView();
    }
  }

  function setButtons() {
    const sidebar=byId("categories");
    const currentRows=view==="index"?catalog:summary;
    const sums=new Map();for(const r of currentRows)sums.set(r.category,(sums.get(r.category)??0)+1);
    sidebar.replaceChildren();
    for(const [key,label] of [["","Все разделы"],...names]){
      if(key&&!sectionAnchors[key]?.length&&!allRows.some(row=>row.category===key))continue;
      const button=el("button");button.type="button";button.setAttribute("aria-pressed",String(key===category));
      button.append(el("span",label),el("span",String(key?sums.get(key)??0:currentRows.length)));
      button.addEventListener("click",()=>{category=key;reset();});sidebar.append(button);
    }
    const group=byId("kinds");group.hidden=view==="index";group.replaceChildren();
    for(const [key,label] of Object.entries(changeKinds).filter(([key])=>key!=="index")){
      const button=el("button",label);button.type="button";button.setAttribute("aria-pressed",String(key===kind));
      button.addEventListener("click",()=>{kind=key;reset();});group.append(button);
    }
  }
  function rowCard(row, readingHeading = 0) {
    const inReading = readingHeading > 0;
    const article=el("article",null,"entry");article.id=inReading?"reading-"+row.id:row.id;
    const head=el("div",null,"entry-head");
    if (!inReading) head.append(badge(names.get(row.category)??row.category,"category"));
    if(!inReading && row.kind!=="index")head.append(badge(changeKinds[row.kind],row.kind));
    head.append(el("h" + (readingHeading || 3), row.title));
    article.append(head);
    if(row.text)article.append(el("p",row.text));
    if(row.delta?.length) {
      const deltas=el("div",null,"deltas");
      for(const delta of row.delta)deltas.append(el("span",delta,"delta"));
      article.append(deltas);
    }
    if(row.indexQuery){
      const jump=el("button",row.indexLabel,"link index-jump");
      jump.type="button";
      jump.addEventListener("click",()=>{
        view="index";category=row.category;kind="";query.value=row.indexQuery;reset();
        byId("show-index").focus();
      });
      article.append(jump);
    }
    if(row.url && !inReading)article.append(makeLink("Раздел в патчноуте GGG ↗",row.url,"link"));
    if(row.locale)article.append(makeLink("PoE2DB ↗",row.locale,"link local-link"));
    for(const [label,url] of row.links??[]) article.append(makeLink(label+" ↗",url,"link local-link"));
    return article;
  }
  function render() {
    if (showReading()) return;
    const withinFilters=(row)=>!category||row.category===category;
    const {rows:main,labels}=searchCards(query.value,(row)=>withinFilters(row)&&(!kind||row.kind===kind));
    const {rows:indexed}=searchCatalog(query.value,withinFilters);
    const aliasHint=byId("search-alias-hint");
    aliasHint.textContent=labels.length?"Ищем также по названию: "+labels.join(" · "):"";
    aliasHint.hidden=!labels.length;
    const chosen=view==="index"?indexed:main;
    for(const [id,key,count] of [["show-summary","summary",main.length],["show-index","index",indexed.length]]){
      const button=byId(id);
      button.setAttribute("aria-pressed",String(view===key));
      button.querySelector("span").textContent=String(count);
    }
    byId("view-explanation").textContent=view==="index"
      ? "Названия из патчноута. Нажми на название, чтобы открыть соответствующий раздел GGG."
      : "Подробности изменений. Имена без разбора — в «Указателе».";
    byId("count").textContent=chosen.length ? "Показано "+Math.min(chosen.length,limit).toLocaleString("ru")+" из "+chosen.length.toLocaleString("ru") : "Нет результатов в этой вкладке.";
    const output=byId("results");
    output.classList.toggle("catalog-results",view==="index");
    if(!chosen.length){
      const alternate=view==="index"?main:indexed;
      const fallback=el("p",alternate.length?"Есть совпадения в другой вкладке.":"Попробуй другое название или сбрось фильтры.","empty");
      const clear=el("button","Сбросить фильтры","more");
      clear.addEventListener("click",()=>{category="";kind="";query.value="";reset();});
      output.replaceChildren(fallback);
      if(alternate.length){
        const open=el("button",view==="index"?"Открыть разбор":"Открыть указатель","more");
        open.addEventListener("click",()=>{
          view=view==="index"?"summary":"index";
          kind="";
          reset();
          byId(view==="index"?"show-index":"show-summary").focus();
        });
        output.append(open);
      }else{
        output.append(clear);
      }
    }else{
      const items=chosen.slice(0,limit);
      output.replaceChildren(...items.map(view==="summary"?row=>rowCard(row):row=>{
        const item=el("div",null,"catalog-row");
        item.append(makeLink(row.title+" ↗",row.url,"catalog-name"),el("span",row.typeLabel??names.get(row.category),"catalog-category"),badge("GGG","patch"));
        return item;
      }));
    }
    more.hidden=limit>=chosen.length;
    const linkArea=byId("section-original");
    linkArea.replaceChildren();
    if(sectionAnchors[category]?.length){
      linkArea.append(el("p","Разделы в оригинале GGG"));
      const list=el("ul");
      for(const section of sectionAnchors[category]){
        const item=el("li");item.append(linkSection(section));list.append(item);
      }
      linkArea.append(list);
    }
    linkArea.hidden = !linkArea.firstChild;
  }
  function reset() {limit=pageSize;updateURL();setButtons();render();}
  query.addEventListener("input",()=>{
    if (view==="reading" && query.value.trim()) view="summary";
    reset();
  });
  readingButton.addEventListener("click",()=>{
    view="reading";category="";kind="";query.value="";reset();
  });
  byId("show-search").addEventListener("click",()=>{
    if (view==="reading") {view="summary";reset();}
    query.focus();
  });
  if (matchMedia("(min-width: 851px)").matches) byId("patch-toc-disclosure").open=true;
  readingNav.addEventListener("click", (event)=>{
    if (event.target.closest("a") && matchMedia("(max-width: 850px)").matches) {
      byId("patch-toc-disclosure").open=false;
    }
  });
  window.addEventListener("hashchange", revealSection);
  for(const [id,key] of [["show-summary","summary"],["show-index","index"]]){
    byId(id).addEventListener("click",()=>{view=key;kind="";reset();});
  }
  more.addEventListener("click",()=>{limit+=pageSize;render();});
  setButtons();render();revealSection();
}
const inline=byId("embedded-data");
if(inline) {
  const {data,index,aliases}=JSON.parse(inline.textContent); draw(data,index,aliases ?? []);
} else {
  const [data,index,aliases]=await Promise.all([load("./data.json",{entries:[],highlights:[],categories:[]}),load("./index.json",{}),load("./search-aliases.json",[])]);
  draw(data,index,aliases);
  let revision;
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    setInterval(async ()=>{
      try {const response=await fetch("./__revision");if(!response.ok)return;const next=await response.text();if(revision&&revision!==next)location.reload();revision=next;}catch{}
    },700);
  }
}
