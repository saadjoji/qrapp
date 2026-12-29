#!/usr/bin/env python3
"""Prepare bundled offline datasets for the Noor Quran Android APK.

All downloads happen at build time. The installed APK never needs these
providers for Quran text, tafsir, hadith, or Mushaf page images.
"""
import json
import os
import pathlib
import sys
import urllib.request

ROOT = pathlib.Path("android-native/app/src/main/assets/www")
OUT = ROOT / "offline-data"
HADITH = [
    "ara-bukhari", "ara-muslim", "ara-abudawud",
    "ara-nasai", "ara-ibnmajah", "ara-malik",
]
TAFSIRS = [
    "ar.muyassar", "ar.jalalayn", "ar.qurtubi",
    "ar.miqbas", "ar.baghawi", "ar.waseet",
]
USER_AGENT = "NoorQuran-OfflineAPK-Build/1.0"

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=45) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}: {url}")
        return response.read()

def save_json(path, url, validate):
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = get(url)
    data = json.loads(raw.decode("utf-8"))
    validate(data)
    path.write_bytes(raw)
    print(f"Bundled {path.relative_to(ROOT)} ({len(raw)} bytes)")

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # Hadith editions are pinned to the upstream API's versioned v1 path.
    for code in HADITH:
        save_json(
            OUT / "hadith" / f"{code}.json",
            f"https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/{code}.min.json",
            lambda d: (_ for _ in ()).throw(ValueError("Invalid hadith edition"))
                if not isinstance(d.get("hadiths"), list) or not d["hadiths"] else None,
        )
    save_json(
        OUT / "quran-uthmani.json",
        "https://api.alquran.cloud/v1/quran/quran-uthmani",
        lambda d: (_ for _ in ()).throw(ValueError("Quran must contain 114 surahs"))
            if d.get("status") != "OK" or not isinstance(d.get("data", {}).get("surahs"), list)
            or len(d["data"]["surahs"]) != 114 else None,
    )
    # Each tafsir is stored as a complete 114-surah response.
    for edition in TAFSIRS:
        save_json(
            OUT / "tafsir" / f"{edition}.json",
            f"https://api.alquran.cloud/v1/quran/{edition}",
            lambda d: (_ for _ in ()).throw(ValueError("Tafsir must contain 114 surahs"))
                if d.get("status") != "OK" or not isinstance(d.get("data", {}).get("surahs"), list)
                or len(d["data"]["surahs"]) != 114 else None,
        )
    # The 604-page Madani Mushaf image set used by the existing viewer.
    pages = OUT / "mushaf-pages"
    pages.mkdir(parents=True, exist_ok=True)
    for page in range(1, 605):
        target = pages / f"{page}.jpg"
        if not target.exists() or target.stat().st_size < 1000:
            raw = get(f"https://raw.githubusercontent.com/nawafalqari/ayah/main/src/data/images/{page}.jpg")
            if len(raw) < 1000 or not raw.startswith(b"\xff\xd8"):
                raise RuntimeError(f"Invalid Mushaf page image: {page}")
            target.write_bytes(raw)
        if page % 25 == 0 or page == 604:
            print(f"Mushaf pages: {page}/604")
    print("Offline text, tafsir, hadith, and Mushaf images are ready.")

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Offline data preparation failed: {exc}", file=sys.stderr)
        sys.exit(1)
