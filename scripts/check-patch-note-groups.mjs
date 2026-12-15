import assert from "node:assert/strict";
import fs from "node:fs";
import {createPatchModel} from "../public/patch-model.js";
import {groupPatchNotes, groupPatchRows, groupPatchSummaryLinks} from "../public/patch-sections.js";

const read=file=>JSON.parse(fs.readFileSync("public/"+file,"utf8"));
const payload=read("patch-data.json");
const model=createPatchModel(payload,read("patch-notes-editorial.json"),read("search-aliases.json"),read("patch-game-cards.json"),read("patch-card-overrides.json"));
const id=n=>"unique-items:"+String(n).padStart(3,"0");
const point=n=>model.points.get(id(n));
const make=(...notes)=>groupPatchNotes(notes,model);
assert.equal(point(68).name,"Крылья Эрисвейна");
assert.equal(model.points.get("updated-patch-notes:005").name,"Крылья Эрисвейна");
assert.equal(point(68).kind,"rework");
assert.deepEqual(make(point(68))[0].children.map(x=>x.row.id),[69,70,71,72,73].map(id));
const partial=make(point(72))[0];
assert.equal(partial.row,point(68));
assert.deepEqual(partial.children.map(x=>x.row.id),[69,72].map(id));
for(const [n,from,to] of [
  [69,"Aerisvane's Wings","Pledge of Absolution"],
  [148,"Infernoclasp","Molten Tenet"],
  [156,"Kingsguard","The Biting Gale"],
  [215,"The Dancing Mirage","Vow of Noama"],
]){
  assert.equal(point(n).rename.from,from);
  assert.equal(point(n).rename.to,to);
  for(const name of [from,to,point(n).rename.fromLabel]){
    const results=model.search(name,"","");
    assert.ok(results.some(row=>row.id===id(n)),name);
    assert.ok(results.some(row=>row.id===id(n-1)),name);
  }
  const root=point(n-1);
  assert.equal(make(point(n))[0].row,root);
  assert.equal(root.name,point(n).rename.fromLabel);
  assert.notEqual(root.name,to);
  assert.equal(root.kind,"rework");
  const card=model.termFor(to);
  assert.ok(model.tokens(root.name,root.id,true).some(term=>term.id===card.id));
  assert.equal(card.renameRow,point(n));
}

const candlemakerUpdate=model.points.get("updated-patch-notes:007");
assert.equal(candlemakerUpdate.name,"Свечеделы");
assert.equal(candlemakerUpdate.kind,"rework");
assert.equal(candlemakerUpdate.detailsFor,id(111));
assert.equal(model.termFor("Candlemaker").reworkRoot,point(111));
assert.match(candlemakerUpdate.text,/30–50%.*20–40%.*Candlemaker’s Incinerate.*Божественной сферой/u);
assert.match(point(113).text,/Дарует умение.*насыщение огнём/u);
assert.ok(model.search("Свечеделы","","").some(row=>row===candlemakerUpdate));

function flatten(note){
  return [note.row,...note.children.flatMap(flatten)];
}
const all=groupPatchRows(model.rows,"all",model)
  .flatMap(group=>groupPatchNotes(group.rows,model).flatMap(flatten));
assert.equal(all.length,model.rows.length);
assert.equal(new Set(all.map(row=>row.id)).size,all.length);
for(const [parent,children] of model.children){
  const find=(nodes)=>{
    for (const node of nodes) {
      if (node.row.id===parent) return node;
      const match=find(node.children);
      if (match) return match;
    }
  };
  const note=find(groupPatchNotes([model.points.get(parent),...children],model));
  assert.deepEqual(note.children.map(x=>x.row.id),children.map(x=>x.id),parent);
}
console.log(model.children.size+" official note families preserve their original bullet ids and order.");

