# Sign3 Device Intelligence — React Native Integration Guide

This repository is a sample React Native app and step-by-step guide for integrating the **Sign3
Device Intelligence** SDK into a React Native project.

The integration happens in one React Native project: install the package at the project root, update
its existing `android/` and `ios/` folders, then call the SDK from JavaScript. `android/` and `ios/`
are parts of the same React Native project, not separate projects.

- [Android setup in your React Native project](#3-android-setup-in-your-react-native-project) — Maven access, credentials, native initialisation and verification.
- [iOS setup in your React Native project](#4-ios-setup-in-your-react-native-project) — CocoaPods, credentials, `AppDelegate` initialisation and verification.

The same React Native project then uses the shared
[JavaScript integration](#5-javascript-integration).

The [Sample project reference](#7-sample-project-reference) maps every step to the files in this
repository, and [Platform-specific responses](#6-platform-specific-responses) shows example Android
and iOS responses.

**The SDK is always initialised from native code.** JavaScript waits for that initialisation and
then calls the SDK. Never put `clientSecret` in JavaScript or in any other part of the JS bundle.

## 1. Requirements and credentials

### 1.1 Versions and tooling

| Requirement | Minimum / expected |
|---|---|
| React Native | 0.76 or newer with the New Architecture enabled |
| Android | `minSdk` 23, compileSdk 36 or newer, JDK 17, Kotlin 2.0.21 or newer |
| iOS | Deployment target 15.0 or newer, Xcode and CocoaPods |
| Node.js | 22 or newer for this sample |

The legacy React Native bridge is not supported. Keep `newArchEnabled=true`.

### 1.2 Access and credentials from Sign3

Request these from your Sign3 contact. Treat them as secrets; do not commit them.

| Item | Used by | Notes |
|---|---|---|
| Android client ID and secret | Android `BuildConfig` | Different from the iOS credentials |
| iOS client ID and secret | iOS `Sign3Config.swift` | Different from the Android credentials |
| Environment | Native init | Android: `DEV` or `PROD`; iOS: `.dev`, `.staging` or `.prod` |
| Android SDK flavor | Gradle | `normal` or `lite`; ask Sign3 which one your tenant uses |
| JFrog credentials | npm, Gradle and CocoaPods | Access to the private wrapper and native SDKs |

Never reuse the Android client ID/secret for iOS, or the other way around. If you do not have these
values, the sample app will show an initialisation error.

## 2. Install the package

These steps apply to both platforms. Run them from the root of your React Native project after
collecting the credentials above.

1. Create or update `.npmrc` with the JFrog access token used by npm. The pattern is in
   `.npmrc.example`:

   ```ini
   //sign3.jfrog.io/artifactory/api/npm/javascript-test-local/:_authToken=YOUR_JFROG_TOKEN
   ```

2. Install the package. It is not available on the public npm registry, so install it from Sign3's
   JFrog npm registry:

   ```sh
   npm install react-native-intelligence-sign3 \
     --registry=https://sign3.jfrog.io/artifactory/api/npm/javascript-test-local/
   ```

   The sample pins version `0.0.2`. Ask Sign3 which version you should use.

3. Confirm autolinking:

   ```sh
   npx react-native config
   ```

   The output must contain `react-native-intelligence-sign3`. No manual native module registration
   is needed.

The package contains the TypeScript/TurboModule bridge, Android wrapper module and iOS podspec. The
native Android and iOS SDKs are fetched from Sign3's repositories during the native build, so
configure the native folder for each platform you target.

## 3. Android setup in your React Native project

Configure the Android part of your React Native project after section 2. Paths in this section are
relative to the React Native project root.

### 3.1 Add the Sign3 Maven repository

Add the Sign3 repository and credentials in `android/build.gradle`:

```groovy
allprojects {
    repositories {
        maven {
            url "https://sign3.jfrog.io/artifactory/intelligence-generic-local/"
            credentials {
                username = findProperty("SIGN3_JFROG_USER") ?: System.getenv("SIGN3_JFROG_USER")
                password = findProperty("SIGN3_JFROG_PASSWORD") ?: System.getenv("SIGN3_JFROG_PASSWORD")
            }
        }
    }
}
```

If your project declares repositories in `android/settings.gradle` instead, add this block there:

```groovy
dependencyResolutionManagement {
    repositories {
        maven {
            url "https://sign3.jfrog.io/artifactory/intelligence-generic-local/"
            credentials {
                username = providers.gradleProperty("SIGN3_JFROG_USER").orElse(System.getenv("SIGN3_JFROG_USER") ?: "").get()
                password = providers.gradleProperty("SIGN3_JFROG_PASSWORD").orElse(System.getenv("SIGN3_JFROG_PASSWORD") ?: "").get()
            }
        }
    }
}
```

Store the JFrog credentials in `~/.gradle/gradle.properties` or CI secrets, never in the repository.

### 3.2 Choose the SDK flavor

The wrapper has two Android artifacts with the same API. Pick the one provisioned for your tenant:

| Flavor | Artifact | Version |
|---|---|---|
| `normal` (default) | `com.sign3.intelligence:intelligence-playstore` | `x.x.x` |
| `lite` | `com.sign3.intelligence:intelligence-playstore-lite` | `x.x.x` |

Set it in `android/gradle.properties` or `android/build.gradle`:

```properties
# android/gradle.properties
sign3SdkFlavor=lite
```

Optional overrides are `sign3SdkVersion` and `sign3SdkArtifact`. Every build prints the coordinates
it resolves:

```text
react-native-intelligence-sign3: using Sign3 Android SDK com.sign3.intelligence:intelligence-playstore-lite:x.x.x (flavor: lite)
```

The sample app's `.env.example` selects `lite`. Ask Sign3 before changing the flavor.

### 3.3 Provide Sign3 credentials to `BuildConfig`

Keep the Android client credentials out of version control. For example, add these entries to
`~/.gradle/gradle.properties` (or provide equivalent CI environment variables):

```properties
SIGN3_CLIENT_ID=your-android-client-id
SIGN3_CLIENT_SECRET=your-android-client-secret
SIGN3_ENV=DEV
```

Expose them to the app in `android/app/build.gradle`:

```groovy
def sign3Prop = { String key ->
    (findProperty(key) ?: System.getenv(key) ?: "") as String
}

android {
    buildFeatures {
        buildConfig true
    }
    defaultConfig {
        buildConfigField "String", "SIGN3_CLIENT_ID", "\"${sign3Prop("SIGN3_CLIENT_ID")}\""
        buildConfigField "String", "SIGN3_CLIENT_SECRET", "\"${sign3Prop("SIGN3_CLIENT_SECRET")}\""
        buildConfigField "String", "SIGN3_ENV", "\"${sign3Prop("SIGN3_ENV") ?: "DEV"}\""
    }
}
```

The sample app uses the same idea with a `.env` file and the `sign3Prop` helper in its root
`android/build.gradle`. Any secret source is fine as long as it reaches `BuildConfig` and is not
committed.

### 3.4 Initialise the SDK in `MainApplication`

The call must run in `Application.onCreate()`, before any Activity exists and before React Native
starts. The Android SDK completes initialisation on the first Activity-created event, so a later
call never completes.

Add the Sign3 import and the init call to your existing `MainApplication` (the rest of the class is
unchanged):

```kotlin
import com.sign3.intelligence.reactnative.Sign3IntelligenceRN

class MainApplication : Application(), ReactApplication {
    // ... existing reactHost and React Native setup ...

    override fun onCreate() {
        super.onCreate()

        Sign3IntelligenceRN.initAsync(
            application = this,
            clientId = BuildConfig.SIGN3_CLIENT_ID,
            clientSecret = BuildConfig.SIGN3_CLIENT_SECRET,
            environment = runCatching {
                Sign3IntelligenceRN.Environment.valueOf(BuildConfig.SIGN3_ENV)
            }.getOrDefault(Sign3IntelligenceRN.Environment.DEV),
            sslPinning = false, // enable only if Sign3 asks you to
        )

        loadReactNative(this) // or SoLoader.init(...) on older templates
    }
}
```

Java:

```java
import com.sign3.intelligence.reactnative.Sign3IntelligenceRN;

Sign3IntelligenceRN.initAsync(
    this,
    BuildConfig.SIGN3_CLIENT_ID,
    BuildConfig.SIGN3_CLIENT_SECRET,
    BuildConfig.DEBUG
        ? Sign3IntelligenceRN.Environment.DEV
        : Sign3IntelligenceRN.Environment.PROD
);
```

The full signature is
`initAsync(application, clientId, clientSecret, environment, sslPinning = false, baseUrl = null, callback = null)`.
It is idempotent and the SDK options are process-global. `STAGING` is iOS-only; Android maps it to
`DEV`.

**Do not initialise the SDK from JavaScript.** The JS API only reads the native init state and calls
the initialised SDK.

### 3.5 Manifest and permissions

The SDK merges its required `INTERNET`, network/Wi-Fi and `READ_PHONE_STATE` permissions and its
`<queries>` block automatically. Location permissions are optional but improve accuracy:

```xml
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```

If your app's `minSdk` is below 23, raise it or add the override so the manifest can merge:

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">
    <application
        ...
        tools:overrideLibrary="com.sign3.intelligence">
```

With the override, calls on devices below Android API 23 reject with `SIGN3_UNSUPPORTED`.

### 3.6 Verify Android

Build with logging visible. The Gradle output must contain the resolved artifact line from step 3.2.
After launch, check Logcat:

```sh
adb logcat | grep -i sign3
```

You should see the native init report ready. In JavaScript,
`Sign3Intelligence.getInitStatus()` must return `'ready'` (section 5).

**Sample project:** the Android reference files are
[`android/build.gradle`](android/build.gradle), [`android/app/build.gradle`](android/app/build.gradle)
and [`MainApplication.kt`](android/app/src/main/java/com/sign3/sdkintegration/MainApplication.kt).

## 4. iOS setup in your React Native project

Configure the iOS part of the same React Native project after section 2. Paths in this section are
relative to the React Native project root.

### 4.1 Add the Sign3 pod

The wrapper pod is autolinked. Add the prebuilt Sign3 xcframework podspec inside your app target in
`ios/Podfile`:

```ruby
target 'YourApp' do
  config = use_native_modules!

  pod 'Sign3Intelligence',
      :podspec => '../node_modules/react-native-intelligence-sign3/ios/Sign3Intelligence.podspec'

  # ... rest of your existing target configuration
end
```

Create a `sign3.jfrog.io` entry in `~/.netrc` so CocoaPods can download the xcframework:

```text
machine sign3.jfrog.io
  login your-jfrog-username
  password your-jfrog-password-or-token
```

Then run:

```sh
cd ios
pod install
cd ..
```

CocoaPods downloads the checksum-verified xcframework from JFrog and caches it. The installed
sample resolves **Sign3Intelligence 1.1.8**. Use `SIGN3_IOS_SDK_VERSION=x.y.z` with `pod install` to
pin a version Sign3 supplies. `use_frameworks!` is not required.

If your Podfile is not in the standard `ios/` location, resolve the podspec path with Node instead:

```ruby
sign3_root = `node -p "require('path').dirname(require.resolve('react-native-intelligence-sign3/package.json'))"`.strip
pod 'Sign3Intelligence', :podspec => "#{sign3_root}/ios/Sign3Intelligence.podspec"
```

### 4.2 Add the iOS credentials

Create a git-ignored `Sign3Config.swift`, add it to your app target, and fill in the **iOS**
credentials:

```swift
import Sign3IntelligenceRN

enum Sign3Config {
  static let clientId = "<SIGN3_IOS_CLIENT_ID>"
  static let clientSecret = "<SIGN3_IOS_CLIENT_SECRET>"
  static let environment: Sign3IntelligenceRN.Environment = .dev // .dev, .staging or .prod
}
```

The sample generates this file with `scripts/ensure-sign3-config.js` from `SIGN3_IOS_CLIENT_ID`,
`SIGN3_IOS_CLIENT_SECRET` and `SIGN3_IOS_ENV`. For CI, generate the file from secret environment
variables or an untracked xcconfig.

### 4.3 Initialise the SDK in `AppDelegate`

The native init must run when the app launches, before React Native starts. In
`AppDelegate.swift`:

```swift
import Sign3IntelligenceRN

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    Sign3IntelligenceRN.initAsync(
      clientId: Sign3Config.clientId,
      clientSecret: Sign3Config.clientSecret,
      environment: Sign3Config.environment,
      sslPinning: false,
      baseUrl: nil
    ) { ready in
      print("Sign3 ready:", ready)
    }

    // ... existing React Native bootstrap
    return true
  }
}
```

On React Native 0.88, React starts from `SceneDelegate`, but `AppDelegate`'s
`didFinishLaunchingWithOptions` still runs first.

Objective-C (`AppDelegate.mm`, inside `application:didFinishLaunchingWithOptions:`):

```objc
#import <Sign3IntelligenceRN/Sign3IntelligenceRN.h>

[Sign3IntelligenceRN initAsyncWithClientId:@"<SIGN3_CLIENT_ID>"
                              clientSecret:@"<SIGN3_CLIENT_SECRET>"
                               environment:Sign3IntelligenceEnvironmentProd
                                sslPinning:NO
                                   baseUrl:nil
                                completion:nil];
```

Again, **do not initialise the SDK from JavaScript**.

### 4.4 Update `Info.plist`

Add the location usage strings. The SDK never prompts for permission; it uses location only if your
app already has it:

```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>Location improves fraud and geo-spoofing detection.</string>
<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>
<string>Location improves fraud and geo-spoofing detection.</string>
```

Copy the `LSApplicationQueriesSchemes` array from the sample's
[`Info.plist`](ios/IntelligenceSign3Example/Info.plist). Without those schemes, the SDK cannot
reliably detect remote-access and jailbreak apps with `canOpenURL`.

Do not add `NSMotionUsageDescription`, and do not add `NSAppTransportSecurity` exceptions for Sign3;
the SDK calls use HTTPS.

### 4.5 Capabilities

In Xcode → Signing & Capabilities, add the recommended capabilities:

- **Access WiFi Information** — improves network and VPN signals.
- **iCloud (CloudKit)** with a container named `iCloud.<your-bundle-id>` — persists device identity
  across reinstalls, improving `newDevice` and `cloned` accuracy.

Without them the SDK still works, but those signals can be less accurate.

### 4.6 Privacy manifest

The package ships `ios/PrivacyInfo.xcprivacy`. If your app's own privacy manifest is missing the
disk-space category, add it:

```xml
<key>NSPrivacyAccessedAPITypes</key>
<array>
  <dict>
    <key>NSPrivacyAccessedAPIType</key>
    <string>NSPrivacyAccessedAPICategoryDiskSpace</string>
    <key>NSPrivacyAccessedAPITypeReasons</key>
    <array>
      <string>E174.1</string>
      <string>85F4.1</string>
    </array>
  </dict>
</array>
```

Keep the SDK's shipped required-reason manifest intact and update your app-store privacy details for
device-integrity, network/IP and optional location collection.

### 4.7 Verify iOS

Build and run the app, then check the Xcode console for the init callback printing
`Sign3 ready: true`. `pod install` output should show the resolved `Sign3Intelligence` version. In
JavaScript, `Sign3Intelligence.getInitStatus()` must return `'ready'` (section 5).

**Sample project:** the iOS reference files are [`ios/Podfile`](ios/Podfile),
[`AppDelegate.swift`](ios/IntelligenceSign3Example/AppDelegate.swift),
[`Sign3Config.swift.example`](ios/IntelligenceSign3Example/Sign3Config.swift.example),
[`Info.plist`](ios/IntelligenceSign3Example/Info.plist) and
[`scripts/ensure-sign3-config.js`](scripts/ensure-sign3-config.js).

> **Expo:** managed Expo projects must run `expo prebuild` before adding native modules.
> `expo-build-properties` can add the vendor pod, but the `AppDelegate` init needs a custom config
> plugin or a prebuilt native project.

## 5. JavaScript integration

Import the package and use the same code on Android and iOS. The API waits for the native SDK when
needed, but waiting explicitly is recommended.

### 5.1 Wait for native initialisation

```ts
import { Sign3Intelligence } from 'react-native-intelligence-sign3';

async function waitForSign3() {
  const status = await Sign3Intelligence.getInitStatus();
  // 'not_initialized' | 'pending' | 'ready' | 'failed'

  const ready = await Sign3Intelligence.waitForReady(15000);
  if (!ready) {
    throw new Error('Sign3 SDK initialisation failed');
  }

  const sessionId = await Sign3Intelligence.getSessionId();
  return { status, sessionId };
}
```

`waitForReady()` resolves `true` when ready and `false` when init failed. It rejects with
`SIGN3_NOT_INITIALIZED` when the native init helper was never called, and with `SIGN3_TIMEOUT` when
init does not settle in time. Do not block the first render on this call.

The session ID is stable per process launch, including across React Native reloads. On Android it is
available only after native init has run; call it after `waitForReady()` on both platforms.

### 5.2 Set context and capture behaviour

Inside an async flow:

```ts
import {
  PhoneInputType,
  UserEventType,
  Sign3Intelligence,
} from 'react-native-intelligence-sign3';

await Sign3Intelligence.updateOptions({
  userId: 'user-123',
  phoneNumber: '9876543210',
  phoneInputType: PhoneInputType.MANUAL,
  userEventType: UserEventType.LOGIN,
  additionalAttributes: {
    TRANSACTION_ID: 'txn-42',
    METHOD: 'UPI',
  },
});

await Sign3Intelligence.setCaptureContext('login', { entry_mode: 'manual' });
const captureId = await Sign3Intelligence.startAnalyzingBehaviour();
// ... user completes the flow
await Sign3Intelligence.stopAnalyzingBehaviour();
```

`startAnalyzingBehaviour()` returns a capture ID, or `''` when Sign3 has behavioural capture
disabled for your tenant. Set the capture context on both platforms; on iOS pass your route name,
otherwise the SDK only sees `RNSScreen` view-controller names.

`updateOptions()` semantics:

- An omitted/`undefined` field keeps the previous value.
- `null` clears string fields on both platforms; on iOS, enum fields and `additionalAttributes`
  cannot be cleared this way and keep their previous value.
- A non-empty `additionalAttributes` map replaces the previous map; an empty map keeps it.
- Sign3 resets these options after each `getIntelligence()` call, so set them again before every
  request that needs them.

Give sensitive text inputs a stable `testID` (Android resource ID / iOS
`accessibilityIdentifier`) for better behavioural attribution.

### 5.3 Fetch device intelligence and handle errors

```ts
import {
  IntelligenceError,
  Sign3Intelligence,
  type IntelligenceResponse,
} from 'react-native-intelligence-sign3';

async function fetchIntelligence(): Promise<IntelligenceResponse | null> {
  try {
    const result = await Sign3Intelligence.getIntelligence({
      timeoutMs: 60000, // default; allow up to 60 s on low-end devices
    });

    if (result.ruleAction?.action === 'BLOCK') {
      // Apply your policy, for example show result.ruleAction.message.
    }

    return result;
  } catch (e) {
    if (e instanceof IntelligenceError) {
      console.warn('Sign3 error', e.code, e.requestId, e.errorMessage);
    }
    return null;
  }
}
```

Always wrap behavioural capture in `try`/`finally` so `stopAnalyzingBehaviour()` runs when
`getIntelligence()` throws. See the [sample flow in `src/App.tsx`](src/App.tsx) for a complete example
with cleanup, duplicate-tap protection and error logging.

Every method rejects with an `IntelligenceError`:

| Code | Meaning |
|---|---|
| `SIGN3_NOT_INITIALIZED` | Native init was never called, failed (credentials/network), or the SDK is not initialised |
| `SIGN3_ERROR` | The SDK or backend returned an error |
| `SIGN3_TIMEOUT` | No response within the requested timeout |
| `SIGN3_UNSUPPORTED` | Android API < 23 or iOS < 15 |
| `SIGN3_INVALID_ARGUMENT` | Unknown enum value or wrongly typed argument |
| `SIGN3_NO_ACTIVITY` | Screen-capture protection was called with no foreground Activity/view controller |

Treat the SDK as an additional risk signal; do not hard-block the whole app when it is unavailable.
Log `code` and `requestId`, never the client secret.

### 5.4 Optional screen-capture protection

Inside an async function:

```ts
await Sign3Intelligence.protectScreenCapture();
// protects the screen while it is visible
await Sign3Intelligence.stopScreenCaptureProtection();
```

On Android this sets `FLAG_SECURE`, so screenshots come out black. On iOS it covers the window
while the screen is being recorded or mirrored; iOS cannot block screenshots.

## 6. Platform-specific responses

Every field is optional and the backend omits values it cannot determine. Some fields exist on only
one platform:

| Area | Android | iOS |
|---|---|---|
| Identifiers | `sessionId`, `requestId`, `deviceId`, `ip`, `clientUserIds` | Same |
| Common integrity flags | `newDevice`, `vpn`, `proxy`, `cloned`, `geoSpoofed`, `hooking`, `appTampering`, `mirroredScreen`, `factoryReset`, `remoteAppProviders`, `remoteAppProvidersCount`, `harmfulAppDetected`, `blacklistedDevice`, `unsecuredWifi` | Same |
| Root/emulator flags | `rooted`, `emulator` | Not present |
| Jailbreak/simulator flags | Not present | `jailbroken`, `simulator` |
| Android-only flags | `genuineInstall`, `developerOptionsEnabled`, `usbDebugging`, `wirelessDebugging`, `keyloggerDetected` | Not present |
| Risk | `deviceRiskScore`, `sessionRiskScore`, `riskScores`, `riskReasonCodes`, `behaviourInsights` | Same |
| Decision | `ruleAction` | Same |
| Network/device context | `ipDetails`, `gpsLocation`, `deviceMeta`, `appAnalytics` | Same; `gpsLocation.altitude` and `deviceMeta.iOSVersion` are iOS-only |
| Android-only context | `simInfo`, `appliedRules`, `deviceMeta.androidVersion` | Not present |
| Echo | `additionalData` | Same |

Unknown numeric fields are omitted from the Android JSON. On iOS, the native SDK's `-1` "unknown"
sentinel is returned as `null`.

### 6.1 Example Android response

The following is an illustrative response; IDs and values vary by device and request. Some optional
fields are omitted.

```json
{
  "requestId": "403ad427-5018-47b9-b6e8-790e17a78201",
  "sessionId": "233sd769-9367-39h9-b9e8-650eb6e87820",
  "deviceId": "43fccb70-d64a-4c32-a251-f07c082d7034",
  "ip": "106.219.161.71",
  "clientUserIds": ["user-123"],
  "newDevice": false,
  "vpn": true,
  "proxy": false,
  "cloned": false,
  "geoSpoofed": false,
  "hooking": false,
  "appTampering": false,
  "mirroredScreen": false,
  "factoryReset": false,
  "remoteAppProviders": false,
  "remoteAppProvidersCount": 0,
  "harmfulAppDetected": false,
  "blacklistedDevice": false,
  "unsecuredWifi": false,
  "rooted": false,
  "emulator": false,
  "genuineInstall": true,
  "developerOptionsEnabled": false,
  "usbDebugging": false,
  "wirelessDebugging": false,
  "keyloggerDetected": false,
  "deviceRiskScore": 99.5,
  "sessionRiskScore": 50,
  "ipDetails": {
    "asn": "AS45609",
    "city": "Delhi",
    "country": "IN",
    "isp": "Bharti Airtel",
    "region": "Delhi",
    "fraudScore": 10,
    "latitude": 28.65,
    "longitude": 77.22
  },
  "gpsLocation": {
    "latitude": 28.65,
    "longitude": 77.22,
    "countryName": "India",
    "countryCode": "IN",
    "adminArea": "Delhi",
    "locality": "New Delhi",
    "postalCode": "110001"
  },
  "simInfo": {
    "simIds": [
      {
        "carrierName": "Airtel",
        "id": 1,
        "simSlotIndex": 0,
        "eSim": false
      }
    ],
    "totalSimUsed": 1
  },
  "deviceMeta": {
    "cpuType": "arm64-v8a",
    "brand": "samsung",
    "model": "SM-M115F",
    "androidVersion": "13",
    "screenResolution": "720x1600"
  },
  "appliedRules": {
    "rules": { "VPN": "50.0" },
    "totalScore": 50
  },
  "ruleAction": {
    "action": "WARN",
    "name": "vpn_rule",
    "description": "VPN detected",
    "message": "Please disable the VPN and retry."
  },
  "riskReasonCodes": ["VPN"],
  "additionalData": {
    "TRANSACTION_ID": "txn-42"
  }
}
```

### 6.2 Example iOS response

This illustrative response shows the iOS-specific names. It reports a simulator, as expected on the
iOS simulator.

```json
{
  "requestId": "c8f91f2a-5d8f-4d0f-9d0a-2f4f5a6b7c81",
  "sessionId": "921edab7-a8c8-4289-8275-05aaf9108ad8",
  "deviceId": "7d8b9c0d-6e5f-4a3b-8c2d-1e0f9a8b7c6d",
  "ip": "106.219.161.71",
  "clientUserIds": ["user-123"],
  "newDevice": false,
  "vpn": false,
  "proxy": false,
  "cloned": false,
  "geoSpoofed": false,
  "hooking": false,
  "appTampering": false,
  "mirroredScreen": false,
  "factoryReset": false,
  "remoteAppProviders": false,
  "remoteAppProvidersCount": 0,
  "harmfulAppDetected": false,
  "blacklistedDevice": false,
  "unsecuredWifi": false,
  "jailbroken": false,
  "simulator": true,
  "deviceRiskScore": 31.3,
  "sessionRiskScore": 40.9,
  "factoryResetTime": null,
  "ipDetails": {
    "asn": "AS45609",
    "city": "Delhi",
    "country": "IN",
    "isp": "Bharti Airtel",
    "region": "Delhi",
    "fraudScore": 10,
    "latitude": 28.65,
    "longitude": 77.22
  },
  "gpsLocation": {
    "latitude": 28.6139,
    "longitude": 77.209,
    "altitude": 216,
    "countryName": "India",
    "countryCode": "IN",
    "adminArea": "Delhi",
    "locality": "New Delhi",
    "postalCode": "110001"
  },
  "deviceMeta": {
    "cpuType": "arm64",
    "brand": "Apple",
    "model": "iPhone 16 Pro",
    "iOSVersion": "26.0.1",
    "screenResolution": "1206x2622"
  },
  "ruleAction": {
    "action": "WARN",
    "name": "simulator_rule",
    "description": "Simulator detected",
    "message": "Please continue on a physical device."
  },
  "riskReasonCodes": ["SIMULATOR"],
  "additionalData": {
    "TRANSACTION_ID": "txn-42"
  }
}
```

Read the platform-specific fields without assuming both names exist:

```ts
const rootedOrJailbroken =
  result.rooted ?? result.jailbroken ?? false;
const emulatorOrSimulator =
  result.emulator ?? result.simulator ?? false;
```

Debug builds, emulators and simulators can report `appTampering`, `cloned` and `mirroredScreen` as
`true` because the installed signature or environment is not a production build. Validate the full
signal set on a signed release build on physical devices.

## 7. Sample project reference

The complete working implementation for this guide is the sample app in this repository:

**Repository:** [Sign3labs/reactnative-sdk-integration-guide](https://github.com/Sign3labs/reactnative-sdk-integration-guide)

| Integration step | Sample file |
|---|---|
| JFrog npm authentication | [`.npmrc.example`](.npmrc.example) |
| Sample credentials and flavor | [`.env.example`](.env.example) |
| Android Maven repository and flavor helper | [`android/build.gradle`](android/build.gradle) |
| Android `BuildConfig` credentials | [`android/app/build.gradle`](android/app/build.gradle) |
| Android manifest permissions | [`android/app/src/main/AndroidManifest.xml`](android/app/src/main/AndroidManifest.xml) |
| Android native init | [`MainApplication.kt`](android/app/src/main/java/com/sign3/sdkintegration/MainApplication.kt) |
| iOS vendor pod | [`ios/Podfile`](ios/Podfile) |
| iOS native init | [`AppDelegate.swift`](ios/IntelligenceSign3Example/AppDelegate.swift) |
| iOS credentials template | [`Sign3Config.swift.example`](ios/IntelligenceSign3Example/Sign3Config.swift.example) |
| iOS config generation | [`scripts/ensure-sign3-config.js`](scripts/ensure-sign3-config.js) |
| iOS `Info.plist` and query schemes | [`ios/IntelligenceSign3Example/Info.plist`](ios/IntelligenceSign3Example/Info.plist) |
| JavaScript integration and logging | [`src/App.tsx`](src/App.tsx) |

### Run the sample

1. Create the local credential file and fill in both Android and iOS Sign3 credentials plus the
   JFrog values:

   ```sh
   cp .env.example .env
   ```

   The Android values use `SIGN3_CLIENT_ID` / `SIGN3_CLIENT_SECRET`; iOS uses
   `SIGN3_IOS_CLIENT_ID` / `SIGN3_IOS_CLIENT_SECRET`. The checked-in example uses
   `SIGN3_SDK_FLAVOR=lite`.

2. Generate the git-ignored iOS credential file:

   ```sh
   node scripts/ensure-sign3-config.js
   ```

3. Authenticate npm and install:

   ```sh
   cp .npmrc.example .npmrc
   # replace YOUR_JFROG_TOKEN
   npm install
   ```

4. Install the iOS pods (iOS only). Make sure `~/.netrc` has the `sign3.jfrog.io` entry from
   section 4.1:

   ```sh
   cd ios
   pod install
   cd ..
   ```

5. Start Metro in one terminal:

   ```sh
   npm start
   ```

6. In a second terminal, run Android or iOS:

   ```sh
   npm run android
   # or
   npm run ios
   ```

Tap **Get Intelligence**. Wait up to 60 seconds; the app displays a compact result and logs the full
response. The sample uses the tag `SDKIntegration`.

```sh
adb logcat -s ReactNativeJS:V | grep SDKIntegration
```

On iOS, open the Xcode console and filter for `SDKIntegration`. A successful call shows the request
ID, session ID, risk scores, platform-specific flags and the full JSON response. A failed call shows
the error code, request ID and message.

The sample's `.env` and generated `Sign3Config.swift` contain local credentials and are git-ignored.
Do not commit those credentials; use your own secret management in your app.

## 8. Verify the integration

Use this checklist before accepting the integration in your own app:

- [ ] `npx react-native config` lists `react-native-intelligence-sign3` and autolinking includes the
      Android and iOS native modules.
- [ ] Android Gradle output shows the expected `using Sign3 Android SDK ...` coordinates.
- [ ] iOS `pod install` resolves `Sign3Intelligence`; the app builds and links the xcframework.
- [ ] `Sign3Intelligence.getInitStatus()` returns `'ready'` and `waitForReady()` returns `true`.
- [ ] `getSessionId()` returns a non-empty ID after init on both platforms.
- [ ] `getIntelligence()` returns a request ID, session/device IDs and risk scores.
- [ ] `updateOptions(...)` context is echoed or reflected in the response as expected.
- [ ] `startAnalyzingBehaviour()` / `stopAnalyzingBehaviour()` work, including the error path.
- [ ] Platform-specific fields are read correctly (`rooted`/`emulator` on Android,
      `jailbroken`/`simulator` on iOS).
- [ ] A signed release build is tested on physical hardware, including with the network unavailable.

For release verification, Android should be tested with its release minification settings
(ProGuard/R8) and iOS should be tested as a Release/Archive build. Debug builds can report
app-tampering or debugging signals that are not present in a production-signed app.

## 9. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| npm install fails with 401 or 404 | Missing/incorrect `.npmrc` token or the package was requested from the public npm registry | Add the JFrog token and install with the Sign3 npm registry URL shown in section 2 |
| `SIGN3_NOT_INITIALIZED` or `waitForReady()` times out on Android | Init ran from an Activity or after React Native started | Call `initAsync` in `Application.onCreate()` before `loadReactNative(this)`, then rebuild |
| `Could not resolve com.sign3.intelligence:...` | Maven repository, JFrog credentials or flavor/version missing or wrong | Check section 3.1–3.2, the `using Sign3 Android SDK ...` line and the `sign3SdkFlavor` value |
| Kotlin metadata version error | Host Kotlin is older than 2.0.21 | Set `ext.kotlinVersion = "2.0.21"` or newer in the root `android/build.gradle` |
| `module 'Sign3IntelligenceRN' not found` | Pod install was not run or the Swift module is not linked | Run `pod install`, clean the iOS build; in Objective-C use `#import <Sign3IntelligenceRN/Sign3IntelligenceRN.h>` |
| `Sign3Intelligence` pod checksum mismatch | The downloaded binary changed for a pinned version | Clear `~/Library/Caches/CocoaPods` and confirm the version with Sign3 |
| Duplicate `Mixpanel` classes at launch on iOS | The Sign3 xcframework statically links Mixpanel | Known issue if the app also ships Mixpanel; coordinate with Sign3 |
| `SIGN3_NO_ACTIVITY` | Screen-capture protection was called before a screen/window existed | Call it after navigation is mounted |
| A small "Downloading…" popup appears at launch | React Native's debug bundle loader fetching JS from Metro, not Sign3 | Use a release build for demos where the bundle is embedded |
| SDK calls stop working after adding the package | Metro is running the old build without the native module | Stop Metro and rebuild the native app so autolinking runs |
