(() => {
  if (location.protocol === "file:") return;
  const url = new URL(location.href);
  // Normalize old entry points without requesting a potentially cached document again.
  url.pathname = url.pathname.replace(/\/(?:index|patch)\.html$/, "/");
  if (["#changes", "#overview"].includes(url.hash)) url.hash = "";
  else if (url.hash.startsWith("#patch-")) url.hash = "#section-" + url.hash.slice(7);
  if (url.hash === "#sources") url.hash = "#site-footer";
  url.searchParams.delete("view");
  if (url.searchParams.get("kind") === "index") url.searchParams.delete("kind");
  if (url.href !== location.href) history.replaceState(null, "", url);
})();
