plugins {
    id("com.android.application") version "8.7.3"
    id("org.jetbrains.kotlin.android") version "2.0.21"
    id("com.google.devtools.ksp") version "2.0.21-1.0.28"
}

android {
    namespace = "ve.movicaracas.unc.edge"
    compileSdk = 35

    defaultConfig {
        applicationId = "ve.movicaracas.unc.edge"
        minSdk = 28
        targetSdk = 35
        versionCode = 8
        versionName = "1.7-piloto-usb"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    androidResources { noCompress += "tflite" }
    packaging {
        jniLibs.keepDebugSymbols += listOf("**/libmediapipe_tasks_vision_jni.so", "**/libdatastore_shared_counter.so")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.datastore:datastore-preferences:1.1.1")
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-exoplayer-rtsp:1.5.1")
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    implementation("com.google.mediapipe:tasks-vision:0.10.26.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
}

ksp { arg("room.schemaLocation", layout.projectDirectory.dir("schemas").asFile.path) }

tasks.withType<Test>().configureEach {
    systemProperty("robolectric.dependency.repo.url", "https://repo.maven.apache.org/maven2")
}

val pilotRoot = rootProject.projectDir.resolve("../..").canonicalFile
val pilotDist = pilotRoot.resolve("dist")
val buildPilotWeb by tasks.registering(Exec::class) {
    workingDir(pilotRoot)
    inputs.dir(pilotRoot.resolve("src"))
    inputs.dir(pilotRoot.resolve("public"))
    inputs.file(pilotRoot.resolve("scripts/build.cjs"))
    inputs.files(pilotRoot.resolve("package.json"),pilotRoot.resolve("package-lock.json"))
    outputs.dir(pilotDist)
    if (System.getProperty("os.name").startsWith("Windows")) {
        commandLine("cmd.exe", "/d", "/c", "npm.cmd", "run", "build")
    } else {
        commandLine("npm", "run", "build")
    }
}
val bundledPilot = layout.buildDirectory.dir("generated/pilot-assets")
val bundlePilotWeb by tasks.registering(Sync::class) {
    dependsOn(buildPilotWeb)
    from(pilotDist) { into("pilot") }
    into(bundledPilot)
}
android.sourceSets.named("main") { assets.srcDir(bundledPilot) }
tasks.named("preBuild") { dependsOn(bundlePilotWeb) }
