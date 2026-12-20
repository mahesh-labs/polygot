#!/usr/bin/env python3
"""
Build clean, acoustically-aligned MP3 pronunciation clips for:
  1. Every script character & conjunct in src/scripts.js (all 13 script languages)
  2. Every split syllable / sub-word tile produced by tokenizeSentence() across
     all lesson words in courses/langs/<lang>.json (+ extraUnits & community courses)

Key acoustic & linguistic guarantees:
  - Indic scripts (ml, ta, kn, te, hi):
      * Exact akshara-boundary matching using the exact INDIC_AKSHARA_RE from src/exercises.js
        (e.g. 'ന' matches 'നന്ദി' ['ന','ന്ദി'], NEVER 'പനി' ['പ','നി'];
         'ന്ദി' matches 'നന്ദി', NEVER 'ന്ദ').
      * Prefers 2-syllable real words and non-initial position for conjuncts/virama clusters.
      * Phonetic syllable-weighted peak detection + energy-valley-between-peaks slicing.
      * ZCR (zero-crossing rate) fricative-onset preservation so clusters starting with
        s/sh/ṣ (സ്കാ, സ്ത, സ്പ, ഷ്ട, ശ്ര, etc.) never lose their leading fricative.
      * Natural 2-syllable vowel carrier fallback (അ/அ/ಅ/అ/अ + glyph) for bare conjuncts,
        chillus, and mei consonants that do not appear standalone in the syllabus.
  - Japanese & Chinese:
      * 2-char split word tiles sliced from their exact parent lesson word (preserving
        contextual kanji readings & Chinese tone sandhi).
      * Chinese pinyin tones/initials & radicals mapped to real Mandarin phonetic characters.
  - Korean: vowel jamo mapped to pure spoken syllables (아..의).
  - Russian: paired glyphs (Аа, Бб, ...) mapped to single Russian letter names (no doubling).
  - Arabic / Spanish / French / English: single letters synthesized cleanly; digraphs &
    special marks mapped/sliced from clear real words so TTS never spells letter names.

Usage:
  python3 scripts/build-char-audio-clips.py --lang ml
  python3 scripts/build-char-audio-clips.py --all
"""
import argparse
import concurrent.futures
import glob
import hashlib
import json
import math
import os
import re
import struct
import subprocess
import sys
import tempfile
import threading
import unicodedata
import urllib.parse
import urllib.request
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API_TTS = "https://polygot-api.mahesh-makes-it.workers.dev/api/tts"

INDIC_LANGS = {"ml", "ta", "kn", "te", "hi"}
ALL_LANGS = ["ml", "ta", "kn", "te", "hi", "ja", "zh", "ko", "ar", "ru", "es", "fr", "en", "sv"]

# Exact mirror of INDIC_AKSHARA_RE in src/exercises.js
INDIC_AKSHARA_RE = re.compile(
    r"[\u0900-\u0d7f]"
    r"(?:[\u093c\u09bc\u0a3c\u0abc\u0b3c\u0c3c\u0cbc\u0d3b\u0d3c])?"
    r"(?:[\u094d\u09cd\u0a4d\u0acd\u0b4d\u0bcd\u0c4d\u0ccd\u0d4d][\u200c\u200d]?"
    r"[\u0915-\u0939\u0958-\u095f\u0995-\u09b9\u0a15-\u0a39\u0a95-\u0ab9\u0b15-\u0b39"
    r"\u0b95-\u0bb9\u0c15-\u0c39\u0c95-\u0cb9\u0d15-\u0d3a]"
    r"(?:[\u093c\u09bc\u0a3c\u0abc\u0b3c\u0c3c\u0cbc\u0d3b\u0d3c])?)*"
    r"(?:[\u093e-\u094c\u094e\u094f\u0955-\u0957\u0962\u0963"
    r"\u09be-\u09cc\u09d7\u0a3e-\u0a4c\u0abe-\u0acc\u0b3e-\u0b4c\u0b55-\u0b57"
    r"\u0bbe-\u0bcc\u0bd7\u0c3e-\u0c4c\u0c55\u0c56\u0cbe-\u0ccc\u0cd5\u0cd6"
    r"\u0d3e-\u0d4c\u0d57\u0d62\u0d63])*"
    r"(?:[\u0900-\u0903\u0981-\u0983\u0a01-\u0a03\u0a81-\u0a83\u0b01-\u0b03"
    r"\u0b82\u0b83\u0c00-\u0c04\u0c81-\u0c83\u0d00-\u0d03])*"
    r"(?:[\u094d\u09cd\u0a4d\u0acd\u0b4d\u0bcd\u0c4d\u0ccd\u0d4d][\u200c\u200d]?)?"
)
INDIC_RE = re.compile(r"[\u0900-\u0d7f]")
CJK_RE = re.compile(r"[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]")

