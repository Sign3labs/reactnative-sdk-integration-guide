# SDK Integration — React Native

Minimal React Native 0.88 app that consumes **`react-native-intelligence-sign3@0.0.100`** from
**JFrog** as a normal npm library. It deliberately has **no product UI**: one **Get Intelligence**
button, a session id, and the full JSON response printed to the device log. This mirrors the native
`TestSdk/app` purpose (dependency + init + one intelligence call), not the XYZ Bank demo app.

The bank-style UI demo lives in the separate `fraud-sdk-reactnative` library repository; this
project is the standalone library acceptance harness and has its own repository.

## Standalone repository

This app is intentionally separate from the `fraud-sdk-reactnative` library repository. It
consumes the published/tarball library as a normal npm dependency.

## Artifact

| | |
|---|---|
| Library | `react-native-intelligence-sign3` **0.0.100** (test build) |
| JFrog repo | `intelligence-test-local` (Generic) |
| Download URL | `https://sign3.jfrog.io/artifactory/intelligence-test-local/react-native-intelligence-sign3/0.0.100/react-native-intelligence-sign3-0.0.100.tgz` |
| Auth | JFrog user + password/token (`SIGN3_JFROG_USER` / `SIGN3_JFROG_PASSWORD`) |
| Android SDK | `com.sign3.intelligence:intelligence-playstore:5.2.0` (normal flavor) |
| iOS SDK | `Sign3Intelligence` **2.0.0** (podspec downloads from `cdn.sign3.in`) |
| React Native | 0.88.0, New Architecture |

`package.json` points directly at the JFrog tarball. The file also contains the compiled `lib/`, so
the app does not build the library from source.

## Prerequisites

- Node.js >= 22.11, npm
- Android: JDK 17, Android SDK, a device/emulator with API 23+
- iOS: Xcode 26, CocoaPods, deployment target 15+
- Sign3 tenant credentials (`clientId`, `clientSecret`)
- JFrog credentials with read access to `intelligence-test-local` and the Android Maven repository

## Configure

### 1. JFrog auth for the tarball

```sh
cp .npmrc.example .npmrc
# put a JFrog identity token or base64(user:password) in .npmrc
```

```ini
//sign3.jfrog.io/artifactory/intelligence-test-local/:_auth=<base64(user:password)>
always-auth=true
```

Alternatively download the tarball and install it locally:

```sh
curl -u "$SIGN3_JFROG_USER:$SIGN3_JFROG_PASSWORD" \
  -o react-native-intelligence-sign3-0.0.100.tgz \
  https://sign3.jfrog.io/artifactory/intelligence-test-local/react-native-intelligence-sign3/0.0.100/react-native-intelligence-sign3-0.0.100.tgz
npm install ./react-native-intelligence-sign3-0.0.100.tgz
```

### 2. Sign3 credentials

```sh
cp .env.example .env
```

Fill `.env` (git-ignored):

```properties
SIGN3_CLIENT_ID=...          # Android client
SIGN3_CLIENT_SECRET=...
SIGN3_ENV=DEV
SIGN3_IOS_CLIENT_ID=...     # iOS client — different from Android
SIGN3_IOS_CLIENT_SECRET=...
SIGN3_IOS_ENV=DEV
SIGN3_SDK_FLAVOR=normal
SIGN3_JFROG_USER=...
SIGN3_JFROG_PASSWORD=...
```

`android/build.gradle` already contains the Sign3 Maven repository, reads `.env`, and exposes the
values through `BuildConfig`; `MainApplication.onCreate` calls `Sign3IntelligenceRN.initAsync`.
For iOS, run `node scripts/ensure-sign3-config.js` after setting `SIGN3_IOS_CLIENT_ID` and
`SIGN3_IOS_CLIENT_SECRET`; iOS has a separate client ID/secret from Android. The generated
`Sign3Config.swift` is git-ignored.

### 3. Install

```sh
npm install
npx react-native config   # must show react-native-intelligence-sign3 @ 0.0.100
```

```sh
cd ios && pod install && cd ..
```

The iOS Podfile points at
`../node_modules/react-native-intelligence-sign3/ios/Sign3Intelligence.podspec`; the wrapper pod is
autolinked from `node_modules`.

## Run

```sh
npm start                 # Metro
npm run android           # device / emulator
npm run ios               # connected iPhone or simulator
```

Release / standalone build (JS embedded, no Metro):

```sh
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
adb install -r app/build/outputs/apk/release/app-release.apk
```

The integration Android app is `com.sign3.sdkintegration`. The 32-bit Samsung needs
`armeabi-v7a`; an arm64-only APK will not install.

## What the app does

- On launch: waits for `ready`, reads `getSessionId`, logs platform/session.
- **Get Intelligence** CTA:
  - `setCaptureContext('sdk_integration')`
  - `startAnalyzingBehaviour()` (capture id logged)
  - `getIntelligence()` with the default 60 s timeout
  - logs a 21-field summary and the complete pretty-printed JSON, every line prefixed with
    `[SDKIntegration]`
  - `stopAnalyzingBehaviour()`
- Errors are shown on screen and logged with `code`, `requestId`, `errorMessage`.

No result is rendered on screen — the response is intentionally log-only.

## Log output

