import groovy.json.JsonSlurper
import java.util.Properties

plugins {
    id("com.android.application")
}

// The product's name, in one place: gradle.properties. Every name the app shows comes from it.
val productName = providers.gradleProperty("productName").get()

// `-Plearning` builds the learning test app: its own id, name and picture, so that it sits beside
// MoveNWow on the same device instead of replacing it. Without it nothing changes.
val learning = providers.gradleProperty("learning").isPresent
// `-PringRivals` does the same for the boxing game's test app.
val ringRivals = providers.gradleProperty("ringRivals").isPresent
val ownApp = learning || ringRivals

// The Update button (Updater.java) compares builds by the time they were made, in seconds. The
// workflow sets it; a build made by hand is 0, which is never called old. `-PmainBuild` marks the
// app everyone gets; every other build says it is a test app and can always go back to that one.
val buildTime = providers.gradleProperty("buildTime").orNull?.toLong() ?: 0L
val mainBuild = providers.gradleProperty("mainBuild").isPresent
// The version people see, such as 1.4: main's workflow counts it (scripts/app-version.sh). A test app
// has none, and nothing compares it.
val appVersion = providers.gradleProperty("appVersion").orNull?.takeIf { mainBuild } ?: "test"

// `-Pcommercial` builds the Commercial Edition: an app of its own beside the free one, whose phone
// link takes only phones that scanned the TV's code (see docs/android-app.md, "Builds").
val commercial = providers.gradleProperty("commercial").isPresent
require(!(ownApp && commercial)) { "Choose one of -Plearning, -PringRivals and -Pcommercial." }
// `-Pstore` leaves out everything about installing its own updates: app stores do that themselves.
val store = providers.gradleProperty("store").isPresent

// The public keys (base64, comma between) that the commercial app's signed update news must match
// (docs/commercial-edition/DEPLOYMENT_GUIDE.md). Not a secret. Empty, as now: no updates in the app.
val updateKeys = providers.gradleProperty("updateKeys").orNull ?: ""

// Licences (docs/commercial-edition/LICENSING_GUIDE.md): the public keys (base64, comma between) they
// are signed with. Empty, as now: no licence is asked for, and nothing is limited. `licenceWithdrawn`
// is the signed list of the ones taken back, `licenceServer` the https address that renews leases.
val licenceKeys = if (commercial) providers.gradleProperty("licenceKeys").orNull ?: "" else ""
val licenceWithdrawn = if (commercial) providers.gradleProperty("licenceWithdrawn").orNull ?: "" else ""
val licenceServer = if (commercial) providers.gradleProperty("licenceServer").orNull ?: "" else ""

// Where the button looks: our own website, which every main build puts itself on, and the names of the
// app and of the text about it there. The learning and the boxing app have none: they are other apps.
// `-PupdatePage=` and the others are for the test of the button (.github/workflows/update-button.yml).
// Sold devices read signed news instead, from the page that begins like this and ends with the
// channel (stable or beta); `-PcommercialPages=` puts that on a server of our own.
val github = "https://github.com/Astra-Techno/motionplay/releases/download/"
val commercialPages = providers.gradleProperty("commercialPages").orNull ?: "${github}android-commercial-"
val updatePage = when {
    ownApp || store -> ""
    commercial -> if (updateKeys.isEmpty()) "" else commercialPages
    else -> providers.gradleProperty("updatePage").orNull ?: "https://movenwow.com/"
}
val updateFile = providers.gradleProperty("updateFile").orNull ?: "movenwow.apk"
val updateAbout = providers.gradleProperty("updateAbout").orNull ?: "movenwow-version.txt"
// GitHub hands its files on to a store of its own.
val updateStore = providers.gradleProperty("updateStore").orNull
    ?: if (updatePage.startsWith(github)) ".githubusercontent.com" else ""
// What the TV's QR code page offers a phone without the app. It must be an app that this TV's link
// takes: a commercial TV needs the commercial app on the phone. Empty: the phone's app store.
val cameraApk = when {
    store -> ""
    commercial -> commercialPages + (if (updateKeys.isEmpty()) "test" else "stable") + "/motionplay-commercial.apk"
    else -> "https://movenwow.com/movenwow.apk"
}

// Android installs only a higher number over a lower one. The commercial app counts the minutes
// since 2026 began, so every build is higher than the one before, and nobody can be given an old
// one as new. The free app stays at 1 on purpose (see below).
val minutes = ((buildTime - 1_767_225_600L) / 60).coerceIn(1L, 2_000_000_000L).toInt()

// The commercial app's own key, never in the repository: from environment variables (GitHub's
// protected secrets) or from android/release-signing.properties, which Git leaves out.
val signing = Properties().apply {
    val file = rootProject.file("release-signing.properties")
    if (file.exists()) file.inputStream().use { load(it) }
    for (name in listOf(
        "MOTIONPLAY_KEYSTORE", "MOTIONPLAY_KEYSTORE_PASSWORD",
        "MOTIONPLAY_KEY_ALIAS", "MOTIONPLAY_KEY_PASSWORD"
    )) {
        val value = providers.environmentVariable(name).orNull
        if (!value.isNullOrEmpty()) setProperty(name, value)
    }
}
// The release workflow builds without the key and signs in a job of its own, where no package's
// scripts run: `-PsignLater`.
val signLater = providers.gradleProperty("signLater").isPresent
val hasReleaseKey = signing.getProperty("MOTIONPLAY_KEYSTORE")?.let { rootProject.file(it).exists() } ?: false

