"""Import verified Russian PoE2DB game cards for the local preview.

Only known game entity links are eligible. No HTML is rendered on our site.
Requires beautifulsoup4. Game card data © PoE2DB contributors, CC BY-NC-SA 3.0.
"""
import argparse
import concurrent.futures
import json
import re
import time
from pathlib import Path
from urllib.parse import quote, urljoin, urlparse
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup


def clean(text):
    return re.sub(r"\s+", " ", text).strip()


def match_name(text):
    return clean(text).casefold().replace("ё", "е").replace("’", "'")


def text_of(node):
    return re.sub(r"\s+([,%:.;])", r"\1", clean(node.get_text("", strip=False)))


def source_icon(doc):
    meta = doc.select_one('meta[property="og:image"]')
    url = meta.get("content", "") if meta else ""
    parsed = urlparse(url)
    allowed_paths = {
        "cdn.poe2db.tw": ("/image/Art/2DItems/", "/image/1.0.0/"),
        "web.poecdn.com": ("/protected/image/poe2/announcements/",),
    }
    prefix = allowed_paths.get(parsed.netloc)
    if parsed.scheme == "https" and prefix and parsed.path.startswith(prefix):
        if Path(parsed.path).suffix.lower() in {".png", ".webp", ".jpeg", ".jpg"}:
            return url
    return None


def parse_card(html, names, expected_type=None):
    doc = BeautifulSoup(html, "html.parser")
    for box in doc.select(".newItemPopup"):
        header = box.select(".itemHeader .itemName")
        if not header or (expected_type and not box_matches_type(box, expected_type)):
            continue
        name = text_of(header[0])
        if match_name(name) not in names:
            continue
        for hidden in box.select(".collapse,.secondaryQualityMod,.itemboximage,.flavourText,script,style"):
            hidden.decompose()
        for br in box.select("br"):
            br.replace_with(" ")
        kind = text_of(header[1]) if len(header) > 1 else ""

        def extract_stats(scope):
            props = [text_of(n) for n in scope.select(".property,.requirements,.hybridProperty")]
            implicit, mods, quality = [], [], []
            for n in scope.select(".implicitMod,.explicitMod,.qualityMod"):
                line = text_of(n)
                if not line or not re.search(r"[а-яё]", line, re.I):
                    continue
                cl = n.get("class", [])
                target = quality if "qualityMod" in cl else implicit if "implicitMod" in cl else mods
                if line not in target:
                    target.append(line)
            return dict(
                properties=list(dict.fromkeys(x for x in props if x)),
                implicit=implicit, mods=mods, quality=quality
            )

        content = box.select_one(".content")
        variants = []
        if content:
            for title in content.select(":scope > .hybridHeader"):
                body = title.find_next_sibling("div", class_="Stats")
                if body:
                    stats = extract_stats(body)
                    if any(stats.values()):
                        variants.append(dict(title=text_of(title), **stats))
            base = content.select_one(":scope > .Stats") if variants else box
        else:
            base = box
        stats = extract_stats(base if base else box)
        desc_node = box.select_one(".secDescrText, .skillDescription, .description")
        desc = text_of(desc_node) if desc_node else ""
        if "в окне умений" in desc.lower():
            desc = ""
        if not any(stats.values()) and not variants:
            continue
        if not re.search(r"[а-яё]", name+" ".join(stats["properties"]+stats["mods"]), re.I):
            continue
        card = dict(name=name,kind=kind,description=desc,variants=variants,**stats)
        icon = source_icon(doc)
        if icon:
            card["icon"] = icon
        return card
    return None


def read_url(url, expected, cache, cache_only=False):
    path = urlparse(url)
    if path.scheme != "https" or path.netloc != "poe2db.tw" or not path.path.startswith("/ru/") or path.query or path.fragment:
        return None
    local = cache / (re.sub(r"[^a-zA-Z0-9_-]", "_", path.path.split("/")[-1]) + ".html")
    try:
        if local.exists():
            body = local.read_text(encoding="utf-8")
        elif cache_only:
            return None
        else:
            req = Request(url, headers={"User-Agent":"Mozilla/5.0"})
            with urlopen(req, timeout=9) as response:
                if urlparse(response.url).netloc != "poe2db.tw":
                    return None
                body = response.read(3_000_000).decode("utf-8", "replace")
            local.write_text(body, encoding="utf-8")
        card = parse_card(body, expected)
        if card:
            card["url"] = url
        return card
    except (OSError,ValueError):
        return None


