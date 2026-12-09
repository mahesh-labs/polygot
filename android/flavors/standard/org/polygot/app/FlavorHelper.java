package org.polygot.app;

import android.accounts.Account;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Build;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.GetSignInIntentRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.auth.api.identity.SignInCredential;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.List;

/**
 * Standard flavor helper (GitHub / Play Store) with Google Play Services native sign-in
 * and direct in-app APK update support.
 */
final class FlavorHelper {
    interface AuthCallback {
        void onToken(String accessToken);
        void onFallback();
    }

    interface UpdateProgressCallback {
        void onProgress(String stage, int percent, String message);
        void onFinished();
    }

    private static final String ACTION_INSTALL_STATUS = "org.polygot.app.ACTION_INSTALL_STATUS_INTERNAL";
    private static BroadcastReceiver activeInstallReceiver = null;
    private static volatile int activeInstallSessionId = -1;

    private FlavorHelper() {}

    static boolean isFossFlavor() {
        return false;
    }

    static String getDistribution() {
        return "github";
    }

    static boolean supportsDirectInstall() {
        return true;
    }

    static void cleanupInstallReceiver(final Activity activity) {
        if (activeInstallReceiver != null && activity != null) {
            try {
                activity.getApplicationContext().unregisterReceiver(activeInstallReceiver);
            } catch (Exception ignored) {
            }
            activeInstallReceiver = null;
            activeInstallSessionId = -1;
        }
    }

