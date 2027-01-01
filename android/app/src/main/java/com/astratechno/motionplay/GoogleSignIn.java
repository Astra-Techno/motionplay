package com.astratechno.motionplay;

import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Handler;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException;
import androidx.credentials.exceptions.GetCredentialUnsupportedException;
import androidx.credentials.exceptions.NoCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/**
 * Android's own "Sign in with Google" sheet (Credential Manager). The page inside the app never sees
 * it: Google refuses sign-in pages in a WebView, and the app gets one short-lived text, the ID token,
 * that only our server can use, once. Nothing of this is loaded before somebody presses the button.
 */
final class GoogleSignIn {
    interface Done {
        /** Main thread, once: the token, or null and why: cancelled, no_google or failed. */
        void done(String idToken, String problem);
    }

    private static final String TAG = "MotionPlay";
    static final String SERVICES = "com.google.android.gms";

    private GoogleSignIn() {}

    /** The version of Google Play services on this device; 0 when missing or switched off. */
    static long services(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(SERVICES, 0);
            if (info.applicationInfo == null || !info.applicationInfo.enabled) return 0;
            return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? info.getLongVersionCode() : oldVersion(info);
        } catch (PackageManager.NameNotFoundException | RuntimeException e) {
            return 0;
        }
    }

    @SuppressWarnings("deprecation")
    private static long oldVersion(PackageInfo info) {
        return info.versionCode;
    }

    /** Main thread. Shows Google's sheet over the app; `stop` takes it away again. */
    static void ask(Activity activity, Handler main, String clientId, String nonce,
            CancellationSignal stop, Done done) {
        try {
            GetCredentialRequest request = new GetCredentialRequest.Builder()
                    .addCredentialOption(new GetSignInWithGoogleOption.Builder(clientId)
                            .setNonce(nonce).build())
                    .build();
            CredentialManager.create(activity).getCredentialAsync(activity, request, stop, main::post,
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse result) {
                            String token = token(result.getCredential());
                            done.done(token, token == null ? "failed" : null);
                        }

                        @Override
                        public void onError(@NonNull GetCredentialException e) {
                            Log.w(TAG, "no Google sign-in: " + e.getClass().getSimpleName());
                            done.done(null, problem(e));
                        }
                    });
        } catch (RuntimeException | LinkageError e) {
            Log.w(TAG, "Google sign-in does not start: " + e.getClass().getSimpleName());
            done.done(null, "no_google");
        }
    }

    private static String token(Credential c) {
        if (!(c instanceof CustomCredential)
                || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
            return null;
        }
        try {
            return GoogleIdTokenCredential.createFrom(c.getData()).getIdToken();
        } catch (Exception e) { // GoogleIdTokenParsingException: Google's answer is newer than we are
            Log.w(TAG, "Google's answer is not readable: " + e.getClass().getSimpleName());
            return null;
        }
    }

    /** What the e-mail code can help with is no_google; what may work when tried again is failed. */
    private static String problem(GetCredentialException e) {
        if (e instanceof GetCredentialCancellationException) return "cancelled";
        if (e instanceof NoCredentialException
                || e instanceof GetCredentialProviderConfigurationException
                || e instanceof GetCredentialUnsupportedException) return "no_google";
        return "failed";
    }

    /** After signing out: whoever signs in next is asked which Google account, as Google wants it. */
    static void forget(Context context, Handler main) {
        try {
            CredentialManager.create(context).clearCredentialStateAsync(
                    new ClearCredentialStateRequest(), null, main::post,
                    new CredentialManagerCallback<Void, ClearCredentialException>() {
                        @Override
                        public void onResult(Void nothing) {
                        }

                        @Override
                        public void onError(@NonNull ClearCredentialException e) {
                            Log.w(TAG, "Google keeps its choice: " + e.getClass().getSimpleName());
                        }
                    });
        } catch (RuntimeException | LinkageError e) {
            Log.w(TAG, "Google keeps its choice: " + e.getClass().getSimpleName());
        }
    }
}
