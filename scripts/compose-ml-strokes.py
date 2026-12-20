#!/usr/bin/env python3
"""
Compose missing Malayalam stroke patterns from Mahesh's hand-drawn Studio base strokes.
- NEVER overwrites any existing hand-drawn glyph.
- Uses Mahesh's exact ka-row vowel-sign strokes for all remaining consonant rows.
- Uses Mahesh's exact kra / kla conjunct modifier strokes for Ra/La conjuncts.
- Stacks vertical ligatures (e.g. ഷ്ഠ, ഷ്ട, ഷ്ഠാ) with C2 BELOW C1 (not side-by-side).
"""
import json, os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACK_PATH = os.path.join(ROOT, "courses", "strokes", "malayalam.json")
LIVE_PATH = "/tmp/live_ml_strokes.json"
BACKUP_PATH = "/tmp/malayalam_strokes_backup.json"

def bbox(strokes):
    xs = [p[0] for st in strokes for p in st]
    ys = [p[1] for st in strokes for p in st]
    return min(xs), max(xs), min(ys), max(ys)

def map_strokes(strokes, x0, x1, y0, y1):
    ox0, ox1, oy0, oy1 = bbox(strokes)
    sx = max(0.01, ox1 - ox0)
    sy = max(0.01, oy1 - oy0)
    out = []
    for st in strokes:
        ns = []
        for x, y in st:
            nx = x0 + ((x - ox0) / sx) * (x1 - x0)
            ny = y0 + ((y - oy0) / sy) * (y1 - y0)
            ns.append([round(nx, 3), round(ny, 3)])
        out.append(ns)
    return out