    @SuppressWarnings("deprecation")
    private static boolean isTrustedSystemInstallerIntent(final Context context, final Intent confirmIntent) {
        if (confirmIntent == null || context == null) return false;
        try {
            PackageManager pm = context.getPackageManager();
            ResolveInfo info = pm.resolveActivity(confirmIntent, PackageManager.MATCH_DEFAULT_ONLY);
            if (info == null || info.activityInfo == null || info.activityInfo.applicationInfo == null) {
                return false;
            }
            int flags = info.activityInfo.applicationInfo.flags;
            return (flags & ApplicationInfo.FLAG_SYSTEM) != 0
                    || (flags & ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) != 0;
        } catch (Exception e) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    static void startDirectApkInstall(final Activity activity, final String apkUrl, final UpdateProgressCallback callback) {
        if (activity == null || callback == null) return;
        final Context appCtx = activity.getApplicationContext();
        callback.onProgress("downloading", 0, "Connecting to GitHub Releases...");

        new Thread(new Runnable() {
            @Override
            public void run() {
                PackageInstaller.Session session = null;
                HttpURLConnection conn = null;
                try {
                    String currentUrl = apkUrl;
                    int redirects = 0;
                    while (redirects < 6) {
                        conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                        conn.setInstanceFollowRedirects(false);
                        conn.setConnectTimeout(15000);
                        conn.setReadTimeout(30000);
                        conn.setRequestProperty("User-Agent", "Polygot-Android");
                        int code = conn.getResponseCode();
                        if (code == HttpURLConnection.HTTP_MOVED_TEMP
                                || code == HttpURLConnection.HTTP_MOVED_PERM
                                || code == HttpURLConnection.HTTP_SEE_OTHER
                                || code == 307 || code == 308) {
                            String next = conn.getHeaderField("Location");
                            conn.disconnect();
                            if (next == null || !next.startsWith("https://")) {
                                throw new IOException("Invalid redirect during update download.");
                            }
                            currentUrl = next;
                            redirects++;
                            continue;
                        }
                        if (code < 200 || code >= 300) {
                            throw new IOException("Download failed (HTTP " + code + ").");
                        }
                        break;
                    }
                    if (conn == null) throw new IOException("Could not open update connection.");

                    long totalBytes = conn.getContentLengthLong();
                    PackageInstaller installer = appCtx.getPackageManager().getPackageInstaller();
                    PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(
                            PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                    params.setAppPackageName(appCtx.getPackageName());
                    if (Build.VERSION.SDK_INT >= 31) {
                        params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                    }
                    final int sessionId = installer.createSession(params);
                    session = installer.openSession(sessionId);

                    try (InputStream in = conn.getInputStream();
                         OutputStream out = session.openWrite("polygot-update.apk", 0, totalBytes > 0 ? totalBytes : -1)) {
                        byte[] buf = new byte[16384];
                        long downloaded = 0;
                        int lastReportedPct = -1;
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            out.write(buf, 0, n);
                            downloaded += n;
                            if (totalBytes > 0) {
                                int pct = (int) Math.min(99, (downloaded * 100L) / totalBytes);
                                if (pct >= lastReportedPct + 2 || pct == 99) {
                                    lastReportedPct = pct;
                                    callback.onProgress("downloading", pct, "Downloading update... " + pct + "%");
                                }
                            } else if (lastReportedPct < 0) {
                                lastReportedPct = 10;
                                callback.onProgress("downloading", 10, "Downloading update...");
                            }
                        }
                        session.fsync(out);
                    }

                    callback.onProgress("installing", 100, "Opening Android installer...");

                    cleanupInstallReceiver(activity);
                    activeInstallSessionId = sessionId;
                    activeInstallReceiver = new BroadcastReceiver() {
                        @Override
                        public void onReceive(Context context, Intent intent) {
                            if (intent == null || !ACTION_INSTALL_STATUS.equals(intent.getAction())) return;
                            int cbSessionId = intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1);
                            if (cbSessionId != activeInstallSessionId) return;
                            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                                Intent confirmIntent = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                                if (confirmIntent != null && isTrustedSystemInstallerIntent(appCtx, confirmIntent)) {
                                    confirmIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                    try {
                                        activity.startActivity(confirmIntent);
                                        callback.onProgress("confirm", 100, "Tap Update in the Android prompt to finish installing.");
                                    } catch (Exception e) {
                                        cleanupInstallReceiver(activity);
                                        callback.onProgress("error", 0, "Could not launch Android installer: " + e.getMessage());
                                        callback.onFinished();
                                    }
                                } else {
                                    cleanupInstallReceiver(activity);
                                    callback.onProgress("error", 0, "Blocked untrusted installer intent.");
                                    callback.onFinished();
                                }
                                return;
                            }
                            cleanupInstallReceiver(activity);
                            if (status == PackageInstaller.STATUS_SUCCESS) {
                                callback.onProgress("done", 100, "Update installed!");
                            } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
                                callback.onProgress("cancelled", 0, "Update cancelled.");
                            } else {
                                String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                                callback.onProgress("error", 0, (msg != null && !msg.isEmpty()) ? msg : "Install failed (code " + status + ").");
                            }
                            callback.onFinished();
                        }
                    };
                    IntentFilter filter = new IntentFilter(ACTION_INSTALL_STATUS);
                    if (Build.VERSION.SDK_INT >= 33) {
                        appCtx.registerReceiver(activeInstallReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
                    } else {
                        appCtx.registerReceiver(activeInstallReceiver, filter);
                    }

                    Intent callbackIntent = new Intent(ACTION_INSTALL_STATUS);
                    callbackIntent.setPackage(appCtx.getPackageName());
                    int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
                    if (Build.VERSION.SDK_INT >= 31) {
                        piFlags |= PendingIntent.FLAG_MUTABLE;
                    }
                    PendingIntent pi = PendingIntent.getBroadcast(appCtx, sessionId, callbackIntent, piFlags);
                    session.commit(pi.getIntentSender());
                    session.close();
                    session = null;
                } catch (Exception e) {
                    if (session != null) {
                        try {
                            session.abandon();
                        } catch (Exception ignored) {
                        }
                    }
                    cleanupInstallReceiver(activity);
                    callback.onProgress("error", 0, "Update failed: " + e.getMessage());
                    callback.onFinished();
                } finally {
                    if (conn != null) {
                        conn.disconnect();
                    }
                }
            }
        }).start();
    }

    static boolean startSignInSheet(final Activity activity, final String serverClientId, final int reqCode, final Runnable onFallback) {
        try {
            int gmsStatus = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity);
            if (gmsStatus == ConnectionResult.SUCCESS && serverClientId != null && !serverClientId.isEmpty()) {
                GetSignInIntentRequest req = GetSignInIntentRequest.builder()
                        .setServerClientId(serverClientId)
                        .build();
                Identity.getSignInClient(activity)
                        .getSignInIntent(req)
                        .addOnSuccessListener(activity, pendingIntent -> {
                            try {
                                activity.startIntentSenderForResult(
                                        pendingIntent.getIntentSender(),
                                        reqCode,
                                        null, 0, 0, 0);
                            } catch (Exception e) {
                                if (onFallback != null) onFallback.run();
                            }
                        })
                        .addOnFailureListener(activity, e -> {
                            if (onFallback != null) onFallback.run();
                        });
                return true;
            }
        } catch (Throwable ignored) {
        }
        return false;
    }

    static String extractSignInEmail(final Activity activity, final Intent data) {
        try {
            SignInCredential cred = Identity.getSignInClient(activity).getSignInCredentialFromIntent(data);
            return cred != null ? cred.getId() : null;
        } catch (Throwable ignored) {
            return null;
        }
    }

    static int extractSignInErrorCode(final Activity activity, final Intent data) {
        if (data == null) return -1;
        try {
            Identity.getSignInClient(activity).getSignInCredentialFromIntent(data);
            return 0;
        } catch (ApiException e) {
            return e.getStatusCode();
        } catch (Throwable ignored) {
            return -1;
        }
    }

    static boolean authorizeAccount(final Activity activity, final Account chosenAccount, final int reqCode, final AuthCallback callback) {
        try {
            int gmsStatus = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity);
            if (gmsStatus != ConnectionResult.SUCCESS) {
                return false;
            }
            List<Scope> requestedScopes = Arrays.asList(
                    new Scope("https://www.googleapis.com/auth/drive.appdata"),
                    new Scope("openid"),
                    new Scope("email"),
                    new Scope("profile")
            );
            AuthorizationRequest authRequest = AuthorizationRequest.builder()
                    .setRequestedScopes(requestedScopes)
                    .setAccount(chosenAccount)
                    .build();

            Identity.getAuthorizationClient(activity)
                    .authorize(authRequest)
                    .addOnSuccessListener(activity, result -> {
                        if (result != null && result.hasResolution() && result.getPendingIntent() != null) {
                            try {
                                activity.startIntentSenderForResult(
                                        result.getPendingIntent().getIntentSender(),
                                        reqCode,
                                        null, 0, 0, 0);
                            } catch (Exception e) {
                                if (callback != null) callback.onFallback();
                            }
                        } else if (result != null && result.getAccessToken() != null && !result.getAccessToken().isEmpty()) {
                            if (callback != null) callback.onToken(result.getAccessToken());
                        } else {
                            if (callback != null) callback.onFallback();
                        }
                    })
                    .addOnFailureListener(activity, e -> {
                        if (callback != null) callback.onFallback();
                    });
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    static String extractAuthorizedToken(final Activity activity, final Intent data) {
        try {
            AuthorizationResult authResult = Identity.getAuthorizationClient(activity)
                    .getAuthorizationResultFromIntent(data);
            return authResult != null ? authResult.getAccessToken() : null;
        } catch (Throwable ignored) {
            return null;
        }
    }

    static int extractAuthErrorCode(final Activity activity, final Intent data) {
        if (data == null) return -1;
        try {
            Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data);
            return 0;
        } catch (ApiException e) {
            return e.getStatusCode();
        } catch (Throwable ignored) {
            return -1;
        }
    }

    static boolean refreshTokenSilent(final Activity activity, final String email, final AuthCallback callback) {
        if (email == null || email.isEmpty()) return false;
        try {
            int gmsStatus = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity);
            if (gmsStatus != ConnectionResult.SUCCESS) {
                return false;
            }
            List<Scope> requestedScopes = Arrays.asList(
                    new Scope("https://www.googleapis.com/auth/drive.appdata"),
                    new Scope("openid"),
                    new Scope("email"),
                    new Scope("profile")
            );
            AuthorizationRequest authRequest = AuthorizationRequest.builder()
                    .setRequestedScopes(requestedScopes)
                    .setAccount(new Account(email, "com.google"))
                    .build();

            Identity.getAuthorizationClient(activity)
                    .authorize(authRequest)
                    .addOnSuccessListener(activity, result -> {
                        if (result != null && !result.hasResolution()
                                && result.getAccessToken() != null
                                && !result.getAccessToken().isEmpty()) {
                            if (callback != null) callback.onToken(result.getAccessToken());
                        } else {
                            if (callback != null) callback.onFallback();
                        }
                    })
                    .addOnFailureListener(activity, e -> {
                        if (callback != null) callback.onFallback();
                    });
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    static void signOut(final Activity activity) {
        try {
            Identity.getSignInClient(activity).signOut();
        } catch (Throwable ignored) {
        }
    }
}