VIRAMA_BY_LANG = {
    "ml": "\u0d4d",
    "ta": "\u0bcd",
    "kn": "\u0ccd",
    "te": "\u0c4d",
    "hi": "\u094d",
}
CARRIER_BY_LANG = {
    "ml": "അ",
    "ta": "அ",
    "kn": "ಅ",
    "te": "అ",
    "hi": "अ",
}
LONG_VOWELS = set(
    "ആഈഊഏഓഔാീൂേോൈൗ"
    "ஆஈஊஏஓஔாீூேோைௌ"
    "आईऊएऐओऔाीूेैोौ"
    "ಆಈಊಏಐಓಔಾೀೂೇೈೋೌ"
    "ఆఈఊఏఐఓఔాీూేైోౌ"
)
VIRAMAS = set("\u0d4d\u0bcd\u0ccd\u0c4d\u094d")
CODAS = set("ംഃൻർൽൾൺංःंँஂஃంఃಂಃ")
FRICATIVE_STARTS = set("സശഷसशषஸஷಸಶಷసశష")
ML_CHILLUS = set("ൺൻർൽൾ")

# Direct phonetic TTS overrides for non-Indic scripts where raw glyphs fail in TTS
ZH_PHONETIC_MAP = {
    "ā": "阿", "á": "啊", "ǎ": "矮", "à": "爱",
    "b": "波", "p": "泼", "m": "摸", "f": "佛",
    "d": "得", "t": "特", "n": "讷", "l": "勒",
    "g": "哥", "k": "科", "h": "喝",
    "j": "基", "q": "欺", "x": "希",
    "zh": "知", "ch": "吃", "sh": "诗", "r": "日",
    "z": "资", "c": "雌", "s": "思", "y": "衣", "w": "乌",
    "亻": "人", "讠": "言", "氵": "水", "艹": "草",
    "忄": "心", "扌": "手", "宀": "宝", "辶": "走",
    "饣": "食", "纟": "丝",
}

KO_PHONETIC_MAP = {
    "ㅏ": "아", "ㅑ": "야", "ㅓ": "어", "ㅕ": "여",
    "ㅗ": "오", "ㅛ": "요", "ㅜ": "우", "ㅠ": "유",
    "ㅡ": "으", "ㅣ": "이", "ㅐ": "애", "ㅒ": "얘",
    "ㅔ": "에", "ㅖ": "예", "ㅘ": "와", "ㅙ": "왜",
    "ㅚ": "외", "ㅝ": "워", "ㅞ": "웨", "ㅟ": "위", "ㅢ": "의",
}

RU_LETTER_MAP = {
    "Аа": "а", "Бб": "бэ", "Вв": "вэ", "Гг": "гэ", "Дд": "дэ",
    "Ее": "е", "Ёё": "ё", "Жж": "жэ", "Зз": "зэ", "Ии": "и",
    "Йй": "и краткое", "Кк": "ка", "Лл": "эль", "Мм": "эм", "Нн": "эн",
    "Оо": "о", "Пп": "пэ", "Рр": "эр", "Сс": "эс", "Тт": "тэ",
    "Уу": "у", "Фф": "эф", "Хх": "ха", "Цц": "цэ", "Чч": "че",
    "Шш": "ша", "Щщ": "ща", "Ъъ": "твёрдый знак", "Ыы": "ы",
    "Ьь": "мягкий знак", "Ээ": "э", "Юю": "ю", "Яя": "я",
}

AR_PHONETIC_MAP = {
    "ء": "همزة",
    "ة": "تاء مربوطة",
    "ى": "ألف مقصورة",
    "بْ": "أَبْ",
    "بّ": "أَبَّ",
}

ES_PHONETIC_MAP = {
    "¿": "signo de interrogación",
    "¡": "signo de exclamación",
    "ch": "che",
    "ll": "elle",
    "rr": "erre",
}