// Accounts (Account.java): the server's address and Google's number for the website, both public,
// from config/accounts.json. An empty address: no accounts, and the app is as it was before.
// `-PaccountsApi=` and `-PgoogleWebClientId=` put others in their place for a test. AccountConfig.java
// has the same rules and its tests. Only a test build may speak to this very computer without https.
val accounts = providers.fileContents(rootProject.layout.projectDirectory.file("../config/accounts.json"))
    .asText.orNull?.let { JsonSlurper().parseText(it) as Map<*, *> } ?: emptyMap<Any, Any>()
val accountsTest = providers.gradleProperty("accountsApi").orNull
val accountsApi = (accountsTest ?: accounts["api"]?.toString() ?: "").trim().removeSuffix("/")
val accountsHere = accountsTest != null &&
    Regex("http://(10\\.0\\.2\\.2|127\\.0\\.0\\.1|localhost)(:[0-9]{2,5})?(/[a-z0-9-]+)*/v1").matches(accountsApi)
val accountsSafe = Regex(
    "https://[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(/[a-z0-9-]+)*/v1"
).matches(accountsApi)
if (accountsApi.isNotEmpty() && !accountsSafe && !accountsHere) {
    throw GradleException(
        "The accounts address must look like https://api.example.com/v1 (config/accounts.json): $accountsApi"
    )
}
// Google knows the main app by its id and key. The test apps and the commercial app are others to it, so
// they offer the e-mail code only.
val googleWebClientId = if (ownApp || commercial || providers.gradleProperty("paintWorld").isPresent) "" else
    (providers.gradleProperty("googleWebClientId").orNull ?: accounts["googleWebClientId"]?.toString() ?: "").trim()
if (googleWebClientId.isNotEmpty() &&
    !Regex("[0-9]+-[a-z0-9]+\\.apps\\.googleusercontent\\.com").matches(googleWebClientId)
) {
    throw GradleException("This is no Google client id for a website: $googleWebClientId")
}

