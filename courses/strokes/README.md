# Polygot Stroke Guide Datasets

This directory stores normalized `[0..1, 0..1]` calligraphic stroke-order paths mapped onto each character's measured glyph ink bounding box for all 13 core Polygot languages:

- `tamil.json` — Tamil vowels, consonants & Grantha (35 base glyphs + automatic Uyirmei composition)
- `malayalam.json` — Malayalam vowels, consonants & chillu letters (55 base glyphs + automatic Kagunitham composition)
- `hindi.json` — Devanagari vowels & consonants with authentic shirorekha order (44 base glyphs + automatic Barakhadi composition)
- `kannada_telugu.json` — Kannada & Telugu vowels & consonants (96 base glyphs + automatic abugida composition)
- `arabic.json` — Arabic isolated letters & hamza/lam-alif forms in right-to-left order (37 base glyphs + harakat)
- `alpha_ko_ru_latin.json` — Korean Hangul Jamo (40 Jamo mathematically composing all 11,172 Hangul syllables), Russian Cyrillic uppercase & lowercase (66 glyphs), and Latin A–Z, a–z, 0–9 & accented Spanish/French/Pinyin letters (88 glyphs)
- `cjk.json` — Japanese Hiragana, Katakana, Kanji & Chinese Radicals/Hanzi (314 base glyphs)

## Attribution
- Japanese & Chinese stroke medians in `cjk.json` are derived from **[AnimCJK](https://github.com/parsimonhi/animCJK)** (Arphic Public License / GNU LGPL).
- Custom course authors can define or override any character's strokes directly in the Polygot Web Course Studio (`studio.html` → **4. Character Strokes**) via the `characterStrokes` field in their course JSON.
