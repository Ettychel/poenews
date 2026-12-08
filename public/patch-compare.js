import {foldPatch, kindLabels} from "./patch-model.js";
import {makePatchNode, patchLink} from "./patch-context.js";
import {gemMetricsFor} from "./patch-gem-metrics.js";

const gemChangeLabels = {
  ...kindLabels,
  mixed: "Смешанное",
};
const gemParameterLabels = {
  damage:"Урон",time:"Время и скорость",cost:"Затраты ресурсов",area:"Область и снаряды",
  effect:"Эффект",quality:"Качество",requirements:"Требования",
};
const gemComparePageSize=24;
const gemCollator=new Intl.Collator("ru",{sensitivity:"base",numeric:true});
const gemCount=new Intl.NumberFormat("ru");
const gemNormalizeTags = properties => [...new Set((properties??[])
  .filter(line=>line.includes(",")&&!line.includes(":")&&/^[\p{L}\s,\-]+$/u.test(line))
  .flatMap(line=>line.split(",").map(tag=>tag.trim()).filter(Boolean)))];

function identifyGem(row, model, section) {
  const identity=row.primaryEntity;
  if(identity?.en){
    const support=/поддержк/i.test(identity.type??"");
    const skill=/(?:^Умение$|^Камень умения$)/i.test(identity.type??"");
    if((section==="supports"&&!support)||(section==="skills"&&!skill))return null;
    return identity;
  }
  if(!row.name)return null;
  const card=model.termFor?.(row.name)??model.termCards.get(model.tokens(row.name).find(t=>t.id)?.id);
  if(card?.en&&card.title&&model.tokens(row.name).length===1) {
    return {en:card.en,title:card.title,type:card.type};
  }
  const exact=row.raw.match(/^(?:\(NEW\)\s*)?(?:New (?:Skill|Support):\s+([^:.]+)\.|([^:.]{2,100}):\s)/u);
  const titleEN=exact?.[1]??exact?.[2];
  return titleEN?{en:titleEN,title:row.name}:null;
}

export function collectPatchComparisons(model, rows, section="skills") {
  const groups=new Map();
  for(const row of rows) {
    const isSupport=section==="supports";
    if(isSupport&&row.category!=="s11")continue;
    if(!isSupport&&!["s2","s10"].includes(row.category))continue;
    const entity=identifyGem(row,model,section);
    if(!entity)continue;
    const key=foldPatch(entity.en);
    const card=model.termFor?.(entity.en)??model.termCards.get(model.tokens(entity.en).find(t=>t.id)?.id);
    const authorTitle=card?.title||entity.title||row.name||entity.en;
    const title=authorTitle!==entity.en?authorTitle:row.name||authorTitle;
    const group=groups.get(key)??{key,title,en:entity.en,card,selected:[]};
    group.selected.push(row);
    groups.set(key,group);
  }
  return [...groups.values()].map(group=>{
    const selectedIds=new Set(group.selected.map(row=>row.id));
    const exactName=foldPatch(group.en);
    const related=(group.card?.related??[]).map(id=>model.points.get(id)).filter(Boolean);
    const scoped=related.filter(row=>!selectedIds.has(row.id)&&
      ((row.primaryEntity?.en&&foldPatch(row.primaryEntity.en)===exactName)||
       foldPatch(row.raw).startsWith(exactName+":"))&&row.anchor!=="updated-patch-notes");
    const seen=new Set();
    const notes=[...group.selected,...scoped].filter(row=>{
      const key=row.release?.signature??row.raw.replace(/^\(NEW\)\s*/i,"");
      if(seen.has(key))return false;
      seen.add(key);
      return true;
    });
    const tags=gemNormalizeTags(group.card?.game?.properties);
    const metrics=notes.flatMap(gemMetricsFor);
    const outcomes=new Set(notes.map(row=>row.kind));
    if(metrics.some(metric=>metric.from.id==="elemental-skill-changes:003")){outcomes.add("buff");outcomes.add("nerf");}
    if(outcomes.size>1)outcomes.delete("change");
    const kind=outcomes.size>1?"mixed":[...outcomes][0]??"change";
    return {...group,tags,metrics,notes,kind,outcomes};
  });
}

