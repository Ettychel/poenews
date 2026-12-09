export function createPatchHighlight(query) {
  const phrase = query.trim();
  if (!phrase) return null;

  const pattern = phrase.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")
    .replace(/[её]/giu, "[её]")
    .replace(/['‘’]/gu, "['‘’]")
    .replace(/\s+/gu, "\\s+");
  const matcher = new RegExp(pattern, "giu");

  return root => {
    const doc = root.ownerDocument;
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let value = "";
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.data) continue;
      nodes.push({ node, start: value.length });
      value += node.data;
    }

    // Match across inline boundaries, but only replace text nodes, never tooltip buttons.
    const ranges = Array.from(value.matchAll(matcher), hit => ({
      start: hit.index,
      end: hit.index + hit[0].length,
    }));
    if (!ranges.length) return;

    let first = 0;
    for (const { node, start } of nodes) {
      const end = start + node.length;
      while (first < ranges.length && ranges[first].end <= start) first++;
      if (first === ranges.length) break;
      if (ranges[first].start >= end) continue;

      const fragment = doc.createDocumentFragment();
      let cursor = 0;
      for (let i = first; i < ranges.length && ranges[i].start < end; i++) {
        const from = Math.max(ranges[i].start - start, 0);
        const to = Math.min(ranges[i].end - start, node.length);
        if (from > cursor) fragment.append(node.data.slice(cursor, from));
        const mark = doc.createElement("mark");
        mark.className = "p-search-hit";
        mark.textContent = node.data.slice(from, to);
        fragment.append(mark);
        cursor = to;
      }
      if (cursor < node.length) fragment.append(node.data.slice(cursor));
      node.replaceWith(fragment);
    }
  };
}
