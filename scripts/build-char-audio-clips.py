#!/usr/bin/env python3
"""
Build trimmed character/conjunct audio clips from real sample words.

For each glyph in src/scripts.js for a language:
  1. Finds a real sample word containing that glyph in courses/langs/<lang>.json
     (prefers shorter words where the glyph is near the end or middle so TTS
      pronounces conjuncts naturally with full assimilation).
  2. Downloads TTS MP3 for the sample word from polygot-api /api/tts.
  3. Uses ffmpeg to convert to PCM WAV, locates the syllable window matching
     the glyph's position in the word (refined via local RMS energy valleys),
     slices cleanly with 16ms fade-in/out, and encodes a compact mono MP3 (32kbps).
  4. Writes courses/audio/<lang>/index.json mapping glyph -> filename.

Usage:
  python3 scripts/build-char-audio-clips.py --lang ml --limit 10
  python3 scripts/build-char-audio-clips.py --lang ml --conjuncts-only
  python3 scripts/build-char-audio-clips.py --all
"""
import argparse
import hashlib
import json
import math
import os
import re
import struct
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API_TTS = "https://polygot-api.mahesh-makes-it.workers.dev/api/tts"

VIRAMA_CHARS = {
    "ml": "\u0d4d",
    "ta": "\u0bcd",
    "kn": "\u0ccd",
    "te": "\u0c4d",
    "hi": "\u094d",
}


def load_script_glyphs(lang):
    txt = open(os.path.join(ROOT, "src", "scripts.js"), encoding="utf-8").read()
    m = re.search(rf"^\s{{2}}{lang}:\s*\{{", txt, re.M)
    if not m:
        return []
    start = m.start()
    nxt = re.search(r"^\s{2}[a-z]{2}:\s*\{", txt[m.end():], re.M)
    block = txt[start: m.end() + nxt.start()] if nxt else txt[start:]
    return list(dict.fromkeys(re.findall(r"glyph:\s*'([^']+)'", block)))


def load_sample_words(lang):
    path = os.path.join(ROOT, "courses", "langs", f"{lang}.json")
    if not os.path.exists(path):
        return []
    data = json.load(open(path, encoding="utf-8"))
    words = []
    for item in (data.get("items") or {}).values():
        for field in ("t", "x"):
            val = str(item.get(field) or "").strip()
            for w in re.split(r"[\s,.;:!?।\"'()\[\]]+", val):
                w = w.strip()
                if 2 <= len(w) <= 18:
                    words.append(w)
    # Deduplicate preserving order, preferring shorter words
    uniq = list(dict.fromkeys(words))
    uniq.sort(key=len)
    return uniq


def find_best_word(glyph, words, virama=None):
    # Exact substring match; prefer short words where glyph is non-initial (best assimilation)
    cands = [w for w in words if glyph in w and len(w) > len(glyph)]
    if not cands:
        return None
    non_init = [w for w in cands if not w.startswith(glyph)]
    pool = non_init if non_init else cands
    pool.sort(key=lambda w: (len(w), w.find(glyph)))
    return pool[0]