def fetch_html(url, cache, cache_only=False):
    parsed = urlparse(url)
    local = cache / (re.sub(r"[^a-zA-Z0-9_-]", "_", parsed.path.strip("/")) + ".html")
    try:
        if local.exists():
            return local.read_text(encoding="utf-8")
        if cache_only:
            return None
        req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urlopen(req, timeout=9) as response:
            if urlparse(response.url).netloc != "poe2db.tw":
                return None
            body = response.read(3_000_000).decode("utf-8", "replace")
        local.write_text(body, encoding="utf-8")
        return body
    except (OSError, ValueError):
        return None


def catalog_index(page, cache, cache_only):
    url = "https://poe2db.tw/us/" + page
    doc = BeautifulSoup(fetch_html(url, cache, cache_only) or "", "html.parser")
    result = {}
    for link in doc.select("a[href][data-hover]"):
        target = urlparse(urljoin(url, link["href"]))
        if target.netloc != "poe2db.tw" or not target.path.startswith("/us/") or target.query or target.fragment:
            continue
        label = match_name(text_of(link))
        if label:
            result.setdefault(label, set()).add(target.path.removeprefix("/us/"))
    return result


def box_matches_type(box, expected):
    classes = set(box.get("class", []))
    if expected == "Уникальный предмет":
        return "UniquePopup" in classes
    if expected == "Пассивное умение восхождения":
        return "ascendancyPassivePopup" in classes
    if expected == "Пассивное умение":
        return any("passivepopup" in cls.casefold() for cls in classes) and "ascendancyPassivePopup" not in classes
    header = box.select(".itemHeader .itemName")
    kind = match_name(text_of(header[1])) if len(header) > 1 else ""
    support = kind.startswith(("support","поддержка"))
    return "GemPopup" in classes and (support if expected.startswith("Камень поддержки") else not support)


def discover_card(name, slug, expected_type, cache, cache_only):
    ru_url = "https://poe2db.tw/ru/" + slug
    html = fetch_html(ru_url, cache, cache_only)
    if html:
        doc = BeautifulSoup(html, "html.parser")
        # Prefer the principal title, not a pendant, skill variant or old version with a Cyrillic label.
        title = doc.title.get_text(strip=True).split(" - PoE2DB", 1)[0] if doc.title else ""
        card = parse_card(html, {match_name(title)}, expected_type) if re.search(r"[А-Яа-яЁё]", title) else None
        if card:
            # Patch descriptions are localized; untranslated properties must not leak into RU cards.
            for field in ("properties", "implicit", "mods", "quality"):
                card[field] = [line for line in card[field] if re.search(r"[А-Яа-яЁё]", line)]
            if card["description"] and not re.search(r"[А-Яа-яЁё]", card["description"]):
                card["description"] = ""
            card["variants"] = [part for part in card["variants"] if re.search(r"[А-Яа-яЁё]", part["title"])]
            for part in card["variants"]:
                for field in ("properties", "implicit", "mods", "quality"):
                    part[field] = [line for line in part[field] if re.search(r"[А-Яа-яЁё]", line)]
            if card["description"] or card["variants"] or any(card[field] for field in ("properties", "implicit", "mods", "quality")):
                return dict(card, url=ru_url, version="catalog")
    en_url = "https://poe2db.tw/us/" + slug
    html = fetch_html(en_url, cache, cache_only)
    if html:
        doc = BeautifulSoup(html, "html.parser")
        for box in doc.select(".newItemPopup"):
            header = box.select_one(".itemHeader .itemName")
            if not header or match_name(text_of(header)) != match_name(name) or not box_matches_type(box, expected_type):
                continue
            return dict(url=en_url, sourceLang="en", linkOnly=True)
    return None


