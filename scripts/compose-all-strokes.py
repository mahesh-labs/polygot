#!/usr/bin/env python3
"""
Compose missing alphabet/syllabary stroke patterns across Hindi, Tamil, Arabic,
and Japanese using ONLY the author's own live hand-drawn strokes from polygot-api.

Rules:
- NEVER overwrite any existing live hand-drawn glyph.
- NEVER invent synthetic curves; reuse only actual strokes from the author's template glyphs.
- Skip irregular ligatures or scripts without a clear template row (leave them blank).
"""
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE_PATH = Path('/tmp/live_all_strokes.json')


def bbox(strokes):
    xs, ys = [], []
    for st in strokes:
        for pt in st:
            xs.append(float(pt[0]))
            ys.append(float(pt[1]))
    if not xs:
        return (0.0, 0.0, 1.0, 1.0)
    return (min(xs), min(ys), max(xs), max(ys))


def round_pt(x, y):
    return [round(float(x), 4), round(float(y), 4)]


def transform_strokes(strokes, tx=0.0, ty=0.0, sx=1.0, sy=1.0, ox=0.0, oy=0.0):
    out = []
    for st in strokes:
        out.append([
            round_pt(ox + (float(p[0]) - ox) * sx + tx, oy + (float(p[1]) - oy) * sy + ty)
            for p in st
        ])
    return out


def normalize_strokes(strokes, pad=0.0):
    minx, miny, maxx, maxy = bbox(strokes)
    wx = max(1e-4, maxx - minx)
    wy = max(1e-4, maxy - miny)
    # Only rescale if outside comfortable [0..1] box
    if minx >= -0.02 and miny >= -0.02 and maxx <= 1.02 and maxy <= 1.02:
        return strokes
    span = 1.0 - 2 * pad
    out = []
    for st in strokes:
        out.append([
            round_pt(pad + (float(p[0]) - minx) / wx * span, pad + (float(p[1]) - miny) / wy * span)
            for p in st
        ])
    return out


def merge_base_and_affix(base_strokes, affix_strokes, base_tx=0.0, base_ty=0.0, base_sx=1.0, base_sy=1.0,
                         affix_tx=0.0, affix_ty=0.0, affix_sx=1.0, affix_sy=1.0, order='base_first'):
    b = transform_strokes(base_strokes, tx=base_tx, ty=base_ty, sx=base_sx, sy=base_sy)
    a = transform_strokes(affix_strokes, tx=affix_tx, ty=affix_ty, sx=affix_sx, sy=affix_sy)
    combined = (b + a) if order == 'base_first' else (a + b)
    return normalize_strokes(combined)


def compose_hindi(ov, pack):
    out = dict(pack)
    # Preserve all live Hindi hand-drawn glyphs untouched
    live_hi = {k: v for k, v in ov.items() if k and 0x0900 <= ord(k[0]) <= 0x097F and v}
    out.update(live_hi)

    base_ref = live_hi.get('क')
    if not base_ref:
        return out, 0

    n_ref = len(base_ref)
    # Safe uniform Devanagari matras where Mahesh drew base + matra strokes on क
    # (ka + extra strokes)
    matra_specs = {
        'ा': {'key': 'का', 'order': 'base_first', 'bsx': 0.78, 'atx': 0.12},
        'ि': {'key': 'कि', 'order': 'affix_first', 'bsx': 0.76, 'btx': 0.20, 'atx': -0.02},
        'ी': {'key': 'की', 'order': 'base_first', 'bsx': 0.78, 'atx': 0.12},
        'ु': {'key': 'कु', 'order': 'base_first', 'bsy': 0.80, 'aty': 0.08},
        'ू': {'key': 'कू', 'order': 'base_first', 'bsy': 0.80, 'aty': 0.08},
        'ृ': {'key': 'कृ', 'order': 'base_first', 'bsy': 0.80, 'aty': 0.08},
        'े': {'key': 'के', 'order': 'base_first', 'bsy': 0.76, 'bty': 0.20, 'aty': -0.02},
        'ै': {'key': 'कै', 'order': 'base_first', 'bsy': 0.74, 'bty': 0.22, 'aty': -0.02},
        'ो': {'key': 'को', 'order': 'base_first', 'bsx': 0.76, 'bsy': 0.78, 'bty': 0.18, 'atx': 0.08},
        'ौ': {'key': 'कौ', 'order': 'base_first', 'bsx': 0.74, 'bsy': 0.76, 'bty': 0.20, 'atx': 0.08},
        'ं': {'key': 'कं', 'order': 'base_first', 'bsy': 0.80, 'bty': 0.16, 'aty': -0.02},
        'ः': {'key': 'कः', 'order': 'base_first', 'bsx': 0.80, 'atx': 0.10},
    }

    extracted = {}
    for sign, spec in matra_specs.items():
        tpl = live_hi.get(spec['key'])
        if not tpl or len(tpl) <= n_ref:
            continue
        # Only extract extra strokes beyond the base count (or leading strokes for ि if needed)
        if sign == 'ि':
            affix = tpl[:len(tpl) - n_ref]
        else:
            affix = tpl[n_ref:]
        if affix:
            extracted[sign] = (affix, spec)

    consonants = [k for k in live_hi if len(k) == 1 and 0x0915 <= ord(k) <= 0x0939]
    for conj in ['क्ष', 'त्र', 'ज्ञ', 'श्र']:
        if conj in live_hi:
            consonants.append(conj)

    added = 0
    for c in consonants:
        b = live_hi[c]
        for sign, (affix, spec) in extracted.items():
            g = c + sign
            if g in live_hi:
                continue
            out[g] = merge_base_and_affix(
                b, affix,
                base_tx=spec.get('btx', 0.0),
                base_ty=spec.get('bty', 0.0),
                base_sx=spec.get('bsx', 1.0),
                base_sy=spec.get('bsy', 1.0),
                affix_tx=spec.get('atx', 0.0),
                affix_ty=spec.get('aty', 0.0),
                order=spec['order']
            )
            added += 1
    return out, added