FR_PHONETIC_MAP = {
    "ch": "chat",
    "gn": "montagne",
    "an": "an",
    "en": "en",
    "in": "fin",
    "on": "on",
    "un": "un",
    "eau": "eau",
    "ou": "où",
    "oi": "moi",
}

EN_PHONETIC_SLICE = {
    "th": ("this", 0.0, 0.42),
    "sh": ("shoe", 0.0, 0.48),
    "ch": ("cheese", 0.0, 0.42),
    "ph": ("phone", 0.0, 0.42),
    "wh": ("what", 0.0, 0.42),
    "ng": ("sing", 0.52, 1.0),
    "ck": ("back", 0.58, 1.0),
    "gh": ("laugh", 0.58, 1.0),
    "ai": ("rain", 0.25, 0.72),
    "ea": ("sea", 0.35, 1.0),
    "ee": ("see", 0.35, 1.0),
    "oa": ("boat", 0.25, 0.72),
    "oo": ("moon", 0.28, 0.72),
    "ou": ("out", 0.0, 0.68),
    "ow": ("cow", 0.32, 1.0),
    "oi": ("oil", 0.0, 0.70),
    "kn": ("know", 0.0, 0.48),
    "wr": ("write", 0.0, 0.42),
    "mb": ("lamb", 0.55, 1.0),
    "gn": ("sign", 0.55, 1.0),
}


def norm_nfc(s):
    return unicodedata.normalize("NFC", str(s or "").strip())


def clean_speech_text(text):
    t = norm_nfc(text)
    t = t.replace("\u0d4d\u200c", "\u0d4d")
    t = re.sub(r"[〜~]", "", t)
    t = re.sub(r"\([^)]*\)", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t


def tokenize_sentence(text):
    clean = re.sub(r"[.,!?¿¡'\"—–:;()،؟。、「」！？]", " ", str(text or ""))
    clean = re.sub(r"\s+", " ", clean).strip()
    if not clean:
        return []
    parts = [p for p in clean.split(" ") if p]
    if len(parts) >= 2:
        return parts
    if INDIC_RE.search(clean):
        syls = INDIC_AKSHARA_RE.findall(clean)
        if syls and "".join(syls) == clean and len(syls) >= 2:
            return syls
        return parts
    if CJK_RE.search(clean):
        chars = list(clean)
        if len(chars) >= 4:
            return ["".join(chars[i:i + 2]) for i in range(0, len(chars), 2)]
    return parts


def load_script_glyphs(lang):
    txt = open(os.path.join(ROOT, "src", "scripts.js"), encoding="utf-8").read()
    m = re.search(rf"^\s{{2}}{lang}:\s*\{{", txt, re.M)
    if not m:
        return []
    start = m.start()
    nxt = re.search(r"^\s{2}[a-z]{2}:\s*\{", txt[m.end():], re.M)
    block = txt[start: m.end() + nxt.start()] if nxt else txt[start:]
    return list(dict.fromkeys(norm_nfc(g) for g in re.findall(r"glyph:\s*'([^']+)'", block) if g.strip()))


def load_lang_words_and_subtiles(lang):
    """Return (all_single_words, subtile_to_parent_words_map)."""
    words = []
    subtile_parents = {}

    def ingest_text(raw):
        cleaned = clean_speech_text(raw)
        if not cleaned:
            return
        # Split on sentence punctuation/whitespace to collect single words
        for w in re.split(r"[\s,.;:!?।\"'()\[\]،؟。、「」！？/]+", cleaned):
            w = norm_nfc(w)
            if not w:
                continue
            if 2 <= len(w) <= 24:
                words.append(w)
        # Collect sub-word tiles produced by tokenize_sentence on single words
        if " " not in cleaned:
            toks = tokenize_sentence(cleaned)
            if len(toks) >= 2:
                for tok in toks:
                    tk = norm_nfc(tok)
                    if tk:
                        subtile_parents.setdefault(tk, []).append(cleaned)
        else:
            # Also collect single-word aksharas from words inside multi-word phrases
            for w in re.split(r"[\s,.;:!?।\"'()\[\]،؟。、「」！？/]+", cleaned):
                w = norm_nfc(w)
                if not w:
                    continue
                if INDIC_RE.search(w):
                    syls = INDIC_AKSHARA_RE.findall(w)
                    if syls and "".join(syls) == w and len(syls) >= 2:
                        for tok in syls:
                            subtile_parents.setdefault(tok, []).append(w)

    path = os.path.join(ROOT, "courses", "langs", f"{lang}.json")
    if os.path.exists(path):
        data = json.load(open(path, encoding="utf-8"))
        for item in (data.get("items") or {}).values():
            for field in ("t", "x"):
                if item.get(field):
                    ingest_text(item[field])
        for xu in (data.get("extraUnits") or []):
            for lesson in (xu.get("lessons") or []):
                for it in (lesson.get("items") or []):
                    for field in ("term", "t", "example"):
                        if it.get(field):
                            ingest_text(it[field])

    # Also ingest community courses targeting this language
    for cpath in glob.glob(os.path.join(ROOT, "courses", "community", "*.json")):
        try:
            cdata = json.load(open(cpath, encoding="utf-8"))
            if (cdata.get("targetLang") or {}).get("code") == lang:
                for sec in (cdata.get("sections") or []):
                    for u in (sec.get("units") or []):
                        for l in (u.get("lessons") or []):
                            for it in (l.get("items") or []):
                                for field in ("term", "example"):
                                    if it.get(field):
                                        ingest_text(it[field])
        except Exception:
            pass

    uniq_words = list(dict.fromkeys(words))
    return uniq_words, subtile_parents


# Shared per-run TTS cache so each unique (lang, text) is fetched only ONCE
_tts_lock = threading.Lock()
_tts_cache = {}
_tts_cache_dir = None


def get_tts_mp3(text, lang):
    key = (lang, text)
    with _tts_lock:
        cached = _tts_cache.get(key)
    if cached and os.path.exists(cached):
        return cached

    url = f"{API_TTS}?tl={urllib.parse.quote(lang)}&q={urllib.parse.quote(text)}"
    last_err = None
    raw = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "PolygotAudioBuilder/2.0"})
            with urllib.request.urlopen(req, timeout=20) as r:
                raw = r.read()
            if len(raw) >= 350:
                break
            last_err = RuntimeError(f"TTS too small ({len(raw)}B)")
        except Exception as e:
            last_err = e
    if not raw or len(raw) < 350:
        raise RuntimeError(f"TTS failed for {lang}:{text!r}: {last_err}")

    h = hashlib.sha1(f"{lang}::{text}".encode("utf-8")).hexdigest()[:16]
    mp3_path = os.path.join(_tts_cache_dir, f"{h}.mp3")
    with open(mp3_path, "wb") as f:
        f.write(raw)
    with _tts_lock:
        _tts_cache[key] = mp3_path
    return mp3_path


