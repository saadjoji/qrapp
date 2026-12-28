# Noor Quran — Android offline APK

The Android APK bundles the website files inside the APK and opens them through AndroidX WebViewAssetLoader. The app shell and local assets therefore open without a network connection; the PWA service worker can cache prayer data, Quran API responses and audio after the first successful download.

## Offline behavior
- The APK contains the current root website, scripts, styles, local Quran data, fonts, icons and wallpaper assets.
- WebView uses a secure app-assets origin and a service-worker client so the PWA cache can operate in supported Android WebView versions.
- Prayer times and the 30-day prayer calendar need one successful online sync for the chosen location. They are then stored locally and reused offline; an entirely fresh install with no saved calendar cannot calculate accurate local prayer times without downloading them first.
- The selected Adhan audio is downloaded once into the APK's private app storage. Native playback uses that saved file without internet.
- Native Android alarms/notifications are scheduled from the cached 30-day calendar and restored after device restart. Exact timing still depends on Android alarm permission and the phone's battery/background restrictions.
- OneSignal web push is disabled inside the APK; the APK uses native Android notifications and AlarmManager. Browser/PWA installs continue using OneSignal when online.

## Build
The GitHub Actions workflow copies the root website into `app/src/main/assets/www` before building the APK. Run `gradle assembleDebug` from this directory after copying the website assets.