def compose_tamil(ov, pack):
    out = dict(pack)
    live_ta = {k: v for k, v in ov.items() if k and 0x0B80 <= ord(k[0]) <= 0x0BFF and v}
    out.update(live_ta)

    base_ref = live_ta.get('க')
    if not base_ref:
        return out, 0
    n_ref = len(base_ref)

    # ONLY uniform multi-part Tamil vowel signs (skip irregular கு/கூ/கி/கீ)
    ta_specs = {
        'ா': {'key': 'கா', 'order': 'base_first', 'bsx': 0.66, 'btx': 0.0, 'atx': 0.04},
        'ெ': {'key': 'கெ', 'order': 'affix_first', 'bsx': 0.60, 'btx': 0.36, 'atx': -0.02},
        'ே': {'key': 'கே', 'order': 'affix_first', 'bsx': 0.60, 'btx': 0.36, 'atx': -0.02},
        'ை': {'key': 'கை', 'order': 'affix_first', 'bsx': 0.56, 'btx': 0.40, 'atx': -0.02},
        'ொ': {'key': 'கொ', 'order': 'base_first', 'bsx': 0.46, 'btx': 0.28, 'atx': 0.0},
        'ோ': {'key': 'கோ', 'order': 'base_first', 'bsx': 0.46, 'btx': 0.28, 'atx': 0.0},
        'ௌ': {'key': 'கௌ', 'order': 'base_first', 'bsx': 0.46, 'btx': 0.28, 'atx': 0.0},
    }

    extracted = {}
    for sign, spec in ta_specs.items():
        tpl = live_ta.get(spec['key'])
        if not tpl or len(tpl) <= n_ref:
            continue
        affix = tpl[n_ref:]
        if affix:
            extracted[sign] = (affix, spec)

    consonants = [k for k in live_ta if len(k) == 1 and 0x0B95 <= ord(k) <= 0x0BB9]
    if 'க்ஷ' in live_ta:
        consonants.append('க்ஷ')

    added = 0
    for c in consonants:
        b = live_ta[c]
        for sign, (affix, spec) in extracted.items():
            g = c + sign
            if g in live_ta:
                continue
            out[g] = merge_base_and_affix(
                b, affix,
                base_tx=spec.get('btx', 0.0),
                base_ty=spec.get('bty', 0.0),
                base_sx=spec.get('bsx', 1.0),
                base_sy=spec.get('bsy', 1.0),
                affix_tx=spec.get('atx', 0.0),
                affix_ty=spec.get('aty', 0.0),
                order=spec['order']
            )
            added += 1
    return out, added


