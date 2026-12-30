# SQL Lab as a phone app (Android and iPhone)

This folder wraps the normal SQL Lab app in a thin native shell (Capacitor 9). The app is the same one as on the web.
It works with no internet. **Nothing here is signed or sent to any store.**

## Decide this first: the app id
The app is currently `com.biscuitandbracket.sqllab`. **It can never be changed after the first store upload**, and it is how
both stores know the app. It reads like a web address you own reversed (biscuitandbracket.com), so register that domain first,
or choose another id. **Owner: please confirm.** (To change it: `capacitor.config.json`, `android/app/build.gradle`,
`android/app/src/main/res/values/strings.xml`, the Java folder name, and "Bundle Identifier" in Xcode.)

## Put the test app on an Android phone (easiest, no tools)
1. On GitHub open **Actions**, then **mobile**, then the latest green run.
2. At the bottom, download **sql-lab-debug-apk** and unzip it. You get `app-debug.apk`.
3. Send that file to the phone and tap it. Android asks to allow installing from that app: allow it, then install.

It is a test ("debug") build. Every build since 2026-12-29 has the same signature (`android/app/test-builds.keystore`), so
**install a new one over the old one and progress stays**. Builds from before that date each had their own signature: moving
from one of those takes one last uninstall. **Uninstalling erases progress**, so copy a backup from Settings first.

`native/build-status.json` says whether the last build worked; `native/ci-shots/` shows it running.

## Open it on your computer
Needs Node 24 or newer. Then, in this folder:

    npm ci
    npm run sync -- --prebuilt     # uses the web build already in the repository (docs/)
    npm run open:android           # Android Studio 2026.1.4 or newer
    npm run open:ios               # Mac only, Xcode 27 or newer

In Android Studio press the green Run arrow. In Xcode pick an iPhone simulator at the top and press Run.
Without `--prebuilt`, `npm run sync` builds the web app from source first (also needs Python with `playwright` and
`pillow`, and `python3 -m playwright install chromium`). Run it again after every change to the app.

Icons and launch screens come from `concepts/logo/`. After changing the art: `npm run assets`, then commit.

## What only you can do
- **Confirm the app id** (above).
- **Developer accounts:** Google Play (one-time fee; new personal accounts must run a closed test with a group of
  testers before going public) and Apple Developer Program (yearly fee).
- **Signing:** create the Android upload key in Android Studio (Build, Generate Signed App Bundle) and keep it and its
  password somewhere safe, outside this repository. For iPhone, choose your Team in Xcode under Signing & Capabilities.
  Never commit keys, certificates or passwords. (The one exception is the public test key above. Never use it for a store.)
- **Store forms:** screenshots, description, privacy policy link, content rating, data-safety and privacy answers,
  and Apple's export-compliance question.
- **Before each release:** raise the version number (`versionCode`/`versionName` in `android/app/build.gradle`,
  Version/Build in Xcode).
- The name/trademark search, before anything goes public.

## For whoever works on the code
- `src/native.js` is everything the app does differently; in a browser it does nothing. Test: `python3 test/native.py`.
- **Saved progress:** every `nwlab.` key is copied to the phone's own settings store (Preferences) and put back if the
  system empties the web storage.
- **Keyboard:** both platforms shrink the page above the keyboard (iOS `Keyboard.resize: native`; Android resizes by
  itself), so the key bar sits on the keyboard. iOS `none` would hide from the page that a keyboard is open.
- **Safe areas:** `env(safe-area-inset-*)`. Older Android WebViews are inset by Capacitor instead, and
  `WindowColorPlugin` paints the bars in the page colour.
- **Reminder:** off by default (Settings, Reminder). One notification at most, only when a warm-up will be due, inexact
  timing. Nothing leaves the phone. Because it does not repeat, someone who stops opening the app hears from it once.
- **Permissions:** no internet. Vibration (haptics); notifications and run-after-restart for the reminder, with the
  notification question shown only when the reminder is switched on. Web links open in the system browser.
- Plugin versions are pinned exactly; `package-lock.json` is committed.
