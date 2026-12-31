/**
 * Data-driven & Custom-Author Exercise Engine.
 * Supports both:
 *  1. Auto-generated balanced drills (Multiple Choice, Word-Pick Sentence Builder, Reverse MC, Typing Recall)
 *  2. Fully custom `lesson.activities` arrays authored in Polygot Course Studio — allowing
 *     any activity type in any order with custom repetition counts (`repeatCount`) & rewards!
 */

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDistractors(target, pool, count = 3) {
  const candidates = pool.filter((item) => item.id !== target.id);
  return shuffle(candidates).slice(0, Math.min(count, candidates.length));
}

export function normalizeAnswer(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?¿¡'"\-—–:;()،؟。、「」！？\s]+/g, '')
    .trim();
}

const INDIC_AKSHARA_RE = /[\u0900-\u0d7f](?:[\u093c\u09bc\u0a3c\u0abc\u0b3c\u0c3c\u0cbc\u0d3b\u0d3c])?(?:[\u094d\u09cd\u0a4d\u0acd\u0b4d\u0bcd\u0c4d\u0ccd\u0d4d][\u200c\u200d]?[\u0915-\u0939\u0958-\u095f\u0995-\u09b9\u0a15-\u0a39\u0a95-\u0ab9\u0b15-\u0b39\u0b95-\u0bb9\u0c15-\u0c39\u0c95-\u0cb9\u0d15-\u0d3a](?:[\u093c\u09bc\u0a3c\u0abc\u0b3c\u0c3c\u0cbc\u0d3b\u0d3c])?)*(?:[\u093e-\u094c\u094e\u094f\u0955-\u0957\u0962\u0963\u09be-\u09cc\u09d7\u0a3e-\u0a4c\u0abe-\u0acc\u0b3e-\u0b4c\u0b55-\u0b57\u0bbe-\u0bcc\u0bd7\u0c3e-\u0c4c\u0c55\u0c56\u0cbe-\u0ccc\u0cd5\u0cd6\u0d3e-\u0d4c\u0d57\u0d62\u0d63])*(?:[\u0900-\u0903\u0981-\u0983\u0a01-\u0a03\u0a81-\u0a83\u0b01-\u0b03\u0b82\u0b83\u0c00-\u0c04\u0c81-\u0c83\u0d00-\u0d03])*(?:[\u094d\u09cd\u0a4d\u0acd\u0b4d\u0bcd\u0c4d\u0ccd\u0d4d][\u200c\u200d]?)?/g;
const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;
const INDIC_RE = /[\u0900-\u0d7f]/;

