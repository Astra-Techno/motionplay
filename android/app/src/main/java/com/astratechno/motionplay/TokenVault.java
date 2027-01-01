package com.astratechno.motionplay;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Log;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.Key;
import java.security.KeyStore;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Keeps the sign-in between starts of the app: in the app's own private file, locked with a key that
 * was made inside this device's Android Keystore and never leaves it. A copy of the file is worth
 * nothing anywhere else. Some TV boxes have a keystore that does not work: there the sign-in lasts
 * until the app is closed, and nothing is ever written openly.
 *
 * The installation's number is no secret. It lies beside them as it is: random, made here, and gone
 * with the app.
 *
 * Only the account worker calls it, one at a time; remembers() may be asked from anywhere.
 */
final class TokenVault implements AccountSession.Vault {
    private static final String TAG = "MotionPlay";
    /** Also named in res/xml/transfer_rules.xml: a new phone makes its own. */
    private static final String PREFS = "motionplay-account";
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String KEY = "motionplay-account-1";
    private static final String CIPHER = "AES/GCM/NoPadding";

    private final Context context;
    /** What can't be kept on the disk. */
    private final Map<String, String> memory = new HashMap<>();
    private SharedPreferences prefs;
    /** Null until the key was tried. */
    private volatile Boolean works;

    TokenVault(Context context) {
        this.context = context.getApplicationContext();
    }

    @Override
    public boolean remembers() {
        return !Boolean.FALSE.equals(works);
    }

    @Override
    public String read(String slot) {
        String kept = prefs().getString(slot, null);
        if (AccountSession.INSTALL.equals(slot)) return kept;
        tryKey();
        if (memory.containsKey(slot)) return memory.get(slot);
        if (kept == null || !works) return null;
        try {
            return open(slot, kept);
        } catch (AEADBadTagException | IllegalArgumentException e) {
            // Locked with another key, or damaged: nobody can ever read it again.
            Log.w(TAG, "a kept sign-in is not readable: " + e.getClass().getSimpleName());
            put(slot, null);
            return null;
        } catch (GeneralSecurityException | RuntimeException e) {
            // The keystore is having a bad moment: what lies there may be readable next time.
            Log.w(TAG, "the keystore can't open the sign-in: " + e.getClass().getSimpleName());
            return null;
        }
    }

    @Override
    public void write(String slot, String text) {
        if (AccountSession.INSTALL.equals(slot)) {
            put(slot, text);
            return;
        }
        if (text == null) {
            memory.remove(slot);
            put(slot, null);
            return;
        }
        tryKey();
        if (works) {
            try {
                String locked = lock(slot, text);
                if (text.equals(open(slot, locked)) && put(slot, locked)) {
                    memory.remove(slot);
                    return;
                }
            } catch (GeneralSecurityException | RuntimeException e) {
                Log.w(TAG, "the keystore can't lock the sign-in: " + e.getClass().getSimpleName());
            }
            works = false;
        }
        memory.put(slot, text);
        put(slot, null); // an older one there would only be taken for a stolen one
    }

    /** Once: whether the keystore makes a key, and locks and opens with it. */
    private void tryKey() {
        if (works != null) return;
        try {
            if (key() == null) makeKey();
            works = "probe".equals(open("probe", lock("probe", "probe")));
        } catch (Exception | LinkageError e) {
            // ProviderException, KeyStoreException and worse: every box fails in its own way.
            Log.w(TAG, "no working keystore: " + e.getClass().getSimpleName());
            works = false;
        }
    }

    private static SecretKey key() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance(KEYSTORE);
        store.load(null);
        Key key = store.getKey(KEY, null);
        return key instanceof SecretKey ? (SecretKey) key : null;
    }

    private static void makeKey() throws GeneralSecurityException {
        KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        // No fingerprint or screen lock for it: a TV has neither, and children play alone.
        maker.init(new KeyGenParameterSpec.Builder(KEY,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        maker.generateKey();
    }

    private static String lock(String slot, String text) throws GeneralSecurityException {
        Cipher c = Cipher.getInstance(CIPHER);
        c.init(Cipher.ENCRYPT_MODE, needKey()); // the keystore picks a new random start each time
        c.updateAAD(slot.getBytes(StandardCharsets.UTF_8));
        byte[] locked = c.doFinal(text.getBytes(StandardCharsets.UTF_8));
        Base64.Encoder b = Base64.getEncoder();
        return b.encodeToString(c.getIV()) + "." + b.encodeToString(locked);
    }

    private static String open(String slot, String kept) throws GeneralSecurityException {
        int dot = kept.indexOf('.');
        if (dot < 0) throw new IllegalArgumentException("not ours");
        Base64.Decoder b = Base64.getDecoder();
        byte[] start = b.decode(kept.substring(0, dot));
        byte[] locked = b.decode(kept.substring(dot + 1));
        Cipher c = Cipher.getInstance(CIPHER);
        c.init(Cipher.DECRYPT_MODE, needKey(), new GCMParameterSpec(128, start));
        c.updateAAD(slot.getBytes(StandardCharsets.UTF_8));
        return new String(c.doFinal(locked), StandardCharsets.UTF_8);
    }

    private static SecretKey needKey() throws GeneralSecurityException {
        try {
            SecretKey key = key();
            if (key == null) throw new GeneralSecurityException("no key");
            return key;
        } catch (IOException e) {
            throw new GeneralSecurityException(e);
        }
    }

    private SharedPreferences prefs() {
        if (prefs == null) prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return prefs;
    }

    /** On the disk before this returns: a power cut then loses at most a pair nobody has used. */
    @SuppressLint("ApplySharedPref")
    private boolean put(String slot, String value) {
        SharedPreferences.Editor e = prefs().edit();
        if (value == null) {
            if (!prefs().contains(slot)) return true;
            e.remove(slot);
        } else {
            e.putString(slot, value);
        }
        return e.commit();
    }
}
