// Keep anchors of edited rows and append genuinely new rows to their own sections.
const rows = [
  ["unique-items:419", "New Unique item: Ako", "ako"],
  ["unique-items:031", "New Unique item: Echo", null, "Iter Exilium", "Echo of Kalandra"],
  ["unique-items:016", "New Unique item: Silver", null, "Domhan's Despair", "Silver Wolves Heirloom"],
  ["unique-items:420", "Reworked Unique Item: Redblade Banner", "red"],
  ["unique-items:421", "Now grants Redblade Ferocity", null, "unique-items:420"],
  ["unique-items:422", "Now has 20-30%", null, "unique-items:420"],
  ["unique-items:423", "Reworked Unique Item: The Fallen Formation", "fallen"],
  ["unique-items:424", "Has been completely reworked", null, "unique-items:423"],
  ["unique-items:425", "Rebalanced Unique item: Fairgraves", "fair"],
  ["unique-items:426", "Now has 200-300%", null, "unique-items:425"],
  ["unique-items:427", "Now has 75-100%", null, "unique-items:425"],
  ["player-changes:022", "Extracting Impale"],
  ["pathfinder:016", "Acidic Concoction: No longer", "acid"],
  ["pathfinder:017", "Acidic Concoction: Now creates", "acid", "pathfinder:016"],
  ["ritualist:002", "The Wildwood Persistence", "wild"],
  ["ritualist:003", "The Mind Phylacteries", "mind"],
  ["stormweaver:001", "The Elemental Storm", "storm"],
  ["martial-artist:007", "The Fists of Stone", "fists"],
  ["skill-changes:023", "Added a new Undead type"],
  ["occult-skill-changes:006", "Bone Offering: The Explosion"],
  ["occult-skill-changes:007", "Bone Offering: Shielded Minions"],
  ["spirit-skill-changes:019", "Ravenous Swarm: Swarms no longer"],
  ["support-gem-changes:304", "New Lineage Support: Sin's Lament"],
  ["support-gem-changes:305", "New Support: Sand and Death"],
  ["item-changes:177", "The Legacy of Lifesprig", "rune"],
  ["bug-fixes-user-interface:027", "Fixed a bug where Revealed Weaknesses"],
];
const unique = "Уникальный предмет";
const passive = "Пассивное умение Восхождения";
const cardData = [
  ["ako","Ako's Answer","Ako's Answer",unique,"s12",["unique-items:419"],"us/Akos_Answer"],
  ["red","Redblade Banner","Знамя Красных сабель",unique,"s12",["unique-items:420","unique-items:421","unique-items:422"],"ru/Redblade_Banner"],
  ["fallen","The Fallen Formation","The Fallen Formation",unique,"s12",["unique-items:423","unique-items:424"],"us/The_Fallen_Formation"],
  ["fair","Fairgraves' Curse","Проклятие Фейргрейвса",unique,"s12",["unique-items:425","unique-items:426","unique-items:427"],"ru/Fairgraves_Curse"],
  ["acid","Acidic Concoction","Кислотная смесь","Умение","s8",["pathfinder:016","pathfinder:017"],"ru/Acidic_Concoction"],
  ["wild","Wildwood Persistence","Постоянство Диколесья",passive,"s8",["ritualist:002"],"ru/Wildwood_Persistence"],
  ["mind","Mind Phylacteries","Филактерий разума",passive,"s8",["ritualist:003"],"ru/Mind_Phylacteries"],
  ["tempest","Tempest Caller","Зовущая бурю",passive,"s8",["stormweaver:001"],"ru/Tempest_Caller"],
  ["storm","Elemental Storm","Стихийная буря","Умение","s8",["stormweaver:001"],"ru/Elemental_Storm"],
  ["fists","Fists of Stone Maligaro's Virtuosity","Виртуозность Малигаро: Каменные кулаки",unique,"s8",["martial-artist:007"],"ru/Fists_of_Stone"],
  ["rune","Legacy of Lifesprig","Наследие Живого побега","Руна","s13",["item-changes:177"],"ru/Legacy_of_Lifesprig"],
  ["instinct","Predatory Instinct","Инстинкт хищницы",passive,"s18",["bug-fixes-user-interface:027"],"ru/Predatory_Instinct"],
];
const freshSectionBefore = "disciple-of-varashta";
export function foldDecember10Addendum(source, {sections, patch, entities}, textOf) {
  const root = source.content.content;
  const index = root.findIndex(node => textOf(node).trim() === "Updates for 10/12/26 (NZT):");
  if (index < 0 || root[index+1]?.type !== "spoiler") throw Error("Missing GGG December 10 addendum");
  const notes = [];
  function walk(node, depth = 0) {
    if (node.type === "paragraph" || node.type === "heading") {
      if (depth) notes.push(textOf(node).replace(/\s+/g," ").trim().replace(/^\(new\)\s*/i,""));
      return;
    }
    for (const child of node.content ?? []) walk(child, depth + Number(node.type === "listItem"));
  }
  walk(root[index+1]);
  if (notes.length !== rows.length) throw Error("GGG December 10 addendum length changed");
  const ids = new Map();
  for (const [key,en,title,type,scope,sourceIds,locale] of cardData) {
    const slug = en.toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g,"-");
    const id = "ggg-683-" + scope + "-" + slug;
    if (entities.some(entity=>entity.id === id)) throw Error("Unexpected duplicate entity: " + id);
    ids.set(key,id);
    entities.push({id,en,title,type,sourceIds,locale:"https://poe2db.tw/"+locale,aliases:[]});
  }
  if (!sections.some(section=>section.id==="stormweaver")) {
    sections.splice(sections.findIndex(section=>section.id===freshSectionBefore),0,
      {id:"stormweaver",title:"Stormweaver",count:0,category:"s8"});
  }
  for (const [i,[id,prefix,card,arg,renamed]] of rows.entries()) {
    const text=notes[i];
    if (!text.startsWith(prefix)) throw Error("Unexpected GGG December 10 text at " + id);
    const existing = patch.find(row=>row.id === id);
    if (existing) {
      existing.text = text;
      if (renamed) {
        const entity=entities.find(entity=>existing.entities.includes(entity.id));
        if (entity?.en !== arg) throw Error("Unexpected December 10 rename source: " + arg);
        existing.rename={from:arg,to:renamed};
        Object.assign(entity,{en:renamed,title:renamed,locale:null,aliases:[...new Set([...entity.aliases,arg])]});
      }
      continue;
    }
    const anchor=id.split(":")[0];
    const section=sections.find(section=>section.id===anchor);
    const last=patch.findLastIndex(row=>row.anchor===anchor);
    const at=last<0?patch.findIndex(row=>row.anchor===freshSectionBefore):last+1;
    if (!section || at<0) throw Error("Missing December 10 section: " + anchor);
    patch.splice(at,0,{id,anchor,parent:arg??null,category:section.category,text,entities:card?[ids.get(card)]:[]});
    section.count++;
  }
}
