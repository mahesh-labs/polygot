package org.polygot.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Lock Screen & Home Screen Word-of-the-Moment Widget (#12).
 * Displays a word + pronunciation/meaning detail from the active course
 * and rotates automatically whenever the device unlocks or the user taps refresh.
 */
public class PolygotLockWordWidgetProvider extends AppWidgetProvider {
    private static final String PREFS_NAME = "polygot_widget_v1";
    public static final String ACTION_NEXT_WORD = "org.polygot.app.ACTION_NEXT_LOCK_WORD";

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (ACTION_NEXT_WORD.equals(action)
                || Intent.ACTION_USER_PRESENT.equals(action)
                || Intent.ACTION_SCREEN_ON.equals(action)) {
            refreshAll(context, true);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int widgetId : appWidgetIds) {
            updateSingle(context, appWidgetManager, widgetId);
        }
    }

    public static void refreshAll(Context context, boolean advanceWord) {
        if (context == null) return;
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            if (advanceWord) {
                int idx = prefs.getInt("lockWordIdx", 0);
                prefs.edit().putInt("lockWordIdx", idx + 1).apply();
            }
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            ComponentName cn = new ComponentName(context, PolygotLockWordWidgetProvider.class);
            int[] ids = mgr.getAppWidgetIds(cn);
            if (ids != null) {
                for (int id : ids) {
                    updateSingle(context, mgr, id);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private static void updateSingle(Context context, AppWidgetManager mgr, int widgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String course = prefs.getString("displayCourse", "Polygot");
        String wordsJson = prefs.getString("widgetWordsJson", "[]");
        int idx = Math.max(0, prefs.getInt("lockWordIdx", 0));

        String word = "നമസ്കാരം";
        String sub = "Namaskāram · Hello";
        String displayCourse = course;
        try {
            JSONArray arr = new JSONArray(wordsJson);
            if (arr.length() > 0) {
                JSONObject item = arr.getJSONObject(idx % arr.length());
                String w = item.optString("word", "").trim();
                String detail = item.optString("detail", "").trim();
                String itemCourse = item.optString("course", "").trim();
                if (!w.isEmpty()) word = w;
                if (!detail.isEmpty()) sub = detail;
                if (!itemCourse.isEmpty()) displayCourse = itemCourse;
            } else {
                word = "Polygot";
                sub = "Open a course to show daily words here";
            }
        } catch (Exception ignored) {
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_lock_word);
        views.setTextViewText(R.id.lock_word_course, "\uD83D\uDC10 " + displayCourse + " · Word");
        views.setTextViewText(R.id.lock_word_main, word);
        views.setTextViewText(R.id.lock_word_detail, sub);

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) piFlags |= PendingIntent.FLAG_IMMUTABLE;

        Intent openApp = new Intent(context, MainActivity.class);
        openApp.putExtra(NotificationHelper.EXTRA_OPEN_VIEW, "flashcards");
        openApp.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        views.setOnClickPendingIntent(R.id.lock_word_root, PendingIntent.getActivity(context, 7201, openApp, piFlags));

        Intent nextIntent = new Intent(context, PolygotLockWordWidgetProvider.class);
        nextIntent.setAction(ACTION_NEXT_WORD);
        views.setOnClickPendingIntent(R.id.lock_word_next_btn, PendingIntent.getBroadcast(context, 7202, nextIntent, piFlags));

        mgr.updateAppWidget(widgetId, views);
    }
}
