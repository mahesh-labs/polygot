/**
 * Polygot Profile Dashboard — Stepped Milestone Achievements & XP Calendar Helpers.
 */

import { renderAchievementLogo, getTierName } from './achievementIcons.js';

export function getLocalIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatStudyDuration(totalSeconds = 0) {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function computeXpLevel(xp, goalXp) {
  if (xp <= 0) return 0;
  if (xp >= goalXp * 1.5) return 4;
  if (xp >= goalXp) return 3;
  if (xp >= Math.max(15, Math.round(goalXp * 0.4))) return 2;
  return 1;
}

export function buildXpCalendarData(xpHistory = {}, goalXp = 50, weeks = 20) {
  const hist = xpHistory && typeof xpHistory === 'object' ? xpHistory : {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayIso = getLocalIsoDate(today);

  const endDow = today.getDay(); // 0=Sun..6=Sat
  const sundayThisWeek = new Date(today);
  sundayThisWeek.setDate(today.getDate() - endDow);
  const gridStart = new Date(sundayThisWeek);
  gridStart.setDate(sundayThisWeek.getDate() - (weeks - 1) * 7);

  const columns = [];
  let activeDays = 0;
  let last7Xp = 0;
  let maxDayXp = 0;
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);

  let prevMonthIdx = -1;
  for (let w = 0; w < weeks; w++) {
    const days = [];
    let monthLabel = '';
    for (let d = 0; d < 7; d++) {
      const cur = new Date(gridStart);
      cur.setDate(gridStart.getDate() + w * 7 + d);
      const iso = getLocalIsoDate(cur);
      const isFuture = cur > today;
      const xp = isFuture ? 0 : Math.max(0, Number(hist[iso]) || 0);
      if (xp > 0) activeDays += 1;
      if (xp > maxDayXp) maxDayXp = xp;
      if (!isFuture && cur >= sevenDaysAgo) last7Xp += xp;

      const level = computeXpLevel(xp, goalXp);
      if (d === 0 && cur.getMonth() !== prevMonthIdx) {
        monthLabel = SHORT_MONTHS[cur.getMonth()];
        prevMonthIdx = cur.getMonth();
      }

      days.push({
        iso,
        xp,
        level,
        isToday: iso === todayIso,
        isFuture,
        goalMet: xp >= goalXp,
        label: `${SHORT_DAYS[cur.getDay()]}, ${SHORT_MONTHS[cur.getMonth()]} ${cur.getDate()}, ${cur.getFullYear()}`
      });
    }
    columns.push({ monthLabel, days });
  }

  // Trailing 7 days for Weekly Rhythm mini-chart
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const cur = new Date(today);
    cur.setDate(today.getDate() - i);
    const iso = getLocalIsoDate(cur);
    const xp = Math.max(0, Number(hist[iso]) || 0);
    last7Days.push({
      iso,
      shortDow: SHORT_DAYS[cur.getDay()].slice(0, 1),
      dowLabel: SHORT_DAYS[cur.getDay()],
      xp,
      pct: Math.min(100, Math.round((xp / Math.max(1, goalXp)) * 100)),
      level: computeXpLevel(xp, goalXp),
      isToday: iso === todayIso,
      goalMet: xp >= goalXp
    });
  }

  // All-time max day & active days across entire history
  let allTimeMaxDayXp = maxDayXp;
  for (const val of Object.values(hist)) {
    const n = Math.max(0, Number(val) || 0);
    if (n > allTimeMaxDayXp) allTimeMaxDayXp = n;
  }

  return {
    columns,
    activeDays,
    last7Xp,
    last7Days,
    maxDayXp: allTimeMaxDayXp,
    todayIso,
    todayXp: Math.max(0, Number(hist[todayIso]) || 0)
  };
}