const pledge=model.termFor("Pledge of Absolution");
assert.equal(model.termFor("Крылья Эрисвейна"),pledge);
assert.equal(model.termFor("Aerisvane's Wings"),pledge);
assert.equal(pledge.renameRow,point(69));
assert.equal(pledge.game.version,"historical");
assert.match(pledge.game.icon,/AerisvanesWings\.webp$/);
assert.equal(decodeURIComponent(new URL(pledge.game.url).hash),"#КрыльяЭрисвейнаУникальные");
assert.deepEqual(point(70).delta,[["Истребляющий удар","Да","Нет"],["Интеллект","+20–30","Нет"]]);
assert.deepEqual(point(71).delta,[["Увеличение брони и уклонения","50–70%","80–120%"],["Увеличение скорости атаки","5–10%","8–14%"]]);
const alphaHowl=model.termFor("Вой Альфы").game;
assert.equal(alphaHowl.previous.kind,"Защитный капюшон");
assert.ok(alphaHowl.previous.mods.includes("(80–100)% увеличение уклонения"));
const lunar=model.termFor("Lunar Blessing");
assert.equal(lunar.title,"Лунное благословение");
assert.equal(lunar.game.url,"https://poe2db.tw/ru/Lunar_Blessing");
assert.ok(lunar.game.properties.includes("Уровень камня: 20 (макс.)"));
assert.ok(lunar.game.properties.includes("Перезарядка: 22 с"));
assert.equal(lunar.game.variants[0].quality.length,2);
assert.equal(lunar.game.variants[1].title,"Лунный луч");
assert.ok(lunar.game.variants[1].properties.includes("Урон от атаки: 235% от базовой"));
assert.ok(model.tokens(point(75).text,point(75).id).some(term=>term.id===lunar.id));
assert.equal(alphaHowl.kind,"Plumed Cap");
assert.equal(alphaHowl.version,"1.0-preview");
assert.equal(alphaHowl.combinedSourceUrl,"https://poe2db.tw/ru/Alphas_Howl#Deferred");
const beetlebite=model.termFor("Жучиный укус").game;
assert.equal(beetlebite.kind,"Прошитые ботинки");
assert.equal(beetlebite.previous.kind,"Бархатные ботинки");
assert.equal(beetlebite.current.presentation,"inline");
assert.deepEqual(beetlebite.current.newGrantedSkills,["Дарует умение Beetle Swarm"]);
assert.deepEqual(beetlebite.current.previousMods,{"(15–20)% повышение скорости передвижения":"(20–30)%"});
assert.ok(beetlebite.current.mods.includes("Добавляет от (5–7) до (10–14) физического урона к атакам"));
assert.ok(!beetlebite.current.mods.some(mod=>mod.includes("шипами")));
assert.deepEqual(beetlebite.current.removedMods,[{
  text:"100% увеличение урона шипами",
  after:"Усугубляет кровотечение на врагах, когда они входят в ваше присутствие",
}]);
assert.ok(beetlebite.previous.mods.includes(beetlebite.current.removedMods[0].text));
for(const stat of beetlebite.current.newMods)assert.ok(beetlebite.current.mods.includes(stat));
for(const stat of Object.keys(beetlebite.current.previousProperties))assert.ok(beetlebite.current.properties.includes(stat));
assert.match(point(84).text,/«Бархатных ботинок».*«Прошитые ботинки»/u);
const baseMentions=model.tokens(point(84).text,point(84).id).filter(term=>term.id);
assert.deepEqual(baseMentions.map(term=>term.text),["Бархатных ботинок","Прошитые ботинки"]);
assert.deepEqual(baseMentions.map(term=>model.termCards.get(term.id).game.url),[
  "https://poe2db.tw/ru/Velour_Shoes",
  "https://poe2db.tw/ru/Threaded_Shoes",
]);
const beetleSwarm=model.termFor("Beetle Swarm");
assert.equal(beetleSwarm.game.url,"https://poe2db.tw/us/Beetle_Swarm");
assert.equal(beetleSwarm.game.kind,"Приспешник");
assert.deepEqual(beetleSwarm.game.properties,["Постоянное, Приказ, Длится","Уровень: 19 (показ)","Требуется: уровень 84"]);
assert.deepEqual(beetleSwarm.game.variants[0].mods,[
  "Максимум 10 жуков",
  "Интервал между призывами жуков: 2 сек.",
  "Интервал между поглощениями трупов: 0,9 сек.",
  "Призывает 2 жуков за каждый поглощённый труп",
  "Модификаторы скорости перезарядки также влияют на частоту призыва жуков и поглощения трупов",
]);
for(const text of [point(88).text,beetlebite.current.newGrantedSkills[0]]){
  assert.ok(model.tokens(text,point(88).id).some(term=>term.id===beetleSwarm.id));
}
const reworks=model.rows.filter(row=>row.category==="s12"&&/^Reworked Unique item:/i.test(row.raw));
assert.equal(reworks.length,50);
for(const row of reworks){
  const card=model.termFor(row.name);
  assert.ok(card?.reworkRoot?.id===row.id,row.id);
  assert.ok(card.game.icon&&card.game.url&&card.game.mods?.length,row.id);
  const current=card.game.current??card.game;
  if(card.game.newGrantedSkills?.length){
    assert.ok(!card.game.current&&!card.game.previous,row.id);
    assert.ok(card.game.mods.length,row.id);
  }else{
    assert.ok(["current","1.0","preview","1.0-preview","1.0-delta"].includes(current.version),row.id);
    assert.ok(current.mods?.length||current.properties?.length,row.id);
  }
  assert.ok(model.tokens(row.name,row.id,true).some(term=>term.id===card.id),row.id);
}
for(const [name,skill] of [["Лигурский талисман","Self Sacrifice"],["Ashrend","Oaksworn Flame"],["Obern's Bastion","Bastion of Light"]]){
  const game=model.termFor(name).game;
  assert.deepEqual(game.newGrantedSkills,["Дарует умение "+skill+"."]);
  assert.ok(!game.current);
  assert.ok(game.mods.every(line=>!line.includes(skill)));
}
const candlemaker=model.termFor("Candlemaker").game;
assert.deepEqual(candlemaker.newGrantedSkills,["Дарует умение Candlemaker’s Incinerate."]);
assert.deepEqual(candlemaker.updatedMods,{"(20—40)% увеличение урона от огня":"(30–50)% увеличение урона от огня"});
for(const old of Object.keys(candlemaker.updatedMods)){
  assert.equal(candlemaker.mods.filter(line=>line===old).length,1);
}
assert.ok(!candlemaker.current&&!candlemaker.previous);
assert.match(point(163).text,/На старые экземпляры не распространяется/u);
const lifesprig=model.termFor("Живой побег");
assert.equal(lifesprig.game.version,"historical");
assert.equal(lifesprig.game.current.version,"1.0-delta");
assert.ok(lifesprig.game.mods.some(mod=>mod.includes("Похищает 1%")));
assert.deepEqual(lifesprig.game.current.newMods,[
  "Регенерирует (5–10) здоровья в секунду, если недавно вы применили чары",
  "После расхода 200 маны следующее умение растений получает эффект Overgrown",
]);
assert.equal(lifesprig.game.current.presentation,"inline");
assert.ok(lifesprig.game.current.implicit.some(line=>line.includes("Вытягивание маны")));
assert.ok(lifesprig.game.current.removedMods[0].text.includes("Похищает 1%"));
assert.match(point(159).text,/ольше не.*похища/iu);
const molten=model.termFor("Molten Tenet");
assert.equal(molten,model.termFor("Адская пряжка"));
assert.equal(molten.reworkRoot,point(147));
assert.equal(molten.game.version,"historical");
assert.match(molten.game.url,/\/ru\/Infernoclasp$/u);
assert.match(molten.game.icon,/Infernoclasp\.webp$/u);
assert.ok(molten.game.mods.some(mod=>mod.includes("максимальному сопротивлению")));
assert.equal(molten.game.current.version,"1.0-delta");
assert.ok(molten.game.current.mods.some(mod=>mod.includes("+(25–50)% к сопротивлению огню")));
assert.ok(!molten.game.current.mods.some(mod=>mod.includes("максимальному сопротивлению")));
assert.match(point(151).text,/Существующие экземпляры не меняются/u);

