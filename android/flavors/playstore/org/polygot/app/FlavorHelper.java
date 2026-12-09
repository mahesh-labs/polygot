package org.polygot.app;

import android.accounts.Account;
import android.app.Activity;
import android.content.Intent;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.GetSignInIntentRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.auth.api.identity.SignInCredential;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import java.util.Arrays;
import java.util.List;

/**
 * Google Play Store flavor helper.
 * Keeps native Google Play Services sign-in & Drive backup while disabling direct APK
 * self-installation and background GitHub release polling (Google Play manages updates).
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
        return false;
    }

    static String getDistribution() {
        return "playstore";
    }

    static boolean supportsDirectInstall() {
        return false;
    }

    static void startDirectApkInstall(final Activity activity, final String apkUrl, final UpdateProgressCallback callback) {
        if (callback != null) {
            callback.onProgress("error", 0, "Updates are managed by Google Play.");
            callback.onFinished();
        }
    }

    static void cleanupInstallReceiver(final Activity activity) {
        // No direct APK installer in Play Store flavor.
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
