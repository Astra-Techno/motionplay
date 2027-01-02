import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
}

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
// Where the button looks: our own website, which every main build puts itself on, and the names of the
// app and of the text about it there. The learning and the boxing app have none: they are other apps.
// `-PupdatePage=` and the others are for the test of the button (.github/workflows/update-button.yml).
val updatePage = if (ownApp) "" else providers.gradleProperty("updatePage").orNull ?: "https://movenwow.com/"
val updateFile = providers.gradleProperty("updateFile").orNull ?: "movenwow.apk"
val updateAbout = providers.gradleProperty("updateAbout").orNull ?: "movenwow-version.txt"
val updateStore = providers.gradleProperty("updateStore").orNull ?: ""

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
// Google knows the main app by its id and key. The games' own test apps are other apps to it, so
// they offer the e-mail code only.
val googleWebClientId = if (ownApp || providers.gradleProperty("paintWorld").isPresent) "" else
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
        applicationId = "com.astratechno.motionplay"
        minSdk = 26
        targetSdk = 36
        // Always 1: Android refuses to install a lower number, and a test app or an older app must
        // still install over a newer one (the way back before a party). BUILD tells them apart.
        versionCode = 1
        versionName = appVersion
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
        }
    }

    if (learning) sourceSets.getByName("debug").res.srcDir("src/learning/res")
    if (ringRivals) sourceSets.getByName("debug").res.srcDir("src/ringrivals/res")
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
