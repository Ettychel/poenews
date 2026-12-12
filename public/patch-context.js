import {exploitClosedLabel} from "./patch-model.js";
import {createPatchCardWindows} from "./patch-card-windows.js";

const safeUrl=url=>typeof url==="string"&&/^https:\/\//.test(url)?url:null;

export function makePatchNode(tag,text,cls){
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
export function makePatchBadge(kind, label){
  const badge=makePatchNode("span",null,"p-badge p-kind-"+kind);
  if(kind==="qol")badge.title="Улучшение удобства";
  const marker=kind==="buff"?"↑":kind==="nerf"?"↓":kind==="exploit-closed"?"⊘":null;
  if(marker){
    const icon=makePatchNode("span",marker+" ","p-change-badge-icon");
    icon.setAttribute("aria-hidden","true");
    badge.append(icon);
  }
  badge.append(document.createTextNode(label));
  return badge;
}
export function patchLink(text,url,cls){
  const a=makePatchNode("a",text,cls);
  a.href=url;
  a.target="_blank";
  a.rel="noopener noreferrer";
  return a;
}
export function makePatchDelta(rows){
  const list=makePatchNode("dl",null,"p-deltas");
  for(const [label,before,after] of rows){
    const group=makePatchNode("div",null,"p-delta");
    const values=makePatchNode("dd");
    values.append(makePatchNode("del",before),makePatchNode("span"," → ","p-arrow"),makePatchNode("ins",after));
    group.append(makePatchNode("dt",label||"Было → стало", label?"":"sr"),values);
    list.append(group);
  }
  return list;
}
const shortStatRange=text=>text.replace(/(?<=\d)[—-](?=[−-]?\d)/g,"–");
function gameLine(text, game){
  let line=text.replace(/\bmetres?\s+per\s+second\b/gi,"м/с").replace(/(?<=\d)\.(?=\d)/g,",");
  if(!game.maxGemLevel)return shortStatRange(line);
  if(/^Уровень:\s*\(\d+/.test(line))return "Уровень камня: "+game.maxGemLevel;
  if(/^(Урон от атаки|Расход ресурсов|Требуется):/.test(line)){
    line=line.replace(/\(\s*\d+(?:,\d+)?\s*[–—-]\s*(\d+(?:,\d+)?)\s*\)/g,"$1");
  }
  return line;
}
function appendPreviousValue(row,value){
  if(Array.isArray(value)){
    if(!value.length)return;
    const history=makePatchNode("span","было","p-game-previous-stat p-game-previous-lines");
    for(const line of value)history.append(makePatchNode("span",shortStatRange(line)));
    row.append(history);
  }else if(value){
    row.append(" ",makePatchNode("span","было "+shortStatRange(value),"p-game-previous-stat"));
  }
}
function gameProperties(section,game){
  const block=makePatchNode("div",null,"p-game-properties");
  for(const raw of section.properties??[]){
    if(/^(?:Base Movement Speed|(?:Модификатор )?базов[а-яё]+ скорост[а-яё]+ передвижения)\s*:/iu.test(raw.trim()))continue;
    const value=gameLine(raw,game);
    const point=value.indexOf(": ");
    const row=makePatchNode("p",null,point<0?"p-game-tags":"p-game-property");
    if(point<0)row.textContent=value;
    else row.append(makePatchNode("span",value.slice(0,point)+": "),makePatchNode("strong",value.slice(point+2)));
    if(section.newProperties?.includes(raw)){
      row.classList.add("p-game-changed-text");
      row.append(" ",makePatchNode("span","1.0","p-badge p-kind-new"));
    }
    appendPreviousValue(row,section.previousProperties?.[raw]);
    block.append(row);
  }
  for(const raw of section.removedProperties??[]){
    const removed=gameRemovedStat(raw,game);
    const row=makePatchNode("p",null,removed.className);
    row.append(...removed.childNodes);
    block.append(row);
  }
  return block;
}
function gameStatNode(line,game,badgeClass){
  const row=makePatchNode("li",gameLine(line,game));
  if(badgeClass!==null){
    row.classList.add("p-game-patched-stat");
    row.append(makePatchNode("span","1.0",badgeClass?"p-badge "+badgeClass:"p-badge"));
  }
  return row;
}
function gameRemovedStat(text,game){
  const row=makePatchNode("li",null,"p-game-removed-stat");
  const removedText=makePatchNode("del",gameLine(text,game));
  removedText.title="Свойство удалено в 1.0";
  row.append(makePatchNode("span","Удалено: ","sr"),removedText);
  return row;
}
function gameStats(section,game,linkMod,qualityTitle){
  const block=makePatchNode("div",null,"p-game-stats");
  for(const lines of [section.mods,section.quality]){
    const removed=lines===section.mods?section.removedMods??[]:section.removedQuality??[];
    if(!lines?.length&&!removed.length)continue;
    if(lines===section.quality){
      const label=makePatchNode("p",null,"p-game-quality");
      label.append(qualityTitle&&linkMod?linkMod(qualityTitle):qualityTitle??"Дополнительные эффекты от качества");
      block.append(label);
    }
    const list=makePatchNode("ul");
    const appendRemoved=mod=>list.append(gameRemovedStat(mod.text,game));
    for(const mod of removed)if(mod.after===null)appendRemoved(mod);
    for(const line of lines??[]){
      const updated=lines===section.mods?section.updatedMods?.[line]:null;
      const previous=lines===section.mods?section.previousMods?.[line]:section.previousQuality?.[line];
      const isNew=(lines===section.mods?section.newMods:section.newQuality)?.includes(line);
      const row=gameStatNode(updated??line,game,isNew?"p-kind-new":updated&&!previous?"":null);
      const display=gameLine(updated??line,game);
      const changed=lines===section.mods?section.changedModText?.[line]:null;
      const fragment=changed?gameLine(changed,game):null;
      const start=fragment?display.indexOf(fragment):-1;
      const render=text=>linkMod?linkMod(text):document.createTextNode(text);
      if(start>=0){
        const emphasis=makePatchNode("span",null,"p-game-changed-text");
        emphasis.append(render(fragment));
        row.firstChild.replaceWith(render(display.slice(0,start)),emphasis,render(display.slice(start+fragment.length)));
      }else if(linkMod)row.firstChild.replaceWith(render(display));
      appendPreviousValue(row,previous);
      list.append(row);
      for(const mod of removed)if(mod.after===line)appendRemoved(mod);
    }
    for(const mod of removed)if(mod.after!==null&&!lines?.includes(mod.after))appendRemoved(mod);
    block.append(list);
  }
  return block;
}
function gameCardDetails(box,section,game,linkGrant,linkMod,linkDescription){
  const isGrant=line=>/^(?:Дарует умение|Grants Skill)(?:\s|:)/iu.test(line);
  const implicit=section.implicit??[];
  const mods=section.mods??[];
  const added=section.newGrantedSkills??[];
  const granted=[...new Set([...implicit.filter(isGrant),...mods.filter(isGrant),...added])];
  if(section.properties?.length||section.removedProperties?.length)box.append(gameProperties(section,game));
  const removedGrants=section.removedGrantedSkills??[];
  const implicitStats=implicit.filter(line=>!isGrant(line));
  if(granted.length||removedGrants.length||implicitStats.length){
    const list=makePatchNode("ul",null,"p-game-implicit");
    for(const line of granted){
      const row=gameStatNode(line,game,added.includes(line)?"p-kind-new":null);
      if(linkGrant){
        const label=makePatchNode("span");
        label.append(linkGrant(gameLine(line,game)));
        row.firstChild.replaceWith(label);
      }
      list.append(row);
    }
    for(const line of removedGrants)list.append(gameRemovedStat(line,game));
    for(const line of implicitStats){
      const row=gameStatNode(line,game,section.newImplicit?.includes(line)?"p-kind-new":null);
      if(linkMod)row.firstChild.replaceWith(linkMod(gameLine(line,game)));
      appendPreviousValue(row,section.previousImplicit?.[line]);
      list.append(row);
    }
    box.append(list);
  }
  if(section.description){
    const row=makePatchNode("p",null,"p-game-description");
    row.append(linkDescription?.(section.description,section.descriptionCardLinks)??section.description);
    if(section.changedDescription){
      row.classList.add("p-game-changed-text");
      row.append(" ",makePatchNode("span","1.0","p-badge"));
    }
    box.append(row);
  }
  const effects={mods:mods.filter(line=>!isGrant(line)),quality:section.quality,updatedMods:section.updatedMods,changedModText:section.changedModText,previousMods:section.previousMods,newMods:section.newMods,removedMods:section.removedMods,newQuality:section.newQuality,previousQuality:section.previousQuality,removedQuality:section.removedQuality};
  if(effects.mods.length||effects.quality?.length||effects.removedMods?.length)box.append(gameStats(effects,game,linkMod));
  if(section.unconfirmedMods?.length){
    const history=makePatchNode("section",null,"p-game-unconfirmed");
    history.append(makePatchNode("h4","Свойства до 1.0 · изменения не уточнены"));
    const list=makePatchNode("ul");
    for(const line of section.unconfirmedMods)list.append(makePatchNode("li",shortStatRange(line)));
    history.append(list);
    box.append(history);
  }
}
function gameCardNode(game,linkGrant,linkMod,linkDescription){
  const box=makePatchNode("section",null,"p-game-card");
  gameCardDetails(box,game,game,linkGrant,linkMod,linkDescription);
  for(const variant of game.variants??[]){
    const block=makePatchNode("section",null,"p-variant");
    if(variant.modifierKind==="cultivated")block.classList.add("p-variant-cultivated");
    const title=makePatchNode("h4");
    title.append(linkMod?linkMod(variant.title):variant.title);
    block.append(title);
    gameCardDetails(block,variant,game,linkGrant,linkMod,linkDescription);
    box.append(block);
  }
  for(const {title,effects,previousEffects} of game.qualityBonuses??[]){
    box.append(gameStats({quality:effects,previousQuality:previousEffects},game,linkMod,title));
  }
  return box;
}

function createCardPanel(id){
  const panel=makePatchNode("aside",null,"p-context");
  panel.id=id;
  panel.tabIndex=-1;
  panel.hidden=true;
  panel.setAttribute("role","region");
  const heading=makePatchNode("h3");
  heading.id=id+"-title";
  panel.setAttribute("aria-labelledby",heading.id);
  const meta=makePatchNode("p",null,"p-context-meta");
  const identity=makePatchNode("div");
  identity.append(heading,meta);
  const close=makePatchNode("button",null,"p-close");
  close.type="button";
  close.setAttribute("aria-label","Закрыть подсказку");
  const head=makePatchNode("div",null,"p-context-head");
  head.append(identity,close);
  const body=makePatchNode("div",null,"p-context-body");
  body.tabIndex=0;
  body.setAttribute("role","group");
  body.setAttribute("aria-label","Содержимое подсказки");
  panel.append(head,body);
  document.body.append(panel);

  function render({title,subtitle,previousTitle,previousKind,tone,iconUrl,sections}){
    heading.textContent=title;
    meta.textContent=subtitle;
    appendPreviousValue(meta,previousTitle);
    appendPreviousValue(meta,previousKind);
    meta.hidden=!subtitle;
    panel.dataset.gameTone=tone;
    head.querySelector(".p-card-icon")?.remove();
    if(iconUrl){
      const icon=makePatchNode("img",null,"p-card-icon");
      icon.hidden=true;icon.alt="";icon.width=30;icon.height=30;
      icon.decoding="async";icon.referrerPolicy="no-referrer";
      icon.addEventListener("load",()=>{icon.hidden=false;},{once:true});
      icon.addEventListener("error",()=>icon.remove(),{once:true});
      head.prepend(icon);
      icon.src=iconUrl;
    }
    body.replaceChildren(sections);
    body.scrollTop=0;
  }
  return {panel,body,head,closeButton:close,render};
}

function cardKindLabel(kind){
  return /^(?:камень поддержки(?: наследия)?|поддержка|(?:lineage )?support(?: gem)?)$/iu.test(kind??"")
    ?"Поддержка":kind;
}

function cardTone(card){
  if(card.effect)return "effect";
  if(!card.game)return "reference";
  const kind=card.game.kind??"";
  if(/поддержк/i.test(kind+" "+card.type))return "support";
  if(/чары/i.test(kind))return "spell";
  if(/атака|боевой клич/i.test(kind))return "attack";
  return /^Умение(?:$|\s)/iu.test(card.type??"")?"skill":"item";
}

function hasInlinePatch(game){
  return Boolean(game?.newGrantedSkills?.length||game?.mods?.some(mod=>game.updatedMods?.[mod]));
}

function cardSources(card,{before,after,related,officialUrl,sectionName}){
  const sections=new Map();
  for(const row of [card.reworkRoot,...related]){
    if(row?.anchor&&!sections.has(row.anchor))sections.set(row.anchor,row.group??sectionName.get(row.anchor));
  }

  const references=new Map();
  const addReference=(url,label,lang)=>{
    if(!safeUrl(url))return;
    let parsed;
    try{parsed=new URL(url);}catch{return;}
    const poe2db=parsed.hostname==="poe2db.tw";
    const provider=parsed.hostname==="www.youtube.com"?"Показ GGG":"PoE2DB";
    const russian=/^\/ru(?:\/|$)/.test(parsed.pathname);
    const english=!russian&&(lang==='en'||(poe2db&&/^\/(?:us|en)(?:\/|$)/.test(parsed.pathname)));
    // Locale variants of one page are duplicates; a deep link to another version is not.
    const key=poe2db?parsed.pathname.replace(/^\/(?:ru|us|en)(?=\/)/,"").replace(/\/$/,"")+parsed.search+parsed.hash:parsed.href;
    const existing=references.get(key);
    if(!existing||(!existing.russian&&russian)){
      references.set(key,{url,label,russian,english,provider});
    }
  };
  if(safeUrl(card.game?.combinedSourceUrl)){
    addReference(card.game.combinedSourceUrl,"");
  }else if(before||after){
    addReference(after?.url,after?.sourceLabel??(after?.version==="1.0-preview"?"Показ 1.0":"1.0"),after?.sourceLang);
    addReference(before?.url,before?.version==="catalog"?"Справочная":"До 1.0",before?.sourceLang);
  }else{
    addReference(card.game?.url??card.url,"",card.game?.sourceLang??card.sourceLang);
  }
  for (const {url,label,sourceLang} of card.game?.sources ?? []) addReference(url,label,sourceLang);
  if(!sections.size&&!references.size)return null;
  const footer=makePatchNode("footer",null,"p-card-source");
  footer.setAttribute("aria-label","Источники");
  for(const [anchor,title] of sections){
    const label=sections.size>1&&title?"GGG: "+title:"Патчноут GGG";
    footer.append(patchLink(label+" ↗",officialUrl+"#"+anchor,"p-source"));
  }
  for(const {url,label,english,provider} of references.values()){
    const details=[references.size>1||(after&&label==="До 1.0")?label:null,english?"EN":null].filter(Boolean).join(" · ");
    footer.append(patchLink(provider+(details?" ("+details+")":"")+" ↗",url,"p-source"));
  }
  if(card.game?.sourceNote)footer.append(makePatchNode("p",card.game.sourceNote,"p-source-note"));
  return footer;
}

function changeSection(){
  const section=makePatchNode("section",null,"p-change-list");
  section.append(makePatchNode("h4","Изменения в 1.0"));
  return section;
}

export function createContextCards(model,kinds){
  const sectionName=new Map(model.sections.map(section=>[section.id,section.title]));
  const windows=createPatchCardWindows(createCardPanel,renderCard);

  function relevant(card,from,hasContext){
    const out=new Map();
    for(const id of card.related){
      const row=model.points.get(id);
      if(!row||row.contextFor||(!hasContext&&row.id===from))continue;
      const key=row.release?.signature??row.raw.replace(/^\(NEW\)\s*/i,"");
      const earlier=out.get(key);
      if(!earlier||earlier.anchor==="updated-patch-notes")out.set(key,row);
    }
    const importance=(row)=>{
      const isDirect=row.raw.toLowerCase().startsWith((card.en??"").toLowerCase()+":");
      return (isDirect?0:3)+(row.category==="s8"?1:0)+(row.kind==="fix"?2:0);
    };
    return [...out.values()].sort((a,b)=>importance(a)-importance(b));
  }
  function itemReworkChanges(card){
    const renameRow=card.renameRow;
    const parent=card.reworkRoot;
    const block=changeSection();
    if(renameRow){
      const {from,fromLabel,to}=renameRow.rename;
      block.append(makePatchDelta([["Название",from===fromLabel?fromLabel:fromLabel+" ("+from+")",to]]));
    }
    const bullets=makePatchNode("ul",null,"p-item-rework-bullets");
    for(const row of model.children.get(parent.id)??[]){
      if(row===renameRow&&!row.renameExtra)continue;
      const item=makePatchNode("li");
      if(row===renameRow)item.textContent=row.renameExtra;
      else if(row.delta.length&&row.cardNote!==undefined){
        item.append(makePatchDelta(row.delta));
        if(row.cardNote)item.append(makePatchNode("p",row.cardNote,"p-source-note"));
      }else{
        item.append(richText(row.text,row.id,false,card.id));
        if(row.delta.length)item.append(makePatchDelta(row.delta));
      }
      bullets.append(item);
    }
    block.append(bullets);
    return block;
  }

  function renderCard({trigger,key,render}){
    const card=model.termCards.get(key);
    const content=document.createDocumentFragment();
    function makeNestedTerm(value,linked){
      const button=makePatchNode("button",null,"p-term");
      button.append(makePatchNode("span",value,"p-term-label"));
      button.type="button";
      windows.bind(button,linked.id,trigger.dataset.fromPatchRow);
      return button;
    }
    function renderGameTerms(parts,isEligible){
      const fragment=document.createDocumentFragment();
      for(const part of parts){
        const linked=model.termCards.get(part.id);
        fragment.append(linked?.game&&linked.id!==card.id&&isEligible(linked,part.text)
          ?makeNestedTerm(part.text,linked):part.text);
      }
      return fragment;
    }
    function renderGame(game){
      return gameCardNode(game,
        value=>renderGameTerms(model.tokens(value,game.grantCardRow),linked=>linked.type?.startsWith("Умение")),
        value=>renderGameTerms(model.tokens(value,game.statCardLinks?.length?trigger.dataset.fromPatchRow:undefined),(linked,term)=>linked.type==="Ключевое пассивное умение"
          || Boolean(linked.linkInItemStats)
          || Boolean(game.statCardLinks?.includes(linked.en))
          || (value.startsWith("Умение: ")&&linked.type?.startsWith("Умение"))
          || Boolean(linked.effect&&(value===term||value==="Дарует "+term))),
        (value,names)=>names?.length
          ?renderGameTerms(model.tokens(value,game.descriptionCardRow),(_linked,term)=>names.includes(term))
          :value);
    }
    function appendVersion(title,game){
      const version=makePatchNode("section",null,"p-item-version");
      version.append(makePatchNode("h4",title));
      const versionKind=cardKindLabel(game.kind);
      if(versionKind&&versionKind!==cardKindLabel(card.game?.kind))version.append(makePatchNode("p",versionKind,"p-item-version-base"));
      version.append(renderGame(game));
      content.append(version);
    }
    const isCurrent=["current","1.0","preview","1.0-preview","1.0-delta"].includes(card.game?.version);
    const inlinePatch=hasInlinePatch(card.game);
    const after=card.game?.current??(card.reworkRoot&&isCurrent?card.game:null);
    const directSupportNotes=card.type?.startsWith("Камень поддержки")?card.related
      .map(id=>model.points.get(id))
      .filter(note=>note?.anchor==="support-gem-changes"&&(note.primaryEntity?.id===card.id
        ||note.labels.some(label=>model.termFor(label)?.id===card.id))):[];
    const supportReference=Boolean(card.game&&!after&&!isCurrent&&directSupportNotes.some(note=>
      Number(note.id.split(":").at(-1))>=87&&note.kind!=="new"));
    const availability=directSupportNotes.some(note=>note.kind==="removed"||/больше нельзя получить/iu.test(note.text))
      ?["Больше нельзя получить","removed"]
      :directSupportNotes.some(note=>/снова (?:доступен|можно получить)/iu.test(note.text))
        ?["Снова можно получить","new"]:null;
    const before=card.game?.previous??(supportReference||(card.reworkRoot&&!isCurrent&&!inlinePatch)?card.game:null);
    const inlineCurrent=after?.presentation==="inline";
    const kind=cardKindLabel(after?.kind??card.game?.kind);
    const previousKind=cardKindLabel(before?.kind);
    if(availability){
      const status=makePatchNode("div",null,"p-card-availability");
      status.append(makePatchBadge(availability[1],availability[0]));
      content.append(status);
    }
    if(supportReference){
      const title=before.version==="historical"?"Карточка до 1.0":"Справочная карточка PoE2DB";
      appendVersion(title,before);
    }
    if(card.reworkRoot){
      if(inlineCurrent)content.append(renderGame(after));
      else if(inlinePatch)content.append(renderGame(card.game));
      else if(after){
        const label=after.version==="1.0-delta"?"Подтверждённые свойства 1.0"
          :["preview","1.0-preview"].includes(after.version)?"Экземпляр с показа 1.0":"Версия 1.0";
        appendVersion(label,after);
      }
      content.append(itemReworkChanges(card));
    }else if(card.game&&!supportReference)content.append(renderGame(inlineCurrent?after:card.game));
    if(card.description&&!card.game)content.append(makePatchNode("p",card.description,"p-game-description"));
    if(card.facts?.length){
      const facts=makePatchNode("dl",null,"p-facts");
      for(const [key,value] of card.facts)facts.append(makePatchNode("dt",key),makePatchNode("dd",value));
      content.append(facts);
    }
    const related=relevant(card,trigger.dataset.fromPatchRow,Boolean(card.game||card.url||card.sourceLang||card.description||card.facts?.length))
      .filter(row=>!card.reworkRoot||(
        row.id!==card.reworkRoot.id&&row.id!==card.balanceRoot?.id&&row.parent!==card.reworkRoot.id&&
        row.detailsFor!==card.reworkRoot.id&&row.text!==card.renameRow?.text
      ));
    const mentionedChanges=related.filter(row=>!card.game?.describesRows?.includes(row.id));
    if(mentionedChanges.length){
      const changes=changeSection();
      const list=makePatchNode("ul",null,"p-context-mentions");
      list.setAttribute("role","list");
      for(const row of mentionedChanges){
        const item=makePatchNode("li",null,"p-context-change");
        const label=(row.labels.length>1?row.labels.join(", "):row.name)
          ||row.group||sectionName.get(row.anchor)||"Пункт патчноута";
        const link=makePatchNode("a",null,"p-context-mention");
        link.href="#change-"+row.id;
        const hash=makePatchNode("span","#","p-context-hash");
        hash.setAttribute("aria-hidden","true");
        link.append(makePatchNode("span",label),hash);
        const heading=makePatchNode("div",null,"p-context-change-heading");
        const kind=directSupportNotes.includes(row)&&/больше нельзя получить/iu.test(row.text)?"removed":row.kind;
        if(kinds[kind])heading.append(makePatchBadge(kind,kinds[kind]));
        if(row.exploitClosed)heading.append(makePatchBadge("exploit-closed",exploitClosedLabel));
        heading.append(link);
        item.append(heading);
        if(row.text){
          const description=makePatchNode("p",row.text);
          description.lang=row.lang;
          item.append(description);
        }
        if(row.delta.length)item.append(makePatchDelta(row.delta));
        list.append(item);
      }
      changes.append(list);
      content.append(changes);
    }
    if(before&&!inlineCurrent&&!supportReference){
      const edition=before===card.game?.previous||before.version==="historical"||card.renameRow?"До 1.0":"Справочная карточка PoE2DB · версия не указана";
      appendVersion(edition+(card.renameRow?" · "+card.renameRow.rename.fromLabel:""),before);
    }
    const source=cardSources(card,{before,after,related,officialUrl:model.officialUrl,sectionName});
    if(source)content.append(source);
    render({
      title:card.renameRow?.rename.to??card.title,
      subtitle:kind?[kind,after?.kindNote].filter(Boolean).join(" · ")
        :[card.en!==card.title?card.en:null,cardKindLabel(card.type)].filter(Boolean).join(" · "),
      previousTitle:inlineCurrent?(card.renameRow?.rename.fromLabel??(before?.name!==after?.name?before?.name:null)):null,
      previousKind:inlineCurrent&&previousKind!==kind?previousKind:null,
      tone:cardTone(card),
      iconUrl:safeUrl(card.game?.icon),
      sections:content,
    });
  }
  function richText(value,from="",heading=false,excludeId=null){
    const fragment=document.createDocumentFragment();
    const plainTerms=model.points.get(from)?.plainTerms??[];
    for(const part of model.tokens(value,from,heading)){
      const card=model.termCards.get(part.id);
      if(!card||card.id===excludeId||plainTerms.includes(card.en)||(!card.game&&!card.url&&!card.sourceLang&&!card.description&&!card.facts?.length&&!relevant(card,from,false).length)){
        fragment.append(part.text);continue;
      }
      const trigger=makePatchNode("button",null,"p-term");
      trigger.append(makePatchNode("span",part.text,"p-term-label"));
      trigger.type="button";
      windows.bind(trigger,part.id,from);
      fragment.append(trigger);
    }
    return fragment;
  }
  return {richText,hide:windows.hide};
}
