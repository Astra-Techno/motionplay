package com.astratechno.motionplay;

import android.annotation.SuppressLint;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Log;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.cert.Certificate;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Base64;

/**
 * This device's own key pair (P-256). Its private half is made in the Android Keystore and never
 * leaves it. Some cheap boxes have a Keystore that fails: there the pair is kept in the app's own
 * folder instead (`inHardwareStore` false), which somebody with full access to the box could copy.
 *
 * The device's code comes from the public half. That half is remembered, so a Keystore that fails
 * for once does not change the code, and with it the licence.
 */
final class DeviceKey implements HttpLicenceServer.Signer {
    private static final String TAG = "MotionPlay";
    private static final String ALIAS = "motionplay-device";
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String PUBLIC = "public";
    private static final String PRIVATE = "private"; // only where the Keystore fails

    private final SharedPreferences prefs;
    private byte[] spki;

    /** Takes up to a second the first time: not on the main thread. */
    DeviceKey(SharedPreferences prefs) {
        this.prefs = prefs;
        spki = bytes(prefs.getString(PUBLIC, null));
        try {
            if (spki != null && prefs.contains(PRIVATE)) return;
            byte[] kept = keptInStore();
            if (kept == null) kept = makeInStore();
            remember(kept, null);
        } catch (Exception e) { // some boxes throw what the documentation does not name
            Log.w(TAG, "no key from the Keystore", e);
            if (spki == null) makeByHand();
        }
    }

    private static byte[] keptInStore() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance(KEYSTORE);
        store.load(null);
        Certificate c = store.getCertificate(ALIAS);
        return c == null ? null : c.getPublicKey().getEncoded();
    }

    private static byte[] makeInStore() throws GeneralSecurityException {
        KeyPairGenerator g =
                KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, KEYSTORE);
        g.initialize(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN)
                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .build());
        return g.generateKeyPair().getPublic().getEncoded();
    }

    private void makeByHand() {
        try {
            KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
            g.initialize(new ECGenParameterSpec("secp256r1"));
            KeyPair pair = g.generateKeyPair();
            remember(pair.getPublic().getEncoded(), pair.getPrivate().getEncoded());
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e); // every Android has it
        }
    }

    @SuppressLint("ApplySharedPref") // a TV box may be unplugged the next moment
    private void remember(byte[] publicHalf, byte[] privateHalf) {
        boolean same = java.util.Arrays.equals(spki, publicHalf);
        spki = publicHalf;
        if (same) return;
        SharedPreferences.Editor e = prefs.edit()
                .putString(PUBLIC, Base64.getEncoder().encodeToString(publicHalf));
        if (privateHalf == null) e.remove(PRIVATE);
        else e.putString(PRIVATE, Base64.getEncoder().encodeToString(privateHalf));
        e.commit();
    }

    private static byte[] bytes(String text) {
        try {
            return text == null ? null : Base64.getDecoder().decode(text);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    String code() {
        return DeviceCode.of(spki);
    }

    boolean inHardwareStore() {
        return !prefs.contains(PRIVATE);
    }

    @Override
    public byte[] publicKey() {
        return spki.clone();
    }

    @Override
    public byte[] sign(byte[] data) throws IOException {
        try {
            PrivateKey key;
            byte[] byHand = bytes(prefs.getString(PRIVATE, null));
            if (byHand != null) {
                key = KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(byHand));
            } else {
                KeyStore store = KeyStore.getInstance(KEYSTORE);
                store.load(null);
                key = (PrivateKey) store.getKey(ALIAS, null);
            }
            Signature s = Signature.getInstance("SHA256withECDSA");
            s.initSign(key);
            s.update(data);
            return s.sign();
        } catch (GeneralSecurityException | RuntimeException e) {
            throw new IOException(e);
        }
    }
}
