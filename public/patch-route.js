(() => {
  if (location.protocol === "file:") return;
  const url = new URL(location.href);
  if (url.pathname.endsWith("/patch.html")) {
    location.replace(new URL("./" + url.search + url.hash, url));
    return;
  }
  if (url.pathname.endsWith("/index.html")) url.pathname = url.pathname.slice(0, -"index.html".length);
  if (["#changes", "#overview"].includes(url.hash)) url.hash = "";
  else if (url.hash.startsWith("#patch-")) url.hash = "#section-" + url.hash.slice(7);
  if (url.hash === "#sources") url.hash = "#site-footer";
  url.searchParams.delete("view");
  if (url.searchParams.get("kind") === "index") url.searchParams.delete("kind");
  if (url.href !== location.href) history.replaceState(null, "", url);
})();
