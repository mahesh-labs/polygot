package org.polygot.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

public final class NotificationHelper {
    public static final String PREFS_NAME = "polygot_notifications";

    public static final String CHANNEL_REMINDERS = "polygot_reminders";
    public static final String CHANNEL_STREAK = "polygot_streak";
    public static final String CHANNEL_UPDATES = "polygot_updates";

    public static final String ACTION_DAILY_REMINDER = "org.polygot.app.ACTION_DAILY_REMINDER";
    public static final String ACTION_STREAK_SAVER = "org.polygot.app.ACTION_STREAK_SAVER";
    public static final String ACTION_FLASHCARDS_DUE = "org.polygot.app.ACTION_FLASHCARDS_DUE";

    public static final String EXTRA_OPEN_VIEW = "polygot_open_view";

    public static final int REQ_DAILY = 7101;
    public static final int REQ_STREAK = 7102;
    public static final int REQ_FLASHCARDS = 7103;

    public static final int NOTIF_DAILY = 8101;
    public static final int NOTIF_STREAK = 8102;
    public static final int NOTIF_FLASHCARDS = 8103;
    public static final int NOTIF_UPDATES = 8104;
    public static final int NOTIF_TEST = 8199;

    public static final int UPDATE_JOB_ID = 9101;

    private NotificationHelper() {}