android {
    namespace = "com.astratechno.motionplay"
    compileSdk = 36

    defaultConfig {
        applicationId =
            if (commercial) "com.astratechno.motionplay.commercial" else "com.astratechno.motionplay"
        minSdk = 26
        targetSdk = 36
        // The free app: always 1. Android refuses to install a lower number, and a test app or an older app must
        // still install over a newer one (the way back before a party). BUILD tells them apart.
        versionCode = if (commercial) minutes else 1
        versionName = if (commercial) "1.0.0" else appVersion
        manifestPlaceholders["appName"] = when {
            learning -> "$productName Learning (test)"
            ringRivals -> "@string/app_name" // its own resources, in two languages
            commercial -> "$productName Commercial"
            else -> productName
        }
        buildConfigField("String", "PRODUCT_NAME", "\"$productName\"")
        buildConfigField("boolean", "COMMERCIAL", "$commercial")
        // Version 1 of the phone link has no proof of who is talking: only where older apps are about.
        buildConfigField("boolean", "LINK_V1", "${!commercial}")
        buildConfigField("String", "CAMERA_APK_URL", "\"$cameraApk\"")
        buildConfigField("String", "UPDATE_KEYS", "\"$updateKeys\"")
        buildConfigField("String", "LICENCE_KEYS", "\"$licenceKeys\"")
        buildConfigField("String", "LICENCE_WITHDRAWN", "\"$licenceWithdrawn\"")
        buildConfigField("String", "LICENCE_SERVER", "\"$licenceServer\"")
        buildConfigField("long", "BUILD", "${buildTime}L")
        buildConfigField("boolean", "MAIN_BUILD", "$mainBuild")
        buildConfigField("String", "UPDATE_PAGE", "\"$updatePage\"")
        buildConfigField("String", "UPDATE_FILE", "\"$updateFile\"")
        buildConfigField("String", "UPDATE_ABOUT", "\"$updateAbout\"")
        buildConfigField("String", "UPDATE_STORE", "\"$updateStore\"")
        buildConfigField("String", "ACCOUNTS_API", "\"$accountsApi\"")
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"$googleWebClientId\"")
        // Phones and ARM TV boxes. Leaving out x86 keeps MediaPipe's native code out twice.
        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a")
        }
    }

    // One fixed test key for every build (the standard Android debug key settings, not a
    // secret): a new build then installs over the last one instead of needing an uninstall.
    signingConfigs {
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
            enableV1Signing = true
            enableV2Signing = true
            enableV3Signing = true
        }
        if (hasReleaseKey) {
            create("release") {
                storeFile = rootProject.file(signing.getProperty("MOTIONPLAY_KEYSTORE"))
                storePassword = signing.getProperty("MOTIONPLAY_KEYSTORE_PASSWORD")
                keyAlias = signing.getProperty("MOTIONPLAY_KEY_ALIAS")
                keyPassword = signing.getProperty("MOTIONPLAY_KEY_PASSWORD")
            }
        }
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        debug {
            applicationIdSuffix = when {
                learning -> ".learning.debug"
                ringRivals -> ".ringrivals.debug"
                else -> ".debug"
            }
            signingConfig = signingConfigs.getByName("debug")
            // Signed with the test key that is in the repository: for trying, never for a customer.
            if (commercial) manifestPlaceholders["appName"] = "$productName Commercial (test)"
        }
        // Only the commercial app has one (checked below). Not debuggable, signed with its own key.
        getByName("release") {
            isDebuggable = false
            isMinifyEnabled = false
            if (hasReleaseKey) signingConfig = signingConfigs.getByName("release")
        }
    }

    if (learning) sourceSets.getByName("debug").res.srcDir("src/learning/res")
    if (ringRivals) sourceSets.getByName("debug").res.srcDir("src/ringrivals/res")
    if (commercial) {
        sourceSets.getByName("debug").res.srcDir("src/commercial/res")
        sourceSets.getByName("release").res.srcDir("src/commercial/res")
    }
    // The page for the operator's phone (ConsoleServer.java). Not under src/main/assets, which
    // `npm run android:assets` makes anew each time.
    if (commercial) sourceSets.getByName("main").assets.srcDir("src/console/assets")
    // Updater.java: the real one, or for app stores one that only says "off".
    sourceSets.getByName("main").java.srcDir(if (store) "src/store/java" else "src/site/java")
    if (store) {
        // Takes the permission to install apps, and the file provider for it, out of the manifest.
        sourceSets.getByName("debug").manifest.srcFile("src/store/AndroidManifest.xml")
        sourceSets.getByName("release").manifest.srcFile("src/store/AndroidManifest.xml")
    }
    // Android refuses http unless the app says so. Only a test against this computer does.
    if (accountsHere) sourceSets.getByName("debug").manifest.srcFile("src/accountstest/AndroidManifest.xml")

    // Compressed native libraries that Android unpacks on install: the most widely accepted
    // layout for sideloaded APKs, and a smaller download.
    packaging {
        jniLibs {
            useLegacyPackaging = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // The pose model is read straight from the APK; keep it (and the game wasm) uncompressed.
    androidResources {
        noCompress += listOf("task", "wasm")
    }
}

// `-PpaintWorld` makes Paint Your World's test app in the same way as `-Plearning`: its own id, name
// and pictures, beside MoveNWow, and no Update button (it is another app). Without it nothing
// changes. All of it is in this one place.
if (providers.gradleProperty("paintWorld").isPresent) {
    android {
        buildTypes {
            debug {
                applicationIdSuffix = ".paintworld.debug"
                // A build type's field wins over the same field in defaultConfig.
                buildConfigField("String", "UPDATE_PAGE", "\"\"")
                manifestPlaceholders["appName"] = "@string/app_name"
            }
        }
        sourceSets.getByName("debug").res.srcDir("src/paintworld/res")
    }
}

dependencies {
    implementation("androidx.activity:activity:1.12.3")
    implementation("androidx.webkit:webkit:1.16.0")
    implementation("androidx.camera:camera-core:1.6.2")
    implementation("androidx.camera:camera-camera2:1.6.2")
    implementation("androidx.camera:camera-lifecycle:1.6.2")
    implementation("com.google.mediapipe:tasks-vision:1.2.3")
    // "Sign in with Google" the way Android does it (GoogleSignIn.java). Touched only when pressed.
    implementation("androidx.credentials:credentials:1.6.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.6.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.2.1")
    testImplementation("junit:junit:4.13.2")
}

// The games and the model come from the web build: `npm run android:assets` copies them.
val webIndex = file("src/main/assets/web/index.html")
val poseModel = file("src/main/assets/models/pose_landmarker_lite.task")
tasks.matching { it.name == "preBuild" }.configureEach {
    doFirst {
        if (!webIndex.exists() || !poseModel.exists()) {
            throw GradleException(
                "Web games or pose model missing. Run `npm run build && npm run android:assets` first."
            )
        }
    }
}

// A release that could not be sold is stopped at once, with the reason.
tasks.matching { it.name == "preReleaseBuild" }.configureEach {
    val problem = when {
        !commercial -> "Only the commercial app has a release build: add -Pcommercial."
        buildTime <= 0L -> "A release needs its time: add -PbuildTime=\$(date -u +%s)."
        !hasReleaseKey && !signLater -> "No key to sign the release with. Set MOTIONPLAY_KEYSTORE (the key file), " +
            "MOTIONPLAY_KEYSTORE_PASSWORD, MOTIONPLAY_KEY_ALIAS and MOTIONPLAY_KEY_PASSWORD, or put " +
            "them into android/release-signing.properties. " +
            "See docs/commercial-edition/DEPLOYMENT_GUIDE.md."
        else -> null
    }
    doFirst {
        if (problem != null) throw GradleException(problem)
    }
}
