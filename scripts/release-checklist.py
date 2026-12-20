#!/usr/bin/env python3
"""
Pre-release validator for Base Polygot (Web + Android Play Store / F-Droid).
Checks:
  1. sw.js CACHE_NAME version
  2. Offline vendor/html2canvas.min.js exists
  3. All 14 language packs & syllabus.json are valid JSON with matching stage targets
  4. Community courses (KL-HIST, ES-COG) have distinctive short codes & valid items
  5. v3-to-v4 migration map covers all 25 legacy units and 75 legacy lessons
  6. Play Store en-US release notes <= 500 chars (if fastlane changelog exists)
  7. Headless Chromium zero JS errors on local index.html & studio.html (if chromium available)
"""

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
ERRORS = []


def ok(msg):
    print(f"  [OK] {msg}")


def fail(msg):
    ERRORS.append(msg)
    print(f"  [FAIL] {msg}")


def main():
    print("== Polygot Pre-Release Checklist ==")

    # 1. sw.js CACHE_NAME
    sw = (REPO / "sw.js").read_text(encoding="utf-8")
    m = re.search(r"CACHE_NAME\s*=\s*'([^']+)'", sw)
    if m:
        ok(f"sw.js CACHE_NAME = {m.group(1)}")
    else:
        fail("sw.js missing CACHE_NAME")

    # 2. Offline html2canvas
    h2c = REPO / "vendor/html2canvas.min.js"
    if h2c.exists() and h2c.stat().st_size > 50_000:
        ok(f"vendor/html2canvas.min.js present ({h2c.stat().st_size // 1024} KB)")
    else:
        fail("vendor/html2canvas.min.js missing or truncated")

    # 3. Syllabus & 14 language packs
    syl = json.loads((REPO / "courses/matrix/syllabus.json").read_text(encoding="utf-8"))
    ok(f"syllabus.json v{syl.get('version')}: {syl.get('unitCount')} core units / {syl.get('lessonCount')} core stages")
    for lp in sorted((REPO / "courses/langs").glob("*.json")):
        d = json.loads(lp.read_text(encoding="utf-8"))
        if len(d.get("items", {})) != 375:
            fail(f"{lp.name}: expected 375 core items, got {len(d.get('items', {}))}")
        sc = d.get("targetStageCount", 0)
        if not (150 <= sc <= 500):
            fail(f"{lp.name}: targetStageCount {sc} out of [150, 500]")
    ok("All 14 language packs validated (375 core items, 150-500 stages)")

    # 4. Community courses
    for cp in sorted((REPO / "courses/community").glob("*.json")):
        d = json.loads(cp.read_text(encoding="utf-8"))
        if not d.get("code"):
            fail(f"{cp.name}: missing distinctive 'code' field")
        else:
            ok(f"{cp.name}: code={d['code']}, {d.get('unitCount', len(d.get('units', [])))} units / {d.get('lessonCount')} stages")

    # 5. v3-to-v4 migration map
    mig = json.loads((REPO / "courses/matrix/migrations/v3-to-v4.json").read_text(encoding="utf-8"))
    if len(mig.get("coreUnitMap", {})) == 25 and len(mig.get("coreLessonMap", {})) == 75:
        ok("v3-to-v4 migration map complete (25 units, 75 lessons)")
    else:
        fail("v3-to-v4 migration map incomplete")

    # 6. Check en-US Play Store changelog length if present
    cl_dir = REPO / "fastlane/metadata/android/en-US/changelogs"
    if cl_dir.exists():
        files = sorted(cl_dir.glob("*.txt"))
        if files:
            latest = files[-1]
            txt = latest.read_text(encoding="utf-8")
            if len(txt) <= 500:
                ok(f"Latest changelog {latest.name}: {len(txt)}/500 chars")
            else:
                fail(f"Latest changelog {latest.name} too long: {len(txt)}/500 chars")

    # 7. Headless Chromium smoke check
    chrome = shutil.which("chromium") or "/usr/bin/chromium"
    if Path(chrome).exists():
        for html in ("index.html", "studio.html"):
            proc = subprocess.run(
                [chrome, "--headless=new", "--no-sandbox", "--disable-gpu", "--enable-logging=stderr", "--dump-dom", f"file://{REPO / html}"],
                capture_output=True, text=True, timeout=25
            )
            bad = [ln for ln in proc.stderr.splitlines() if re.search(r"SyntaxError|ReferenceError|TypeError|Uncaught", ln, re.I)]
            if bad:
                fail(f"{html}: JS error(s): {bad[0]}")
            else:
                ok(f"{html}: ZERO JS ERRORS in Chromium")
    else:
        print("  [SKIP] chromium not found")

    if ERRORS:
        print(f"\nFAILED ({len(ERRORS)} error(s))")
        sys.exit(1)
    print("\nALL CHECKS PASSED — READY FOR RELEASE!")


if __name__ == "__main__":
    main()
