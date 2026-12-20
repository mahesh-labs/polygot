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

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class PolygotWidgetProvider extends AppWidgetProvider {
    private static final String PREFS_NAME = "polygot_widget_v1";
    public static final String ACTION_NEXT_WORD = "org.polygot.app.ACTION_NEXT_HOME_WORD";

    private static String todayLocalIso() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && ACTION_NEXT_WORD.equals(intent.getAction())) {
            refreshAll(context, true);
        }
    }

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
            String statsDate = obj.optString("statsDate", todayLocalIso()).trim();
            if (statsDate.isEmpty()) statsDate = todayLocalIso();
            SharedPreferences.Editor ed = prefs.edit()
                    .putString("courseCode", courseCode)
                    .putString("displayCourse", displayCourse)
                    .putString("statsDate", statsDate)
                    .putInt("streak", Math.max(0, obj.optInt("streak", 0)))
                    .putInt("todayXp", Math.max(0, obj.optInt("todayXp", 0)))
                    .putInt("dailyGoalXp", Math.max(10, obj.optInt("dailyGoalXp", 50)))
                    .putInt("dueCards", Math.max(0, obj.optInt("dueCards", 0)))
                    .putString("theme", theme);
            JSONArray words = obj.optJSONArray("widgetWords");
            if (words != null && words.length() > 0) {
                ed.putString("widgetWordsJson", words.toString());
            }
            ed.apply();
            refreshAll(context);
            PolygotLockWordWidgetProvider.refreshAll(context, false);
        } catch (Exception ignored) {
        }
    }

    public static void refreshAll(Context context) {
        refreshAll(context, false);
    }

    public static void refreshAll(Context context, boolean advanceWord) {
        if (context == null) return;
        try {
            if (advanceWord) {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                int idx = prefs.getInt("homeWordIdx", 0);
                prefs.edit().putInt("homeWordIdx", idx + 1).apply();
            }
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
        int rawTodayXp = prefs.getInt("todayXp", 0);
        String statsDate = prefs.getString("statsDate", "");
        String today = todayLocalIso();
        // #27: Never show yesterday's completed XP/goal on a new local day!
        int todayXp = today.equals(statsDate) ? rawTodayXp : 0;
        int dailyGoalXp = Math.max(10, prefs.getInt("dailyGoalXp", 50));
        int dueCards = prefs.getInt("dueCards", 0);
        String themePref = prefs.getString("theme", "system");

        int pct = Math.max(0, Math.min(100, (int) Math.round((todayXp * 100.0) / dailyGoalXp)));
        int layoutRes = isLightTheme(context, themePref)
                ? R.layout.widget_polygot_light
                : R.layout.widget_polygot;

        // #11: Situational Poly The Goat mascot mood line
        String mascotLine;
        if (todayXp >= dailyGoalXp && streak >= 3) {
            mascotLine = "\uD83D\uDC10\uD83D\uDD25 Poly is proud! Goal hit";
        } else if (todayXp >= dailyGoalXp) {
            mascotLine = "\uD83D\uDC10\uD83C\uDF89 Goal complete!";
        } else if (todayXp > 0) {
            mascotLine = "\uD83D\uDC10\u2728 Keep going, you got this!";
        } else if (dueCards > 0) {
            mascotLine = "\uD83D\uDC10\uD83D\uDCAD " + dueCards + " waiting — quick drill?";
        } else {
            mascotLine = "\uD83D\uDC10\uD83D\uDE34 Ready to learn today?";
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), layoutRes);
        views.setTextViewText(R.id.widget_course_name, displayCourse);
        views.setTextViewText(R.id.widget_status_line, mascotLine);
        views.setTextViewText(R.id.widget_streak_val, "\uD83D\uDD25 " + streak + "d");
        views.setTextViewText(R.id.widget_xp_big, String.valueOf(todayXp));
        views.setTextViewText(R.id.widget_xp_goal, "/ " + dailyGoalXp + " XP");
        views.setTextViewText(R.id.widget_xp_pct, pct + "% today");
        views.setProgressBar(R.id.widget_xp_progress, 100, pct, false);

        // Rotating word/character from the user's opted courses
        String wordsJson = prefs.getString("widgetWordsJson", "[]");
        int wordIdx = Math.max(0, prefs.getInt("homeWordIdx", 0));
        String wordMain = "നമസ്കാരം";
        String wordDetail = "Namaskāram · Hello";
        try {
            JSONArray arr = new JSONArray(wordsJson);
            if (arr.length() > 0) {
                JSONObject item = arr.getJSONObject(wordIdx % arr.length());
                String w = item.optString("word", "").trim();
                String d = item.optString("detail", "").trim();
                String cName = item.optString("course", "").trim();
                if (!w.isEmpty()) wordMain = w;
                if (!d.isEmpty()) wordDetail = cName.isEmpty() ? d : (d + " · " + cName);
                else if (!cName.isEmpty()) wordDetail = cName;
            }
        } catch (Exception ignored) {
        }
        views.setTextViewText(R.id.widget_word_main, wordMain);
        views.setTextViewText(R.id.widget_word_detail, wordDetail);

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

        Intent nextWordIntent = new Intent(context, PolygotWidgetProvider.class);
        nextWordIntent.setAction(ACTION_NEXT_WORD);
        views.setOnClickPendingIntent(R.id.widget_word_next_btn, PendingIntent.getBroadcast(context, 7103, nextWordIntent, piFlags));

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
