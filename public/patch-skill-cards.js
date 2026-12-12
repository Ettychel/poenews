import {applyCardEdits} from "./patch-card-edits.js";

const ammoRows = ["crossbow-skill-changes:002", "crossbow-skill-changes:003"];
const grenadeRow = "crossbow-skill-changes:004";

function applyAmmoRules(game) {
  game.variants = (game.variants ?? []).map(variant => {
    const section = {...variant, properties: (variant.properties ?? []).filter(line => !/^Расход ресурсов:\\s*0\\s*ман/iu.test(line))};
    if (section.title === "Боеприпас") applyCardEdits(section, {edits:[
      {value:"Перезарядка продолжается в фоне при использовании других боеприпасов",style:"new"},
      {value:"Затраты оплачиваются при применении умения, а не при перезарядке",style:"new"},
    ]}, section.title);
    return section;
  });
  if (!game.variants.some(variant => variant.title === "Боеприпас")) {
    game.variants.unshift({title:"Боеприпас",mods:[
      "Перезарядка продолжается в фоне при использовании других боеприпасов",
      "Затраты оплачиваются при применении умения, а не при перезарядке",
    ]});
  }
}

const manaPrefix = /^Расход ресурсов:/iu;

function applyFiringCost(game, {variant, cost}, key) {
  game.properties = (game.properties ?? []).filter(line => !manaPrefix.test(line));
  game.variants = (game.variants ?? []).map(section => ({
    ...section,
    properties:(section.properties ?? []).filter(line => !manaPrefix.test(line)),
  }));
  const firing = game.variants.find(section => section.title === variant);
  if (!firing) throw new Error("Missing firing variant: " + key + ": " + variant);
  firing.properties.unshift(cost);
  firing.newProperties = [...firing.newProperties ?? [], cost];
}


export function applySkillCardChanges({termCards, dictionary, fold}, updates) {
  for (const [en, patch] of Object.entries(updates ?? {})) {
    const card = termCards.get(dictionary.get(fold(en)));
    if (!card || card.effect || card.type?.startsWith("Камень поддержки")) {
      throw new Error("Missing skill card: " + en);
    }

    // The notes-only view intentionally omits the game-card catalog.
    if (!card.game) continue;
    const base = card.game;
    const game = {...base, version: "1.0-delta"};
    applyCardEdits(game, patch, en);
    if (patch.statCardLinks) game.statCardLinks = patch.statCardLinks;
    if (patch.qualityBonuses) game.qualityBonuses = patch.qualityBonuses;
    if (patch.variantChanges || patch.appendVariants || patch.dropVariants) {
      const variants = (game.variants ?? []).filter(variant => !patch.dropVariants?.includes(variant.title)).map(variant => ({...variant}));
      for (const [title, delta] of Object.entries(patch.variantChanges ?? {})) {
        const variant = variants.find(section => section.title === title);
        if (!variant) throw new Error("Missing skill card variant: " + en + ": " + title);
        applyCardEdits(variant, delta, en + ": " + title);
      }
      game.variants = [...variants, ...patch.appendVariants ?? []];
    }
    const patchRows = [...patch.rows ?? []];
    if (patch.ammo) {
      applyAmmoRules(game);
      patchRows.push(...ammoRows);
    }
    if (patch.firingCost) applyFiringCost(game, patch.firingCost, en);
    if (patch.grenade) {
      applyCardEdits(game,{edits:[
        {value:"Каждая выпущенная граната расходует один заряд перезарядки",style:"new"},
        {value:"Дополнительные гранаты вылетают очередью",style:"new"},
      ]},en);
      patchRows.push(grenadeRow);
    }
    card.related = [...new Set([...card.related,...patchRows])];
    game.patchRows = [...new Set([...base.patchRows??[],...patchRows])];
    if (patch.name) {
      card.title = patch.name;
      game.name = patch.name;
      game.presentation = "inline";
      game.url = undefined;
      card.game = {...game, current:game, previous:{
        name:base.name,kind:base.kind,version:"historical",url:base.url,sourceLang:base.sourceLang??"ru",
      }};
    } else card.game = game;
  }
}
