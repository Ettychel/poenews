const normalizeSearch = (value) => String(value ?? "")
  .normalize("NFKC")
  .toLowerCase()
  .replaceAll("ё", "е")
  .replace(/[^\p{L}\p{N}]+/gu, " ")
  .trim();

const containsPhrase = (field, phrase) => field === phrase || (" " + field + " ").includes(" " + phrase + " ");

export function createSearch(rows, aliases, categoryNames, includeText = false) {
  const aliasesByToken = new Map(aliases.flatMap(({label, aliases: keys, terms}) => {
    const group = {label, terms: terms.map(normalizeSearch)};
    return keys.map((key) => [normalizeSearch(key), group]);
  }));

  const documents = rows.map((row) => ({
    row,
    title: normalizeSearch(row.title),
    keywords: normalizeSearch([row.en, row.tags, row.typeLabel].flat().join(" ")),
    context: normalizeSearch([includeText ? row.text : "", categoryNames.get(row.category)].join(" ")),
  }));

  return (input, keep = () => true) => {
    const query = normalizeSearch(input);
    const words = query.split(" ").filter(Boolean);
    const groups = words.map((word) => aliasesByToken.get(word));
    const ranked = [];

    for (const {row, title, keywords, context} of documents) {
      if (!keep(row)) continue;
      const fields = [title, keywords, context];
      let score = title === query ? 16 : title.startsWith(query) ? 8 : 0;
      let matched = true;

      for (const [i, word] of words.entries()) {
        const group = groups[i];
        const field = fields.findIndex((value) => group
          ? group.terms.some((term) => containsPhrase(value, term))
          : value.includes(word));

        if (field < 0) {
          matched = false;
          break;
        }

        score += 3 - field;
      }

      if (matched) ranked.push({row, score});
    }

    return {
      rows: ranked.sort((a, b) => b.score - a.score).map(({row}) => row),
      labels: [...new Set(groups.filter(Boolean).map(({label}) => label))],
    };
  };
}
