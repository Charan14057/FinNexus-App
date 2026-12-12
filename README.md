## FinNexus V3

See [V3 setup, payment boundaries and references](V3.md) for the current Android Personal release. The original review baseline is documented below.

# FinNexus · Android and web

**For the separate signed Android Personal build**, see [personal/README.md](personal/README.md). It uses the shared UI and an offline Android shell with encrypted storage, device unlock and a single optional camera permission. The original Capacitor build instructions below apply only to the earlier target.

Development build from GitHub 740fa7f. The supplied ZIP pointed to 5c4e20b. The original product promise is a checkpoint before a payment. Defender screens the recipient and Saver evaluates the cost. The user decides whether to continue in an external payment app.

**Use test data only.** The bundled list contains three samples from the prototype. No live fraud intelligence or bank verification is connected. Never treat an unlisted ID as safe. The Android build has not been verified on hardware.

## Run locally

Use Node 24, npm and a recent browser. Run from this folder.

```sh
npm ci
npm run dev
```

Visit http://127.0.0.1:5173/ and set a manual balance. Open Wallet and set a limit for Food. Under Pay try test@upi to see the block. Use sample@bank to review an unknown ID. Stop at review. Never pay a test address.

For static hosting run `npm run build` and deploy the contents of www to a dedicated HTTPS origin. No backend secrets or CDN requests are required. Camera, secure storage APIs and offline installation need HTTPS or loopback. Close all old tabs after updating to activate the new offline bundle. Browser data is per origin. Do not open index.html as a file.

## Verification

```sh
npx playwright install chromium
npm test
npm run android
```

The optional CHROME environment variable selects an existing Chromium executable. See TEST-RESULTS.txt for the run in this workspace. Browser tests generate QR codes and simulate camera input, Android user agent and bridge failure. The tests never send money.

## Android

Use JDK 21 and Android SDK 36. Run npm ci and npm run android first, then open android in Android Studio, or run the following in that directory.

```sh
./gradlew assembleDebug
```

On Windows run gradlew.bat assembleDebug. The debug output belongs under app/build/outputs/apk/debug. A manual GitHub Actions workflow is included for a clean build. It has not been run. No release signing key or APK is included. The local Gradle attempt failed during remote dependency resolution and the Android SDK was absent.

## Product decisions and limits

- Android first. Android web uses an external link that a browser can refuse. Desktop and other web platforms can check QR codes and copy a reviewed ID. No iOS native target.
- The scanner decodes pixels locally. Basic INR upi://pay fields pa, pn, am, cu, mc, tn and tr are supported. Unknown, duplicate, signed and unsupported fields stop review. This subset will reject some merchant codes. Names are untrusted. A QR amount is locked.
- Exact sample and personal blocklist matches block. Other IDs require affirmative acknowledgement. A second acknowledgement covers budget or available-balance breaches. No automatic borrowing from savings. Flags are local annotations only. No verified feed, signed updates or external reports.
- The native chooser opens an ACTION_VIEW intent. Launch, return, cancellation of a chooser and app callbacks cannot establish success. Resolve pending manually after checking the actual payment app. A self-reported paid entry is the only payment event that deducts funds. Check app history before retrying. No credentials, payment processing, refunds, bank balance or settlement queries.
- One optional local display name per installation, with no authentication. IndexedDB stores one revisioned record for preferences, categories, events, pending attempt, history and reserve. Records and JSON exports are unencrypted. Android disables normal backup and screen capture. Shared devices are unsuitable. No sync across devices. Profile export is for inspection only.
- If the old active profile exists on the same origin, review the optional name and balance import before the first write. Legacy history, categories and savings are left untouched and excluded. Preserve a backup before replacing an older installation.
- Integer paise, device-local calendar and Monday weeks. Zero removes a limit. Prior-month surplus is manual and uses current monthly limits, capped by free funds. Historical limit snapshots are not preserved. A new installation cannot reconcile a previous month. Virtual savings never move bank funds.

## Source map

Edit src/app.js for views, src/core.mjs for decisions and accounting, src/store.mjs for transactional persistence, src/scan.mjs for scanning, public for design and scripts/build.mjs for the offline bundle. The Android bridge lives in android/app/src/main/java/com/finnexus/app. Rebuild and sync after edits. Never edit generated www files directly.

## Release checks still required

1. Obtain an approved threat feed with expiry, signed updates, source review and a false-positive process. Replace test fixtures and test stale and corrupt data.
2. Compile the app and test camera denial, camera permission restoration, focus, QR gallery, device rotation and process death on real Android hardware.
3. Using an authorized provider sandbox, exercise no handler, multiple handlers, cancellation, failed launch, unsupported merchant formats, return and duplicate submission. Compare the exact payee, amount and transaction reference in each supported app. Do not rely on browser emulation for these checks.
4. Review device storage protection, migration, privacy, accessibility and production signing. If verified settlement becomes a requirement, obtain an authorized payment-provider integration and match server-side status to the original transaction. Keep self-reports separate.
