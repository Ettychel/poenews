const safeUrl=url=>typeof url==="string"&&/^https:\/\//.test(url)?url:null;

export function makePatchNode(tag,text,cls){
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  return node;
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
function gameLine(text, game){
  let line=text.replace(/\bmetres?\s+per\s+second\b/gi,"м/с").replace(/(?<=\d)\.(?=\d)/g,",");
  if(!game.maxGemLevel)return line;
  if(/^Уровень:\s*\(\d+/.test(line))return "Уровень камня: "+game.maxGemLevel;
  if(/^(Урон от атаки|Расход ресурсов|Требуется):/.test(line)){
    line=line.replace(/\(\s*\d+(?:,\d+)?\s*[–—-]\s*(\d+(?:,\d+)?)\s*\)/g,"$1");
  }
  return line;
}
function gameProperties(lines,game){
  const block=makePatchNode("div",null,"p-game-properties");
  for(const raw of lines){
    const value=gameLine(raw,game);
    const point=value.indexOf(": ");
    const row=makePatchNode("p",null,point<0?"p-game-tags":"p-game-property");
    if(point<0)row.textContent=value;
    else row.append(makePatchNode("span",value.slice(0,point)+": "),makePatchNode("strong",value.slice(point+2)));
    block.append(row);
  }
  return block;
}
function gameStats(section,game){
  const block=makePatchNode("div",null,"p-game-stats");
  for(const lines of [section.implicit,section.mods,section.quality]){
    if(!lines?.length)continue;
    if(lines===section.quality)block.append(makePatchNode("p","Дополнительные эффекты от качества","p-game-quality"));
    const list=makePatchNode("ul");
    for(const line of lines)list.append(makePatchNode("li",gameLine(line,game)));
    block.append(list);
  }
  return block;
}
function gameCardNode(game){
  const box=makePatchNode("section",null,"p-game-card");
  if(game.properties?.length)box.append(gameProperties(game.properties,game));
  if(game.description)box.append(makePatchNode("p",game.description,"p-game-description"));
  if(game.implicit?.length||game.mods?.length||game.quality?.length)box.append(gameStats(game,game));
  for(const variant of game.variants??[]){
    const block=makePatchNode("section",null,"p-variant");
    block.append(makePatchNode("h4",variant.title));
    if(variant.properties?.length)block.append(gameProperties(variant.properties,game));
    if(variant.description)block.append(makePatchNode("p",variant.description,"p-game-description"));
    if(variant.implicit?.length||variant.mods?.length||variant.quality?.length)block.append(gameStats(variant,game));
    box.append(block);
  }
  return box;
}

export function createContextCards(model,kinds){
  const panel=makePatchNode("aside",null,"p-context");
  panel.id="patch-context";
  panel.setAttribute("role","region");
  panel.tabIndex=-1;
  panel.hidden=true;
  document.body.append(panel);

  const sectionName=new Map(model.sections.map(section=>[section.id,section.title]));
  let current=null,pinned=false,timer,focusOnClose=false;
  function place(){
    if(!current)return;
    const bounds=current.getBoundingClientRect();
    const edge=12;
    const viewport=document.documentElement.clientWidth;
    panel.style.maxWidth=Math.max(0,viewport-edge*2)+"px";
    const card=panel.getBoundingClientRect();
    const top=bounds.bottom+edge+card.height<=innerHeight-edge?bounds.bottom+edge
      : bounds.top-card.height>edge?bounds.top-card.height-8 : Math.max(edge,innerHeight-card.height-edge);
    panel.style.left=Math.max(edge, Math.min(bounds.left,viewport-card.width-edge))+"px";
    panel.style.top=top+"px";
  }
  function hide(returnFocus=false){
    clearTimeout(timer);
    const from=current;
    if(current)current.setAttribute("aria-expanded","false");
    panel.hidden=true;
    current=null;
    pinned=false;
    if(returnFocus&&from?.isConnected){
      focusOnClose=true;
      from.focus({preventScroll:true});
      focusOnClose=false;
    }
  }
  function scheduleClose(){
    if(!pinned){
      clearTimeout(timer);
      timer=setTimeout(()=>{if(!panel.matches(":hover")&&!panel.contains(document.activeElement))hide();},150);
    }
  }
  function relevant(card,from,hasContext){
    const out=new Map();
    for(const id of card.related){
      const row=model.points.get(id);
      if(!row||(!hasContext&&row.id===from))continue;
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
  function open(trigger,lock=false){
    clearTimeout(timer);
    if(focusOnClose)return;
    if(pinned&&current!==trigger&&!lock)return;
    if(current===trigger&&!panel.hidden){
      if(lock&&pinned){hide();return;}
      if(lock){pinned=true;panel.focus({preventScroll:true});}
      return;
    }
    hide();
    const card=model.termCards.get(trigger.dataset.patchTerm);
    if(!card)return;
    current=trigger;
    pinned=lock;
    if(card.game){
      const kind=card.game.kind??"";
      panel.dataset.gameTone=/поддержк/i.test(kind+" "+card.type)?"support":/чары/i.test(kind)?"spell":/атака/i.test(kind)?"attack":"item";
    }else delete panel.dataset.gameTone;
    const head=makePatchNode("div",null,"p-context-head");
    const heading=makePatchNode("h3",card.title);
    heading.id="p-context-title";
    panel.setAttribute("aria-labelledby",heading.id);
    const identity=makePatchNode("div");
    identity.append(heading,makePatchNode("p",card.game?.kind||[card.en!==card.title?card.en:null,card.type].filter(Boolean).join(" · "),"p-context-meta"));
    const close=makePatchNode("button","×","p-close");
    close.type="button";close.setAttribute("aria-label","Закрыть подсказку");
    close.addEventListener("click",()=>hide(true));
    const iconUrl=safeUrl(card.game?.icon);
    if(iconUrl){
      const icon=makePatchNode("img",null,"p-card-icon");
      icon.hidden=true;icon.alt="";icon.width=30;icon.height=30;
      icon.decoding="async";icon.referrerPolicy="no-referrer";
      icon.addEventListener("load",()=>{icon.hidden=false;},{once:true});
      icon.addEventListener("error",()=>icon.remove(),{once:true});
      head.append(icon);
      icon.src=iconUrl;
    }
    head.append(identity,close);
    panel.replaceChildren(head);
    if(card.game)panel.append(gameCardNode(card.game));
    if(card.description&&!card.game)panel.append(makePatchNode("p",card.description,"p-context-desc"));
    if(card.facts?.length){
      const facts=makePatchNode("dl",null,"p-facts");
      for(const [key,value] of card.facts)facts.append(makePatchNode("dt",key),makePatchNode("dd",value));
      panel.append(facts);
    }
    const related=relevant(card,trigger.dataset.fromPatchRow,Boolean(card.game||card.sourceLang||card.description||card.facts?.length));
    if(related.length){
      const changes=makePatchNode("div",null,"p-change-list");
      changes.append(makePatchNode("h4","Изменения в 1.0"));
      panel.append(changes);
      for(const row of related){
        const article=makePatchNode("div",null,"p-context-change");
        article.append(makePatchNode("span",kinds[row.kind],"p-badge p-kind-"+row.kind),
          makePatchNode("span",row.group??sectionName.get(row.anchor),"p-context-scope"));
        const body=makePatchNode("p",row.text);
        body.lang=row.lang;
        if(row.id!==trigger.dataset.fromPatchRow || !row.delta.length)article.append(body);
        if(row.delta.length)article.append(makePatchDelta(row.delta));
        article.append(patchLink("Раздел патчноута GGG ↗",model.officialUrl+"#"+row.anchor,"p-source"));
        changes.append(article);
      }
    }
    const url=safeUrl(card.game?.url??card.url);
    if(url&&card.game){
      const source=makePatchNode("footer",null,"p-card-source");
      const sourceLabel=["1.0","preview","1.0-preview"].includes(card.game.version)?"Данные показа 1.0"
        :card.game.version==="1.0-delta"?"Подтверждённые правки 1.0"
        :card.game.version==="current"?"Игровые данные 1.0"
        :card.game.version==="catalog"?"Базовая карточка, версия не указана"
        :"Игровые данные до 1.0";
      source.append(sourceLabel+" · ",patchLink(card.game.sourceLang==="en"?"PoE2DB (EN) ↗":"PoE2DB ↗",url,"p-source"));
      if(card.game.sourceNote)source.append(makePatchNode("p",card.game.sourceNote,"p-source-note"));
      panel.append(source);
    }else if(url)panel.append(patchLink(card.sourceLang==="en"?"Игровая карточка · PoE2DB (EN) ↗":"PoE2DB ↗",url,"p-source"));
    trigger.setAttribute("aria-expanded","true");
    panel.hidden=false;
    panel.scrollTop=0;
    place();
    if(lock)panel.focus({preventScroll:true});
  }
  panel.addEventListener("pointerenter",()=>clearTimeout(timer));
  panel.addEventListener("pointerleave",scheduleClose);
  document.addEventListener("pointerdown",event=>{
    if(current&&!panel.contains(event.target)&&!event.target.closest("[data-patch-term]"))hide();
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&current){event.stopPropagation();hide(pinned);}
  });
  window.addEventListener("scroll",()=>{
    if(!current)return;
    const box=current.getBoundingClientRect();
    if(box.bottom<0||box.top>innerHeight)hide();else place();
  },{passive:true});
  window.addEventListener("resize",place);
  function richText(value,from=""){
    const fragment=document.createDocumentFragment();
    for(const part of model.tokens(value)){
      const card=model.termCards.get(part.id);
      if(!card||(!card.game&&!card.sourceLang&&!card.description&&!card.facts?.length&&!relevant(card,from,false).length)){
        fragment.append(part.text);continue;
      }
      const trigger=makePatchNode("button",part.text,"p-term");
      trigger.type="button";
      trigger.dataset.patchTerm=part.id;
      trigger.dataset.fromPatchRow=from;
      trigger.setAttribute("aria-controls",panel.id);
      trigger.setAttribute("aria-expanded","false");
      trigger.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")open(trigger);});
      trigger.addEventListener("pointerleave",scheduleClose);
      trigger.addEventListener("focus",()=>open(trigger));
      trigger.addEventListener("blur",scheduleClose);
      trigger.addEventListener("click",()=>open(trigger,true));
      fragment.append(trigger);
    }
    return fragment;
  }
  return {richText,hide};
}
