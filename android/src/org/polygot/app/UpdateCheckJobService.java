package org.polygot.app;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class UpdateCheckJobService extends JobService {
    private static final int NOTIF_REPORT_BASE = 8500;

    @Override
    public boolean onStartJob(final JobParameters params) {
        final SharedPreferences p = NotificationHelper.prefs(this);
        final boolean checkAppUpdates = FlavorHelper.supportsDirectInstall()
                && p.getBoolean("enabled", false)
                && p.getBoolean("appUpdates", true);
        final boolean checkReports = NotificationHelper.hasPendingReports(this);

        if (!checkAppUpdates && !checkReports) {
            return false;
        }

        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    String repo = p.getString("githubRepo", "mahesh-labs/polygot");
                    if (repo == null || repo.trim().isEmpty()) {
                        repo = "mahesh-labs/polygot";
                    }

                    if (checkAppUpdates) {
                        checkLatestRelease(p, repo);
                    }
                    if (checkReports) {
                        checkPendingBugReports(p, repo);
                    }
                } catch (Exception ignored) {
                } finally {
                    jobFinished(params, false);
                }
            }
        }).start();
        return true;
    }

    private String httpGet(String urlStr) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Accept", "application/vnd.github+json");
            conn.setRequestProperty("User-Agent", "Polygot-Android");
            if (conn.getResponseCode() != 200) return null;
            InputStream in = conn.getInputStream();
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] chunk = new byte[4096];
            int n;
            while ((n = in.read(chunk)) != -1) buf.write(chunk, 0, n);
            in.close();
            return new String(buf.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private void checkLatestRelease(SharedPreferences p, String repo) {
        try {
            String currentVersion = p.getString("appVersion", "0.2.11-beta");
            String lastNotified = p.getString("lastNotifiedVersion", "");
            String body = httpGet("https://api.github.com/repos/" + repo + "/releases?per_page=1");
            if (body == null || body.isEmpty()) return;
            JSONObject release = body.trim().startsWith("[")
                    ? new JSONArray(body).optJSONObject(0)
                    : new JSONObject(body);
            if (release == null) return;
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
        } catch (Exception ignored) {
        }
    }

    private void checkPendingBugReports(SharedPreferences p, String repo) {
        try {
            String raw = p.getString("pendingReports", "[]");
            JSONArray arr = new JSONArray(raw);
            if (arr.length() == 0) return;

            StringBuilder numsSb = new StringBuilder();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                int num = item != null ? item.optInt("number", 0) : 0;
                if (num > 0) {
                    if (numsSb.length() > 0) numsSb.append(",");
                    numsSb.append(num);
                }
            }
            if (numsSb.length() == 0) return;

            // Use authenticated polygot-api endpoint first to avoid GitHub carrier IP rate limits
            JSONObject apiByNum = new JSONObject();
            String apiRaw = httpGet("https://polygot-api.mahesh-makes-it.workers.dev/api/report-status?numbers=" + numsSb);
            if (apiRaw != null) {
                try {
                    JSONObject apiObj = new JSONObject(apiRaw);
                    JSONArray reports = apiObj.optJSONArray("reports");
                    if (reports != null) {
                        for (int i = 0; i < reports.length(); i++) {
                            JSONObject r = reports.optJSONObject(i);
                            if (r != null && r.optInt("number", 0) > 0) {
                                apiByNum.put(String.valueOf(r.optInt("number")), r);
                            }
                        }
                    }
                } catch (Exception ignored) {
                }
            }

            JSONArray remaining = new JSONArray();
            boolean changed = false;

            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                int num = item.optInt("number", 0);
                String savedTitle = item.optString("title", "").trim();
                if (num <= 0) continue;

                JSONObject issue = apiByNum.optJSONObject(String.valueOf(num));
                if (issue == null) {
                    String issueRaw = httpGet("https://api.github.com/repos/" + repo + "/issues/" + num);
                    if (issueRaw == null) {
                        remaining.put(item);
                        continue;
                    }
                    issue = new JSONObject(issueRaw);
                }
                if ("closed".equalsIgnoreCase(issue.optString("state", ""))) {
                    String cleanTitle = savedTitle.isEmpty()
                            ? issue.optString("title", "Your report").replaceFirst("^\\[(Bug|Suggestion)\\]\\s*", "").trim()
                            : savedTitle;
                    String closingNote = issue.optString("closingNote", "").trim();
                    String notifTitle = "Your Polygot report (#" + num + ") was fixed!";
                    String notifBody = !closingNote.isEmpty()
                            ? "\"" + cleanTitle + "\" — " + closingNote
                            : "\"" + cleanTitle + "\" has been resolved and will be included in the next update. Thank you!";
                    NotificationHelper.showNotification(
                            UpdateCheckJobService.this,
                            NotificationHelper.CHANNEL_UPDATES,
                            NOTIF_REPORT_BASE + (num % 400),
                            notifTitle,
                            notifBody,
                            "syllabus"
                    );
                    changed = true;
                } else {
                    remaining.put(item);
                }
            }

            if (changed) {
                p.edit().putString("pendingReports", remaining.toString()).apply();
                NotificationHelper.rescheduleAll(UpdateCheckJobService.this);
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
