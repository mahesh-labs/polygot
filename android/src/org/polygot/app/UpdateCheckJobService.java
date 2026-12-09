package org.polygot.app;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class UpdateCheckJobService extends JobService {
    @Override
    public boolean onStartJob(final JobParameters params) {
        if (!FlavorHelper.supportsDirectInstall()) {
            return false;
        }
        final SharedPreferences p = NotificationHelper.prefs(this);
        if (!p.getBoolean("enabled", false) || !p.getBoolean("appUpdates", true)) {
            return false;
        }

        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    String repo = p.getString("githubRepo", "mahesh-labs/polygot");
                    String currentVersion = p.getString("appVersion", "0.2.3-beta");
                    String lastNotified = p.getString("lastNotifiedVersion", "");

                    URL url = new URL("https://api.github.com/repos/" + repo + "/releases/latest");
                    HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(10000);
                    conn.setRequestProperty("Accept", "application/vnd.github+json");
                    conn.setRequestProperty("User-Agent", "Polygot-Android");

                    if (conn.getResponseCode() == 200) {
                        InputStream in = conn.getInputStream();
                        ByteArrayOutputStream buf = new ByteArrayOutputStream();
                        byte[] chunk = new byte[4096];
                        int n;
                        while ((n = in.read(chunk)) != -1) buf.write(chunk, 0, n);
                        in.close();

                        JSONObject release = new JSONObject(new String(buf.toByteArray(), StandardCharsets.UTF_8));
                        String tag = release.optString("tag_name", "").trim();
                        if (tag.startsWith("v") || tag.startsWith("V")) {
                            tag = tag.substring(1);
                        }
                        if (!tag.isEmpty()
                                && NotificationHelper.compareSemver(tag, currentVersion) > 0
                                && !tag.equals(lastNotified)) {
                            String name = release.optString("name", "Polygot v" + tag);
                            boolean sent = NotificationHelper.showNotification(
                                    UpdateCheckJobService.this,
                                    NotificationHelper.CHANNEL_UPDATES,
                                    NotificationHelper.NOTIF_UPDATES,
                                    "Polygot v" + tag + " is available!",
                                    name + " — Tap to open Settings and install directly in-app.",
                                    "settings_updates"
                            );
                            if (sent) {
                                p.edit().putString("lastNotifiedVersion", tag).apply();
                            }
                        }
                    }
                    conn.disconnect();
                } catch (Exception ignored) {
                } finally {
                    jobFinished(params, false);
                }
            }
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