def fetch_tts_mp3(text, lang, out_mp3):
    url = f"{API_TTS}?tl={urllib.parse.quote(lang)}&q={urllib.parse.quote(text)}"
    req = urllib.request.Request(url, headers={"User-Agent": "PolygotAudioBuilder/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read()
    if len(raw) < 400:
        raise RuntimeError(f"TTS too small ({len(raw)} bytes) for {text}")
    with open(out_mp3, "wb") as f:
        f.write(raw)


def slice_glyph_from_word(in_mp3, out_mp3, word, glyph):
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", in_mp3, "-ac", "1", "-ar", "16000", wav_path],
            check=True,
        )
        with wave.open(wav_path, "rb") as wf:
            sr = wf.getframerate()
            frames = wf.readframes(wf.getnframes())
        samples = struct.unpack(f"<{len(frames)//2}h", frames)
        total = len(samples)
        if total < sr * 0.25:
            return False

        # Compute RMS envelope in 10ms frames
        win = sr // 100
        rms = []
        for i in range(0, total - win, win):
            s = samples[i:i + win]
            rms.append(math.sqrt(sum(x * x for x in s) / win))
        peak = max(rms) if rms else 1.0
        thr = peak * 0.08

        # Trim leading/trailing silence
        first_f = next((i for i, v in enumerate(rms) if v > thr), 0)
        last_f = len(rms) - 1 - next((i for i, v in enumerate(reversed(rms)) if v > thr), 0)
        if last_f <= first_f + 10:
            return False

        active_frames = last_f - first_f
        pos = max(0, word.find(glyph))
        ratio_s = pos / max(1, len(word))
        ratio_e = (pos + len(glyph)) / max(1, len(word))
        est_s = first_f + int(active_frames * ratio_s)
        est_e = first_f + int(active_frames * ratio_e)

        # Snap start/end to nearby RMS energy valleys (±80ms)
        def snap_valley(idx, radius=8):
            lo = max(first_f, idx - radius)
            hi = min(last_f, idx + radius)
            if hi <= lo:
                return idx
            return min(range(lo, hi + 1), key=lambda k: rms[k])

        if pos > 0:
            est_s = snap_valley(est_s, 8)
        if pos + len(glyph) < len(word):
            est_e = snap_valley(est_e, 8)

        # Ensure sane minimum clip length (220ms) and padding
        start_sec = max(0.0, (est_s * win) / sr - 0.015)
        end_sec = min(total / sr, max(start_sec + 0.24, (est_e * win) / sr + 0.025))
        dur = end_sec - start_sec

        af = f"afade=t=in:st=0:d=0.015,afade=t=out:st={max(0.01, dur-0.02):.3f}:d=0.02"
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-ss", f"{start_sec:.3f}", "-t", f"{dur:.3f}",
                "-i", in_mp3, "-af", af,
                "-ac", "1", "-ar", "16000", "-b:a", "32k",
                out_mp3,
            ],
            check=True,
        )
        return os.path.exists(out_mp3) and os.path.getsize(out_mp3) > 300
    finally:
        if os.path.exists(wav_path):
            os.remove(wav_path)


def build_lang(lang, limit=0, conjuncts_only=False):
    glyphs = load_script_glyphs(lang)
    words = load_sample_words(lang)
    virama = VIRAMA_CHARS.get(lang)
    if conjuncts_only and virama:
        glyphs = [g for g in glyphs if virama in g]
    if limit > 0:
        glyphs = glyphs[:limit]

    out_dir = os.path.join(ROOT, "courses", "audio", lang)
    os.makedirs(out_dir, exist_ok=True)
    idx_path = os.path.join(out_dir, "index.json")
    index = json.load(open(idx_path, encoding="utf-8")) if os.path.exists(idx_path) else {}

    ok = skipped = failed = 0
    for g in glyphs:
        word = find_best_word(g, words, virama)
        if not word:
            skipped += 1
            continue
        fname = hashlib.sha1(g.encode("utf-8")).hexdigest()[:12] + ".mp3"
        out_mp3 = os.path.join(out_dir, fname)
        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tmp:
            word_mp3 = tmp.name
        try:
            fetch_tts_mp3(word, lang, word_mp3)
            if slice_glyph_from_word(word_mp3, out_mp3, word, g):
                index[g] = {"file": fname, "word": word}
                ok += 1
                print(f"  OK {lang} {g} <- {word} ({os.path.getsize(out_mp3)}B)")
            else:
                failed += 1
        except Exception as e:
            failed += 1
            print(f"  ERR {lang} {g} ({word}): {e}", file=sys.stderr)
        finally:
            if os.path.exists(word_mp3):
                os.remove(word_mp3)

    with open(idx_path, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=2)
    print(f"DONE {lang}: ok={ok} skipped={skipped} failed={failed} total_indexed={len(index)}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--lang", default="ml")
    p.add_argument("--all", action="store_true")
    p.add_argument("--limit", type=int, default=0)
    p.add_argument("--conjuncts-only", action="store_true")
    args = p.parse_args()
    if args.all:
        for lc in ["ml", "ta", "kn", "te", "hi", "ja", "zh", "ko", "ar", "ru", "es", "fr", "en"]:
            build_lang(lc, args.limit, args.conjuncts_only)
    else:
        build_lang(args.lang, args.limit, args.conjuncts_only)
