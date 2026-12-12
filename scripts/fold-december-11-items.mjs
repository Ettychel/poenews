const caster = [
  ["Жезлы","Wands:",[[20,23],[24,26],[27,31],[32,36],[37,41],[42,46],[47,51],[52,57]],[[9,10,17,20],[11,12,21,24],[13,15,25,28],[16,18,29,33],[19,21,34,37],[22,24,38,41],[25,28,42,45]]],
  ["Посохи","Staves:",[[32,37],[38,43],[44,50],[51,57],[58,66],[67,76],[77,87],[88,99]],[[11,14,34,40],[15,18,41,48],[19,21,49,56],[22,25,57,66],[26,30,67,74],[31,34,75,82],[35,40,83,90]]],
  ["Фокусы","Foci:",[[10,12],[13,15],[16,17],[18,19],[20,21]],[]],
];
const pure = ["Apprentice's","Adept's","Scholar's","Professor's","Occultist's","Incanter's","Glyphic","Runic"];
const casterPrefixNames = new Map([
  ["Apprentice's", "Послушнический"],
  ["Adept's", "Заколдованный"],
  ["Scholar's", "Зачарованный"],
  ["Professor's", "Профессорский"],
  ["Occultist's", "Оккультный"],
  ["Incanter's", "Чернокнижный"],
  ["Glyphic", "Глифический"],
  ["Runic", "Рунический"],
  ["Caster's", "Чародейский"],
  ["Conjuror's", "Колдовской"],
  ["Wizard's", "Волшебный"],
  ["Warlock's", "Чернокнижный"],
  ["Mage's", "Магический"],
  ["Archmage's", "Архимагический"],
  ["Lich's", "Магистерский"],
]);
const hybrids = ["Caster's","Conjuror's","Wizard's","Warlock's","Mage's","Archmage's","Lich's"];
const wandStaffSuffixes = [
  ["of Affliction","(13–18)% увеличение эффекта проклятий."],
  ["of Torment","(19–25)% увеличение эффекта проклятий."],
  ["of Rot","(31–37)% увеличение количества накладываемого Разложения."],
  ["of Putrification","(41–57)% увеличение количества накладываемого Разложения."],
  ["of Splintering","(10–15)% шанс, что умения чар выпустят 2 дополнительных снаряда."],
  ["of Abundance","(16–20)% шанс, что умения чар выпустят 2 дополнительных снаряда."],
  ["of Collecting","+1 к максимуму стихийных насыщений."],
  ["of Hoarding","+2 к максимуму стихийных насыщений."],
  ["of Decline","(25–40)% увеличение эффекта восприимчивости."],
  ["of the Storms","(41–55)% увеличение эффекта восприимчивости."],
  ["of Turmoil","(19–29)% увеличение силы Истощения."],
  ["of Entropy","(31–37)% увеличение силы Истощения."],
  ["of Power","При получении заряда энергии есть (30–50)% шанс получить ещё один заряд энергии."],
];
// Names issued by the game when different from the GGG note.
const liveSuffixes = new Map([
  ["of Power",["энергии","(30–50)% шанс при получении вами заряда энергии получить дополнительный заряд энергии."]],
  ["of Putrification",["of Putrefaction"]],
  ["of Collecting",["of Collection"]],
  ["of Hoarding",["of Hording"]],
]);
const sceptreSuffixes = [
  ["of Manipulation","(20–35)% превосходящего шанса получить заряд Кукловода при каждом применении командного умения."],
  ["of the Master","(36–50)% превосходящего шанса получить заряд Кукловода при каждом применении умения приказа."],
];
export const itemEditorial = {};
const item = (id, label, prefix, text, {kind = "change", aliases = [], delta, parent, after} = {}) => {
  const key = "item-changes:" + String(id).padStart(3,"0");
  itemEditorial[key] = {label,text,kind,...(aliases.length?{aliases}:{}),...(delta?{delta}:{})};
  return [key,prefix,{parent,after}];
};
const old = (label,before,after) => [[label,before,after]];
const magic = "item-changes:001";
const all = [
  item(178,"Уровни камней приспешников на скипетрах","Sceptre modifiers that grant Minion Gem levels",
    "Свойства скипетров, дающие уровни камней приспешников, теперь являются префиксами вместо суффиксов.",
    {parent:magic,after:"item-changes:006",delta:old("Тип свойства","суффикс","префикс")}),
  item(179,"Модификатор Аманаму на фокусах",'The "Of Amanamu" desecrated suffix modifier',
    "Осквернённый суффикс «Аманаму», дававший +1–2 к уровню всех умений приспешников, заменён префиксом «Аманаму» с бонусом +1 к уровню всех умений приспешников.",
    {kind:"nerf",parent:magic,after:"item-changes:178",aliases:["of Amanamu","Amanamu's"],delta:old("Уровни всех умений приспешников","+1–2 · суффикс","+1 · префикс")}),
  item(180,"Значения префиксов","Updated the following Prefix Modifiers to caster Weapons:",
    "Новые значения префиксов жезлов, посохов и фокусов. Модификаторы ниже дают больше урона чарами, а не увеличение урона.",
    {parent:"item-changes:007"}),
];
let next = 181;
for (const [label,prefix,tiers,manaTiers] of caster) {
  const group = "item-changes:" + next;
  all.push(item(next++,label,prefix,"Префиксы на урон чарами" + (manaTiers.length ? " и на урон чарами с максимумом маны." : "."),{parent:"item-changes:180",after:next===182?"item-changes:180":all.at(-1)[0]}));
  for (const [entries,names] of [[tiers,pure],[manaTiers,hybrids]]) {
    for (const [i,[low,high,manaLow,manaHigh]] of entries.entries()) {
      const name = names[i];
      all.push(item(next++,casterPrefixNames.get(name),`The '${name}' modifier grants (${low} to ${high})% more Spell Damage`,
        `На (${low}–${high})% больше урона от чар` + (manaLow ? `; +(${manaLow}–${manaHigh}) к максимуму маны.` : "."),
        {parent:group,after:all.at(-1)[0],aliases:[name]}));
    }
  }
}
for (const [label,prefix,suffixes] of [
  ["Жезлы и посохи","Wands and Staves:",wandStaffSuffixes],
  ["Скипетры","Sceptres:",sceptreSuffixes],
]) {
  const group = "item-changes:" + next;
  all.push(item(next++,label,prefix,"Новые суффиксы.",{kind:"new",parent:"item-changes:008",after:label==="Скипетры"?all.at(-1)[0]:"item-changes:008"}));
  for (const [name,text] of suffixes) {
    const [label,wording] = liveSuffixes.get(name) ?? [name];
    const aliases = [...new Set([name,label])];
    if (suffixes === sceptreSuffixes) aliases.push("Puppet Master","Command Skill");
    all.push(item(next++,label,`The '${name}' modifier granting`,wording ?? text,
      {kind:"new",parent:group,after:all.at(-1)[0],aliases}));
  }
}
const weapons = [
  ["Боевые посохи","Crescent Quarterstaff and Lunar Quarterstaff","Наложенную вами заморозку можно поглотить ещё 1 раз, прежде чем она будет снята.","buff"],
  ["Боевые посохи","Slicing Quarterstaff and Razor Quarterstaff","Расселины ответвляются ещё раз.","buff"],
  ["Боевые посохи","Smooth Quarterstaff and Dreaming Quarterstaff","50% увеличение силы разбивания стойки.","buff"],
  ["Луки","Artillery Bow and Obliterator Bow","Умения дождя для лука выпускают увеличенное на 50% количество снарядов.","buff"],
  ["Луки","Tribal Bow","На цели одновременно может действовать на одно ваше отравление больше.","buff"],
  ["Луки","Double Limb Bow","(20–25)% шанс, что повторяемые атаки повторятся.","buff"],
  ["Луки","Heavy Bow","+1 к лимиту умений меток.","buff"],
  ["Самострелы","Construct Crossbow, Bleak Crossbow and Desolate Crossbow","(15–25)% увеличение скорости перезарядки умений.","buff"],
  ["Самострелы","Varnished Crossbow and Engraved Crossbow","Заряжает дополнительный болт.","buff"],
  ["Самострелы","Alloy Crossbow","(10–15)% уменьшение штрафа к скорости передвижения при применении умений на ходу.","buff"],
  ["Самострелы","Blackfire Crossbow","На 20% больше длительности поджога. Оружие теперь наносит 6–36 урона огнём.","change"],
  ["Копья","Forked Spear and Pronged Spear","Завершающие удары можно выполнить дважды подряд.","buff"],
  ["Копья","Seaglass Spear and Akoyan Spear","Подпитывает предками умения ударов не чаще одного раза в 6 секунд.","buff"],
  ["Копья","Bladed Spear (Previously Sword Spear)","При нанесении смертельного удара (15–20)% кровопотери врага похищается в виде здоровья.","buff"],
  ["Копья","Striking Spear","+20 к духу.","buff"],
  ["Копья","helix Spear","Физическому урону от попаданий сопутствует удача.","buff"],
];
export const weaponLabels = {};
const tr = en => en.replace(/^helix/,"Helix").split(/, | and | \(Previously /).map(n=>n.replace(/\)$/,"")).join(" / ");
for (const [label,en,stat] of weapons) {
  const bases = tr(en);
  const title = bases.replace(" / Sword Spear","").replace(/^helix/,"Helix");
  const row = item(next++,title,"The Implicit Modifier on " + en,
    `Новое собственное свойство: ${stat} Существующие предметы не изменятся.`,
    {kind:"change",aliases:[...bases.split(" / ")]});
  weaponLabels[row[0]] = en;
  all.push(row);
}
all.push(item(next++,"Тератновская пушка","The Trarthan Cannon Crossbow now additionally has",
  "Добавлено собственное свойство: (25–35)% увеличение скорости перезарядки умений-гранат. Существующие предметы не изменятся.",
  {kind:"buff",aliases:["Trarthan Cannon"]}));