def decode_wav_frames(in_mp3):
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", in_mp3, "-ac", "1", "-ar", "16000", wav_path],
            check=True,
        )
        with wave.open(wav_path, "rb") as wf:
            sr = wf.getframerate()
            raw = wf.readframes(wf.getnframes())
        samples = struct.unpack(f"<{len(raw)//2}h", raw)
        return sr, samples
    finally:
        if os.path.exists(wav_path):
            os.remove(wav_path)


def compute_rms_and_zcr(samples, sr):
    win = sr // 100  # 10ms frames
    rms = []
    zcr = []
    for i in range(0, len(samples) - win, win):
        seg = samples[i:i + win]
        rms.append(math.sqrt(sum(x * x for x in seg) / win))
        zcr.append(sum(1 for a, b in zip(seg, seg[1:]) if (a >= 0) != (b >= 0)))
    n = len(rms)
    srms = [sum(rms[max(0, i - 1):min(n, i + 2)]) / len(rms[max(0, i - 1):min(n, i + 2)]) for i in range(n)]
    return win, rms, srms, zcr


def encode_clip(in_mp3, out_mp3, start_sec, dur_sec, fade_in=0.012, fade_out=0.018):
    dur = max(0.13, dur_sec)
    fi = min(fade_in, dur * 0.25)
    fo = min(fade_out, dur * 0.30)
    af = f"afade=t=in:st=0:d={fi:.3f},afade=t=out:st={max(0.01, dur - fo):.3f}:d={fo:.3f}"
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-ss", f"{max(0.0, start_sec):.3f}", "-t", f"{dur:.3f}",
            "-i", in_mp3, "-af", af,
            "-ac", "1", "-ar", "16000", "-b:a", "32k",
            out_mp3,
        ],
        check=True,
    )
    return os.path.exists(out_mp3) and os.path.getsize(out_mp3) > 300


