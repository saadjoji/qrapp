# Noor Quran — Android background adhan

This is the native Android shell for the existing Noor Quran web app. It is intentionally isolated in `android-native/`; the GitHub Pages/PWA source remains unchanged.

## Current foundation
- Android WebView shell loads the published Noor Quran site.
- JavaScript bridge accepts a prayer schedule and selected adhan audio URL.
- Native AlarmManager receiver and media-playback foreground service are scaffolded.
- Boot receiver restores scheduled alarms after device restart.
- WebView localStorage is mirrored into native Android SharedPreferences so settings and saved progress survive app restarts.
- Prayer-day/month and nearby-mosque data use the app's persistent WebView CacheStorage/local storage with a 30-day expiry; cached data remains available offline until it expires.
- Adhan audio downloads are stored in the app's private files directory.

## Important integration still required
The PWA must call `NoorAndroid.setAdhanAudio(voiceId, url)` after selecting/downloading a reciter and `NoorAndroid.schedulePrayerAlarms(JSON.stringify(items))` after prayer times are loaded. Each schedule item must contain `timestamp` (Unix milliseconds), `prayerId`, and `prayerName`. The current web app has not yet been wired to this bridge.

The Android wrapper requests exact-alarm special access when the user enables automatic adhan. If access is denied, the scheduler falls back to Android's inexact idle alarm. For reliable exact alarms on Android 12+, users must grant the exact-alarm special access. Battery-management restrictions may also affect delivery on some devices. Test on physical Android devices before treating background playback as production-ready.

## Build
Open this directory in Android Studio, or use the repository GitHub Actions workflow to build a debug APK.
