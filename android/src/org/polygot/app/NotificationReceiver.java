package org.polygot.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public class NotificationReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (action == null) return;

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            NotificationHelper.rescheduleAll(context);
            return;
        }

        SharedPreferences p = NotificationHelper.prefs(context);
        if (!p.getBoolean("enabled", false)) {
            NotificationHelper.rescheduleAll(context);
            return;
        }

        String today = NotificationHelper.todayIso();
        String lastActive = p.getString("lastActiveDay", "");
        boolean studiedToday = today.equals(lastActive);
        String course = p.getString("activeCourseName", "your language course");
        int streak = p.getInt("streak", 0);
        int dueCards = p.getInt("dueCardsCount", 0);

        if (NotificationHelper.ACTION_DAILY_REMINDER.equals(action)) {
            if (p.getBoolean("dailyReminder", true) && !studiedToday) {
                String title = "Time to practice " + course + "!";
                String body = streak > 0
                        ? "Keep your " + streak + "-day streak going — 5 minutes is all it takes."
                        : "Start a quick 5-minute lesson or writing drill today.";
                NotificationHelper.showNotification(
                        context,
                        NotificationHelper.CHANNEL_REMINDERS,
                        NotificationHelper.NOTIF_DAILY,
                        title,
                        body,
                        "syllabus"
                );
            }
            if (p.getBoolean("dailyReminder", true)) {
                NotificationHelper.scheduleNextDailyAlarm(
                        context,
                        NotificationHelper.ACTION_DAILY_REMINDER,
                        NotificationHelper.REQ_DAILY,
                        p.getInt("dailyHour", 19),
                        p.getInt("dailyMinute", 0),
                        true
                );
            }
            return;
        }

        if (NotificationHelper.ACTION_STREAK_SAVER.equals(action)) {
            if (p.getBoolean("streakSaver", true) && !studiedToday && streak > 0) {
                String title = "Don't lose your " + streak + "-day streak!";
                String body = "Complete one quick lesson or flashcard session in " + course + " before midnight.";
                NotificationHelper.showNotification(
                        context,
                        NotificationHelper.CHANNEL_STREAK,
                        NotificationHelper.NOTIF_STREAK,
                        title,
                        body,
                        "syllabus"
                );
            }
            if (p.getBoolean("streakSaver", true)) {
                NotificationHelper.scheduleNextDailyAlarm(
                        context,
                        NotificationHelper.ACTION_STREAK_SAVER,
                        NotificationHelper.REQ_STREAK,
                        p.getInt("streakHour", 21),
                        p.getInt("streakMinute", 0),
                        true
                );
            }
            return;
        }

        if (NotificationHelper.ACTION_FLASHCARDS_DUE.equals(action)) {
            if (p.getBoolean("flashcardsDue", true) && dueCards > 0) {
                String title = dueCards + " flashcard" + (dueCards == 1 ? "" : "s") + " ready for review";
                String body = "Swipe through your due " + course + " cards to lock them into long-term memory.";
                NotificationHelper.showNotification(
                        context,
                        NotificationHelper.CHANNEL_STREAK,
                        NotificationHelper.NOTIF_FLASHCARDS,
                        title,
                        body,
                        "flashcards"
                );
            }
            if (p.getBoolean("flashcardsDue", true)) {
                NotificationHelper.scheduleNextDailyAlarm(
                        context,
                        NotificationHelper.ACTION_FLASHCARDS_DUE,
                        NotificationHelper.REQ_FLASHCARDS,
                        10,
                        30,
                        true
                );
            }
        }
    }
}