for (const [label,name,prefix,before,after,stat,kind] of [
  ["Tribal Bow","Tribal Bow","Tribal Bow now has","1,2","1,15","Атак в секунду","nerf"],
  ["Obliterator Bow / Artillery Bow","Obliterator Bow, Artillery Bow","Obliterator Bow and Artillery Bow now have","1,1","1,15","Атак в секунду","buff"],
  ["Cultist Bow","Cultist Bow","Cultist Bow now has","5%","6,5%","Базовый шанс критического удара","buff"],
  ["Striking Spear","Striking Spear","Striking Spear now has","1,6","1,55","Атак в секунду","nerf"],
  ["Helix Spear","Helix Spear","Helix Spear now has","1,6","1,45","Атак в секунду","nerf"],
  ["Bladed Spear","Bladed Spear","Bladed Spear now has","1,6","1,5","Атак в секунду","nerf"],
  ["Flexed Crossbow","Flexed Crossbow","The Flexed Crossbow base type now has","77","67","Требуемый уровень","buff"],
]) {
  const row = item(next++,label,prefix,`${stat}: ${after} вместо ${before}.`,{kind,aliases:name.split(", "),delta:old(stat,before,after)});
  weaponLabels[row[0]]=name;
  all.push(row);
}

export function foldDecember11Items({append,statement}) {
  const updatedInPlace = new Set(["item-changes:243","item-changes:246","item-changes:252"]);
  for (const [id,prefix,placement] of all) {
    if (!updatedInPlace.has(id)) append(id,prefix,placement);
  }
  // A pre-release typo in the consolidated paragraph does not affect its translation.
  if (!statement("The Implicit Modifier on Alloy Crossbow").includes("10-15%")) throw Error("Invalid Alloy Crossbow range");
}
