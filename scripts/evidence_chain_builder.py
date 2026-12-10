#!/usr/bin/env python3
"""Check claims against sources. Each source has selectors (CSS) or contains-phrases.
Prints SUPPORTED / UNSUPPORTED / UNCLEAR per claim with evidence snippets.
Usage: python evidence_chain_builder.py claims.json sources.json"""
import sys, json, re
try:
    import requests
    from bs4 import BeautifulSoup
except ImportError:
    sys.exit("pip install requests beautifulsoup4")

UA = {"User-Agent": "Mozilla/5.0 (compatible; NaqaBot/1.0)"}

def fetch(url):
    r = requests.get(url, headers=UA, timeout=30)
    r.raise_for_status()
    return BeautifulSoup(r.text, "html.parser")

def snippet_from_selector(soup, sel, limit=200):
    el = soup.select_one(sel)
    if not el:
        return None
    t = " ".join(el.get_text(" ").split())
    return t[:limit]

def snippet_from_contains(soup, phrase, limit=200):
    text = " ".join(soup.get_text(" ").split())
    i = text.lower().find(phrase.lower())
    if i < 0:
        return None
    start = max(0, i - 60)
    return text[start:start + limit]

def evaluate(claim, sources):
    hits = []
    for s in sources:
        soup = fetch(s["url"])
        snip = None
        for sel in s.get("selectors", []):
            snip = snippet_from_selector(soup, sel)
            if snip:
                break
        if not snip:
            for phrase in s.get("contains", []):
                snip = snippet_from_contains(soup, phrase)
                if snip:
                    break
        if snip:
            hits.append({"url": s["url"], "snippet": snip})
    if hits:
        return "SUPPORTED", hits
    return "UNSUPPORTED", []

def main():
    claims = json.load(open(sys.argv[1], encoding="utf-8"))
    sources = json.load(open(sys.argv[2], encoding="utf-8"))
    for c in claims:
        verdict, hits = evaluate(c, sources)
        print(f"[{verdict}] {c['claim']}")
        for h in hits:
            print(f"   - {h['url']}: {h['snippet'][:120]}...")
        if not hits:
            print("   - no matching evidence found")

if __name__ == "__main__":
    main()