function gemSelect(id,label,values,current,onChange) {
  const wrap=makePatchNode("label",label,"p-compare-select");
  const input=makePatchNode("select");
  input.id=id;
  for(const [key,text] of values) {
    const option=makePatchNode("option",text);
    option.value=key;
    input.append(option);
  }
  input.value=current;
  if(input.selectedIndex===-1)input.selectedIndex=0;
  input.addEventListener("change",()=>onChange(input.value));
  wrap.append(input);
  return wrap;
}

function gemLinkToPoint(row) {
  const a=makePatchNode("a","К пункту ↘","p-source");
  a.href="#change-"+row.id;
  return a;
}

function gemMakeMetric(metric) {
  const item=makePatchNode("div",null,"p-compare-metric");
  item.append(makePatchNode("div",metric.label,"p-compare-parameter"));
  const values=makePatchNode("div",null,"p-compare-values");
  const before=makePatchNode("del",metric.before,"p-compare-before");
  const after=makePatchNode("ins",metric.after,"p-compare-after");
  before.setAttribute("aria-label","Было: "+metric.before);
  after.setAttribute("aria-label","Стало: "+metric.after);
  const arrow=makePatchNode("span","→","p-compare-arrow");
  arrow.setAttribute("aria-hidden","true");
  values.append(before,arrow,after);
  item.append(values);
  return item;
}

function gemMakeNotes(group,model,context,open) {
  const notes=makePatchNode("details",null,"p-compare-notes");
  notes.open=open;
  notes.append(makePatchNode("summary","Полный текст · "+group.notes.length));
  for(const row of group.notes) {
    const block=makePatchNode("article",null,"p-compare-note");
    const heading=makePatchNode("div",null,"p-compare-note-header");
    heading.append(makePatchNode("span",row.group||model.sections.find(section=>section.id===row.anchor)?.title),
      gemLinkToPoint(row),patchLink("GGG ↗",model.officialUrl+"#"+row.anchor,"p-source"));
    const p=makePatchNode("p");
    p.lang=row.lang||"ru";
    p.append(context.richText(row.text,row.id));
    block.append(heading,p);
    if(!row.release&&row.lang==="ru"&&row.raw&&row.raw!==row.text){
      const original=makePatchNode("details",null,"p-compare-original");
      const source=makePatchNode("p",row.raw);
      source.lang="en";
      original.append(makePatchNode("summary","Оригинал EN"),source);
      block.append(original);
    }
    notes.append(block);
  }
  return notes;
}

function gemMakeRow(group,model,context,state) {
  const article=makePatchNode("article",null,"p-compare-row");
  const identity=makePatchNode("div",null,"p-compare-identity");
  const title=makePatchNode("h3");
  const source=group.selected[0];
  const iconURL=group.card?.game?.icon;
  if(typeof iconURL==="string"&&/^https:\/\//.test(iconURL)){
    const icon=makePatchNode("img",null,"p-compare-icon");
    icon.alt="";icon.width=24;icon.height=24;icon.loading="lazy";icon.decoding="async";icon.referrerPolicy="no-referrer";
    icon.hidden=true;icon.addEventListener("load",()=>{icon.hidden=false;},{once:true});
    icon.addEventListener("error",()=>icon.remove(),{once:true});
    icon.src=iconURL;
    title.append(icon);
  }
  const name=makePatchNode("span");
  name.append(context.richText(group.title,source.id));
  title.append(name);
  identity.append(title);
  if(foldPatch(group.title)!==foldPatch(group.en)){
    const en=makePatchNode("p",group.en,"p-compare-alt");
    en.lang="en";
    identity.append(en);
  }
  identity.append(makePatchNode("span",gemChangeLabels[group.kind]??gemChangeLabels.change,"p-badge p-kind-"+group.kind));
  if(group.tags.length)identity.append(makePatchNode("p",group.tags.join(" · "),"p-compare-tags"));
  const content=makePatchNode("div",null,"p-compare-content");
  const values=state.parameter?group.metrics.filter(m=>m.kind===state.parameter):group.metrics;
  if(values.length)for(const metric of values)content.append(gemMakeMetric(metric));
  else {
    const first=group.selected[0];
    const excerpt=makePatchNode("p",null,"p-compare-excerpt");
    const original=first.text??"";
    excerpt.append(context.richText(original.length>245?original.slice(0,242).replace(/\s+\S*$/,"")+"…":original,first.id));
    content.append(excerpt);
  }
  const notes=gemMakeNotes(group,model,context,state.expanded.has(group.key));
  notes.addEventListener("toggle",()=>{
    if(notes.open)state.expanded.add(group.key);
    else state.expanded.delete(group.key);
  });
  content.append(notes);
  article.append(identity,content);
  return article;
}

