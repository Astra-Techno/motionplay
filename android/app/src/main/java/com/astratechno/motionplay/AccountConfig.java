package com.astratechno.motionplay;

import java.util.regex.Pattern;

/**
 * Where the account server is, and whether what was built in makes sense. android/app/build.gradle.kts
 * checks the same when the app is built; here a wrong address means accounts are off, never a call to
 * a strange place.
 */
final class AccountConfig {
    /** The address with its /v1: https://api.example.com/v1 or https://www.example.com/api/v1. */
    private static final Pattern SAFE = Pattern.compile(
            "https://[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(/[a-z0-9-]+)*/v1");
    /** This very computer (from an emulator it is 10.0.2.2). Only a build with -PaccountsApi has one. */
    private static final Pattern HERE = Pattern.compile(
            "http://(10\\.0\\.2\\.2|127\\.0\\.0\\.1|localhost)(:[0-9]{2,5})?(/[a-z0-9-]+)*/v1");
    private static final Pattern GOOGLE = Pattern.compile(
            "[0-9]+-[a-z0-9]+\\.apps\\.googleusercontent\\.com");
    private static final Pattern VERSION = Pattern.compile("\\d{1,4}(\\.\\d{1,5}){1,2}");

    private AccountConfig() {}

    /** The address without a slash at its end, or "": accounts are off. */
    static String address(String built) {
        if (built == null) return "";
        String a = built.trim();
        if (a.endsWith("/")) a = a.substring(0, a.length() - 1);
        return SAFE.matcher(a).matches() || HERE.matcher(a).matches() ? a : "";
    }

    static String googleClient(String built) {
        return built != null && GOOGLE.matcher(built.trim()).matches() ? built.trim() : "";
    }

    /** "1.4", or "" for a test build, whose version is a word. */
    static String version(String name) {
        return name != null && VERSION.matcher(name).matches() ? name : "";
    }
}
