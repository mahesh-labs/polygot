/**
 * Polygot Profile Dashboard — Milestone Achievements & XP Calendar Helpers.
 */

export function getLocalIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildXpCalendarData(xpHistory = {}, goalXp = 50, weeks = 12) {
  const hist = xpHistory && typeof xpHistory === 'object' ? xpHistory : {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Align grid so the final column ends on Saturday of this week (GitHub-style 7 rows: Sun..Sat)
  const totalDays = weeks * 7;
  const endDow = today.getDay(); // 0=Sun..6=Sat
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - (totalDays - 1) - (6 - endDow) + (6 - endDow));
  // Simpler & exact: start on Sunday (weeks-1) weeks before this week's Sunday
  const sundayThisWeek = new Date(today);
  sundayThisWeek.setDate(today.getDate() - endDow);
  const gridStart = new Date(sundayThisWeek);
  gridStart.setDate(sundayThisWeek.getDate() - (weeks - 1) * 7);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const columns = [];
  let activeDays = 0;
  let last7Xp = 0;
  let maxDayXp = 0;
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);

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

      let level = 0;
      if (xp > 0) {
        if (xp >= goalXp * 1.5) level = 4;
        else if (xp >= goalXp) level = 3;
        else if (xp >= Math.max(15, Math.round(goalXp * 0.4))) level = 2;
        else level = 1;
      }

      if (d === 0 && (w === 0 || cur.getDate() <= 7)) {
        monthLabel = monthNames[cur.getMonth()];
      }

      days.push({
        iso,
        xp,
        level,
        isToday: iso === getLocalIsoDate(today),
        isFuture,
        label: `${monthNames[cur.getMonth()]} ${cur.getDate()}`
      });
    }
    columns.push({ monthLabel, days });
  }

  return {
    columns,
    activeDays,
    last7Xp,
    maxDayXp,
    todayXp: Math.max(0, Number(hist[getLocalIsoDate(today)]) || 0)
  };
}

export function computeAchievements({
  xp = 0,
  streak = 0,
  bestStreak = 0,
  completedLessons = 0,
  masteredChars = 0,
  srsCount = 0,
  enrolledCount = 0,
  activeDays = 0
}) {
  const peakStreak = Math.max(streak, bestStreak);
  const defs = [
    { id: 'first-lesson', icon: '🎯', title: 'First Steps', desc: 'Complete your first lesson', cur: completedLessons, target: 1 },
    { id: 'ten-lessons', icon: '📚', title: 'Dedicated Learner', desc: 'Complete 10 lessons', cur: completedLessons, target: 10 },
    { id: 'twentyfive-lessons', icon: '🏆', title: 'Course Champion', desc: 'Complete 25 lessons', cur: completedLessons, target: 25 },
    { id: 'streak-3', icon: '🔥', title: 'Spark of Habit', desc: 'Reach a 3-day streak', cur: peakStreak, target: 3 },
    { id: 'streak-7', icon: '⚡', title: 'Week Warrior', desc: 'Reach a 7-day streak', cur: peakStreak, target: 7 },
    { id: 'streak-30', icon: '👑', title: 'Unstoppable', desc: 'Reach a 30-day streak', cur: peakStreak, target: 30 },
    { id: 'xp-100', icon: '✨', title: 'XP Collector', desc: 'Earn 100 total XP', cur: xp, target: 100 },
    { id: 'xp-1000', icon: '💎', title: 'XP Master', desc: 'Earn 1,000 total XP', cur: xp, target: 1000 },
    { id: 'chars-10', icon: '✍️', title: 'Script Apprentice', desc: 'Master 10 characters in Writing', cur: masteredChars, target: 10 },
    { id: 'chars-50', icon: '🖋️', title: 'Calligraphy Master', desc: 'Master 50 characters in Writing', cur: masteredChars, target: 50 },
    { id: 'cards-25', icon: '🃏', title: 'Memory Vault', desc: 'Build 25 spaced-repetition cards', cur: srsCount, target: 25 },
    { id: 'polyglot-3', icon: '🌍', title: 'True Polyglot', desc: 'Study 3 or more language courses', cur: enrolledCount, target: 3 }
  ];

  const list = defs.map((a) => {
    const pct = Math.min(100, Math.round((Math.min(a.cur, a.target) / a.target) * 100));
    return { ...a, unlocked: a.cur >= a.target, pct };
  });

  // Sort unlocked achievements first so earned trophies shine right at the top
  list.sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.pct - a.pct);
  return {
    list,
    unlockedCount: list.filter((a) => a.unlocked).length,
    totalCount: list.length
  };
}
