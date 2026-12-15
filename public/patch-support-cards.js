import {applyCardEdits} from "./patch-card-edits.js";

export function applySupportCardChanges(model, updates) {
  const {termCards, dictionary, points, contextualTerms, fold} = model;
  const resolve = value => termCards.get(dictionary.get(fold(value)));

  for (const [en, patch] of Object.entries(updates ?? {})) {
    const card = resolve(en);
    if (!card || card.effect || !card.type?.startsWith("Камень поддержки")) {
      throw new Error("Missing support card: " + en);
    }
    const ids = patch.rows ?? [];
    for (const id of ids) {
      if (points.get(id)?.anchor !== "support-gem-changes") throw new Error("Missing support note: " + id);
    }
    const base = card.game ?? {};
    const previous = {
      name: card.title,
      kind: base.kind ?? card.type,
      version: "historical",
      url: base.url ?? card.url,
      sourceLang: base.sourceLang ?? card.sourceLang,
    };
    const title = patch.name ?? card.title;
    const current = {
      ...base,
      name: title,
      kind: base.kind ?? card.type,
      version: "1.0-delta",
      presentation: "inline",
      url: patch.preview?.url,
      sourceLang: patch.preview?.sourceLang,
      sourceLabel: patch.preview ? "Показ 1.0" : undefined,
    };
    if (!Object.hasOwn(patch, "description") && (patch.edits?.length || patch.variantChanges)) current.description = "";
    applyCardEdits(current, patch, en);
    if (patch.statCardLinks) current.statCardLinks = patch.statCardLinks;
    if (patch.descriptionCardLinks) {
      current.descriptionCardLinks = patch.descriptionCardLinks;
      current.descriptionCardRow = ids[0];
    }
    for (const [variant, delta] of Object.entries(patch.variantChanges ?? {})) {
      const index = current.variants?.findIndex(section => section.title === variant) ?? -1;
      if (index < 0) throw new Error("Missing support variant: " + en + ": " + variant);
      current.variants = [...current.variants];
      current.variants[index] = {...current.variants[index]};
      applyCardEdits(current.variants[index], delta, en + ": " + variant);
    }
    card.title = title;
    card.game = {
      ...base, previous, current, version: "1.0-delta", patchRows: ids,
      describesRows: patch.keepNotes ? [] : ids,
    };
    card.related = [...new Set([...card.related, ...ids])];
    for (const alias of [title, ...patch.aliases ?? []]) {
      const key = fold(alias);
      const existing = termCards.get(dictionary.get(key));
      if (!existing || existing.id === card.id || (fold(existing.en) === key && existing.type?.startsWith("Камень поддержки") && !existing.game && !existing.effect)) {
        dictionary.set(key, card.id);
      } else {
        for (const id of ids) {
          const scoped = contextualTerms.get(id) ?? new Map();
          scoped.set(key, {id:card.id,bodyOnly:false});
          contextualTerms.set(id, scoped);
        }
      }
    }
  }
}
