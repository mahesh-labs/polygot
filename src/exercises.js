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

export function tokenizeSentence(text) {
  const clean = String(text || '')
    .replace(/[.,!?¿¡'"—–:;()،؟。、「」！？]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];
  const spaceParts = clean.split(' ').filter(Boolean);
  if (spaceParts.length >= 2) return spaceParts;
  // For CJK or spaceless phrases of length >= 4, chunk into 2-char word-like tiles
  const chars = Array.from(clean);
  if (chars.length >= 4) {
    const chunks = [];
    for (let i = 0; i < chars.length; i += 2) {
      chunks.push(chars.slice(i, i + 2).join(''));
    }
    return chunks;
  }
  return spaceParts;
}

function buildAutoWordBankExercise(item, pool, sourceLangName, ui) {
  const exTerm = item.example?.term || '';
  const exTrans = item.example?.translation || '';
  const termTokens = tokenizeSentence(exTerm || item.term);
  const transTokens = tokenizeSentence(exTrans || item.translation);

  // Prefer building the sentence in the target language when it has >= 2 natural tokens;
  // otherwise build the source-language sentence from the target prompt (great for CJK single words).
  const useTargetTokens = termTokens.length >= 2 && termTokens.length <= 9;
  const answerTokens = useTargetTokens ? termTokens : transTokens;
  if (answerTokens.length < 2) return null;

  const promptMain = useTargetTokens ? (exTrans || item.translation) : (exTerm || item.term);
  const promptSub = !useTargetTokens && item.reading && item.reading !== item.term ? item.reading : '';
  const promptHint = !useTargetTokens ? (item.example?.transliteration || item.transliteration || '') : '';
  const speakTextValue = exTerm || item.term;

  // Gather 2-3 clean distractor tokens from other items in the unit/lesson
  const usedNorm = new Set(answerTokens.map((t) => normalizeAnswer(t)));
  const distractorPool = [];
  for (const other of shuffle(pool)) {
    if (other.id === item.id) continue;
    const rawText = useTargetTokens
      ? (other.example?.term || other.term || '')
      : (other.example?.translation || other.translation || '');
    for (const tok of tokenizeSentence(rawText)) {
      const n = normalizeAnswer(tok);
      if (n && !usedNorm.has(n)) {
        usedNorm.add(n);
        distractorPool.push(tok);
        if (distractorPool.length >= 3) break;
      }
    }
    if (distractorPool.length >= 3) break;
  }

  const bankTiles = shuffle([...answerTokens, ...distractorPool]).map((word, idx) => ({
    uid: `wb-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    text: word
  }));

  return {
    type: 'word-bank',
    item,
    direction: useTargetTokens ? 'to-target' : 'to-source',
    promptLabel: ui.buildSentence || (useTargetTokens ? 'Pick words to build the sentence' : `Build the ${sourceLangName} sentence`),
    promptMain,
    promptSub,
    promptHint,
    speakValue: speakTextValue,
    answerTokens,
    expectedNorm: normalizeAnswer(answerTokens.join(' ')),
    expectedDisplay: useTargetTokens ? (exTerm || item.term) : (exTrans || item.translation),
    bankTiles
  };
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
      acceptedAnswers: accepted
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

export function generateLessonExercises(lesson, allCourseItems, sourceLangName = 'English', ui = {}) {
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

  // Pick Words to Complete Sentence (up to 2 per lesson from example sentences or multi-word expressions)
  let wbCount = 0;
  for (const item of shuffle(lesson.items || [])) {
    if (wbCount >= 2) break;
    const wb = buildAutoWordBankExercise(item, pool, sourceLangName, ui);
    if (wb) {
      exercises.push(wb);
      wbCount += 1;
    }
  }

  // Source -> Target multiple choice for half of the items
  (lesson.items || []).slice(0, Math.ceil((lesson.items || []).length / 2)).forEach((item) => {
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

  // Typing / recall check
  const typingSample = shuffle(lesson.items || []).slice(0, Math.min(2, (lesson.items || []).length));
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
        .map((v) => normalizeAnswer(v))
    });
  });

  return exercises;
}