def trim_direct_clip(in_mp3, out_mp3):
    sr, samples = decode_wav_frames(in_mp3)
    if len(samples) < sr * 0.12:
        return False
    win, rms, srms, _ = compute_rms_and_zcr(samples, sr)
    peak = max(srms) if srms else 1.0
    thr = peak * 0.05
    first_f = next((i for i, v in enumerate(srms) if v > thr), 0)
    last_f = len(srms) - 1 - next((i for i, v in enumerate(reversed(srms)) if v > thr), 0)
    if last_f <= first_f + 4:
        first_f, last_f = 0, len(srms) - 1
    start_sec = max(0.0, (first_f * win) / sr - 0.020)
    end_sec = min(len(samples) / sr, (last_f * win) / sr + 0.045)
    return encode_clip(in_mp3, out_mp3, start_sec, end_sec - start_sec, fade_in=0.010, fade_out=0.016)


def indic_syl_weight(syl, is_last):
    w = 1.0
    if any(c in LONG_VOWELS for c in syl):
        w += 0.35
    if any(c in VIRAMAS for c in syl):
        w += 0.45
    if any(c in CODAS for c in syl):
        w += 0.30
    if is_last:
        w += 0.35
    return w


def slice_indic_akshara(in_mp3, out_mp3, syls, target_idx):
    sr, samples = decode_wav_frames(in_mp3)
    if len(samples) < sr * 0.22:
        return False
    win, rms, srms, zcr = compute_rms_and_zcr(samples, sr)
    peak = max(srms) if srms else 1.0
    thr = peak * 0.06
    first_f = next((i for i, v in enumerate(srms) if v > thr), 0)
    last_f = len(srms) - 1 - next((i for i, v in enumerate(reversed(srms)) if v > thr), 0)
    act = last_f - first_f
    if act < 14:
        return False

    weights = [indic_syl_weight(s, i == len(syls) - 1) for i, s in enumerate(syls)]
    tot_w = sum(weights)
    cum = [0.0]
    for w in weights:
        cum.append(cum[-1] + w / tot_w)

    # Locate the strongest vocalic peak in each syllable's expected window
    peaks = []
    for i in range(len(syls)):
        lo = max(first_f, first_f + int(act * cum[i]))
        hi = min(last_f, first_f + int(act * cum[i + 1]))
        if hi <= lo:
            peaks.append(lo)
        else:
            peaks.append(max(range(lo, hi + 1), key=lambda k: srms[k]))

    target_syl = syls[target_idx]
    starts_with_fricative = bool(target_syl) and target_syl[0] in FRICATIVE_STARTS

    # Start boundary
    if target_idx == 0:
        est_s = first_f
    else:
        lo = min(peaks[target_idx - 1] + 2, peaks[target_idx])
        hi = max(lo + 1, peaks[target_idx] - 2)
        valley = min(range(lo, hi), key=lambda k: srms[k])
        if starts_with_fricative:
            # Walk back from stop closure across any high-ZCR fricative region so s/sh/ṣ is kept!
            f_start = valley
            for k in range(valley, lo - 1, -1):
                if zcr[k] >= 42:
                    f_start = k
                elif f_start < valley and zcr[k] < 28:
                    break
            est_s = f_start
        else:
            est_s = valley

    # End boundary
    if target_idx == len(syls) - 1:
        est_e = last_f
    else:
        next_syl = syls[target_idx + 1]
        next_is_fricative = bool(next_syl) and next_syl[0] in FRICATIVE_STARTS
        lo = min(peaks[target_idx] + 2, peaks[target_idx + 1])
        hi = max(lo + 1, peaks[target_idx + 1] - 2)
        valley = min(range(lo, hi), key=lambda k: srms[k])
        if next_is_fricative:
            f_start = valley
            for k in range(valley, lo - 1, -1):
                if zcr[k] >= 42:
                    f_start = k
                elif f_start < valley and zcr[k] < 28:
                    break
            est_e = f_start
        else:
            est_e = valley

    start_sec = max(0.0, (est_s * win) / sr - (0.015 if target_idx == 0 else 0.006))
    end_sec = min(len(samples) / sr, (est_e * win) / sr + (0.035 if target_idx == len(syls) - 1 else 0.006))
    if end_sec - start_sec < 0.14:
        end_sec = min(len(samples) / sr, start_sec + 0.22)
    return encode_clip(in_mp3, out_mp3, start_sec, end_sec - start_sec)