def main():
    if os.path.exists(PACK_PATH) and not os.path.exists(BACKUP_PATH):
        shutil.copy2(PACK_PATH, BACKUP_PATH)
        print("Backed up original to", BACKUP_PATH)

    local = json.load(open(PACK_PATH, encoding="utf-8"))
    live = json.load(open(LIVE_PATH, encoding="utf-8")) if os.path.exists(LIVE_PATH) else {}

    # Preserve every hand-drawn glyph from live Studio + local pack (live wins on conflicts)
    db = {}
    db.update(local)
    db.update(live)
    hand_count = len(db)
    print(f"Loaded {hand_count} preserved hand-drawn glyphs (local={len(local)}, live={len(live)})")

    def require(g):
        if g not in db:
            raise SystemExit(f"Missing required template glyph: {g}")
        return db[g]

    # Exact hand-drawn modifier strokes extracted from Mahesh's ka-row & conjuncts
    M_AA   = [require("കാ")[1]]
    M_I    = [require("കി")[1]]
    M_EE   = [require("കീ")[1]]
    M_U    = [require("കു")[1]]
    M_OO   = require("കൂ")[1:]
    M_RU   = [require("കൃ")[1]]
    M_E    = [require("കെ")[0]]
    M_AE   = [require("കേ")[0]]
    M_AI   = require("കൈ")[0:2]
    M_O_L  = [require("കൊ")[0]]
    M_O_R  = [require("കൊ")[2]]
    M_OO_L = [require("കോ")[0]]
    M_OO_R = [require("കോ")[2]]
    M_AU   = [require("കൗ")[1]]
    M_AM   = [require("കം")[1]]
    M_AH   = require("കഃ")[1:]
    M_VIR  = [require("ക്")[1]]
    M_RA   = [require("ക്ര")[0]]
    M_LA   = [require("ക്ല")[1]]

    # Exact slot layout matching Mahesh's hand-drawn ka-row bounding boxes
    MATRA_SLOTS = {
        "ാ": (0.03, 0.61, 0.05, 0.94, [], M_AA),
        "ി": (0.03, 0.79, 0.37, 0.95, [], M_I),
        "ീ": (0.03, 0.78, 0.38, 0.95, [], M_EE),
        "ു": (0.03, 0.68, 0.04, 0.68, [], M_U),
        "ൂ": (0.03, 0.67, 0.04, 0.68, [], M_OO),
        "ൃ": (0.03, 0.74, 0.05, 0.60, [], M_RU),
        "െ": (0.45, 0.96, 0.05, 0.94, M_E, []),
        "േ": (0.41, 0.96, 0.05, 0.94, M_AE, []),
        "ൈ": (0.61, 0.97, 0.05, 0.94, M_AI, []),
        "ൊ": (0.34, 0.75, 0.05, 0.94, M_O_L, M_O_R),
        "ോ": (0.31, 0.73, 0.05, 0.94, M_OO_L, M_OO_R),
        "ൗ": (0.02, 0.55, 0.07, 0.95, [], M_AU),
        "ം": (0.04, 0.66, 0.06, 0.95, [], M_AM),
        "ഃ": (0.04, 0.71, 0.06, 0.95, [], M_AH),
        "്": (0.05, 0.84, 0.36, 0.97, [], M_VIR),
    }

    added_matra = 0
    added_ra_la = 0
    added_stack = 0

    def compose_matra(base_strokes, matra):
        bx0, bx1, by0, by1 = MATRA_SLOTS[matra][:4]
        pre, post = MATRA_SLOTS[matra][4], MATRA_SLOTS[matra][5]
        return pre + map_strokes(base_strokes, bx0, bx1, by0, by1) + post

    def compose_stacked(c1, c2):
        # Vertical stack: c1 on TOP, c2 BELOW (e.g. ഷ്ഠ, ഷ്ട, ണ്ട, ന്ത, പ്ത, സ്ത, etc.)
        top = map_strokes(c1, 0.08, 0.92, 0.04, 0.54)
        bot = map_strokes(c2, 0.16, 0.84, 0.56, 0.96)
        return top + bot

    # 1. All 36 base consonants × 15 vowel/modifier signs
    BASE_CONSONANTS = list("കഖഗഘങചഛജഝഞടഠഡഢണതഥദധനപഫബഭമയരലവശഷസഹളഴറ")
    for c in BASE_CONSONANTS:
        if c not in db:
            continue
        for m in MATRA_SLOTS:
            key = c + m
            if key not in db:
                db[key] = compose_matra(db[c], m)
                added_matra += 1

    # 2. Extract all Malayalam glyphs present in src/scripts.js so we fill every single missing cluster
    scripts_src = open(os.path.join(ROOT, "src", "scripts.js"), encoding="utf-8").read()
    ml_start = scripts_src.find("ml: {")
    ml_end = scripts_src.find("\n  },", ml_start)
    ml_block = scripts_src[ml_start:ml_end] if ml_start >= 0 else ""
    target_glyphs = sorted(set(re.findall(r"glyph:\s*'([^']+)'", ml_block)))

    # Known vertical-stacked consonants in Malayalam orthography (C2 goes BELOW C1!)
    STACK_PREFERRED_C2 = set("ഠടണപതഥദധനമഭബകച")

    # 3. Compose Ra-conjuncts (C + ് + ര), La-conjuncts (C + ് + ല), and stacked clusters (C1 + ് + C2 [+ matra])
    for g in target_glyphs:
        if g in db:
            continue
        # Trailing matra? (e.g. ഷ്ഠാ -> stem ഷ്ഠ + matra ാ)
        trailing_m = None
        stem = g
        if len(g) >= 2 and g[-1] in MATRA_SLOTS and g[-1] != "്":
            trailing_m = g[-1]
            stem = g[:-1]

        composed = None
        if len(stem) == 3 and stem[1] == "്" and stem[0] in db:
            c1, c2 = stem[0], stem[2]
            if c2 == "ര":
                composed = M_RA + map_strokes(db[c1], 0.23, 0.96, 0.04, 0.70)
                added_ra_la += 1
            elif c2 == "ല":
                composed = map_strokes(db[c1], 0.04, 0.95, 0.04, 0.61) + M_LA
                added_ra_la += 1
            elif c2 in db:
                if c2 in STACK_PREFERRED_C2 or c1 in "ഷസതപബലഹശ":
                    composed = compose_stacked(db[c1], db[c2])
                else:
                    composed = map_strokes(db[c1], 0.04, 0.50, 0.08, 0.92) + map_strokes(db[c2], 0.50, 0.96, 0.08, 0.92)
                added_stack += 1
        elif len(stem) == 2 and stem[1] in MATRA_SLOTS and stem[0] in db:
            composed = compose_matra(db[stem[0]], stem[1])
            added_matra += 1

        if composed:
            db[g] = compose_matra(composed, trailing_m) if trailing_m else composed

    # Explicitly ensure Mahesh's exact examples ഷ്ഠ & ഷ്ഠാ & ഷ്ട are stacked vertically (ഠ/ട BELOW ഷ)!
    if "ഷ" in db and "ഠ" in db:
        if "ഷ്ഠ" not in db:
            db["ഷ്ഠ"] = compose_stacked(db["ഷ"], db["ഠ"])
            added_stack += 1
        if "ഷ്ഠാ" not in db:
            db["ഷ്ഠാ"] = compose_matra(db["ഷ്ഠ"], "ാ")
            added_stack += 1
    if "ഷ" in db and "ട" in db and "ഷ്ട" not in db:
        db["ഷ്ട"] = compose_stacked(db["ഷ"], db["ട"])
        added_stack += 1

    # Save sorted for clean diffs
    out = dict(sorted(db.items()))
    json.dump(out, open(PACK_PATH, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"DONE! Total={len(out)} | Preserved hand-drawn={hand_count} | Added matras={added_matra} | Added Ra/La={added_ra_la} | Added stacked/clusters={added_stack}")

    # Verify how many of src/scripts.js ml glyphs are now covered
    covered = sum(1 for g in target_glyphs if g in out)
    missing = [g for g in target_glyphs if g not in out]
    print(f"src/scripts.js Malayalam coverage: {covered}/{len(target_glyphs)} (remaining={len(missing)})")
    if missing:
        print("Sample remaining:", " ".join(missing[:25]))

if __name__ == "__main__":
    main()
