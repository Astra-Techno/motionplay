plugins {
    id("com.android.application")
}

// `-Plearning` builds the learning test app: its own id, name and picture, so that it sits beside
// MotionPlay on the same device instead of replacing it. Without it nothing changes.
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
// The release page and file the button installs from. The learning and the boxing app
// have none: they are other apps.
val updateTag = if (ownApp) "" else providers.gradleProperty("updateTag").orNull ?: "android-latest"
val updateFile = providers.gradleProperty("updateFile").orNull ?: "motionplay-debug.apk"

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
        buildConfigField("String", "UPDATE_TAG", "\"$updateTag\"")
        buildConfigField("String", "UPDATE_FILE", "\"$updateFile\"")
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
// and pictures, beside MotionPlay, and no Update button (it is another app). Without it nothing
// changes. All of it is in this one place.
if (providers.gradleProperty("paintWorld").isPresent) {
    android {
        buildTypes {
            debug {
                applicationIdSuffix = ".paintworld.debug"
                // A build type's field wins over the same field in defaultConfig.
                buildConfigField("String", "UPDATE_TAG", "\"\"")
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