def slice_by_ratio(in_mp3, out_mp3, r_start, r_end):
    sr, samples = decode_wav_frames(in_mp3)
    if len(samples) < sr * 0.20:
        return False
    win, rms, srms, _ = compute_rms_and_zcr(samples, sr)
    peak = max(srms) if srms else 1.0
    thr = peak * 0.06
    first_f = next((i for i, v in enumerate(srms) if v > thr), 0)
    last_f = len(srms) - 1 - next((i for i, v in enumerate(reversed(srms)) if v > thr), 0)
    act = last_f - first_f
    if act < 10:
        return False

    est_s = first_f + int(act * r_start)
    est_e = first_f + int(act * r_end)

    def snap(idx, rad=6):
        lo = max(first_f, idx - rad)
        hi = min(last_f, idx + rad)
        if hi <= lo:
            return idx
        return min(range(lo, hi + 1), key=lambda k: srms[k])

    if r_start > 0.02:
        est_s = snap(est_s, 6)
    if r_end < 0.98:
        est_e = snap(est_e, 6)

    start_sec = max(0.0, (est_s * win) / sr - (0.015 if r_start <= 0.02 else 0.006))
    end_sec = min(len(samples) / sr, (est_e * win) / sr + (0.035 if r_end >= 0.98 else 0.006))
    if end_sec - start_sec < 0.14:
        end_sec = min(len(samples) / sr, start_sec + 0.20)
    return encode_clip(in_mp3, out_mp3, start_sec, end_sec - start_sec)


def find_best_indic_word(target, words, preferred_parents, virama):
    """Find best exact-akshara word containing target as a complete syllable."""
    needs_non_initial = bool(
        (virama and virama in target)
        or any(c in ML_CHILLUS for c in target)
        or any(c in CODAS for c in target)
    )

    scored = []
    seen = set()
    # Check preferred parent words (exact lesson words that split into this tile) first
    for is_parent, pool in ((True, preferred_parents or []), (False, words)):
        for w in pool:
            if w in seen or w == target:
                continue
            seen.add(w)
            syls = INDIC_AKSHARA_RE.findall(w)
            if not syls or "".join(syls) != w or len(syls) < 2:
                continue
            indices = [i for i, s in enumerate(syls) if s == target]
            if not indices:
                continue
            # Prefer non-initial index for conjuncts/chillus, or last syllable of 2-syl word
            if needs_non_initial:
                non_init = [i for i in indices if i > 0]
                idx = non_init[0] if non_init else indices[0]
            else:
                idx = indices[0]
            # Score: lower is better
            # Strongly prefer 2-syllable words, non-initial for conjuncts, and lesson parent words
            score = (
                0 if (not needs_non_initial or idx > 0) else 1,
                abs(len(syls) - 2),
                0 if is_parent else 1,
                len(syls),
                len(w),
            )
            scored.append((score, w, syls, idx))

    if not scored:
        return None
    scored.sort(key=lambda x: x[0])
    _, w, syls, idx = scored[0]
    return w, syls, idx