    public static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel reminders = new NotificationChannel(
                CHANNEL_REMINDERS,
                "Daily Study Reminders",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        reminders.setDescription("Scheduled daily practice reminders for your active Polygot course.");
        reminders.enableLights(true);
        reminders.setLightColor(Color.parseColor("#EAA30A"));
        nm.createNotificationChannel(reminders);

        NotificationChannel streak = new NotificationChannel(
                CHANNEL_STREAK,
                "Streak Saver & Flashcards",
                NotificationManager.IMPORTANCE_HIGH
        );
        streak.setDescription("Evening streak-saver alerts and due flashcard review reminders.");
        streak.enableLights(true);
        streak.setLightColor(Color.parseColor("#EAA30A"));
        nm.createNotificationChannel(streak);

        NotificationChannel updates = new NotificationChannel(
                CHANNEL_UPDATES,
                "App & Course Updates",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        updates.setDescription("Alerts when a new Polygot release or new language course is available.");
        updates.enableLights(true);
        updates.setLightColor(Color.parseColor("#EAA30A"));
        nm.createNotificationChannel(updates);
    }

    public static boolean hasPermission(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null && !nm.areNotificationsEnabled()) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= 33) {
            return ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    public static String getPermissionStatus(Context ctx) {
        if (hasPermission(ctx)) return "granted";
        SharedPreferences p = prefs(ctx);
        if (Build.VERSION.SDK_INT >= 33) {
            return p.getBoolean("permission_asked", false) ? "denied" : "prompt";
        }
        return "denied";
    }

    public static void saveConfigFromJson(Context ctx, String jsonStr) {
        if (jsonStr == null || jsonStr.isEmpty()) return;
        try {
            JSONObject o = new JSONObject(jsonStr);
            SharedPreferences.Editor ed = prefs(ctx).edit();
            ed.putBoolean("enabled", o.optBoolean("enabled", false));
            ed.putBoolean("dailyReminder", o.optBoolean("dailyReminder", true));
            ed.putInt("dailyHour", clamp(o.optInt("dailyHour", 19), 0, 23));
            ed.putInt("dailyMinute", clamp(o.optInt("dailyMinute", 0), 0, 59));
            ed.putBoolean("streakSaver", o.optBoolean("streakSaver", true));
            ed.putInt("streakHour", clamp(o.optInt("streakHour", 21), 0, 23));
            ed.putInt("streakMinute", clamp(o.optInt("streakMinute", 0), 0, 59));
            ed.putBoolean("flashcardsDue", o.optBoolean("flashcardsDue", true));
            ed.putBoolean("appUpdates", o.optBoolean("appUpdates", true));
            ed.putBoolean("newCourses", o.optBoolean("newCourses", true));
            ed.putString("activeCourseName", o.optString("activeCourseName", "your language course"));
            ed.putInt("streak", Math.max(0, o.optInt("streak", 0)));
            ed.putString("lastActiveDay", o.optString("lastActiveDay", ""));
            ed.putInt("dueCardsCount", Math.max(0, o.optInt("dueCardsCount", 0)));
            ed.putString("appVersion", o.optString("appVersion", "0.2.11-beta"));
            ed.putString("githubRepo", o.optString("githubRepo", "mahesh-labs/polygot"));
            if (o.has("pendingReports")) {
                ed.putString("pendingReports", o.optString("pendingReports", "[]"));
            }
            ed.apply();
            rescheduleAll(ctx);
        } catch (Exception ignored) {
        }
    }

    public static void rescheduleAll(Context ctx) {
        ensureChannels(ctx);
        SharedPreferences p = prefs(ctx);
        boolean enabled = p.getBoolean("enabled", false);

        if (!enabled) {
            cancelAlarm(ctx, ACTION_DAILY_REMINDER, REQ_DAILY);
            cancelAlarm(ctx, ACTION_STREAK_SAVER, REQ_STREAK);
            cancelAlarm(ctx, ACTION_FLASHCARDS_DUE, REQ_FLASHCARDS);
            if (hasPendingReports(ctx)) {
                scheduleUpdateJob(ctx);
            } else {
                cancelUpdateJob(ctx);
            }
            return;
        }

        if (p.getBoolean("dailyReminder", true)) {
            scheduleNextDailyAlarm(ctx, ACTION_DAILY_REMINDER, REQ_DAILY,
                    p.getInt("dailyHour", 19), p.getInt("dailyMinute", 0), false);
        } else {
            cancelAlarm(ctx, ACTION_DAILY_REMINDER, REQ_DAILY);
        }

        if (p.getBoolean("streakSaver", true)) {
            scheduleNextDailyAlarm(ctx, ACTION_STREAK_SAVER, REQ_STREAK,
                    p.getInt("streakHour", 21), p.getInt("streakMinute", 0), false);
        } else {
            cancelAlarm(ctx, ACTION_STREAK_SAVER, REQ_STREAK);
        }

        if (p.getBoolean("flashcardsDue", true)) {
            // Schedule due-flashcard check at 10:30 AM local time
            scheduleNextDailyAlarm(ctx, ACTION_FLASHCARDS_DUE, REQ_FLASHCARDS, 10, 30, false);
        } else {
            cancelAlarm(ctx, ACTION_FLASHCARDS_DUE, REQ_FLASHCARDS);
        }

        if (p.getBoolean("appUpdates", true) || hasPendingReports(ctx)) {
            scheduleUpdateJob(ctx);
        } else {
            cancelUpdateJob(ctx);
        }
    }

    public static boolean hasPendingReports(Context ctx) {
        try {
            String raw = prefs(ctx).getString("pendingReports", "[]");
            return raw != null && raw.trim().startsWith("[") && raw.trim().length() > 2;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void scheduleNextDailyAlarm(Context ctx, String action, int requestCode, int hour, int minute, boolean forceTomorrow) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, clamp(hour, 0, 23));
        cal.set(Calendar.MINUTE, clamp(minute, 0, 59));
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);

        long now = System.currentTimeMillis();
        if (forceTomorrow || cal.getTimeInMillis() <= now + 30_000L) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        PendingIntent pi = buildReceiverIntent(ctx, action, requestCode);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
            }
        } catch (Exception ignored) {
        }
    }

    public static void cancelAlarm(Context ctx, String action, int requestCode) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = buildReceiverIntent(ctx, action, requestCode);
        try {
            am.cancel(pi);
        } catch (Exception ignored) {
        }
    }

    private static PendingIntent buildReceiverIntent(Context ctx, String action, int requestCode) {
        Intent intent = new Intent(ctx.getApplicationContext(), NotificationReceiver.class);
        intent.setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(ctx.getApplicationContext(), requestCode, intent, flags);
    }

    public static void scheduleUpdateJob(Context ctx) {
        boolean hasReports = hasPendingReports(ctx);
        boolean wantsAppUpdates = FlavorHelper.supportsDirectInstall()
                && prefs(ctx).getBoolean("enabled", false)
                && prefs(ctx).getBoolean("appUpdates", true);
        if (!hasReports && !wantsAppUpdates) {
            cancelUpdateJob(ctx);
            return;
        }
        JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        try {
            long intervalMs = hasReports ? (2L * 60L * 60L * 1000L) : (12L * 60L * 60L * 1000L);
            ComponentName service = new ComponentName(ctx.getApplicationContext(), UpdateCheckJobService.class);
            JobInfo job = new JobInfo.Builder(UPDATE_JOB_ID, service)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(intervalMs)
                    .setPersisted(true)
                    .build();
            js.schedule(job);
        } catch (Exception ignored) {
        }
    }

    public static void cancelUpdateJob(Context ctx) {
        JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        try {
            js.cancel(UPDATE_JOB_ID);
        } catch (Exception ignored) {
        }
    }

    public static boolean showNotification(Context ctx, String channelId, int notifId, String title, String body, String targetView) {
        ensureChannels(ctx);
        if (!hasPermission(ctx)) return false;

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;

        Intent launchIntent = new Intent(ctx.getApplicationContext(), MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (targetView != null && !targetView.isEmpty()) {
            launchIntent.putExtra(EXTRA_OPEN_VIEW, targetView);
        }

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(ctx.getApplicationContext(), notifId, launchIntent, piFlags);

        Notification.Builder builder = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? new Notification.Builder(ctx.getApplicationContext(), channelId)
                : new Notification.Builder(ctx.getApplicationContext());

        builder.setSmallIcon(R.drawable.ic_stat_polygot)
                .setColor(Color.parseColor("#EAA30A"))
                .setContentTitle(title != null ? title : "Polygot")
                .setContentText(body != null ? body : "")
                .setStyle(new Notification.BigTextStyle().bigText(body != null ? body : ""))
                .setAutoCancel(true)
                .setContentIntent(contentIntent);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            builder.setPriority(CHANNEL_STREAK.equals(channelId) ? Notification.PRIORITY_HIGH : Notification.PRIORITY_DEFAULT);
        }

        try {
            nm.notify(notifId, builder.build());
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public static String todayIso() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-%02d",
                c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    public static int compareSemver(String a, String b) {
        String cleanA = stripVersionPrefix(a);
        String cleanB = stripVersionPrefix(b);
        String[] partsA = cleanA.split("-");
        String[] partsB = cleanB.split("-");
        String[] numsA = partsA[0].split("\\.");
        String[] numsB = partsB[0].split("\\.");
        int len = Math.max(numsA.length, numsB.length);
        for (int i = 0; i < len; i++) {
            int va = i < numsA.length ? parseIntSafe(numsA[i]) : 0;
            int vb = i < numsB.length ? parseIntSafe(numsB[i]) : 0;
            if (va != vb) return Integer.compare(va, vb);
        }
        boolean preA = partsA.length > 1;
        boolean preB = partsB.length > 1;
        if (!preA && preB) return 1;
        if (preA && !preB) return -1;
        if (preA && preB) return partsA[1].compareToIgnoreCase(partsB[1]);
        return 0;
    }

    private static String stripVersionPrefix(String v) {
        if (v == null) return "0.0.0";
        v = v.trim();
        if (v.startsWith("v") || v.startsWith("V")) v = v.substring(1);
        return v;
    }

    private static int parseIntSafe(String s) {
        try {
            return Integer.parseInt(s.replaceAll("[^0-9]", ""));
        } catch (Exception e) {
            return 0;
        }
    }

    private static int clamp(int v, int min, int max) {
        return Math.max(min, Math.min(max, v));
    }
}
