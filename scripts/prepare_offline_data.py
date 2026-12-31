#!/usr/bin/env python3
"""Prepare bundled offline datasets for the Noor Quran Android APK.

All downloads happen at build time. The installed APK never needs these
providers for Quran text, tafsir, hadith, or Mushaf page images.
"""
import json
import os
import pathlib
import sys
import time
import urllib.request

ROOT = pathlib.Path("android-native/app/src/main/assets/www")
OUT = ROOT / "offline-data"
USER_AGENT = "NoorQuran-OfflineAPK-Build/1.0"

def get(url):
    # Retry public CDN requests; use jsDelivr if raw GitHub is rate-limited.
    urls = [url]
    prefix = "https://raw.githubusercontent.com/"
    if url.startswith(prefix):
        urls.append("https://cdn.jsdelivr.net/gh/" + url[len(prefix):].replace("/main/", "@main/", 1))
    last_error = None
    for candidate in urls:
        for attempt in range(8):
            if attempt:
                time.sleep(min(60, 2 ** attempt))
            try:
                req = urllib.request.Request(candidate, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
                with urllib.request.urlopen(req, timeout=60) as response:
                    if response.status != 200:
                        raise RuntimeError(f"HTTP {response.status}: {candidate}")
                    return response.read()
            except Exception as exc:
                last_error = exc
                print(f"Download retry {attempt + 1}/8: {exc}")
    raise RuntimeError(f"Download failed after retries: {url}: {last_error}")

def main():
    # Only the 604 Madani Mushaf page images are bundled as additional offline data.
    pages = OUT / "mushaf-pages"
    pages.mkdir(parents=True, exist_ok=True)
    for page in range(1, 605):
        target = pages / f"{page}.jpg"
        if not target.exists() or target.stat().st_size < 1000:
            raw = get(f"https://raw.githubusercontent.com/nawafalqari/ayah/main/src/data/images/{page}.jpg")
            if len(raw) < 1000 or not raw.startswith(b"\\xff\\xd8"):
                raise RuntimeError(f"Invalid Mushaf page image: {page}")
            target.write_bytes(raw)
        if page % 25 == 0 or page == 604:
            print(f"Mushaf pages: {page}/604")
    print("Offline Mushaf page images are ready.")

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Offline Mushaf preparation failed: {exc}", file=sys.stderr)
        sys.exit(1)
