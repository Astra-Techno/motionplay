plugins {
    id("com.android.application")
}

// `-Plearning` builds the learning test app: its own id, name and picture, so that it sits beside
// MotionPlay on the same device instead of replacing it. Without it nothing changes.
val learning = providers.gradleProperty("learning").isPresent

android {
    namespace = "com.astratechno.motionplay"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.astratechno.motionplay"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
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

    buildTypes {
        debug {
            applicationIdSuffix = if (learning) ".learning.debug" else ".debug"
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    if (learning) sourceSets.getByName("debug").res.srcDir("src/learning/res")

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
