package org.polygot.app;

import android.accounts.Account;
import android.app.Activity;
import android.content.Intent;

/**
 * Pure FOSS / F-Droid flavor helper.
 * Contains zero proprietary Google Play Services dependencies and delegates
 * optional Google Drive backup strictly to standard browser OAuth 2.0 + PKCE.
 * App updates are managed externally by F-Droid / IzzyOnDroid / Obtainium.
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

    private FlavorHelper() {}

    static boolean isFossFlavor() {
        return true;
    }

    static String getDistribution() {
        return "fdroid";
    }

    static boolean supportsDirectInstall() {
        return false;
    }

    static void startDirectApkInstall(final Activity activity, final String apkUrl, final UpdateProgressCallback callback) {
        if (callback != null) {
            callback.onProgress("error", 0, "Updates are managed by your app store (F-Droid).");
            callback.onFinished();
        }
    }

    static void cleanupInstallReceiver(final Activity activity) {
        // No direct APK installer in pure FOSS flavor.
    }

    static boolean startSignInSheet(final Activity activity, final String serverClientId, final int reqCode, final Runnable onFallback) {
        return false;
    }

    static String extractSignInEmail(final Activity activity, final Intent data) {
        return null;
    }

    static int extractSignInErrorCode(final Activity activity, final Intent data) {
        return -1;
    }

    static boolean authorizeAccount(final Activity activity, final Account chosenAccount, final int reqCode, final AuthCallback callback) {
        return false;
    }

    static String extractAuthorizedToken(final Activity activity, final Intent data) {
        return null;
    }

    static int extractAuthErrorCode(final Activity activity, final Intent data) {
        return -1;
    }

    static boolean refreshTokenSilent(final Activity activity, final String email, final AuthCallback callback) {
        return false;
    }

    static void signOut(final Activity activity) {
        // Pure FOSS flavor clears local OAuth prefs in MainActivity; no GMS session exists.
    }
}