export function tokenizeSentence(text) {
  const clean = String(text || '')
    .replace(/[.,!?¿¡'"—–:;()،؟。、「」！？]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];
  // For sentences / multi-word phrases, always keep each word as a whole block.
  const spaceParts = clean.split(' ').filter(Boolean);
  if (spaceParts.length >= 2) return spaceParts;
  // For single Indic words, split into orthographic akshara syllables so conjuncts / double letters stay together
  // (e.g. വെള്ളം -> ['വെ', 'ള്ളം'], നന്ദി -> ['ന', 'ന്ദി'], നമസ്കാരം -> ['ന', 'മ', 'സ്കാ', 'രം']).
  if (INDIC_RE.test(clean)) {
    const syllables = clean.match(INDIC_AKSHARA_RE);
    if (syllables && syllables.join('') === clean && syllables.length >= 2) {
      return syllables;
    }
    return spaceParts;
  }
  // For CJK spaceless phrases of length >= 4, chunk into 2-char word-like tiles.
  if (CJK_RE.test(clean)) {
    const chars = Array.from(clean);
    if (chars.length >= 4) {
      const chunks = [];
      for (let i = 0; i < chars.length; i += 2) {
        chunks.push(chars.slice(i, i + 2).join(''));
      }
      return chunks;
    }
  }
  // For alphabetic single words (English, Spanish, Arabic, Korean, Russian, etc.), keep the word intact.
  return spaceParts;
}

export function buildWordGlossary(lessonItems = [], allCourseItems = []) {
  const targetExact = new Map();
  const targetPartial = new Map();
  const sourceExact = new Map();
  const sourcePartial = new Map();

  const registerItems = (items, fromLesson) => {
    for (const it of items || []) {
      if (!it) continue;
      const tNorm = normalizeAnswer(it.term);
      const sNorm = normalizeAnswer(it.translation);
      if (tNorm && !targetExact.has(tNorm)) {
        targetExact.set(tNorm, {
          word: it.term,
          meaning: it.translation,
          transliteration: it.transliteration || '',
          reading: it.reading && it.reading !== it.term ? it.reading : '',
          fromLesson
        });
      }
      if (sNorm && !sourceExact.has(sNorm)) {
        sourceExact.set(sNorm, {
          word: it.translation,
          meaning: it.term,
          transliteration: it.transliteration || '',
          reading: it.reading && it.reading !== it.term ? it.reading : '',
          fromLesson
        });
      }
      const tToks = tokenizeSentence(it.term);
      if (tToks.length >= 2) {
        const translitToks = String(it.transliteration || '').trim().split(/\s+/);
        tToks.forEach((tok, idx) => {
          const tn = normalizeAnswer(tok);
          if (tn && !targetPartial.has(tn)) {
            targetPartial.set(tn, {
              word: tok,
              meaning: it.translation,
              phrase: it.term,
              transliteration: translitToks.length === tToks.length ? translitToks[idx] : (it.transliteration || ''),
              phraseTransliteration: it.transliteration || '',
              fromLesson
            });
          }
        });
      }
      const sToks = tokenizeSentence(it.translation);
      if (sToks.length >= 2) {
        sToks.forEach((tok) => {
          const sn = normalizeAnswer(tok);
          if (sn && !sourcePartial.has(sn)) {
            sourcePartial.set(sn, {
              word: tok,
              meaning: it.term,
              phrase: it.translation,
              transliteration: it.transliteration || '',
              fromLesson
            });
          }
        });
      }
    }
  };

  registerItems(lessonItems, true);
  registerItems(allCourseItems, false);
  return { targetExact, targetPartial, sourceExact, sourcePartial };
}

export function lookupWordMeaning(word, langRole, glossary, activeItem = null) {
  const clean = String(word || '').replace(/^[.,!?¿¡'"—–:;()،؟。、「」！？]+|[.,!?¿¡'"—–:;()،؟。、「」！？]+$/g, '').trim();
  const norm = normalizeAnswer(clean);
  if (!norm) return null;

  const exactMap = langRole === 'source' ? glossary?.sourceExact : glossary?.targetExact;
  const partialMap = langRole === 'source' ? glossary?.sourcePartial : glossary?.targetPartial;

  const exact = exactMap?.get(norm);
  if (exact) return { ...exact, matched: 'exact', word: clean };

  const partial = partialMap?.get(norm);
  if (partial) return { ...partial, matched: 'phrase', word: clean };

  // Prefix/stem match for inflected Dravidian/agglutinative words (e.g., Tamil/Malayalam/Japanese/Korean)
  if (norm.length >= 3 && exactMap) {
    for (const [k, val] of exactMap.entries()) {
      if (k.length >= 3 && (norm.startsWith(k) || k.startsWith(norm))) {
        return { ...val, matched: 'stem', word: clean, phrase: val.word };
      }
    }
  }

  // Fallback to active lesson item context so the user ALWAYS gets helpful guidance
  if (activeItem) {
    const isTarget = langRole !== 'source';
    return {
      word: clean,
      matched: 'context',
      meaning: isTarget ? (activeItem.example?.translation || activeItem.translation) : (activeItem.example?.term || activeItem.term),
      transliteration: activeItem.example?.transliteration || activeItem.transliteration || '',
      focusTerm: activeItem.term || '',
      focusMeaning: activeItem.translation || '',
      focusTransliteration: activeItem.transliteration || '',
      fromLesson: true
    };
  }
  return null;
}

function buildAutoWordBankExercise(item, lessonItems, pool, sourceLangName, ui, glossary) {
  const directTermTokens = tokenizeSentence(item.term);
  const directTransTokens = tokenizeSentence(item.translation);
  const exTerm = item.example?.term || '';
  const exTrans = item.example?.translation || '';
  const exTermTokens = tokenizeSentence(exTerm);
  const exTransTokens = tokenizeSentence(exTrans);

  // Prefer building directly from the TAUGHT multi-word phrase (so beginners only assemble words they just studied!);
  // only fall back to the example sentence when the taught term is a single word.
  const useTaughtTerm = directTermTokens.length >= 2 && directTermTokens.length <= 9;
  const useExTarget = !useTaughtTerm && exTermTokens.length >= 2 && exTermTokens.length <= 9;
  const useTaughtTrans = !useTaughtTerm && !useExTarget && directTransTokens.length >= 2 && directTransTokens.length <= 9;
  const useExTrans = !useTaughtTerm && !useExTarget && !useTaughtTrans && exTransTokens.length >= 2 && exTransTokens.length <= 9;

  const useTargetTokens = useTaughtTerm || useExTarget;
  const isExampleSentence = useExTarget || useExTrans;
  const answerTokens = useTaughtTerm
    ? directTermTokens
    : useExTarget
      ? exTermTokens
      : useTaughtTrans
        ? directTransTokens
        : useExTrans
          ? exTransTokens
          : [];
  if (answerTokens.length < 2) return null;

  const promptMain = useTaughtTerm
    ? item.translation
    : useExTarget
      ? (exTrans || item.translation)
      : useTaughtTrans
        ? item.term
        : (exTerm || item.term);
  const promptSub = !useTargetTokens && item.reading && item.reading !== item.term ? item.reading : '';
  const promptHint = !useTargetTokens
    ? (isExampleSentence ? (item.example?.transliteration || item.transliteration || '') : (item.transliteration || ''))
    : '';
  const speakTextValue = isExampleSentence ? (exTerm || item.term) : item.term;
  const expectedDisplay = useTargetTokens
    ? (isExampleSentence ? (exTerm || item.term) : item.term)
    : (isExampleSentence ? (exTrans || item.translation) : item.translation);
  const expectedTranslit = isExampleSentence
    ? (item.example?.transliteration || item.transliteration || '')
    : (item.transliteration || '');

  // Gather 2-3 clean distractor tokens: prioritize OTHER ITEMS FROM THIS SAME LESSON first!
  const usedNorm = new Set(answerTokens.map((t) => normalizeAnswer(t)));
  const distractorPool = [];
  const collectDistractors = (candidates, preferDirectTerm) => {
    for (const other of shuffle(candidates)) {
      if (other.id === item.id) continue;
      const rawText = useTargetTokens
        ? (preferDirectTerm ? (other.term || '') : (other.example?.term || other.term || ''))
        : (preferDirectTerm ? (other.translation || '') : (other.example?.translation || other.translation || ''));
      for (const tok of tokenizeSentence(rawText)) {
        const n = normalizeAnswer(tok);
        if (n && !usedNorm.has(n)) {
          usedNorm.add(n);
          distractorPool.push(tok);
          if (distractorPool.length >= 3) return;
        }
      }
      if (distractorPool.length >= 3) return;
    }
  };
  collectDistractors(lessonItems || [], true);
  if (distractorPool.length < 2) {
    collectDistractors(lessonItems || [], false);
  }
  if (distractorPool.length < 2) {
    collectDistractors(pool || [], true);
  }

  const tileLangRole = useTargetTokens ? 'target' : 'source';
  const bankTiles = shuffle([...answerTokens, ...distractorPool]).map((word, idx) => {
    const hint = lookupWordMeaning(word, tileLangRole, glossary, item);
    return {
      uid: `wb-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      text: word,
      hint: hint || null
    };
  });

  return {
    type: 'word-bank',
    item,
    isExampleSentence,
    direction: useTargetTokens ? 'to-target' : 'to-source',
    promptLabel: ui.buildSentence || (useTargetTokens ? 'Pick words to build the sentence' : `Build the ${sourceLangName} sentence`),
    promptMain,
    promptSub,
    promptHint,
    speakValue: speakTextValue,
    answerTokens,
    expectedNorm: normalizeAnswer(answerTokens.join(' ')),
    expectedDisplay,
    expectedTranslit,
    bankTiles
  };
}

const BEGINNER_LEVEL_RE = /^(?:a0|a1|a2|n5|n4|stage\s*[12]|hsk\s*[12](?:[-–]\d+)?|topik\s*[12]|beginner|elementary|foundations?|starter)$/i;
const BEGINNER_SECTION_RE = /(?:^|-)t[12](?:$|-)/i;

export function isBeginnerTier(options = {}) {
  if (!options || typeof options !== 'object') return false;
  if (typeof options.isBeginner === 'boolean') return options.isBeginner;
  if (typeof options.tierIndex === 'number' && Number.isFinite(options.tierIndex) && options.tierIndex >= 0) {
    return options.tierIndex <= 1;
  }
  const sectionId = String(options.sectionId || '').trim();
  if (sectionId && BEGINNER_SECTION_RE.test(sectionId)) return true;
  const level = String(options.cefrLevel || options.jlptLevel || options.levelTag || '').trim();
  if (level && BEGINNER_LEVEL_RE.test(level)) return true;
  return false;
}

function buildTypeSuggestions(item, lessonItems = [], pool = [], customAnswer = '') {
  const baseText = String(customAnswer || item?.term || '').trim();
  if (!baseText) return { chips: [], mode: 'replace', joiner: '' };

  const clean = baseText.replace(/[.,!?¿¡'"—–:;()،؟。、「」！？]/g, ' ').replace(/\s+/g, ' ').trim();
  const hasSpaces = clean.includes(' ');
  const tokens = tokenizeSentence(baseText);

  if (tokens.length >= 2 && tokens.length <= 10) {
    const joiner = hasSpaces ? ' ' : '';
    const usedNorm = new Set(tokens.map((t) => normalizeAnswer(t)));
    const distractors = [];
    const collect = (candidates) => {
      for (const other of shuffle(candidates || [])) {
        if (!other || other.id === item?.id) continue;
        for (const tok of tokenizeSentence(other.term || '')) {
          const n = normalizeAnswer(tok);
          if (n && !usedNorm.has(n)) {
            usedNorm.add(n);
            distractors.push(tok);
            if (distractors.length >= 3) return;
          }
        }
        if (distractors.length >= 3) return;
      }
    };
    collect(lessonItems);
    if (distractors.length < 3) collect(pool);
    return {
      chips: shuffle([...tokens, ...distractors]),
      mode: 'append',
      joiner
    };
  }

  // Single-word term: offer shuffled word choices (target + up to 3 distractors)
  const usedNorm = new Set([normalizeAnswer(baseText)]);
  const distractors = [];
  const collectWords = (candidates) => {
    for (const other of shuffle(candidates || [])) {
      if (!other || other.id === item?.id) continue;
      const candidate = String(other.term || '').trim();
      const n = normalizeAnswer(candidate);
      if (n && !usedNorm.has(n)) {
        usedNorm.add(n);
        distractors.push(candidate);
        if (distractors.length >= 3) return;
      }
    }
  };
  collectWords(lessonItems);
  if (distractors.length < 3) collectWords(pool);
  return {
    chips: shuffle([baseText, ...distractors]),
    mode: 'replace',
    joiner: ''
  };
}

function supportsLatinRomanization(item, customAnswer = '') {
  const target = String(customAnswer || item?.term || '').trim();
  const romaji = String(item?.transliteration || '').trim();
  return Boolean(romaji && normalizeAnswer(romaji) !== normalizeAnswer(target));
}

function buildCustomActivityExercise(act, lesson, pool, sourceLangName, ui) {
  const type = String(act?.type || 'mc-to-source');
  const linkedItem =
    (act.itemId && (lesson.items || []).find((i) => i.id === act.itemId)) ||
    {
      id: act.id || `act-${Math.random().toString(36).slice(2, 7)}`,
      term: act.term || act.glyph || act.prompt || '',
      reading: act.reading || '',
      transliteration: act.transliteration || '',
      translation: act.translation || act.meaning || act.answer || ''
    };

  if (type === 'tip') {
    return {
      type: 'tip',
      item: linkedItem,
      promptLabel: act.label || 'Grammar & Study Tip',
      promptMain: act.title || act.prompt || 'Study Note',
      tipBody: act.body || act.note || '',
      tipExample: act.example || ''
    };
  }

  if (type === 'writing') {
    const glyph = act.glyph || linkedItem.term || '';
    const meaning = act.meaning || linkedItem.translation || '';
    return {
      type: 'writing',
      item: { ...linkedItem, term: glyph, translation: meaning },
      promptLabel: act.label || 'Guided Writing Practice',
      promptMain: glyph,
      promptSub: meaning,
      promptHint: act.transliteration || linkedItem.transliteration || '',
      glyph,
      guideMode: act.guideMode || 'arrows', // 'arrows' | 'full' | 'faint' | 'off'
      ruled: glyph.length > 2
    };
  }

  if (type === 'word-bank') {
    const tokens = Array.isArray(act.tokens) && act.tokens.length
      ? act.tokens.map((t) => String(t).trim()).filter(Boolean)
      : tokenizeSentence(act.answer || linkedItem.term || '');
    const distractors = Array.isArray(act.distractors)
      ? act.distractors.map((t) => String(t).trim()).filter(Boolean)
      : [];
    const bankTiles = shuffle([...tokens, ...distractors]).map((word, idx) => ({
      uid: `cwb-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      text: word
    }));
    return {
      type: 'word-bank',
      item: { ...linkedItem, term: act.answer || tokens.join(' '), translation: act.prompt || linkedItem.translation },
      direction: act.direction || 'to-target',
      promptLabel: act.label || ui.buildSentence || 'Pick words to complete the sentence',
      promptMain: act.prompt || linkedItem.translation || '',
      promptSub: act.sub || '',
      promptHint: act.hint || '',
      speakValue: act.speakValue || tokens.join(' '),
      answerTokens: tokens,
      expectedNorm: normalizeAnswer(tokens.join(' ')),
      expectedDisplay: act.answer || tokens.join(' '),
      bankTiles
    };
  }

  if (type === 'type-recall') {
    const answerText = act.answer || linkedItem.term || '';
    const accepted = (Array.isArray(act.acceptedAnswers) && act.acceptedAnswers.length
      ? act.acceptedAnswers
      : [act.answer, linkedItem.term, linkedItem.reading, linkedItem.transliteration])
      .filter(Boolean)
      .map((v) => normalizeAnswer(v));
    return {
      type: 'type-recall',
      item: linkedItem,
      promptLabel: act.label || ui.typeExpression || 'Type the expression for',
      promptMain: act.prompt || linkedItem.translation || '',
      promptSub: act.sub || '',
      promptHint: act.hint || linkedItem.transliteration || linkedItem.term,
      acceptedAnswers: accepted,
      supportsRomanization: supportsLatinRomanization(linkedItem, answerText),
      suggestions: buildTypeSuggestions(linkedItem, lesson.items || [], pool, answerText)
    };
  }

  if (type === 'audio-pick') {
    const customOpts = Array.isArray(act.options) && act.options.length >= 2
      ? shuffle(act.options.map((label, i) => ({ id: `opt-${i}`, label: String(label), isCorrect: normalizeAnswer(label) === normalizeAnswer(act.answer || linkedItem.translation) })))
      : null;
    if (customOpts) {
      const corr = customOpts.find((o) => o.isCorrect) || customOpts[0];
      return {
        type: 'audio-pick',
        item: linkedItem,
        promptLabel: act.label || 'Listen and choose the meaning',
        promptMain: act.speakValue || linkedItem.term,
        correctId: corr.id,
        options: customOpts
      };
    }
    const distractors = pickDistractors(linkedItem, pool, 3);
    const options = shuffle([linkedItem, ...distractors]).map((opt) => ({
      id: opt.id,
      label: opt.translation
    }));
    return {
      type: 'audio-pick',
      item: linkedItem,
      promptLabel: act.label || 'Listen and choose the meaning',
      promptMain: act.speakValue || linkedItem.term,
      correctId: linkedItem.id,
      options
    };
  }

  // Default: mc-to-source or mc-to-target
  const isToTarget = type === 'mc-to-target';
  if (Array.isArray(act.options) && act.options.length >= 2) {
    const opts = shuffle(act.options.map((label, i) => ({
      id: `copt-${i}`,
      label: String(label),
      isCorrect: normalizeAnswer(label) === normalizeAnswer(act.answer || (isToTarget ? linkedItem.term : linkedItem.translation))
    })));
    const corr = opts.find((o) => o.isCorrect) || opts[0];
    return {
      type: isToTarget ? 'mc-to-target' : 'mc-to-source',
      item: linkedItem,
      promptLabel: act.label || (isToTarget ? 'Select the matching expression' : `Choose the ${sourceLangName} meaning`),
      promptMain: act.prompt || (isToTarget ? linkedItem.translation : linkedItem.term),
      promptSub: act.sub || '',
      promptHint: act.hint || '',
      correctId: corr.id,
      options: opts
    };
  }

  const distractors = pickDistractors(linkedItem, pool, 3);
  const options = shuffle([linkedItem, ...distractors]).map((opt) => ({
    id: opt.id,
    label: isToTarget ? opt.term : opt.translation,
    sub: isToTarget ? (opt.transliteration || '') : ''
  }));
  return {
    type: isToTarget ? 'mc-to-target' : 'mc-to-source',
    item: linkedItem,
    promptLabel: act.label || (isToTarget ? (ui.selectMatching || 'Select the matching expression') : (ui.chooseMeaning || 'Choose the {lang} meaning').replace('{lang}', sourceLangName)),
    promptMain: isToTarget ? linkedItem.translation : linkedItem.term,
    promptSub: !isToTarget && linkedItem.reading && linkedItem.reading !== linkedItem.term ? linkedItem.reading : '',
    promptHint: !isToTarget ? (linkedItem.transliteration || '') : '',
    correctId: linkedItem.id,
    options
  };
}

export function generateLessonExercises(lesson, allCourseItems, sourceLangName = 'English', ui = {}, options = {}) {
  const pool = allCourseItems.length >= 4 ? allCourseItems : (lesson.items || []);

  // 1. Custom Designer Activities Mode: honor author's exact activity order, types, and repetition counts!
  if (Array.isArray(lesson.activities) && lesson.activities.length > 0) {
    const customExercises = [];
    lesson.activities.forEach((act) => {
      const reps = Math.max(1, Math.min(10, Number(act.repeatCount) || 1));
      for (let r = 0; r < reps; r++) {
        const built = buildCustomActivityExercise(act, lesson, pool, sourceLangName, ui);
        if (built) {
          built.repIndex = r + 1;
          built.repTotal = reps;
          customExercises.push(built);
        }
      }
    });
    if (customExercises.length > 0) return customExercises;
  }

  // 2. Auto-generated balanced drills for standard lessons (now including Pick Words to Complete Sentence!)
  const exercises = [];
  const chooseLabel = (ui.chooseMeaning || 'Choose the {lang} meaning').replace('{lang}', sourceLangName);
  const selectLabel = ui.selectMatching || 'Select the matching expression';
  const typeLabel = ui.typeExpression || 'Type the expression for';

  // Target -> Source multiple choice
  (lesson.items || []).forEach((item) => {
    const distractors = pickDistractors(item, pool, 3);
    const options = shuffle([item, ...distractors]).map((opt) => ({
      id: opt.id,
      label: opt.translation
    }));

    exercises.push({
      type: 'mc-to-source',
      item,
      promptLabel: chooseLabel,
      promptMain: item.term,
      promptSub: item.reading && item.reading !== item.term ? item.reading : '',
      promptHint: item.transliteration || '',
      correctId: item.id,
      options
    });
  });

  // Pick Words to Complete Sentence (up to 2 per lesson: prioritize taught multi-word phrases, lesson-scoped distractors!)
  const lessonItems = lesson.items || [];
  const glossary = buildWordGlossary(lessonItems, pool);
  const orderedForWb = [
    ...shuffle(lessonItems.filter((it) => tokenizeSentence(it.term).length >= 2)),
    ...shuffle(lessonItems.filter((it) => tokenizeSentence(it.term).length < 2))
  ];
  let wbCount = 0;
  for (const item of orderedForWb) {
    if (wbCount >= 2) break;
    const wb = buildAutoWordBankExercise(item, lessonItems, pool, sourceLangName, ui, glossary);
    if (wb) {
      exercises.push(wb);
      wbCount += 1;
    }
  }

  // Source -> Target multiple choice for half of the items
  const mcToTargetCount = Math.ceil(lessonItems.length / 2);
  const mcToTargetItems = lessonItems.slice(0, mcToTargetCount);
  mcToTargetItems.forEach((item) => {
    const distractors = pickDistractors(item, pool, 3);
    const options = shuffle([item, ...distractors]).map((opt) => ({
      id: opt.id,
      label: opt.term,
      sub: opt.transliteration || ''
    }));

    exercises.push({
      type: 'mc-to-target',
      item,
      promptLabel: selectLabel,
      promptMain: item.translation,
      promptSub: '',
      promptHint: '',
      correctId: item.id,
      options
    });
  });

  // Final recall slots (up to 2):
  // - Beginners (Tiers 1 & 2 / A0-A2 / N5-N4 / Stage 1-2): replace free-text typing with
  //   audio-pick and extra recognition drills so unfamiliar scripts never block learners.
  // - Higher tiers (Tiers 3-5): keep type-recall with clickable suggestion chips & romanization note.
  const beginner = isBeginnerTier(options);
  const finalSlotCount = Math.min(2, lessonItems.length);
  if (beginner && finalSlotCount > 0) {
    const usedAudioIds = new Set();
    const audioCandidate = shuffle(lessonItems)[0];
    if (audioCandidate) {
      usedAudioIds.add(audioCandidate.id);
      const distractors = pickDistractors(audioCandidate, pool, 3);
      const options = shuffle([audioCandidate, ...distractors]).map((opt) => ({
        id: opt.id,
        label: opt.translation
      }));
      exercises.push({
        type: 'audio-pick',
        item: audioCandidate,
        promptLabel: ui.listenChoose || 'Listen and choose the meaning',
        promptMain: audioCandidate.term,
        promptSub: '',
        promptHint: '',
        correctId: audioCandidate.id,
        options
      });
    }

    if (finalSlotCount >= 2) {
      const coveredTargetIds = new Set(mcToTargetItems.map((it) => it.id));
      const uncoveredTarget = lessonItems.find((it) => !coveredTargetIds.has(it.id));
      if (uncoveredTarget) {
        const distractors = pickDistractors(uncoveredTarget, pool, 3);
        const options = shuffle([uncoveredTarget, ...distractors]).map((opt) => ({
          id: opt.id,
          label: opt.term,
          sub: opt.transliteration || ''
        }));
        exercises.push({
          type: 'mc-to-target',
          item: uncoveredTarget,
          promptLabel: selectLabel,
          promptMain: uncoveredTarget.translation,
          promptSub: '',
          promptHint: '',
          correctId: uncoveredTarget.id,
          options
        });
      } else {
        const secondAudio = shuffle(lessonItems.filter((it) => !usedAudioIds.has(it.id)))[0] || lessonItems[0];
        const distractors = pickDistractors(secondAudio, pool, 3);
        const options = shuffle([secondAudio, ...distractors]).map((opt) => ({
          id: opt.id,
          label: opt.translation
        }));
        exercises.push({
          type: 'audio-pick',
          item: secondAudio,
          promptLabel: ui.listenChoose || 'Listen and choose the meaning',
          promptMain: secondAudio.term,
          promptSub: '',
          promptHint: '',
          correctId: secondAudio.id,
          options
        });
      }
    }
  } else {
    const typingSample = shuffle(lessonItems).slice(0, finalSlotCount);
    typingSample.forEach((item) => {
      exercises.push({
        type: 'type-recall',
        item,
        promptLabel: typeLabel,
        promptMain: item.translation,
        promptSub: '',
        promptHint: item.transliteration || item.term,
        acceptedAnswers: [item.term, item.reading, item.transliteration]
          .filter(Boolean)
          .map((v) => normalizeAnswer(v)),
        supportsRomanization: supportsLatinRomanization(item),
        suggestions: buildTypeSuggestions(item, lessonItems, pool)
      });
    });
  }

  return exercises;
}
