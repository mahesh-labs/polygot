#!/usr/bin/env python3
"""Regenerate courses/content-manifest.json with SHA-256 short hashes for OTA content sync."""
import hashlib, json, os, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURSES = os.path.join(ROOT, "courses")

def sha12(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()[:12]

def collect_dir(sub, ext=".json"):
    d = os.path.join(COURSES, sub)
    if not os.path.isdir(d):
        return {}
    out = {}
    for fn in sorted(os.listdir(d)):
        if fn.endswith(ext):
            out[fn[:-len(ext)]] = {
                "path": f"courses/{sub}/{fn}",
                "hash": sha12(os.path.join(d, fn)),
            }
    return out

manifest = {
    "schemaVersion": 1,
    "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    "bundles": {
        "registry": {"path": "courses/registry.json", "hash": sha12(os.path.join(COURSES, "registry.json"))},
        "syllabus": {"path": "courses/matrix/syllabus.json", "hash": sha12(os.path.join(COURSES, "matrix", "syllabus.json"))},
        "roles": {"path": "courses/roles.json", "hash": sha12(os.path.join(COURSES, "roles.json"))},
        "schema": {"path": "courses/schema.json", "hash": sha12(os.path.join(COURSES, "schema.json"))},
        "langs": collect_dir("langs"),
        "i18n": collect_dir("i18n"),
        "scripts": collect_dir("scripts"),
        "strokes": collect_dir("strokes"),
        "community": collect_dir("community"),
    },
}

out_path = os.path.join(COURSES, "content-manifest.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")

print(f"Wrote {out_path} ({len(manifest['bundles']['langs'])} langs, {len(manifest['bundles']['i18n'])} i18n, {len(manifest['bundles']['strokes'])} strokes)")
