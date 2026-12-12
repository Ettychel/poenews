import {foldDecember11Items} from "./fold-december-11-items.mjs";

const corrections = {
  "passive-skill-tree-changes:024": "The Dance with Death Keystone Passive Skill has been removed.",
  "support-gem-changes:102": "Armour Explosion: Now deals 40-145%",
  "occult-skill-changes:011": "Hexblast: No longer requires half",
  "occult-skill-changes:013": "Ravenous Swarm: Swarms now attack 40% faster",
  "item-changes:007": "Prefixes on Staves, Wands and Foci",
  "item-changes:008": "Added the following Suffix modifiers available on Caster Weapons:",
  "item-changes:081": "The Implicit Modifier on Construct Crossbow, Bleak Crossbow and Desolate Crossbow is now 15-25%",
  "item-changes:083": "The Implicit Modifier on Blackfire Crossbow is now 20% more Ignite Duration",
  "item-changes:084": "The Trarthan Cannon Crossbow now additionally has the 25-35%",
  "item-changes:104": "Stout Crossbow can no longer be obtained."
};

export const december11Ammo = [
  ["High Velocity Rounds", "Высокоскоростные снаряды", 7, 53],
  ["Fragmentation Rounds", "Осколочные снаряды", 6, 47],
  ["Siege Cascade", "Осадный залп", 12, 81],
  ["Armour Piercing Rounds", "Бронебойные снаряды", 2, 17],
  ["Explosive Shot", "Взрывной выстрел", 9, 64],
  ["Incendiary Shot", "Поджигающий выстрел", 5, 38],
  ["Rapid Shot", "Быстрый выстрел", 1, 10],
  ["Glacial Bolt", "Леденящий болт", 7, 49],
  ["Permafrost Bolts", "Болты вечной мерзлоты", 6, 44],
  ["Hailstorm Rounds", "Град снарядов", 24, 163],
  ["Ice Shards", "Ледяные осколки", 1, 9],
  ["Plasma Blast", "Плазменный заряд", 18, 122],
  ["Shockburst Shards", "Электровспышечные осколки", 6, 44, "Galvanic Shards"],
  ["Stormblast Bolts", "Штормовой болт", 7, 53],
  ["Galvanic Rounds", "Электризующие снаряды", 2, 18, "Shockburst Rounds"]
];

export function foldDecember11Addendum(addendum, {patch, sections, entities}, textOf) {
  const clean = text => text.replace(/\s+/gu, " ").trim();
  const candidates = new Set();
  const visit = node => {
    if (node.type === "paragraph") candidates.add(clean(textOf(node)));
    for (const child of node.content ?? []) visit(child);
  };
  visit(addendum.content);
  const statement = prefix => {
    const matches = [...candidates].filter(text => text.startsWith(prefix));
    if (matches.length !== 1) throw Error("Unresolved December 11 source: " + prefix);
    return matches[0];
  };
  const existing = id => {
    const row = patch.find(row => row.id === id);
    if (!row) throw Error("Missing December 11 row: " + id);
    return row;
  };
  const append = (id, prefix, {parent = null, after = parent, entity = null} = {}) => {
    const anchor = id.split(":")[0];
    const section = sections.find(entry => entry.id === anchor);
    const at = after ? patch.findIndex(row => row.id === after) : patch.findLastIndex(row => row.anchor === anchor);
    if (at < 0 || !section || patch.some(row => row.id === id)) throw Error("Invalid December 11 placement: " + id);
    const row = {id, anchor, parent, category:section.category, text:statement(prefix), entities:entity ? [entity.id] : []};
    patch.splice(at + 1, 0, row);
    section.count++;
    return row;
  };
  const entityFor = (en, title, type, scope, id, historical = en) => {
    const slug = historical.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const entityId = "ggg-683-" + scope + "-" + slug;
    let entity = entities.find(entry => entry.id === entityId);
    if (!entity) {
      entity = {id:entityId, en:historical, title, type, sourceIds:[], locale:"https://poe2db.tw/ru/" + en.replaceAll(" ", "_"), aliases:[]};
      entities.push(entity);
    }
    if (!entity.sourceIds.includes(id)) entity.sourceIds.push(id);
    return entity;
  };
  for (const [id, prefix] of Object.entries(corrections)) existing(id).text = statement(prefix);
  const ammoParent = "crossbow-skill-changes:003";
  existing(ammoParent).text += " " + statement("Their mana costs are now as follows:");
  let after = ammoParent;
  for (const [i,[en,title,first,last,historical]] of december11Ammo.entries()) {
    const id = "crossbow-skill-changes:" + String(i + 21).padStart(3,"0");
    const entity = entityFor(en,title,"Умение","s10",id,historical);
    const prefix = en + ": " + first + " Mana at gem level 1, " + last + " at gem level 20.";
    const row = append(id,prefix,{parent:ammoParent,after,entity});
    if (row.text !== prefix) throw Error("Unexpected suffix in crossbow costs: " + en);
    after = id;
  }
  for (const [i,[en,title,prefix]] of [
    ["Original Sin","Первородный грех","Now has Chaos Resistance of Enemies in your Presence is 0."],
    ["Sunsplinter","Осколок солнца","Now grants +2/+1/+1 to Fire/Cold/Lightning skills at random"],
  ].entries()) {
    const id = "unique-items:" + (428 + i * 2);
    const child = "unique-items:" + (429 + i * 2);
    const entity=entityFor(en,title,"Уникальный предмет","s12",id);
    entity.sourceIds.push(child);
    append(id,"Rebalanced Unique item: " + en + ".",{entity});
    append(child,prefix,{parent:id});
  }
  const renameId = "support-gem-changes:306";
  append(renameId,"Rupture: Has been renamed to Compound Fracture.",{
    entity:entityFor("Compound Fracture","Разрывание","Камень поддержки","s11",renameId),
  });
  foldDecember11Items({append,statement});
  append("bug-fixes-character:009","Fixed a bug where gaining immunity to some ailments via weapon swapping");
  append("bug-fixes-items:010","Fixed a bug where modifications to item-granted skills");
  append("bug-fixes-user-interface:028","Fixed a bug where the displayed damage estimates");
}