def build_task_for_token(lang, tok, is_script_glyph, words, subtile_parents):
    """Decide how to synthesize a clean MP3 for (lang, tok)."""
    virama = VIRAMA_BY_LANG.get(lang)
    carrier = CARRIER_BY_LANG.get(lang)

    # 1. Indic languages: exact akshara slice from real lesson word, or carrier for conjunct/chillu/mei
    if lang in INDIC_LANGS:
        parents = subtile_parents.get(tok, [])
        is_conjunct_or_bound = bool(
            (virama and virama in tok)
            or any(c in ML_CHILLUS for c in tok)
            or tok in ("ം", "ഃ", "ஃ")
        )
        # Always slice split word tiles & conjuncts/chillus from real exact-akshara words!
        match = find_best_indic_word(tok, words, parents, virama)
        if match:
            w, syls, idx = match
            # For pure standalone vowels (single vowel char like അ, ആ, ഇ) in scripts.js,
            # direct TTS is cleaner than slicing from a word if not a split subtile
            if is_script_glyph and not parents and not is_conjunct_or_bound and len(tok) == 1:
                return ("direct", tok, tok)
            return ("indic_slice", w, (w, syls, idx))

        # No exact-akshara word in syllabus
        if is_conjunct_or_bound and carrier:
            cword = carrier + tok
            csyls = INDIC_AKSHARA_RE.findall(cword)
            if len(csyls) >= 2 and csyls[-1] == tok:
                return ("indic_slice", cword, (cword, csyls, len(csyls) - 1))
            # Handle trailing virama mei consonants like 'ക്', 'க்' where carrier + tok = 1 or 2 syls
            return ("ratio_slice", cword, (cword, 0.36, 1.0))

        return ("direct", tok, tok)

    # 2. Japanese: 2-char split word tiles sliced from parent word; single kana/kanji direct TTS
    if lang == "ja":
        parents = subtile_parents.get(tok, [])
        if parents and not is_script_glyph:
            parents_sorted = sorted(set(parents), key=len)
            w = parents_sorted[0]
            pos = w.find(tok)
            if pos >= 0 and len(w) > len(tok):
                return ("ratio_slice", w, (w, pos / len(w), (pos + len(tok)) / len(w)))
        return ("direct", tok, tok)

    # 3. Chinese: pinyin/radical map -> direct Mandarin; 2-char split tiles -> slice from parent word
    if lang == "zh":
        if tok in ZH_PHONETIC_MAP:
            return ("direct", ZH_PHONETIC_MAP[tok], ZH_PHONETIC_MAP[tok])
        parents = subtile_parents.get(tok, [])
        if parents and not is_script_glyph:
            parents_sorted = sorted(set(parents), key=len)
            w = parents_sorted[0]
            pos = w.find(tok)
            if pos >= 0 and len(w) > len(tok):
                return ("ratio_slice", w, (w, pos / len(w), (pos + len(tok)) / len(w)))
        return ("direct", tok, tok)

    # 4. Korean: vowel jamo map -> pure spoken vowel; consonant jamo & syllables -> direct TTS
    if lang == "ko":
        spoken = KO_PHONETIC_MAP.get(tok, tok)
        return ("direct", spoken, spoken)

    # 5. Russian: paired letters -> single Russian letter pronunciation
    if lang == "ru":
        spoken = RU_LETTER_MAP.get(tok, tok.lower() if len(tok) == 2 and tok[0].lower() == tok[1].lower() else tok)
        return ("direct", spoken, spoken)

    # 6. Arabic: special marks/sukun/shadda mapped cleanly; letters direct
    if lang == "ar":
        if tok in ("بْ", "بّ"):
            w = AR_PHONETIC_MAP[tok]
            return ("ratio_slice", w, (w, 0.38, 1.0))
        spoken = AR_PHONETIC_MAP.get(tok, tok)
        return ("direct", spoken, spoken)

    # 7. Spanish: digraphs & inverted punctuation mapped cleanly; letters direct
    if lang == "es":
        spoken = ES_PHONETIC_MAP.get(tok, tok)
        return ("direct", spoken, spoken)

    # 8. French: digraphs & letters
    if lang == "fr":
        if tok == "ch":
            return ("ratio_slice", "chat", ("chat", 0.0, 0.48))
        if tok == "gn":
            return ("ratio_slice", "montagne", ("montagne", 0.58, 1.0))
        spoken = FR_PHONETIC_MAP.get(tok, tok)
        return ("direct", spoken, spoken)

    # 9. English: digraphs sliced from crisp phonetic words; A-Z direct
    if lang == "en":
        if tok in EN_PHONETIC_SLICE:
            w, rs, re_ = EN_PHONETIC_SLICE[tok]
            return ("ratio_slice", w, (w, rs, re_))
        return ("direct", tok, tok)

    return ("direct", tok, tok)


