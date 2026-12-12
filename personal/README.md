# FinNexus Personal 3.0.0

Private evaluation build for Android 10 and later. Target SDK 36. The app ID com.finnexus.personal keeps the earlier com.finnexus.app installation and its records separate. The two APKs do not share storage or signing identities. The standalone shell uses the same web bundle as the browser product. The existing Capacitor target remains for compatibility and has different permissions and storage behavior. Its debug workflow does not produce this personal APK.

## First run

Use a device with a secure screen lock and an up-to-date Android System WebView. Unlock using the Android prompt. Set a manual balance, then try a Food budget. Check test@upi in Pay and expect a block. In Profile add sample@bank to your own list, reopen and confirm the block. Remove the personal block and review a small example amount above the budget. Stop at review, without opening a payment app. No live transaction is needed for these checks.

Tap Start camera to request the single runtime permission. If denied, use Upload QR (Android document picker, one image) or type an ID. Profile opens the Android app settings page to review permissions. Camera privacy switches, managed-device policies and a missing camera can still prevent live scanning. There is no SMS, storage, contacts, microphone, location, overlay, accessibility or Internet permission in this APK.

## Data and payment boundaries

The Android Keystore protects an AES-GCM key. Encrypted ledger data stays in the app's private no-backup directory. There is no cloud restore. Uninstalling, clearing data or losing access to the device key can permanently lose records. The app locks on a cold start and after one minute in the background. Screenshots are restricted. The Android credential prompt works locally. Never type a bank PIN or OTP into FinNexus.

Defender compares exact IDs to historical advisory entries, demonstration records and personal blocks. It cannot verify recipient ownership or recognize all scams. This product can only review requests initiated inside FinNexus. Confirm the displayed ID and amount independently. The chooser passes a basic INR URI to an external handler. Use only a trusted handler. Preference is saved at setup. A launched app and a completed payment are separate events. A pending entry survives interruption. Do not retry an uncertain payment. Check payment history independently before recording an outcome. Only a self-reported Paid status deducts from the local balance.

## Build on Linux

Use Node 24, JDK 21, Android platform 36, Android Build Tools 36.0.0 and zip. Run from the checkout root.

```sh
npm ci
npx playwright install chromium
npm test
export ANDROID_HOME=/path/to/android-sdk
export FN_KEY=/private/path/FinNexus.p12
export FN_PASSWORD_FILE=/private/path/password.txt
personal/build.sh
```

Use a private PKCS12 keystore with a single RSA signing key and its password file. Keep both outside source control. Preserve the signing identity for upgrades. Increment android:versionCode before updates. Verify the output using apksigner verify --verbose --print-certs. Neither key material nor the APK is committed.

## Before real use

Check physical-device camera focus and permission denial, gallery selection, lock and resume, browser compatibility, and a provider-approved test UPI handler on the intended phone. Production use requires independent review of storage, update key custody, accessibility, a trustworthy threat source and real-device UPI compatibility. No certification or bank confirmation is provided.
