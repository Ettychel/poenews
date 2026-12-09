import { getPatchRowLead } from "./patch-sections.js";

export const kindLabels={new:"Новое",buff:"Усиление",nerf:"Ослабление",fix:"Исправление",rework:"Переработка",removed:"Удалено",change:"Изменение"};

export const foldPatch = value => String(value??"").normalize("NFKC").toLowerCase().replace(/ё/g,"е").replace(/[’‘]/g,"'").trim();
const protect = value => value.replace(/[.*+?^\${}()|[\]\\]/g,"\\$&");
const bounds = phrase => "(?<![\\p{L}\\p{N}])" + protect(phrase) + "(?![\\p{L}\\p{N}])";
const startsLargerName = prefix => /\b(?:legacy of(?: the)?|(?:ancient|greater|lesser) liquid)\s*$/i.test(prefix);

function getKind(point) {
  const t=point.text.replace(/^\(NEW\)\s*/i,"");
  if(point.anchor.startsWith("bug-fixes")||/^Fixed (?:a|an|some|multiple)\b/.test(t))return "fix";
  if(/^(?:New [^:]+:|Added (?:a new|support for|over \d+))/.test(t))return "new";
  if(/^(?:Reworked\b|[^:]+: Has been reworked\b)/.test(t))return "rework";
  if(/^[^:]+:\s*(?:Can|Is|Are) no longer (?:be obtained|obtainable)\./i.test(t))return "removed";
  return "change";
}

function getConservativeDelta(text) {
  // Extract only self-contained comparisons of the same unit. Keep verbatim conditions in the sentence.
  const quantity="([+−-]?[0-9]+(?:[.,][0-9]+)?(?:[–-][0-9]+(?:[.,][0-9]+)?)?)";
  const re=new RegExp(quantity+"\\s*(%| seconds?| metres?)\\s*\\(previously\\s*"+quantity+"\\s*(%| seconds?| metres?)?\\)","gi");
  const unit=x=>x?.trim().toLowerCase().replace(/s$/,"");
  return [...text.matchAll(re)].filter(m=>!m[4]||unit(m[2])===unit(m[4])).map(([,value,u,old])=>{
    const suffix=unit(u)==="second"?" с":unit(u)==="metre"?" м":"%";
    const format=v=>v.replace(".",",").replace(/(?<=\d)-(?=\d)/g,"–")+suffix;
    return ["",format(old),format(value)];
  });
}

const patchWord=/[\p{L}\p{N}]/u;
function patchWordAt(value,index) {
  const code=value.charCodeAt(index);
  if(code>=0xdc00&&code<=0xdfff&&index>0)index--;
  return patchWord.test(String.fromCodePoint(value.codePointAt(index)??0));
}

function patchContainsTerm(text,name){
  if(!name)return false;
  let index=text.indexOf(name);
  while(index!==-1){
    const end=index+name.length;
    if(!patchWordAt(text,index-1)&&!patchWordAt(text,end)&&!startsLargerName(text.slice(0,index)))return true;
    index=text.indexOf(name,index+1);
  }
  return false;
}

// Match longest terms at word boundaries without compiling a corpus-sized alternation.
function createPatchTermMatcher(dictionary,contextualTerms) {
  const root={next:new Map()};
  const names=new Set([...dictionary.keys(),...[...contextualTerms.values()].flatMap(terms=>[...terms.keys()])]);
  for(const name of names){
    let node=root;
    for(let i=0;i<name.length;i++){
      const char=name[i];
      if(!node.next.has(char))node.next.set(char,{next:new Map()});
      node=node.next.get(char);
    }
    node.id=dictionary.get(name);
    node.name=name;
  }
  return (text,from,heading=false)=>{
    if(!names.size)return [{text}];
    const local=contextualTerms.get(from);
    const normalized=text.replace(/ё/gi,"е").replace(/[’‘]/g,"'");
    let searchable=normalized.toLowerCase();
    // Highlight slices must keep their offsets in the original text.
    if(searchable.length!==text.length)searchable=Array.from(normalized,char=>{
      const lower=char.toLowerCase();
      return lower.length===char.length?lower:char;
    }).join("");
    let offset=0;
    const parts=[];
    for(let index=0;index<searchable.length;index++){
      let node=root.next.get(searchable[index]);
      if(!node||(index>0&&patchWordAt(searchable,index-1)))continue;
      let id, end=index;
      for(let pos=index+1;node;pos++){
        const localTerm=local?.get(node.name);
        const match=localTerm&&!(heading&&localTerm.bodyOnly)?localTerm.id:node.id;
        if(match&&!patchWordAt(searchable,pos)){
          id=match;
          end=pos;
        }
        node=node.next.get(searchable[pos]);
      }
      if(!id)continue;
      if(!startsLargerName(searchable.slice(0,index))){
        if(index>offset)parts.push({text:text.slice(offset,index)});
        parts.push({text:text.slice(index,end),id});
        offset=end;
      }
      index=end-1;
    }
    if(offset<text.length)parts.push({text:text.slice(offset)});
    return parts;
  };
}