const apron=model.termFor("Передник Эмирана");
assert.equal(apron.game.version,"historical");
assert.match(apron.game.url,/Apron_of_Emiran/);
assert.match(apron.game.icon,/ApronOfEmiran\.webp$/);
assert.ok(apron.game.mods.some(mod=>mod.includes("30—50")));
assert.ok(apron.game.current.mods.some(mod=>mod.includes("100–150")));
assert.ok(apron.game.current.mods.some(mod=>mod.includes("+(50–60) к максимуму здоровья")));
assert.equal(apron.game.current.presentation,"inline");
assert.deepEqual(apron.game.current.newGrantedSkills,["Дарует умение Guillotine"]);
assert.deepEqual(apron.game.current.previousMods,{"(100–150)% увеличение уклонения и энергетического щита":"(30–50)%"});
for(const mod of Object.keys(apron.game.current.previousMods))assert.ok(apron.game.current.mods.includes(mod));
assert.ok(!apron.game.current.description);
assert.match(apron.game.current.url,/Apron_of_Emiran#Deferred$/u);
assert.equal(apron.game.combinedSourceUrl,apron.game.current.url);
assert.ok(!apron.game.current.mods.some(mod=>mod.includes("131%")||mod.includes("+56")));
const separateReworks=["Pledge of Absolution","Keelhaul"];
const keelhaul=model.termFor("Keelhaul").game.current;
assert.deepEqual(keelhaul.implicit,[
  "Дарует умение: Гейзер 19-го уровня","Имеет (1–3) ячейки для оберегов",
  "38% увеличение восстановления маны от флаконов",
]);
assert.ok(keelhaul.implicit.every(line=>!keelhaul.mods.includes(line)));
for(const name of ["Ligurium Talisman","Pandemonius"]){
  const game=model.termFor(name).game;
  assert.deepEqual((game.current??game).implicit,["+(10–15) к интеллекту"]);
}
const rondel=model.termFor("Rondel of Fragility").game.current;
assert.deepEqual(rondel.implicit,["+(20–30) к максимуму энергетического щита"]);
assert.deepEqual(Object.values(rondel.previousMods),["(15–30)%","(20–30)%","−30%","(30–50)%"]);
assert.deepEqual(rondel.newGrantedSkills,["Дарует умение Empower Medallion"]);
for(const root of reworks){
  const {en,game}=model.termFor(root.name);
  const current=game.current??game;
  const inline=current.presentation==="inline"||Boolean(game.newGrantedSkills?.length);
  assert.equal(inline,!separateReworks.includes(en),en);
  for(const [line,previous] of Object.entries(current.previousMods??{})){
    assert.ok(current.mods.includes(line)&&previous,en+": "+line);
    assert.ok(!current.newMods?.includes(line),en+": changed, not added");
  }
  for(const line of current.newMods??[])assert.ok(current.mods.includes(line),en+": "+line);
  for(const {text,after} of current.removedMods??[]){
    assert.ok(!current.mods.includes(text),en+": removed must not be current");
    assert.ok(after===null||current.mods.includes(after),en+": broken order anchor");
  }
  for(const line of current.removedGrantedSkills??[]){
    assert.ok(!(current.implicit??[]).includes(line),en+": removed granted skill still present");
  }
}
assert.equal(model.termFor("Вой Альфы").game.current.previousMods["+60 к духу"],"+100");
assert.equal(model.termFor("Прагматизм").game.current.kind,"Maji Platemail");
assert.equal(model.termFor("Умбиликус Имморталис").game.current.kind,"Ремень из сыромятной кожи");
assert.equal(model.termFor("Сарапе Зерфи").game.current.kind,"Плащ мучителя");
assert.equal(model.termFor("Барнабас").game.current.variants.length,2);
assert.equal(model.termFor("Взгляд Хинекоры").game.current.removedGrantedSkills.length,1);
assert.deepEqual(candlemaker.previousMods,{"(20—40)% увеличение урона от огня":"(20–40)%"});
assert.deepEqual(apron.game.current.newMods,["+(50–60) к максимуму здоровья"]);
for(const [id,title] of [[234,"Ремень из сыромятной кожи"],[242,"Плащ мучителя"]]){
  const base=model.termFor(title);
  assert.ok(base.game.url.includes("poe2db.tw/ru/"));
  assert.ok(model.tokens(point(id).text,point(id).id).some(term=>term.id===base.id),title);
}
console.log(`All ${reworks.length} unique cards checked: ${reworks.length-separateReworks.length} inline and ${separateReworks.length} full comparisons.`);

const movement=model.rows.find(row=>row.name==="Перемещение в анимации"&&!row.parent);
assert.ok(movement);
const [movementGroup]=groupPatchNotes([movement],model);
const summary=groupPatchSummaryLinks(movementGroup,model.summaryLinks);
assert.equal(summary.shared.filter(link=>link.title==="Движение внутри анимации умения").length,1);
for(const child of movementGroup.children){
  assert.ok(summary.forRow(child.row.id).every(link=>link.title!=="Движение внутри анимации умения"));
}
const a={title:"Повтор",hash:"#shared"}, b={title:"Отдельно",hash:"#specific"};
const tree={row:{id:"root"},children:[{row:{id:"one"},children:[]},{row:{id:"two"},children:[]}]};
const mixed=groupPatchSummaryLinks(tree,new Map([["one",[a,b]],["two",[a]]]));
assert.deepEqual(mixed.shared,[a]);
assert.deepEqual(mixed.forRow("one"),[b]);
assert.deepEqual(mixed.forRow("two"),[]);
const filtered=groupPatchSummaryLinks({...tree,children:tree.children.slice(0,1)},new Map([["one",[a,b]],["two",[a]]]));
assert.deepEqual(filtered.shared,[]);
assert.deepEqual(filtered.forRow("one"),[a,b]);
console.log("Repeated summary links are shared; distinct and filtered links remain attached.");
const oath=model.termFor("Обет фанатика");
const gaze=model.termFor("Вечный взор").game;
assert.ok(gaze.current.newMods.includes(oath.title));
assert.equal(oath.game.url,"https://poe2db.tw/ru/Zealots_Oath");
assert.ok(oath.game.mods[1].includes("не перезаряжается"));
const fissure=model.termFor("расплавленных расселин");
const shatter=model.termFor("Разлома земли");
assert.equal(fissure.game.url,"https://poe2db.tw/ru/Molten_Fissures");
assert.equal(shatter.game.url,"https://poe2db.tw/ru/Earthshatter");
assert.notEqual(model.termFor("Blessing of Lunaris"),model.termFor("Lunar Blessing"));
assert.ok(model.tokens(point(127).text,id(127)).some(x=>x.id===fissure.id));
assert.ok(model.tokens(point(127).text,id(127)).some(x=>x.id===shatter.id));
for(const [name,oldIndex] of [["Кровавый заслон",3],["Праздные руки",3]]){
  const game=model.termFor(name).game;
  assert.equal(Object.keys(game.current.previousMods).length,0,name);
  assert.ok(game.current.removedMods.some(mod=>mod.text===game.mods[oldIndex]),name);
}

assert.deepEqual(apron.game.current.properties,[
  "Нательные доспехи","Качество: +20%","Уклонение: (24-28)","Энергетический щит: (24-28)","Требуется: Уровень 1",
]);
const icetomb=model.termFor("Icetomb").game;
assert.deepEqual(icetomb.current.properties,[
  "Нательные доспехи","Качество: +20%","Броня: (219–258)","Энергетический щит: (79–93)",
  "Требуется: Уровень 16, 17 Сила, 17 Инт.",
]);
assert.deepEqual(icetomb.current.previousProperties,{
  "Броня: (219–258)":"99",
  "Энергетический щит: (79–93)":"36",
});
const idleHands=model.termFor("Idle Hands");
assert.equal(idleHands.type,"Уникальный предмет");
assert.match(point(142).text,/^Дарует умение Праздные руки:/u);
assert.ok(point(142).plainTerms.includes("Idle Hands"));
assert.ok(idleHands.game.current.newGrantedSkills.includes("Дарует умение Idle Hands"));
assert.equal(model.tokens("Idle Hands",id(142),true)[0].id,idleHands.id);
assert.ok(![...model.termCards.values()].some(card=>card.en==="Idle Hands"&&card.type==="Умение от предмета"));
const whispers=model.termFor("Whispers of Doom");
assert.equal(whispers.title,"Шёпот рока");
assert.equal(whispers.type,"Ключевое пассивное умение");
assert.deepEqual(whispers.game.mods,["Вы можете накладывать дополнительное проклятие","Удвоенная задержка активации проклятий"]);
assert.deepEqual(model.tokens(point(238).text,id(238)).filter(term=>term.id===whispers.id).map(term=>term.text),["Шёпот рока"]);
const windscream=model.termFor("Windscream").game.current;
const whispersAffix=windscream.newMods.find(line=>line==="Дарует Шёпот рока");
assert.ok(whispersAffix);
assert.deepEqual(model.tokens(whispersAffix).filter(term=>term.id===whispers.id).map(term=>term.text),["Шёпот рока"]);
const avatar=model.termFor("Avatar of Fire");
assert.equal(avatar.title,"Воплощение огня");
assert.equal(avatar.type,"Ключевое пассивное умение");
assert.deepEqual(avatar.game.mods,["75% урона становится уроном от огня","Вы наносите только урон от огня"]);
assert.deepEqual(model.tokens(point(240).text,id(240)).filter(term=>term.id===avatar.id).map(term=>term.text),["Воплощение огня"]);
const xoph=model.termFor("Xoph's Blood").game.current;
const avatarAffix=xoph.newMods.find(line=>line==="Дарует Воплощение огня");
assert.ok(avatarAffix);
assert.deepEqual(model.tokens(avatarAffix).filter(term=>term.id===avatar.id).map(term=>term.text),["Воплощение огня"]);
assert.ok(xoph.newMods.some(line=>line.startsWith("(10–20)% получаемого урона")));
const soulEater=model.termFor("Soul Eater");
assert.equal(soulEater.title,"Пожиратель душ");
assert.equal(soulEater.effect,true);
assert.deepEqual(soulEater.game.mods,["Каждая душа дарует 1% повышение скорости умений. Можно накопить до 50 душ, и вы теряете по одной душе каждые 0,5 секунды, если за последние 4 секунды не получили ни одной души."]);
assert.deepEqual(model.tokens(point(244).text,id(244)).filter(term=>term.id===soulEater.id).map(term=>term.text),["Пожирателя душ"]);
const serape=model.termFor("Сарапе Зерфи").game;
assert.ok(serape.mods.includes("Пожиратель душ"));
const soulEaterAffix=serape.current.mods.find(line=>line==="Дарует Пожирателя душ");
assert.ok(soulEaterAffix);
assert.deepEqual(model.tokens(soulEaterAffix).filter(term=>term.id===soulEater.id).map(term=>term.text),["Пожирателя душ"]);
assert.ok(!serape.current.newMods.includes(soulEaterAffix));
const pinnacle=model.termFor("Pinnacle of Power");
assert.equal(pinnacle.title,"Вершина мощи");
assert.equal(pinnacle.type,"Умение от предмета");
assert.ok(pinnacle.game.mods.includes("Базовая длительность положительного эффекта: 12 секунд"));
assert.deepEqual(pinnacle.game.previousMods,{"Базовая длительность положительного эффекта: 12 секунд":"5 секунд за каждый поглощённый заряд энергии"});
assert.deepEqual(model.tokens(point(247).text,id(247)).filter(term=>term.id===pinnacle.id).map(term=>term.text),["Вершины мощи"]);
const adonia=model.termFor("Эго Адонии").game;
const pinnacleAffix=adonia.implicit.find(line=>line==="Дарует умение: Уровень 15 Вершина мощи");
assert.ok(pinnacleAffix);
assert.deepEqual(model.tokens(pinnacleAffix).filter(term=>term.id===pinnacle.id).map(term=>term.text),["Вершина мощи"]);
const bloodPrice=model.termFor("Blood Price").game;
const bloodMagic=model.termFor("Blood Magic");
assert.equal(bloodMagic.type,"Ключевое пассивное умение");
assert.equal(bloodMagic.game.url,"https://poe2db.tw/ru/Blood_Magic");
assert.deepEqual(bloodMagic.game.mods,[
  "У вас отсутствует мана","Расход маны умениями преобразуется в расход здоровья",
]);
assert.deepEqual(model.tokens(point(98).text,id(98))
  .filter(term=>term.id===bloodMagic.id).map(term=>term.text),["Магию крови"]);
const bloodMagicAffix=bloodPrice.current.newMods.find(line=>line==="Дарует Магию крови");
assert.ok(bloodMagicAffix);
assert.deepEqual(model.tokens(bloodMagicAffix).map(({text,id})=>[text,id??null]),[
  ["Дарует ",null],["Магию крови",bloodMagic.id],
]);
assert.deepEqual(bloodPrice.current.unconfirmedMods,bloodPrice.mods.slice(1,4));
assert.ok(!bloodPrice.current.removedMods?.length);
const trampletoe=model.termFor("Trampletoe").game.current;
const [overkill]=trampletoe.mods.filter(line=>line.includes("30% избыточного урона"));
assert.ok(overkill.startsWith("Наносит врагам в радиусе 2 м"));
assert.equal(trampletoe.changedModText[overkill],"Доли типов урона те же, что в убивающем попадании. Модификаторы урона повторно не применяются");
assert.ok(overkill.endsWith(trampletoe.changedModText[overkill]));
assert.deepEqual(trampletoe.previousMods,{"20% повышение скорости передвижения":"15%"});
const dustbloom=model.termFor("Dustbloom").game;
assert.deepEqual(Object.values(dustbloom.current.previousMods)[0],dustbloom.mods.slice(2));
const frostflame=model.termFor("Frostflame");
assert.equal(frostflame.game.url,"https://poe2db.tw/us/Frostflame");
assert.equal(frostflame.game.variants[1].title,"Volatile Ice");
assert.ok(frostflame.game.variants[1].mods.some(line=>line.includes("каждые 0,5")));
const itemIncinerate=model.termFor("Candlemaker’s Incinerate");
assert.notEqual(itemIncinerate,model.termFor("Испепеление"));
assert.ok(itemIncinerate.game.description.includes("Восприимчивость"));
for(const [row,card,name] of [[102,frostflame,"Морозное пламя"],[113,itemIncinerate,"Испепеление свечедела"]]){
  const mentions=model.tokens(point(row).text,id(row)).filter(term=>term.id===card.id);
  assert.deepEqual(mentions.map(term=>term.text),[name]);
}
for(const row of reworks){
  const g=model.termFor(row.name).game;
  for(const old of g.current?.unconfirmedMods??[]){
    assert.ok((g.previous??g).mods.includes(old));
    assert.ok(!g.current.mods.includes(old));
    assert.ok(!g.current.removedMods?.some(mod=>mod.text===old));
  }
}


for(const name of ["the-duelist","the-shadow"]){
  const story=model.points.get("new-class-"+name+":001");
  const added=model.points.get("new-class-"+name+":002");
  assert.equal(added.kind,"new");
  assert.equal(story.kind,"context");
  assert.ok(!model.search(added.name,"change","").some(row=>row.id===story.id));
  const [note]=groupPatchNotes([story,added],model);
  assert.equal(note.row.id,added.id);
  assert.deepEqual(note.children.map(child=>child.row.id),[story.id]);
}
console.log("New class introductions are grouped with additions, not marked as changes.");

const league=model.rows.filter(row=>row.anchor==="conquerors-of-wraeclast-league");
assert.equal(league.length,15);
assert.ok(league.every(row=>row.kind==="new"));
assert.ok(league.every(row=>model.search("","new","").includes(row)));
console.log("Conquerors league and its new mechanics are not classified as generic changes.");


const balance=model.rows.filter(row=>row.category==="s12"&&/^Rebalanced Unique Item:/i.test(row.raw));
assert.equal(balance.length,67);
for(const row of balance){
  const card=model.termFor(row.name);
  assert.equal(card.balanceRoot.id,row.id);
  const current=card.game.current??card.game;
  assert.ok(current.presentation==="inline"||current.newGrantedSkills?.length,row.id);
  assert.ok(card.game.url&&card.game.icon&&current.mods.length,row.id);
  assert.ok(current.newMods?.length||current.previousMods||current.changedModText||current.variants?.length,row.id);
  for(const key of Object.keys(current.previousMods??{}))assert.ok(current.mods.includes(key),row.id);
  for(const mod of current.removedMods??[])assert.ok(!current.mods.includes(mod.text),row.id);
}
const eternal=model.termFor("Ab Aeterno").game.current;
assert.ok(eternal.mods.includes("30% повышение скорости передвижения"));
assert.deepEqual(eternal.previousMods,{"30% повышение скорости передвижения":"(15–30)%"});
const hunter=model.termFor("Headhunter").game.current;
assert.ok(hunter.mods.some(line=>line.includes("редкого монстра")));
assert.ok(hunter.implicit.length);
const armour=model.termFor("Doryani's Prototype").game.current;
assert.ok(armour.mods.some(line=>line.includes("во входящих ударах")||line.includes("в вашем присутствии")));
assert.ok(armour.newMods.includes("От −40% до −20% к сопротивлению молнии"));
assert.ok(armour.variants.some(variant=>variant.title==="Культивирующая сфера ваал"));
const compassion=model.termFor("Carnage Heart").game.current;
assert.ok(compassion.newMods.includes("25% физического урона от атак похищается в виде здоровья"));
assert.equal(compassion.removedMods.length,1);
const killjoy=model.termFor("Killjoy").game.current;
assert.equal(killjoy.kind,"Обмотки с пряжками");
assert.equal(killjoy.previousProperties["Требуется: Уровень 45, 32 Ловк., 32 Инт."],"Уровень 16, 13 Ловк., 13 Инт.");
assert.ok(model.termFor("Перстень ледяного клыка").game.current.previousMods);
assert.ok(model.termFor("Брюхо Зверя").game.current.newMods.length);
console.log("All 67 unique balance families have an integrated card or an in-card scoped comparison.");

for(const [n,title,slug] of [[255,"Разбивающая злоба","Shattering_Spite"],[257,"Преломляющее зеркало","Mirror_of_Refraction"],[265,"Стрелы крещендо","Crescendo_Arrows"],[266,"Алмазные стрелы","Diamond_Arrows"],[283,"Дух кабана","Spirit_Of_The_Boar"],[297,"Расплавленное сокрушение","Molten_Crash"],[325,"Реквием","Requiem"],[329,"Петляющие снаряды","Coiling_Bolts"],[343,"Парящая полночь","Soaring_Midnight"],[344,"На крыльях ночи","Soaring_Midnight"],[351,"Взрывной ритм","Explosive_Rhythm"],[354,"Культивирующая сфера ваал","Vaal_Cultivation_Orb"],[359,"Доблесть","Valour"],[368,"Ритуал восстановления","Rite_of_Restoration"],[371,"Звёздный вердикт","The_Stars_Answer"],[385,"Ворон тумана","Mist_Raven"],[393,"Праведное нисхождение","Righteous_Descent"],[402,"Его гиблое явление","His_Foul_Emergence"],[403,"Его мрачный приказ","His_Grave_Command"],[407,"Звёздный прорыв","Starborn_Onslaught"]]){
  const row=point(n);
  const target=model.tokens(row.text,row.id).map(t=>model.termCards.get(t.id)).find(c=>c?.title===title);
  assert.ok(target?.game?.url?.includes("/ru/"+slug),row.id+" "+title);
}
const spearThrow=model.termFor("Бросок копья");
assert.equal(spearThrow.en,"Spear Throw");
assert.ok(spearThrow.game.icon);
for(const name of ["Atziri's Contempt","The Ordained"]){
  const card=model.termFor(name);
  const grant=card.game.current.implicit.find(t=>t.includes("Бросок копья"));
  assert.deepEqual(model.tokens(grant).filter(p=>p.id).map(p=>p.id),[spearThrow.id]);
}
assert.equal(model.termFor("Requiem").type,"Уникальный предмет");
assert.equal(model.termFor("Реквием").type,"Умение от предмета");
const cultivated=model.termFor("Atziri's Acuity").game.current.variants[0];
assert.equal(cultivated.modifierKind,"cultivated");
assert.equal(cultivated.removedMods[0].text,"(30–50)% увеличение шанса наложения кровотечения");
assert.ok(!model.termFor("Fury of the King").game.current.implicit.join(" ").includes("local weapon"));
const rathpith=model.termFor("Rathpith Globe").game.current;
assert.ok(rathpith.variants[0].mods.some(t=>t.includes("7% вашего максимума здоровья")));
assert.ok(rathpith.variants.filter(v=>v.modifierKind==="cultivated").flatMap(v=>v.removedMods??[]).every(m=>m.text.includes("максимума маны")));
for(const [n,terms] of [[412,["Извечные","Солипсист","Непревзойдённость"]],[413,["Стая Ворона"]],[414,["Чёрный герб"]],[415,["Шёлковые пески","Песчаный скачок"]],[416,["Осколок Лоратты","Некротическое отравление"]],[417,["Крик борьбы"]],[418,["Светлая скорбь","Рунномастерский вышитый капюшон"]]]){
  const row=point(n);
  const mentions=model.tokens(row.text,row.id).map(t=>model.termCards.get(t.id)?.title);
  for(const name of terms)assert.ok(mentions.includes(name),row.id+" "+name);
}
console.log("Localized unique-item terms, nested grants, and cultivated scopes verified.");

assert.equal(model.termFor("Пески времени").game.kind,"Скипетр времени");
assert.equal(model.termFor("Шёлковые пески").game.url,"https://poe2db.tw/ru/Sands_of_Silk");
assert.equal(model.termFor("Песчаный скачок").game.url,"https://poe2db.tw/ru/Sand_Blink");
assert.notEqual(model.termFor("Реквием").id,model.termFor("Requiem").id);