export function buildMonthCalendarData(xpHistory = {}, goalXp = 50, year = null, monthIndex = null) {
  const hist = xpHistory && typeof xpHistory === 'object' ? xpHistory : {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayIso = getLocalIsoDate(today);

  const targetYear = Number.isInteger(year) ? year : today.getFullYear();
  const targetMonth = Number.isInteger(monthIndex) ? monthIndex : today.getMonth();
  const firstOfMonth = new Date(targetYear, targetMonth, 1);
  const lastOfMonth = new Date(targetYear, targetMonth + 1, 0);

  // Monday-first grid: Mon=0 .. Sun=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(firstOfMonth.getDate() - startOffset);

  const totalDaysInMonth = lastOfMonth.getDate();
  const totalSlots = Math.ceil((startOffset + totalDaysInMonth) / 7) * 7;

  const days = [];
  let monthXp = 0;
  let monthActiveDays = 0;
  let monthGoalDays = 0;

  for (let i = 0; i < totalSlots; i++) {
    const cur = new Date(gridStart);
    cur.setDate(gridStart.getDate() + i);
    const iso = getLocalIsoDate(cur);
    const inMonth = cur.getMonth() === targetMonth && cur.getFullYear() === targetYear;
    const isFuture = cur > today;
    const xp = isFuture ? 0 : Math.max(0, Number(hist[iso]) || 0);
    const level = computeXpLevel(xp, goalXp);
    const goalMet = xp >= goalXp;

    if (inMonth && !isFuture) {
      monthXp += xp;
      if (xp > 0) monthActiveDays += 1;
      if (goalMet) monthGoalDays += 1;
    }

    days.push({
      iso,
      dayNum: cur.getDate(),
      inMonth,
      xp,
      level,
      goalMet,
      isToday: iso === todayIso,
      isFuture,
      fullLabel: `${SHORT_DAYS[cur.getDay()]}, ${SHORT_MONTHS[cur.getMonth()]} ${cur.getDate()}, ${cur.getFullYear()}`
    });
  }

  const isCurrentMonth = targetYear === today.getFullYear() && targetMonth === today.getMonth();
  const canGoNext = targetYear < today.getFullYear() || (targetYear === today.getFullYear() && targetMonth < today.getMonth());

  return {
    year: targetYear,
    monthIndex: targetMonth,
    monthLabel: `${FULL_MONTHS[targetMonth]} ${targetYear}`,
    shortMonthLabel: SHORT_MONTHS[targetMonth],
    isCurrentMonth,
    canGoNext,
    monthXp,
    monthActiveDays,
    monthGoalDays,
    days
  };
}

export const ACHIEVEMENT_CATEGORIES = [
  {
    id: 'days',
    label: 'Daily Streak',
    subtitle: 'Build an unbroken learning habit from Day 1 to 5 Years',
    steps: [
      { id: 'days-1', tier: 1, target: 1, stepTag: '1D', title: 'Day One', desc: 'Keep a 1-day learning streak' },
      { id: 'days-7', tier: 2, target: 7, stepTag: '7D', title: '1 Week Strong', desc: 'Reach a 7-day streak' },
      { id: 'days-30', tier: 3, target: 30, stepTag: '1M', title: '1 Month Habit', desc: 'Reach a 30-day streak' },
      { id: 'days-100', tier: 4, target: 100, stepTag: '100D', title: 'Century Flame', desc: 'Reach a 100-day streak' },
      { id: 'days-365', tier: 5, target: 365, stepTag: '1Y', title: '1 Year Devotee', desc: 'Reach a 365-day streak' },
      { id: 'days-730', tier: 6, target: 730, stepTag: '2Y', title: '2 Year Champion', desc: 'Reach a 2-year streak (730 days)' },
      { id: 'days-1095', tier: 7, target: 1095, stepTag: '3Y', title: '3 Year Guardian', desc: 'Reach a 3-year streak (1,095 days)' },
      { id: 'days-1825', tier: 8, target: 1825, stepTag: '5Y', title: '5 Year Immortal', desc: 'Reach a 5-year streak (1,825 days)' }
    ]
  },
  {
    id: 'xp',
    label: 'XP Milestones',
    subtitle: 'Earn experience points across lessons, writing & reviews',
    steps: [
      { id: 'xp-10', tier: 1, target: 10, stepTag: '10', title: 'First Spark', desc: 'Earn 10 total XP' },
      { id: 'xp-50', tier: 2, target: 50, stepTag: '50', title: 'Rising Pulse', desc: 'Earn 50 total XP' },
      { id: 'xp-100', tier: 3, target: 100, stepTag: '100', title: 'XP Century', desc: 'Earn 100 total XP' },
      { id: 'xp-500', tier: 4, target: 500, stepTag: '500', title: 'Power Surge', desc: 'Earn 500 total XP' },
      { id: 'xp-1000', tier: 5, target: 1000, stepTag: '1K', title: '1K Scholar', desc: 'Earn 1,000 total XP' },
      { id: 'xp-5000', tier: 6, target: 5000, stepTag: '5K', title: '5K Dynamo', desc: 'Earn 5,000 total XP' },
      { id: 'xp-10000', tier: 7, target: 10000, stepTag: '10K', title: '10K Legend', desc: 'Earn 10,000 total XP' },
      { id: 'xp-50000', tier: 8, target: 50000, stepTag: '50K', title: '50K Titan', desc: 'Earn 50,000 total XP' }
    ]
  },
  {
    id: 'time',
    label: 'Time Spent',
    subtitle: 'Active study time invested across your courses',
    steps: [
      { id: 'time-10m', tier: 1, target: 10, stepTag: '10m', title: 'Quick Session', desc: 'Spend 10 minutes learning' },
      { id: 'time-30m', tier: 2, target: 30, stepTag: '30m', title: 'Half Hour Focus', desc: 'Spend 30 minutes learning' },
      { id: 'time-1h', tier: 3, target: 60, stepTag: '1h', title: 'First Hour', desc: 'Spend 1 hour learning' },
      { id: 'time-5h', tier: 4, target: 300, stepTag: '5h', title: 'Focused Mind', desc: 'Spend 5 hours learning' },
      { id: 'time-10h', tier: 5, target: 600, stepTag: '10h', title: '10-Hour Scholar', desc: 'Spend 10 hours learning' },
      { id: 'time-25h', tier: 6, target: 1500, stepTag: '25h', title: 'Deep Immersion', desc: 'Spend 25 hours learning' },
      { id: 'time-50h', tier: 7, target: 3000, stepTag: '50h', title: '50-Hour Devotee', desc: 'Spend 50 hours learning' },
      { id: 'time-100h', tier: 8, target: 6000, stepTag: '100h', title: '100-Hour Master', desc: 'Spend 100 hours learning' }
    ]
  },
  {
    id: 'lessons',
    label: 'Lessons',
    subtitle: 'Complete guided lessons along your course paths',
    steps: [
      { id: 'les-1', tier: 1, target: 1, stepTag: '1', title: 'First Step', desc: 'Complete your first lesson' },
      { id: 'les-5', tier: 2, target: 5, stepTag: '5', title: 'Getting Started', desc: 'Complete 5 lessons' },
      { id: 'les-15', tier: 3, target: 15, stepTag: '15', title: 'Unit Explorer', desc: 'Complete 15 lessons' },
      { id: 'les-30', tier: 4, target: 30, stepTag: '30', title: 'Course Voyager', desc: 'Complete 30 lessons' },
      { id: 'les-50', tier: 5, target: 50, stepTag: '50', title: 'Half-Century', desc: 'Complete 50 lessons' },
      { id: 'les-100', tier: 7, target: 100, stepTag: '100', title: 'Lesson Centurion', desc: 'Complete 100 lessons' },
      { id: 'les-250', tier: 8, target: 250, stepTag: '250', title: 'Grand Scholar', desc: 'Complete 250 lessons' }
    ]
  },
  {
    id: 'chars',
    label: 'Script Writing',
    subtitle: 'Master characters in guided & blank canvas writing',
    steps: [
      { id: 'chr-1', tier: 1, target: 1, stepTag: '1', title: 'First Stroke', desc: 'Master your first character' },
      { id: 'chr-10', tier: 2, target: 10, stepTag: '10', title: 'Script Apprentice', desc: 'Master 10 characters' },
      { id: 'chr-25', tier: 3, target: 25, stepTag: '25', title: 'Stroke Scribe', desc: 'Master 25 characters' },
      { id: 'chr-50', tier: 5, target: 50, stepTag: '50', title: 'Calligrapher', desc: 'Master 50 characters' },
      { id: 'chr-100', tier: 7, target: 100, stepTag: '100', title: 'Script Master', desc: 'Master 100 characters' },
      { id: 'chr-250', tier: 8, target: 250, stepTag: '250', title: 'Grand Calligrapher', desc: 'Master 250 characters' }
    ]
  },
  {
    id: 'cards',
    label: 'Flashcards',
    subtitle: 'Grow your spaced-repetition memory deck',
    steps: [
      { id: 'crd-10', tier: 1, target: 10, stepTag: '10', title: 'Memory Seed', desc: 'Build 10 flashcards' },
      { id: 'crd-25', tier: 2, target: 25, stepTag: '25', title: 'Memory Vault', desc: 'Build 25 flashcards' },
      { id: 'crd-50', tier: 3, target: 50, stepTag: '50', title: 'Recall Keeper', desc: 'Build 50 flashcards' },
      { id: 'crd-100', tier: 5, target: 100, stepTag: '100', title: 'Word Bank', desc: 'Build 100 flashcards' },
      { id: 'crd-250', tier: 7, target: 250, stepTag: '250', title: 'Lexicon Builder', desc: 'Build 250 flashcards' },
      { id: 'crd-500', tier: 8, target: 500, stepTag: '500', title: 'Living Dictionary', desc: 'Build 500 flashcards' }
    ]
  },
  {
    id: 'languages',
    label: 'Polyglot',
    subtitle: 'Explore multiple language courses across the globe',
    steps: [
      { id: 'lng-1', tier: 1, target: 1, stepTag: '1', title: 'World Traveler', desc: 'Enroll in your first course' },
      { id: 'lng-2', tier: 2, target: 2, stepTag: '2', title: 'Bilingual', desc: 'Study 2 language courses' },
      { id: 'lng-3', tier: 3, target: 3, stepTag: '3', title: 'Trilingual', desc: 'Study 3 language courses' },
      { id: 'lng-5', tier: 5, target: 5, stepTag: '5', title: 'True Polyglot', desc: 'Study 5 language courses' },
      { id: 'lng-10', tier: 8, target: 10, stepTag: '10', title: 'World Citizen', desc: 'Study 10 language courses' }
    ]
  },
  {
    id: 'community',
    label: 'Community',
    subtitle: 'Connect with fellow learners and help improve Polygot',
    steps: [
      {
        id: 'comm-discord',
        tier: 5,
        target: 1,
        stepTag: 'DISCORD',
        emblem: 'discord',
        paletteKey: 'discord',
        tierLabel: 'Discord',
        metricKey: 'joinedDiscord',
        actionType: 'discord',
        title: 'Discord Member',
        desc: 'Join the official Polygot Discord community'
      },
      {
        id: 'comm-feedback',
        tier: 4,
        target: 1,
        stepTag: 'HELPER',
        emblem: 'feedback',
        tierLabel: 'Helper',
        metricKey: 'reportedFeedback',
        actionType: 'feedback',
        title: 'Bug Hunter',
        desc: 'Submit a bug report or feature idea'
      },
      {
        id: 'comm-widget',
        tier: 4,
        target: 1,
        stepTag: 'WIDGET',
        emblem: 'widget',
        tierLabel: 'Home Pin',
        metricKey: 'widgetAdded',
        actionType: 'widget',
        title: 'Home Screen Buddy',
        desc: 'Enable the Polygot Home Screen widget'
      }
    ]
  }
];

function formatProgressPair(metricKey, cur, target) {
  const clamped = Math.min(cur, target);
  if (metricKey === 'days') return `${formatNumber(clamped)} / ${formatNumber(target)} days`;
  if (metricKey === 'xp') return `${formatNumber(clamped)} / ${formatNumber(target)} XP`;
  if (metricKey === 'time') return `${formatStudyDuration(clamped * 60)} / ${formatStudyDuration(target * 60)}`;
  if (metricKey === 'lessons') return `${formatNumber(clamped)} / ${formatNumber(target)} lessons`;
  if (metricKey === 'chars') return `${formatNumber(clamped)} / ${formatNumber(target)} chars`;
  if (metricKey === 'cards') return `${formatNumber(clamped)} / ${formatNumber(target)} cards`;
  if (metricKey === 'joinedDiscord') return clamped >= 1 ? '✓ Joined' : 'Tap to Join';
  if (metricKey === 'reportedFeedback') return clamped >= 1 ? '✓ Submitted' : '0 / 1 report';
  if (metricKey === 'widgetAdded') return clamped >= 1 ? '✓ Enabled' : 'Tap to Add';
  if (metricKey === 'isPremium') return clamped >= 1 ? '✓ Active' : 'Premium';
  return `${formatNumber(clamped)} / ${formatNumber(target)} courses`;
}

export function computeAchievements({
  xp = 0,
  streak = 0,
  bestStreak = 0,
  studySeconds = 0,
  completedLessons = 0,
  masteredChars = 0,
  srsCount = 0,
  enrolledCount = 0,
  activeDays = 0,
  joinedDiscord = false,
  reportedFeedback = false,
  widgetAdded = false
}) {
  const peakDays = Math.max(Number(streak) || 0, Number(bestStreak) || 0, Number(activeDays) || 0);
  const studyMinutes = Math.floor(Math.max(0, Number(studySeconds) || 0) / 60);

  const metricByCat = {
    days: peakDays,
    xp: Math.max(0, Number(xp) || 0),
    time: studyMinutes,
    lessons: Math.max(0, Number(completedLessons) || 0),
    chars: Math.max(0, Number(masteredChars) || 0),
    cards: Math.max(0, Number(srsCount) || 0),
    languages: Math.max(0, Number(enrolledCount) || 0),
    joinedDiscord: joinedDiscord ? 1 : 0,
    reportedFeedback: reportedFeedback ? 1 : 0,
    widgetAdded: widgetAdded ? 1 : 0,
    community: (joinedDiscord ? 1 : 0) + (reportedFeedback ? 1 : 0) + (widgetAdded ? 1 : 0),
    isPremium: 1
  };

  const metricSummaryByCat = {
    days: `Best: ${formatNumber(peakDays)} day${peakDays === 1 ? '' : 's'}`,
    xp: `Total: ${formatNumber(metricByCat.xp)} XP`,
    time: `Total: ${formatStudyDuration(studySeconds)}`,
    lessons: `Done: ${formatNumber(metricByCat.lessons)}`,
    chars: `Mastered: ${formatNumber(metricByCat.chars)}`,
    cards: `Cards: ${formatNumber(metricByCat.cards)}`,
    languages: `Courses: ${formatNumber(metricByCat.languages)}`,
    community: `${metricByCat.community}/3 unlocked`
  };

  const extraCategories =
    typeof window !== 'undefined' && typeof window.POLYGOT_PREMIUM_ACHIEVEMENT_PROVIDER === 'function'
      ? window.POLYGOT_PREMIUM_ACHIEVEMENT_PROVIDER(metricByCat) || []
      : [];

  const categoryDefs = [...extraCategories, ...ACHIEVEMENT_CATEGORIES];

  const allList = [];
  const categories = categoryDefs.map((cat) => {
    let foundNext = false;
    const items = cat.steps.map((step) => {
      const mKey = step.metricKey || cat.id;
      const curVal = metricByCat[mKey] || 0;
      const unlocked = curVal >= step.target;
      const pct = Math.min(100, Math.round((Math.min(curVal, step.target) / step.target) * 100));
      const isNext = !unlocked && !foundNext;
      if (isNext) foundNext = true;
      const resolvedTierLabel = step.tierLabel || getTierName(step.tier);
      const badge = {
        ...step,
        category: cat.id,
        categoryLabel: cat.label,
        tierName: resolvedTierLabel,
        cur: curVal,
        pct,
        unlocked,
        isNext,
        progressText: unlocked ? `✓ ${resolvedTierLabel} Unlocked` : formatProgressPair(mKey, curVal, step.target),
        logoSvg: renderAchievementLogo({
          id: step.id,
          category: cat.id,
          emblem: step.emblem || cat.id,
          paletteKey: step.paletteKey || cat.paletteKey || '',
          tier: step.tier,
          stepTag: step.stepTag,
          unlocked,
          size: 62
        }),
        logoSvgSm: renderAchievementLogo({
          id: `${step.id}-sm`,
          category: cat.id,
          emblem: step.emblem || cat.id,
          paletteKey: step.paletteKey || cat.paletteKey || '',
          tier: step.tier,
          stepTag: step.stepTag,
          unlocked,
          size: 52
        })
      };
      allList.push(badge);
      return badge;
    });

    const unlockedItems = items.filter((i) => i.unlocked);
    const nextItem = items.find((i) => !i.unlocked) || null;
    return {
      id: cat.id,
      label: cat.label,
      subtitle: cat.subtitle,
      isPremium: Boolean(cat.isPremium),
      metricSummary: cat.metricSummary || metricSummaryByCat[cat.id] || `${unlockedItems.length}/${items.length}`,
      unlockedCount: unlockedItems.length,
      totalCount: items.length,
      highestUnlocked: unlockedItems.length ? unlockedItems[unlockedItems.length - 1] : null,
      nextAchievement: nextItem,
      items
    };
  });

  // Curated Dashboard Highlights: top 2 highest unlocked + top 2 closest next milestones
  const highestUnlockedPerCat = categories
    .map((c) => c.highestUnlocked)
    .filter(Boolean)
    .sort((a, b) => b.tier - a.tier || b.target - a.target);
  const nextMilestones = categories
    .map((c) => c.nextAchievement)
    .filter(Boolean)
    .sort((a, b) => b.pct - a.pct || a.tier - b.tier);

  const highlights = [];
  for (const b of highestUnlockedPerCat.slice(0, 2)) highlights.push(b);
  for (const b of nextMilestones) {
    if (highlights.length >= 4) break;
    if (!highlights.some((h) => h.id === b.id)) highlights.push(b);
  }
  for (const b of highestUnlockedPerCat.slice(2)) {
    if (highlights.length >= 4) break;
    if (!highlights.some((h) => h.id === b.id)) highlights.push(b);
  }

  const unlockedCount = allList.filter((a) => a.unlocked).length;
  const totalCount = allList.length;

  return {
    categories,
    list: allList,
    highlights,
    unlockedCount,
    totalCount,
    overallPct: totalCount ? Math.round((unlockedCount / totalCount) * 100) : 0
  };
}
