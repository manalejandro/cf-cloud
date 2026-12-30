# CF Cloud Android
Native Kotlin/Jetpack Compose client for https://cf-cloud.manalejandro.com, Android 7.0 (API 24) and later.

Features: account registration, email verification and sign-in; folder navigation, paginated listing, search and quota; upload multiple files or entire selected directory trees including empty directories; download via system picker; create folders, rename and confirm deletion; create 24-hour share links and revoke them. English, Spanish and Chinese.

Session token lives in memory unless the user activates folder sync, in which case it is encrypted with Android Keystore AES-GCM; no cleartext transport, saved password, broad storage permission, or credential-bearing redirects. Folder uploads validate names, hierarchy, size and available quota before transferring; conflicts stop the batch without overwriting existing files. Single uploads remain user-initiated. Folder sync runs only for folders explicitly linked through Android Storage Access Framework. The server remains the authority for access and quotas.

Build and test: ANDROID_HOME=/home/ale/Android/Sdk bash ./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
Debug APK: app/build/outputs/apk/debug/app-debug.apk
Install using Android Studio or adb install -r on a connected authorized device. The debug APK is not a Play Store release.
Live authenticated mobile transfer testing remains pending until a connected Android device or emulator and a test account are available.

## Folder synchronization
Select a private cloud destination, open Folder sync, select Add folder here, then approve and choose the device folder via Android system picker. A dedicated remote folder is created. The app copies new files and previous-version-safe changes (SHA-256 fingerprint), including empty nested directories. Existing content is never overwritten or deleted. This is one-way backup/synchronization from device to server, not a bidirectional mirror; remote moves of the sync root require re-linking. A persisted JobScheduler task checks approximately every 15 minutes on unmetered networks; Android controls the actual timing. Sync now queues the same constrained task. Pause, unlink, or sign out stop uploads; unlink releases the selected folder grant, without deleting local or server files. Session expiry pauses synchronization until sign-in and explicit resume. Existing account quotas, file-size limits and access checks still apply. No broad storage privileges are requested. Device/emulator testing of the picker, persisted grant, background task and sign-out is still required.

## Server and device unlock
On first launch, enter the HTTPS address of your trusted CF Cloud server and connect. The server is checked without sending credentials and remembered. After configuring the server, Android requires strong biometric authentication or the device PIN, pattern or password whenever the app returns to the foreground. An encrypted Android Keystore session is restored while valid; the account password is never saved. Profiles and sync settings are scoped to the exact server origin. Changing servers pauses previous sync, clears the previous session and requires login again. Explicitly enabled background folder sync may continue while the UI is locked. Sign-out revokes the active session and stops sync. Device authentication must be verified manually on the physical phone.

## Public Android releases

The landing page downloads the most recent stable GitHub Release:
https://github.com/manalejandro/cf-cloud/releases/latest/download/cf-cloud-app.apk

The tag workflow at .github/workflows/android-release.yml validates stable tags (vMAJOR.MINOR.PATCH), derives the Android versionCode, runs unit tests and release lint, builds a release APK, generates a fresh temporary signing key and password on the runner, aligns and signs the APK, verifies its signature and integrity, and publishes cf-cloud-app.apk plus cf-cloud-app.apk.sha256.

No Android signing secrets or pre-existing signing key are required. The runner deletes the temporary signing key after signing. The built APK is installable on compatible devices, but every run has a different signing certificate. Android cannot update an existing installation signed by another key. Back up app data before changing signing identity; a stable long-term signing key would be needed for seamless updates. Never store signing keys in a public cache or release asset.

Once the repository is configured and reviewed source is pushed, publish a version tag such as v1.0.0. The GitHub Actions run creates the release; no manual APK upload is required.