def build_lang(lang, limit=0, workers=10):
    glyphs = load_script_glyphs(lang)
    words, subtile_parents = load_lang_words_and_subtiles(lang)

    # Union of all script glyphs + all single-word split tiles
    glyph_set = set(glyphs)
    ordered_tokens = list(dict.fromkeys(glyphs + sorted(subtile_parents.keys())))
    if limit > 0:
        ordered_tokens = ordered_tokens[:limit]

    if not ordered_tokens:
        print(f"DONE {lang}: 0 tokens (skipped)")
        return (0, 0)

    out_dir = os.path.join(ROOT, "courses", "audio", lang)
    os.makedirs(out_dir, exist_ok=True)
    # Remove stale MP3s from previous runs so no corrupted clips linger
    for old_f in glob.glob(os.path.join(out_dir, "*.mp3")):
        os.remove(old_f)

    plans = []
    for tok in ordered_tokens:
        mode, tts_q, meta = build_task_for_token(lang, tok, tok in glyph_set, words, subtile_parents)
        plans.append((tok, mode, tts_q, meta))

    # Step 1: Prefetch all unique TTS words in parallel
    unique_queries = list(dict.fromkeys(p[2] for p in plans))
    print(f"[{lang}] tokens={len(plans)} (glyphs={len(glyphs)}, subtiles={len(subtile_parents)}) unique_tts={len(unique_queries)} ...", flush=True)

    tts_errors = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
        futs = {ex.submit(get_tts_mp3, q, lang): q for q in unique_queries}
        for fut in concurrent.futures.as_completed(futs):
            q = futs[fut]
            try:
                fut.result()
            except Exception as e:
                tts_errors[q] = str(e)

    # Step 2: Slice & encode every clip in parallel
    def process_one(plan):
        tok, mode, tts_q, meta = plan
        if tts_q in tts_errors:
            return (tok, None, tts_errors[tts_q])
        in_mp3 = get_tts_mp3(tts_q, lang)
        fname = hashlib.sha1(tok.encode("utf-8")).hexdigest()[:12] + ".mp3"
        out_mp3 = os.path.join(out_dir, fname)
        try:
            if mode == "indic_slice":
                w, syls, idx = meta
                ok = slice_indic_akshara(in_mp3, out_mp3, syls, idx)
                src_label = w
            elif mode == "ratio_slice":
                w, rs, re_ = meta
                ok = slice_by_ratio(in_mp3, out_mp3, rs, re_)
                src_label = w
            else:
                ok = trim_direct_clip(in_mp3, out_mp3)
                src_label = meta
            if ok:
                return (tok, {"file": fname, "word": src_label, "mode": mode}, None)
            # Fallback to direct TTS if slice failed
            direct_mp3 = get_tts_mp3(tok, lang)
            if trim_direct_clip(direct_mp3, out_mp3):
                return (tok, {"file": fname, "word": tok, "mode": "direct_fallback"}, None)
            return (tok, None, "encode failed")
        except Exception as e:
            return (tok, None, str(e))

    index = {}
    ok_cnt = fail_cnt = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(8, workers)) as ex:
        for tok, entry, err in ex.map(process_one, plans):
            if entry:
                index[tok] = entry
                ok_cnt += 1
            else:
                fail_cnt += 1
                print(f"  ERR {lang} {tok!r}: {err}", file=sys.stderr)

    idx_path = os.path.join(out_dir, "index.json")
    with open(idx_path, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=2)
    print(f"DONE {lang}: ok={ok_cnt} failed={fail_cnt} total_indexed={len(index)}", flush=True)
    return (ok_cnt, fail_cnt)


def main():
    global _tts_cache_dir
    p = argparse.ArgumentParser()
    p.add_argument("--lang", default="ml")
    p.add_argument("--all", action="store_true")
    p.add_argument("--limit", type=int, default=0)
    p.add_argument("--workers", type=int, default=10)
    args = p.parse_args()

    _tts_cache_dir = tempfile.mkdtemp(prefix="polygot_tts_cache_")
    try:
        langs = ALL_LANGS if args.all else [args.lang]
        tot_ok = tot_fail = 0
        for lc in langs:
            o, f = build_lang(lc, args.limit, args.workers)
            tot_ok += o
            tot_fail += f
        print(f"ALL DONE: ok={tot_ok} failed={tot_fail}", flush=True)
    finally:
        for fn in glob.glob(os.path.join(_tts_cache_dir, "*.mp3")):
            try:
                os.remove(fn)
            except Exception:
                pass
        try:
            os.rmdir(_tts_cache_dir)
        except Exception:
            pass


if __name__ == "__main__":
    main()
