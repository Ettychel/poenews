export function applyCardEdits(section, patch, key) {
  for (const field of ["kind","description","properties","mods","variants"]) {
    if (Object.hasOwn(patch, field)) section[field] = patch[field];
  }
  if (Object.hasOwn(patch, "previousDescription")) section.changedDescription = true;
  for (const {field="mods", match, insertAfter, value, was, style="value"} of patch.edits ?? []) {
    const lines = [...section[field] ?? []];
    const index = match === undefined ? lines.length : lines.findIndex(line => line.includes(match));
    if (insertAfter !== undefined) {
      if (match !== undefined || !value) throw new Error("Cannot replace or remove an inserted card stat: " + key);
      const anchor = lines.findIndex(line => line.includes(insertAfter));
      if (anchor < 0) throw new Error("Missing card stat insertion point: " + key + ": " + insertAfter);
      lines.splice(anchor + 1, 0, value);
      section[field] = lines;
      if (style === "new") {
        const markers = field === "properties" ? "newProperties" : field === "quality" ? "newQuality" : "newMods";
        section[markers] = [...section[markers] ?? [], value];
      }
      continue;
    }
    if (index < 0) throw new Error("Missing card stat: " + key + ": " + match);
    const old = lines[index];
    if (value) lines.splice(index, index === lines.length ? 0 : 1, value);
    else lines.splice(index, 1);
    section[field] = lines;
    if (field === "properties") {
      if (!value) section.removedProperties = [...section.removedProperties ?? [], was ?? old];
      else if (was) section.previousProperties = {...section.previousProperties, [value]:was};
      else if (style === "new") section.newProperties = [...section.newProperties ?? [], value];
    } else if (field === "quality") {
      if (!value || style === "replace") section.removedQuality = [...section.removedQuality ?? [], {text:was ?? old,after:value ?? null}];
      if (value && (style === "new" || style === "replace")) section.newQuality = [...section.newQuality ?? [], value];
      else if (value && was) section.previousQuality = {...section.previousQuality, [value]:was};
    } else if (style === "replace" || !value) {
      section.removedMods = [...section.removedMods ?? [], {text:was ?? old,after:value ?? null}];
      if (value) section.newMods = [...section.newMods ?? [], value];
    } else if (style === "new") {
      section.newMods = [...section.newMods ?? [], value];
    } else if (was) {
      section.previousMods = {...section.previousMods, [value]:was};
    }
  }
}