```sh
adb logcat -s ReactNativeJS:V | grep SDKIntegration
# iOS: Xcode console / Console.app, filter "SDKIntegration"
```

Expected on a successful call (abridged):

```text
[SDKIntegration] platform=android version=31
[SDKIntegration] init status=pending
[SDKIntegration] ready=true
[SDKIntegration] sessionId=921edab7-a8c8-4289-8275-05aaf9108ad8
[SDKIntegration] getIntelligence() start 2026-12-09T10:49:47.186Z
[SDKIntegration] captureId="e89d8efb-c48a-4c86-aae1-a85b32bdc892"
[SDKIntegration] getIntelligence() success in 4160 ms
[SDKIntegration] summary (21 lines)
[SDKIntegration] requestId             : d5fb0918-3380-482e-b33d-0a87711ca91e
[SDKIntegration] sessionId             : 921edab7-a8c8-4289-8275-05aaf9108ad8
[SDKIntegration] deviceId              : 360c75f1-231e-43b6-95cc-065d33243a55
[SDKIntegration] deviceRiskScore       : 80
[SDKIntegration] sessionRiskScore      : 80
[SDKIntegration] rooted                : false
[SDKIntegration] emulator              : false
[SDKIntegration] vpn                   : false
[SDKIntegration] proxy                 : false
[SDKIntegration] cloned                : true
[SDKIntegration] appTampering          : true
[SDKIntegration] mirroredScreen        : true
[SDKIntegration] remoteAppProviders    : false
[SDKIntegration] ip                    : 223.237.25.134
[SDKIntegration] response (169 lines)
[SDKIntegration] {
[SDKIntegration]   "additionalData": {
...
```

## Tested

| Device | OS | Result |
|---|---|---|
| Samsung SM-M115F | Android 12 (API 31), 32-bit | **BUILD + RUN OK** from the JFrog artifact; `init ready=true`; CTA returned in ~4.2 s; full JSON in logcat. |
| Redmi Note 7 Pro (rooted) | Android 10 | Library/UI previously verified; rooted login behaviour is covered in the library `example`. |


## JFrog publishing — current status and pending work

**Done for the test build**

- Version bumped to **0.0.100**, CHANGELOG entry added.
- `yarn prepare` + `yarn pack` produced the 41 KB npm tarball (52 files, compiled `lib/`).
- Tarball uploaded to JFrog:
  `intelligence-test-local/react-native-intelligence-sign3/0.0.100/...tgz` (HTTP 201).
- This app installs that exact artifact with npm and builds/runs.

**Pending before calling it a published library**

1. **Choose the registry model.** There is a JFrog npm repo (`javascript-test-local`), but the
   tarball is currently in the generic repo. Either (a) keep the generic tarball and document the
   download URL, or (b) publish to `javascript-test-local` so `npm install react-native-intelligence-sign3@0.0.100`
   works by name.
2. **Fix npm deploy auth.** The JFrog username is an email (`infra@sign3labs.com`), which npm's legacy
   login rejects. Create a JFrog **identity/access token** and use `:_authToken` (or a CI deploy
   user) for `npm publish`.
3. **Publish the npm version** (if option b):
   ```sh
   npm publish --registry=https://sign3.jfrog.io/artifactory/api/npm/javascript-test-local/
   ```
   Verify with `npm view react-native-intelligence-sign3@0.0.100`.
4. **Promote after acceptance.** Move/copy the accepted artifact from the test repo to the release
   repository (`intelligence-generic-local` or a production npm repo) and freeze the version.
5. **Native dependency access.** Consumers still need the Android Maven credentials and the iOS
   `Sign3Intelligence` pod/CDN; the JFrog tarball does not bundle the native SDK binaries.
6. **Credentials and access control.** Define who can read the test repo, who can deploy, retention
   for `0.0.100`, and never commit `.npmrc`/`.env`.
7. **CI/CD.** Add a tag-driven workflow that builds, packs, checksums, publishes to JFrog, and
   records the artifact URL; include `npm publish` auth via CI secret.
8. **Library metadata.** Confirm `repository`, `homepage`, `license` (MIT wrapper, proprietary SDK),
   README links and `publishConfig` point at the final registry.
9. **iOS packaging.** Build the integration app for a device with the client team profile; verify the
   podspec resolves `2.0.0` from `cdn.sign3.in` and the privacy manifest is present.
10. **Test as a library from the final registry.** Re-run this app with `"react-native-intelligence-sign3": "0.0.100"`
    and no `file:`/URL dependency, on Android and iOS.

## Troubleshooting

- **`npm install` 401 from JFrog**: `.npmrc` missing/incorrect; use `_authToken` or `curl` download +
  local install.
- **“Downloading…” popup on launch**: React Native debug bundle loader, not the SDK; use a release
  build.
- **First `getIntelligence` ~30 s** on low-end phones: use the default 60 s timeout.
- **32-bit Samsung install failure**: include `armeabi-v7a`.
- **MIUI “install canceled by user”**: enable Install via USB or `su -c pm install`.
- **iOS `module 'Sign3IntelligenceRN' not found`**: run `pod install` in `ios/`.

## Related

- Library repo: `../README.md`
- Client integration guide and device-test record live in the `fraud-sdk-reactnative` library repository.
- Native reference app: `/Users/sahil-sign3/StudioProjects/fraud-sdk/app`
