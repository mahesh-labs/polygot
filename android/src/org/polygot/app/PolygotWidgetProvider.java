package org.polygot.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONObject;

public class PolygotWidgetProvider extends AppWidgetProvider {
    private static final String PREFS_NAME = "polygot_widget_v1";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int widgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, widgetId);
        }
    }

    public static boolean hasPinnedWidgets(Context context) {
        if (context == null) return false;
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            if (mgr == null) return false;
            ComponentName cn = new ComponentName(context, PolygotWidgetProvider.class);
            int[] ids = mgr.getAppWidgetIds(cn);
            return ids != null && ids.length > 0;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void saveStatsAndRefresh(Context context, String jsonStr) {
        if (context == null || jsonStr == null || jsonStr.isEmpty()) return;
        try {
            JSONObject obj = new JSONObject(jsonStr);
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String targetLang = obj.optString("targetLangName", "").trim();
            String courseCode = obj.optString("courseCode", "Polygot").trim();
            String displayCourse = !targetLang.isEmpty() ? targetLang : (!courseCode.isEmpty() ? courseCode : "Polygot");
            String theme = obj.optString("theme", "system").trim().toLowerCase();
            if (!"light".equals(theme) && !"dark".equals(theme) && !"system".equals(theme)) {
                theme = "system";
            }
            prefs.edit()
                    .putString("courseCode", courseCode)
                    .putString("displayCourse", displayCourse)
                    .putInt("streak", Math.max(0, obj.optInt("streak", 0)))
                    .putInt("todayXp", Math.max(0, obj.optInt("todayXp", 0)))
                    .putInt("dailyGoalXp", Math.max(10, obj.optInt("dailyGoalXp", 50)))
                    .putInt("dueCards", Math.max(0, obj.optInt("dueCards", 0)))
                    .putString("theme", theme)
                    .apply();
            refreshAll(context);
        } catch (Exception ignored) {
        }
    }

    public static void refreshAll(Context context) {
        if (context == null) return;
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            ComponentName cn = new ComponentName(context, PolygotWidgetProvider.class);
            int[] ids = mgr.getAppWidgetIds(cn);
            if (ids != null && ids.length > 0) {
                for (int id : ids) {
                    updateSingleWidget(context, mgr, id);
                }
            }
        } catch (Exception ignored) {
        }
    }

    public static String requestPin(Context context) {
        if (context == null) return "unsupported";
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return "unsupported";
        }
        try {
            AppWidgetManager mgr = context.getSystemService(AppWidgetManager.class);
            if (mgr == null || !mgr.isRequestPinAppWidgetSupported()) {
                return "unsupported";
            }
            ComponentName provider = new ComponentName(context, PolygotWidgetProvider.class);
            boolean ok = mgr.requestPinAppWidget(provider, null, null);
            return ok ? "requested" : "unsupported";
        } catch (Exception e) {
            return "unsupported";
        }
    }

    private static boolean isLightTheme(Context context, String themePref) {
        if ("light".equals(themePref)) return true;
        if ("dark".equals(themePref)) return false;
        // "system": inspect Android night-mode UI flag
        int nightMask = context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return nightMask != Configuration.UI_MODE_NIGHT_YES;
    }

    private static void updateSingleWidget(Context context, AppWidgetManager mgr, int widgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String displayCourse = prefs.getString("displayCourse", prefs.getString("courseCode", "Polygot"));
        if (displayCourse == null || displayCourse.trim().isEmpty()) {
            displayCourse = "Polygot";
        }
        int streak = prefs.getInt("streak", 0);
        int todayXp = prefs.getInt("todayXp", 0);
        int dailyGoalXp = Math.max(10, prefs.getInt("dailyGoalXp", 50));
        int dueCards = prefs.getInt("dueCards", 0);
        String themePref = prefs.getString("theme", "system");

        int pct = Math.max(0, Math.min(100, (int) Math.round((todayXp * 100.0) / dailyGoalXp)));
        int layoutRes = isLightTheme(context, themePref)
                ? R.layout.widget_polygot_light
                : R.layout.widget_polygot;

        RemoteViews views = new RemoteViews(context.getPackageName(), layoutRes);
        views.setTextViewText(R.id.widget_course_name, displayCourse);
        views.setTextViewText(R.id.widget_streak_val, "\uD83D\uDD25 " + streak + "d");
        views.setTextViewText(R.id.widget_xp_big, String.valueOf(todayXp));
        views.setTextViewText(R.id.widget_xp_goal, "/ " + dailyGoalXp + " XP");
        views.setTextViewText(R.id.widget_xp_pct, pct + "% today");
        views.setProgressBar(R.id.widget_xp_progress, 100, pct, false);

        String dueText;
        if (dueCards <= 0) {
            dueText = "All cards caught up";
        } else if (dueCards == 1) {
            dueText = "1 card due";
        } else {
            dueText = dueCards + " cards due";
        }
        views.setTextViewText(R.id.widget_cards_tile, dueText);
        views.setTextViewText(R.id.widget_cta_btn, "Continue \u2192");

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }

        Intent openPath = new Intent(context, MainActivity.class);
        openPath.putExtra(NotificationHelper.EXTRA_OPEN_VIEW, "syllabus");
        openPath.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pathPi = PendingIntent.getActivity(context, 7101, openPath, piFlags);
        views.setOnClickPendingIntent(R.id.widget_root, pathPi);
        views.setOnClickPendingIntent(R.id.widget_cta_btn, pathPi);

        Intent openCards = new Intent(context, MainActivity.class);
        openCards.putExtra(NotificationHelper.EXTRA_OPEN_VIEW, "flashcards");
        openCards.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent cardsPi = PendingIntent.getActivity(context, 7102, openCards, piFlags);
        views.setOnClickPendingIntent(R.id.widget_cards_tile, cardsPi);

        mgr.updateAppWidget(widgetId, views);
    }
}