export function createPatchModel(payload, editorial, aliasData, gameCatalog={}, cardOverrides={}) {
  const rawRows=payload.patch;
  const rawById=new Map(rawRows.map(p=>[p.id,p]));
  const normalizedRaw=new Map(rawRows.map(p=>[p.id,foldPatch(p.text)]));
  const translations=editorial.entries??{};
  const updateRows=new Map(rawRows.filter(p=>p.anchor==="updated-patch-notes").map(p=>[p.text,p]));
  const descriptions=editorial.glossary??[];
  const entities=payload.entities.map(entry=>editorial.cardTypes?.[entry.en]?{...entry,type:editorial.cardTypes[entry.en]}:entry);
  const byEntity=new Map(entities.map(entry=>[entry.id,entry]));
  const entitiesByName=new Map(entities.map(entry=>[entry.en,entry]));
  const termCards=new Map();
  const dictionary=new Map();
  const register=(card,names)=>{
    termCards.set(card.id,card);
    for(const word of names.filter(Boolean)){
      const term=foldPatch(word);
      if(term.length<2||dictionary.has(term))continue;
      dictionary.set(term,card.id);
    }
  };
  const contextualTerms=new Map();
  descriptions.forEach((card,i)=>{
    const id="term-"+i;
    const names=[card.title,card.en,...card.terms];
    register({...card,id},card.contextRows?.length||card.contextBodyRows?.length ? card.globalTerms??[] : names);
    const bodyRows=new Set(card.contextBodyRows??[]);
    for(const row of [...card.contextRows??[],...bodyRows]){
      const terms=contextualTerms.get(row)??new Map();
      for(const name of names)terms.set(foldPatch(name),{id,bodyOnly:bodyRows.has(row)});
      contextualTerms.set(row,terms);
    }
  });
  const canon = new Map();
  for(const entry of entities){
    const key=foldPatch(entry.en);
    const group=canon.get(key)??{entry,related:new Set(),names:new Set()};
    if(!group.entry.locale&&entry.locale)group.entry=entry;
    for(const id of entry.sourceIds??[]){
      const p=rawById.get(id);
      const sourceName=[normalizedRaw.get(id),normalizedRaw.get(p?.parent)].filter(Boolean);
      if(sourceName.some(text=>patchContainsTerm(text,key)))group.related.add(id);
    }
    for(const name of [entry.title,entry.en,...(entry.aliases??[])]) group.names.add(name);
    canon.set(key,group);
  }
  for(const {entry,related,names} of canon.values()){
    const existing=dictionary.get(foldPatch(entry.en))??dictionary.get(foldPatch(entry.title));
    const override=cardOverrides[entry.en];
    const candidate=gameCatalog[entry.locale]??gameCatalog[entry.en];
    // PoE2DB can return an active skill with the same name as a support listed by GGG.
    const mismatchedKind=entry.type?.startsWith("Камень поддержки")&&
      /^(Атака|Чары|Боевой клич|Attack|Spell|Warcry)$/iu.test(candidate?.kind??"");
    const excludedSource=mismatchedKind||override?.ignoreCatalog;
    const source=excludedSource?null:candidate;
    const base=source?.linkOnly?null:source;
    const game=base||override?.url?{...base,...override}:null;
    if(existing){
      const card=termCards.get(existing);
      if(card.effect)continue;
      if(game){
        card.game=game;
        if(card.title===card.en&&game.name)card.title=game.name;
        card.related=[...new Set([...card.related,...related])];
        register(card,[game.name]);
      }else if(source?.linkOnly){
        card.url=source.url;
        card.sourceLang=source.sourceLang;
        card.related=[...new Set([...card.related,...related])];
      }
      continue;
    }
    if(entry.title===entry.en&&!entry.type&&!game)continue;
    register({id:entry.id,title:game?.name??entry.title,en:entry.en,type:entry.type??"Игровой объект",
      url:source?.url??(excludedSource?null:entry.locale),sourceLang:source?.sourceLang,related:[...related],game},[...names,game?.name]);
  }

  const renames=new Map(rawRows.filter(p=>p.rename&&p.parent).map(p=>[p.parent,p]));
  const rows=rawRows.map(p=>{
    const translation=translations[p.id]??translations[updateRows.get(p.text)?.id];
    const candidates=[...(p.entities??[]),...(rawById.get(p.parent)?.entities??[])].map(id=>byEntity.get(id)).filter(Boolean);
    const rawHit=normalizedRaw.get(p.id);
    const entity=p.release ? entitiesByName.get(p.release.primary?.en) : candidates.find(e=>rawHit.startsWith(foldPatch(e.en)+":"))??candidates.find(e=>rawHit.includes(foldPatch(e.en)))??(p.parent?candidates[0]:null);
    const card=entity?termCards.get(dictionary.get(foldPatch(entity.en))):null;
    const catalogName=card?.game?.name??gameCatalog[entity?.en]?.name;
    const primaryEntity=p.release?p.release.primary:entity?{id:card?.id??entity.id,en:entity.en,title:card?.title??entity.title,type:entity.type}:null;
    const labels=translation?.labels??[];
    const label=labels.length?labels.join(", "):translation?.label;
    const renameChild=renames.get(p.id);
    // The rework describes the old item; the new name belongs to the rename bullet.
    const reworkedName=renameChild ? translations[renameChild.id]?.renameFrom??renameChild.rename.from : null;
    const name=reworkedName??(catalogName&&(!label||foldPatch(label)===foldPatch(entity?.en))
      ?catalogName:label??entity?.title??"");
    const text=translation?.text??p.text;
    const rename=p.rename ? {...p.rename,fromLabel:translation?.renameFrom??p.rename.from} : null;
    return {...p,contextFor:translation?.contextFor??null,detailsFor:translation?.detailsFor??null,rename,renameExtra:translation?.renameExtra,cardNote:translation?.cardNote,primaryEntity,group:editorial.sectionTitles?.[p.scope]??p.group,name,labels,text,raw:p.text,lang:translation?.text?"ru":"en",kind:translation?.contextFor?"context":p.release?.kind??translation?.kind??getKind(p),
      delta:p.release?.delta??translation?.delta??getConservativeDelta(p.text),
      plainTerms:translation?.plainTerms??[],
      terms:[...(translation?.aliases??[]),...candidates.flatMap(e=>[e.title,e.en,gameCatalog[e.en]?.name,...(e.aliases??[])])]};
  });
  const points=new Map(rows.map(p=>[p.id,p]));
  const children=new Map();
  for(const row of rows){
    const parent=row.contextFor??row.parent;
    if(!parent)continue;
    const siblings=children.get(parent)??[];
    siblings.push(row);
    children.set(parent,siblings);
  }
  for(const [parent,rename] of renames){
    const row=points.get(rename.id);
    const card=termCards.get(points.get(parent)?.primaryEntity?.id) ??
      termCards.get(dictionary.get(foldPatch(row.rename.from)));
    if(!card||card.type!=="Уникальный предмет")continue;
    card.renameRow=row;
    register(card,[row.rename.from,row.rename.fromLabel,row.rename.to]);
  }
  for(const row of rows){
    if(row.parent||row.category!=="s12"||!/^(?:Reworked|Rebalanced) Unique item:/i.test(row.raw)||!children.has(row.id))continue;
    const card=termCards.get(row.primaryEntity?.id)??termCards.get(dictionary.get(foldPatch(row.name)));
    if(card?.type!=="Уникальный предмет")continue;
    if(/^Rebalanced/i.test(row.raw)){
      card.balanceRoot=row;
      card.reworkRoot??=row;
    }else card.reworkRoot=row;
  }
  const summaryLinks=new Map();
  for(const [section,{title,points:ids}] of Object.entries(editorial.summaryLinks??{})){
    for(const id of ids){
      if(!points.has(id))continue;
      if(!summaryLinks.has(id))summaryLinks.set(id,[]);
      summaryLinks.get(id).push({title,hash:"#"+section});
    }
  }
  const sections=payload.sections.map(s=>({...s,originalTitle:s.title,title:editorial.sectionTitles?.[s.id]??s.title}));
  const bySection=new Map(sections.map(s=>[s.id,s]));
  const tokens=createPatchTermMatcher(dictionary,contextualTerms);

  // Index mentions once, including rows the name catalogue filed under another section.
  if(payload.related){
    for(const [id,card] of termCards) if(Object.hasOwn(payload.related,id))card.related=payload.related[id];
  }else for(const row of rows){
    for(const id of new Set(tokens(row.raw,row.id).map(part=>part.id).filter(Boolean))){
      const card=termCards.get(id);
      if(card?.game&&!card.effect&&!card.related.includes(row.id))card.related.push(row.id);
    }
  }
  const termFor=name=>termCards.get(dictionary.get(foldPatch(name)));
  const aliased=new Map();
  for(const group of aliasData??[]){
    for(const alias of group.aliases)aliased.set(foldPatch(alias),group.terms.map(term=>new RegExp(bounds(foldPatch(term)),"iu")));
  }
  const rowLeadContext={termCards};
  let searchIndex;
  function getSearchIndex(){
    return searchIndex??=rows.map(row=>{
      const lead=getPatchRowLead(row,rowLeadContext);
      const note=bySection.get(row.anchor);
      const rename=(renames.get(row.parent??row.id)??row).rename;
      const mentions=[row.text,lead].flatMap(value=>value ? tokens(value,row.id).flatMap(token=>{
        const card=termCards.get(token.id);
        return card?[card.title,card.en]:[];
      }) : []);
      const visibleText=foldPatch([row.name,lead??row.text,row.renameExtra].filter(Boolean).join(" "));
      const haystack=foldPatch([visibleText,row.text,row.raw,note?.title,note?.originalTitle,...row.terms,
        ...Object.values(rename??{}),points.get(renames.get(row.parent??row.id)?.id)?.rename?.fromLabel,
        ...mentions].join(" "));
      return {row,visibleText,haystack};
    });
  }
  function search(query,kind,category){
    const normalized=foldPatch(query);
    const eligible=row=>(!kind||row.kind===kind)&&(!category||category===row.category||
      (category==="updates"&&row.anchor==="updated-patch-notes"));
    if(!normalized)return rows.filter(eligible);
    const words=normalized.split(/[\s,;/]+/).filter(Boolean);
    // A slang token can be combined with a skill or a mechanic. Never substring-match a known alias.
    const exactAlias=aliased.get(normalized);
    const clauses=exactAlias?[exactAlias]:words.map(word=>aliased.get(word)??word);
    const matching=getSearchIndex().filter(({row,haystack})=>{
      if(!eligible(row))return false;
      return clauses.every(clause=>typeof clause==="string"?haystack.includes(clause):clause.some(re=>re.test(haystack)));
    });
    if(exactAlias)return matching.map(({row})=>row);
    // Keep exact headings first, then prefer the phrase the reader can see.
    const exact=[], phrase=[], other=[];
    for(const {row,visibleText} of matching){
      const heading=[row.name,row.primaryEntity?.title,row.primaryEntity?.en].some(name=>foldPatch(name)===normalized);
      (heading?exact:visibleText.includes(normalized)?phrase:other).push(row);
    }
    return [...exact,...phrase,...other];
  }
  return {rows,points,children,termCards,tokens,termFor,search,summaryLinks,sections,officialUrl:payload.officialUrl};
}
