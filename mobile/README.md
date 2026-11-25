# FoodRhythm Android and iPhone packaging

This is a Capacitor native shell for the hosted FoodRhythm app, not an APK or IPA. It uses the same hosted app for server-side AI, sign-in and private meal syncing; do not copy the TanStack server build into a phone app. An internet connection is required to load the hosted app. Existing device-local web logs do not automatically move into the native app's separate storage; sign in and sync them first.

## Connect to FoodRhythm

1. Use FoodRhythm's published HTTPS address: `https://app-improvement-garden.lovable.app` (not the preview address).
2. Install Node.js 22 or newer and run `npm install` in this folder.
3. Run `npm run configure -- https://app-improvement-garden.lovable.app`.
4. Run `npm run sync`.

The provisional application ID is `app.fittrack.mobile`. Replace it in the config and native projects before store registration if you have a company-owned identifier. Do not put secret API keys in this shell.

## Android APK

See [Android APK build steps](ANDROID-APK-BUILD.md) for exact setup, build, installation and device checks using the published FoodRhythm address.

Install Android Studio and the SDK/JDK required by the generated project. Open this folder's `android` project with `npm run android`. Let Gradle sync, connect an Android phone, and run the app.

For a test APK: Android Studio → Build → Generate App Bundles or APKs → Generate APKs. The debug APK is normally at `android/app/build/outputs/apk/debug/app-debug.apk`. Or run `./gradlew assembleDebug` from `android` after configuring the SDK. Android may ask you to allow installation from that download source.

For release distribution: Build → Generate Signed App Bundle or APK. Create and safely retain your private signing keystore outside source control. Google Play uses a signed AAB. Use your own Play Console account and complete its privacy/data-safety forms.

## iPhone IPA

You need a Mac, Xcode and your Apple signing identity. Open with `npm run ios`, select your development team and unique bundle identifier, and test on your iPhone. A free Apple account can support limited personal-device development installation; it is not public IPA distribution.

For distribution, use Xcode → Product → Archive → Distribute App. A paid Apple Developer account is required for TestFlight/App Store distribution, or an eligible ad-hoc export for registered devices. A bare IPA link or QR code cannot install on arbitrary iPhones. Share a TestFlight invitation after Apple processing instead.

## Camera and barcode checklist

Both native projects include camera permission descriptions/permissions. Test barcode scanning and photo upload on real Android and iPhone devices, allow camera access, and check permission denial/recovery. Verify email sign-in, sign-out, sync between two devices, and manual barcode entry. Google/Lovable sign-in needs real-device validation: embedded webview provider policies may require a native browser/deep-link flow. That flow is not implemented in this starter, so use email/password during initial native testing.

## QR code delivery

Generate a QR only after a real destination exists: a hosted signed APK download, a TestFlight invitation, or the published web app. Label it accurately. A web-app QR opens the website; it is not an APK/IPA installer.

## Release status

Native projects are generated, but no APK/IPA has been compiled or signed here. The sandbox has no Android SDK/JDK or Xcode/Apple signing environment. Hosted loading is a development starting point; store approval is not guaranteed for a webview wrapper. Native testing, custom app icons, production signing, store disclosures and store review remain before release.