def compose_arabic(ov, pack):
    out = dict(pack)
    live_ar = {k: v for k, v in ov.items() if k and 0x0600 <= ord(k[0]) <= 0x06FF and v}
    out.update(live_ar)

    base_ref = live_ar.get('ب')
    if not base_ref:
        return out, 0
    n_ref = len(base_ref)

    marks = ['\u064e', '\u0650', '\u064f', '\u0652', '\u0651', '\u064b', '\u064d', '\u064c']
    extracted = {}
    for m in marks:
        tpl = live_ar.get('ب' + m)
        if not tpl or len(tpl) <= n_ref:
            continue
        affix = tpl[n_ref:]
        if affix:
            extracted[m] = affix

    letters = [k for k in live_ar if len(k) == 1 and 0x0627 <= ord(k) <= 0x064A and k not in ('ء',)]
    added = 0
    for ch in letters:
        b = live_ar[ch]
        for m, affix in extracted.items():
            g = ch + m
            if g in live_ar:
                continue
            # Keep original vertical diacritic position cleanly
            is_below = m in ('\u0650', '\u064d')
            out[g] = merge_base_and_affix(
                b, affix,
                base_ty=0.0 if is_below else 0.14,
                base_sy=0.80,
                affix_ty=0.06 if is_below else -0.02,
                order='base_first'
            )
            added += 1
    return out, added


def compose_japanese(ov, pack):
    out = dict(pack)
    live_ja = {k: v for k, v in ov.items() if k and (0x3040 <= ord(k[0]) <= 0x30FF or 0x4E00 <= ord(k[0]) <= 0x9FFF) and v}
    out.update(live_ja)

    added = 0
    # Dakuten from が - か
    if 'か' in live_ja and 'が' in live_ja and len(live_ja['が']) > len(live_ja['か']):
        dakuten = live_ja['が'][len(live_ja['か']):]
        dakuten_map = {
            'き': 'ぎ', 'く': 'ぐ', 'け': 'げ', 'こ': 'ご',
            'さ': 'ざ', 'し': 'じ', 'す': 'ず', 'せ': 'ぜ', 'そ': 'ぞ',
            'た': 'だ', 'ち': 'ぢ', 'つ': 'づ', 'て': 'で', 'と': 'ど',
            'は': 'ば', 'ひ': 'び', 'ふ': 'ぶ', 'へ': 'べ', 'ほ': 'ぼ',
            'カ': 'ガ', 'キ': 'ギ', 'ク': 'グ', 'ケ': 'ゲ', 'コ': 'ゴ',
            'サ': 'ザ', 'シ': 'ジ', 'ス': 'ズ', 'セ': 'ゼ', 'ソ': 'ゾ',
            'タ': 'ダ', 'チ': 'ヂ', 'ツ': 'ヅ', 'テ': 'デ', 'ト': 'ド',
            'ハ': 'バ', 'ヒ': 'ビ', 'フ': 'ブ', 'ヘ': 'ベ', 'ホ': 'ボ',
        }
        for base, target in dakuten_map.items():
            if target in live_ja or base not in live_ja:
                continue
            out[target] = merge_base_and_affix(
                live_ja[base], dakuten,
                base_sx=0.88, base_sy=0.92, base_ty=0.06,
                affix_tx=0.04, affix_ty=-0.02,
                order='base_first'
            )
            added += 1

    # Handakuten from ぴ - ひ
    if 'ひ' in live_ja and 'ぴ' in live_ja and len(live_ja['ぴ']) > len(live_ja['ひ']):
        handakuten = live_ja['ぴ'][len(live_ja['ひ']):]
        handakuten_map = {
            'は': 'ぱ', 'ふ': 'ぷ', 'へ': 'ぺ', 'ほ': 'ぽ',
            'ハ': 'パ', 'ヒ': 'ピ', 'フ': 'プ', 'ヘ': 'ペ', 'ホ': 'ポ',
        }
        for base, target in handakuten_map.items():
            if target in live_ja or base not in live_ja:
                continue
            out[target] = merge_base_and_affix(
                live_ja[base], handakuten,
                base_sx=0.88, base_sy=0.92, base_ty=0.06,
                affix_tx=0.04, affix_ty=-0.02,
                order='base_first'
            )
            added += 1

    return out, added


def main():
    ov = json.loads(LIVE_PATH.read_text(encoding='utf-8'))

    jobs = [
        ('hindi.json', compose_hindi),
        ('tamil.json', compose_tamil),
        ('arabic.json', compose_arabic),
        ('cjk.json', compose_japanese),
    ]
    for fn, fn_compose in jobs:
        path = ROOT / 'courses' / 'strokes' / fn
        pack = json.loads(path.read_text(encoding='utf-8'))
        before = len(pack)
        updated, added = fn_compose(ov, pack)
        path.write_text(json.dumps(updated, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(f"{fn:12s}: {before:4d} -> {len(updated):4d} glyphs (+{added} composed from your live strokes)")


if __name__ == '__main__':
    main()
