#!/usr/bin/env python3
"""Extract clean text from a URL. Strips scripts, styles, nav noise.
Usage: python web_content_extractor.py <url> [--max-chars N]"""
import sys, re, argparse
try:
    import requests
    from bs4 import BeautifulSoup
except ImportError:
    sys.exit("pip install requests beautifulsoup4")

UA = {"User-Agent": "Mozilla/5.0 (compatible; NaqaBot/1.0)"}

def extract(url, max_chars=8000):
    r = requests.get(url, headers=UA, timeout=30)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg", "nav", "footer", "header"]):
        tag.decompose()
    title = (soup.title.string or "").strip() if soup.title else ""
    text = " ".join(soup.get_text(" ").split())
    if max_chars:
        text = text[:max_chars]
    return {"url": url, "title": title, "text": text, "chars": len(text)}

def main():
    p = argparse.ArgumentParser()
    p.add_argument("url")
    p.add_argument("--max-chars", type=int, default=8000)
    a = p.parse_args()
    out = extract(a.url, a.max_chars)
    print(out["title"])
    print("-" * 60)
    print(out["text"])

if __name__ == "__main__":
    main()