def discover_cards(data, cards, cache, cache_only):
    by_type = {
        "Умение": "Skill_Gems",
        "Камень поддержки": "Support_Gems",
        "Камень поддержки наследия": "Support_Gems",
        "Уникальный предмет": "Unique_item",
        "Пассивное умение восхождения": None,
        "Пассивное умение": None,
    }
    sources = {p: catalog_index(p, cache, cache_only) for p in set(by_type.values()) if p}
    overrides = json.loads(Path("public/patch-card-overrides.json").read_text(encoding="utf-8"))
    todo = {}
    for entry in data["entities"]:
        name = entry["en"]
        typ = entry.get("type")
        if typ not in by_type or entry.get("locale") in cards or (name in cards and not cards[name].get("linkOnly")) or overrides.get(name, {}).get("url"):
            continue
        slugs = sources.get(by_type[typ], {}).get(match_name(name), set())
        if len(slugs) == 1:
            slug = next(iter(slugs))
        elif not slugs and re.fullmatch(r"[a-zA-Z0-9 .’'(),/-]+", name):
            slug = quote(name.replace("'", "").replace("’", "").replace(" ", "_"), safe="_-")
        else:
            continue
        todo[name] = (slug, typ)
    print(f"{len(todo)} additional entities to verify", flush=True)
    pairs = list(todo.items())
    # Keep concurrency bounded; the existing cache makes reruns cheap.
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        for i in range(0, len(pairs), 30):
            batch = pairs[i:i + 30]
            for (name, _), card in zip(batch, pool.map(lambda pair: discover_card(pair[0], *pair[1], cache, cache_only), batch)):
                if card:
                    cards[name] = card
            print(f"{i + len(batch)}/{len(pairs)} extra entities checked", flush=True)
            yield cards


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=400)
    parser.add_argument("--reparse", action="store_true")
    parser.add_argument("--discover", action="store_true", help="Resolve cards missing from the locale map")
    parser.add_argument("--cache-only", action="store_true", help="Do not fetch missing pages")
    parser.add_argument("--cache", default=".git/poe2db-cards")
    parser.add_argument("--output", default="public/patch-game-cards.local.json")
    args = parser.parse_args()
    cache = Path(args.cache)
    cache.mkdir(parents=True, exist_ok=True)
    data = json.loads(Path("public/patch-data.local.json").read_text(encoding="utf-8"))
    by_url = {}
    for entry in data["entities"]:
        if entry.get("locale"):
            obj = by_url.setdefault(entry["locale"], {"names":set(),"en":set()})
            obj["names"].add(match_name(entry["title"]))
            obj["en"].add(entry["en"])
    priority = ["Contagion","Armour Breaker","Essence Drain","Cast on Critical","Spark","Ice Shot","Herald of Blood","Skeletal Storm Mage"]
    ordered = sorted(by_url.items(),key=lambda item:min((priority.index(name) for name in item[1]["en"] if name in priority), default=len(priority)))
    out = Path(args.output)
    cards = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    english_names = {e["en"] for e in data["entities"]}
    cards = {key: card for key, card in cards.items() if key in by_url or key in english_names}
    if args.reparse and args.discover:
        cards = {key: card for key, card in cards.items() if key in by_url}
    if args.discover:
        for result in discover_cards(data, cards, cache, args.cache_only):
            tmp = out.with_suffix(".tmp")
            tmp.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
            tmp.replace(out)
        return
    pending = [(url,info) for url,info in ordered if args.reparse or url not in cards][:args.limit]
    for i in range(0,len(pending),16):
        batch = pending[i:i+16]
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            for (url,info),card in zip(batch,pool.map(lambda pair:read_url(pair[0],pair[1]["names"],cache,args.cache_only),batch)):
                if card: cards[url]=card
        tmp=out.with_suffix(".tmp")
        tmp.write_text(json.dumps(cards,ensure_ascii=False),encoding="utf-8")
        tmp.replace(out)
        print(f"{i+len(batch)}/{len(pending)} checked; {len(cards)} game cards",flush=True)
        if i+16<len(pending): time.sleep(0.35)


if __name__=="__main__":
    main()