export function createPatchCompare(model, context) {
  const saved=new Map();
  return {
    render(rows,{kind="skills"}={}) {
      const state=saved.get(kind)??{effect:"",tag:"",parameter:"",sort:"name",limit:gemComparePageSize,expanded:new Set()};
      saved.set(kind,state);
      const groups=collectPatchComparisons(model,rows,kind);
      const section=makePatchNode("section",null,"p-compare");
      section.setAttribute("aria-labelledby","patch-gem-compare-title");
      const heading=makePatchNode("header",null,"p-compare-heading");
      const title=makePatchNode("h2","Сравнение камней");
      title.id="patch-gem-compare-title";
      heading.append(title,makePatchNode("p","Числа сравниваются только для одного параметра в сопоставимых условиях. Переходы между разными механиками описаны в полном тексте."));
      const bar=makePatchNode("div",null,"p-compare-tools");
      const tagOptions=[...new Set(groups.flatMap(group=>group.tags))].sort(gemCollator.compare);
      const validParameters=Object.entries(gemParameterLabels).filter(([id])=>groups.some(g=>g.metrics.some(m=>m.kind===id)));
      const looks={effect:[["","Все"],...Object.entries(gemChangeLabels)],tag:[["","Все"],...tagOptions.map(tag=>[tag,tag])],
        parameter:[["","Все"],...validParameters],sort:[["name","По названию"],["updates","По числу правок"],["metrics","По числу сравнений"],["effect","По оценке"]]};
      for(const field of Object.keys(looks))if(!looks[field].some(([key])=>key===state[field]))state[field]=looks[field][0][0];
      const count=makePatchNode("p",null,"p-compare-count");
      count.setAttribute("role","status");
      const list=makePatchNode("div",null,"p-compare-group-list");
      const more=makePatchNode("button","Показать ещё","p-compare-more");
      more.type="button";
      const fields=[["effect","Тип правки"],["tag","Тег камня"],["parameter","Параметр"],["sort","Сортировка"]];
      const labels=makePatchNode("div",null,"p-compare-columns");
      labels.setAttribute("aria-hidden","true");
      labels.append(makePatchNode("span","Камень и оценка"),makePatchNode("span","Параметр"),makePatchNode("span","Было → Стало"));
      function refresh() {
        context.hide();
        const filtered=groups.filter(g=>
          (!state.effect||g.kind===state.effect||g.outcomes.has(state.effect))&&
          (!state.tag||g.tags.includes(state.tag))&&
          (!state.parameter||g.metrics.some(m=>m.kind===state.parameter)));
        filtered.sort((a,b)=>{
          const cmp=gemCollator.compare(a.title,b.title);
          if(state.sort==="updates")return b.notes.length-a.notes.length||cmp;
          if(state.sort==="metrics")return b.metrics.length-a.metrics.length||cmp;
          if(state.sort==="effect")return gemCollator.compare(gemChangeLabels[a.kind],gemChangeLabels[b.kind])||cmp;
          return cmp;
        });
        count.textContent="Камней: "+gemCount.format(filtered.length)+(filtered.length!==groups.length?" из "+gemCount.format(groups.length):"");
        labels.hidden=!filtered.length;
        more.hidden=filtered.length<=state.limit;
        if(!filtered.length){list.replaceChildren(makePatchNode("p","Нет камней с такими условиями. Попробуйте снять фильтр.","empty"));return;}
        list.replaceChildren(...filtered.slice(0,state.limit).map(group=>gemMakeRow(group,model,context,state)));
      }
      for(const [field,label] of fields)bar.append(gemSelect("patch-gem-"+field,label,looks[field],state[field],value=>{
        state[field]=value;
        state.limit=gemComparePageSize;
        refresh();
      }));
      more.addEventListener("click",()=>{state.limit+=gemComparePageSize;refresh();});
      section.append(heading,bar,count,labels,list,more);
      refresh();
      return section;
    },
  };
}
