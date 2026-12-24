#!/usr/bin/env python3
"""
Stages clean frontend web assets into `src-tauri/dist-www/` for Tauri v2 embedding.
Excludes repo metadata, store assets, native source dirs, and build artifacts so the
standalone desktop binary stays compact and fast.
"""
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "src-tauri", "dist-www")

ROOT_FILES = [
    "index.html",
    "privacy.html",
    "styles.css",
    "app.js",
    "manifest.webmanifest",
]
ASSET_DIRS = ["assets", "courses", "src", "vendor"]


def main():
    if os.path.exists(OUT_DIR):
        shutil.rmtree(OUT_DIR)
    os.makedirs(OUT_DIR, exist_ok=True)

    for fn in ROOT_FILES:
        src = os.path.join(ROOT, fn)
        if os.path.isfile(src):
            shutil.copy2(src, os.path.join(OUT_DIR, fn))

    for d in ASSET_DIRS:
        src = os.path.join(ROOT, d)
        if os.path.isdir(src):
            shutil.copytree(src, os.path.join(OUT_DIR, d))

    print(f"Staged Tauri frontend assets -> {OUT_DIR}")


if __name__ == "__main__":
    main()
