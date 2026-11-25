# FoodRhythm — Android APK build steps

## Published app address

**https://app-improvement-garden.lovable.app**

This address returned HTTP 200 when checked on November 22, 2026. Open it on your phone before building. Do not use the Lovable preview address.

These steps build a test APK from the existing packaging kit on your computer. No APK has been compiled or device-tested here. The app loads the hosted FoodRhythm website and requires internet access; its AI and account syncing remain hosted.

## 1. Install the tools

- Node.js 22 or newer, including npm.
- A current Android Studio supporting Android SDK 36.
- In Android Studio's SDK Manager, install Android SDK Platform 36, Android SDK Build-Tools 36.x and Android SDK Platform-Tools. Accept any requested SDK licenses.
- Set Android Studio's **Gradle JDK** to JDK 21 (Settings → Build, Execution, Deployment → Build Tools → Gradle). For command-line builds, set `JAVA_HOME` to that JDK and verify `java -version` reports 21.
- An Android phone running Android 7.0 or newer (API 24+).

## 2. Extract and configure the kit

Extract the packaging ZIP and open a terminal in the extracted `FitTrack-Mobile` folder, the folder containing `package.json`. If using the project source instead, open its `mobile` folder.

Run these commands in that folder on Windows, macOS or Linux:

```sh
npm install
npm run configure -- https://app-improvement-garden.lovable.app
npm run sync
npm run android
```

`npm run android` opens the Android project in Android Studio. Let its Gradle sync finish and allow it to install any required SDK components.

Before building, confirm `capacitor.config.json` contains:

```json
"server": {
  "url": "https://app-improvement-garden.lovable.app",
  "cleartext": false
}
```

This is a fragment, not a replacement for the full configuration. The configure command preserves the application ID, name and other settings. It defaults to `app.fittrack.mobile` and `FoodRhythm`.

## 3. Build the test APK

### Android Studio — simplest option

Choose **Build → Generate App Bundles or APKs → Generate APKs** (some versions label this **Build APK(s)**). Use the **debug** build variant. Wait for the success notification, then choose **Locate**.

### Terminal alternative

After Android Studio has configured the SDK, open a terminal in the kit's `android` folder.

macOS / Linux:

```sh
chmod +x gradlew
./gradlew assembleDebug
```

Windows PowerShell:

```powershell
.\gradlew.bat assembleDebug
```

Both methods produce:

```text
FitTrack-Mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

Gradle automatically signs this test APK with a development key. It is for device verification, not a production release.

## 4. Install on your Android phone

**File transfer:** copy `app-debug.apk` to your phone, open it in Files, and allow installation from that source when Android prompts. Turn that permission off again after installation.

**USB alternative:** enable Developer options and USB debugging, connect the phone, approve the debugging prompt, and run the following from the kit's `android` folder with Android SDK Platform-Tools on your PATH:

```sh
adb devices
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Use only your own computer for USB debugging. If Android reports incompatible signatures from a previous FoodRhythm build, sync any local meals before uninstalling the old app; uninstalling removes its device-local data. Then install the new APK.

## 5. Verify on the device

- Open FoodRhythm with internet access and confirm Today loads rather than the setup placeholder.
- For initial testing use email/password sign-in. Google and Lovable sign-in inside the embedded browser have not been validated; a native browser/deep-link sign-in flow is not included in this starter.
- Allow camera access, scan a real packaged-food barcode, correct the portion, log it and confirm it appears on Today. Also check manual barcode entry and camera-permission denial/recovery.
- Upload a meal photo and confirm AI-estimated quantities remain visibly marked until you confirm them.
- Sign into the same account on another device or the published website; verify meal edits/deletions, saved profile and SaviAI conversation sync. Sign out and confirm account meals and conversation are hidden.
- Device-local website meals do not automatically appear in the APK's separate storage. Sync them to your account on the website first; import guest meals only after confirming they are yours.

## Troubleshooting

- **SDK location not found:** open the Android project in Android Studio and configure its SDK location. Do not commit the computer-specific `local.properties` file.
- **Java version error:** use JDK 21 for both Gradle and the terminal; check `JAVA_HOME` and `java -version`.
- **Missing SDK or license:** install the requested package through SDK Manager and accept its license, then retry.
- **App shows the setup placeholder or wrong address:** run the configure and sync commands again in the kit folder, rebuild and reinstall.
- **Website works but APK camera/sign-in fails:** this requires real-device native testing; an APK build alone does not establish those flows work.

## Signed release and sharing

For a shareable release APK, use **Build → Generate Signed App Bundle or APK → APK** in Android Studio. Create or select your own signing keystore, choose the release variant and retain the keystore/password securely outside source control. The current project does not configure release signing automatically; do not distribute an unsigned `assembleRelease` output.

For Google Play, choose **Android App Bundle (AAB)** instead. Store release also needs app icons, privacy/data-safety declarations and review; approval is not guaranteed for a hosted-web wrapper.

A download QR code is useful only after the actual APK is hosted at a trusted HTTPS download address. A QR for the FoodRhythm website opens the website, not an APK installer.