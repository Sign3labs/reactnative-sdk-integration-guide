# Sign3 Device Intelligence — React Native Integration Guide

This repository is a sample React Native app and step-by-step guide for integrating the **Sign3
Device Intelligence** SDK into a React Native project.

## 1. Requirements and credentials

### 1.1 Versions and tooling

| Requirement | Minimum / expected |
|---|---|
| React Native | 0.76 or newer with the New Architecture; iOS SwiftPM mode requires 0.87+ (experimental in 0.88) |
| Android | `minSdk` 23, compileSdk 36 or newer, JDK 17, Kotlin 2.0.21 or newer |
| iOS | Deployment target 15.0 or newer, Xcode with React Native SwiftPM support; no CocoaPods required |
| Node.js | 22 or newer for this sample |

The wrapper uses React Native's New Architecture (TurboModule). Keep `newArchEnabled=true` in your project.

### 1.2 Access and credentials from Sign3

Request these from your Sign3 contact. Treat them as secrets; do not commit them.

| Item | Used by | Notes |
|---|---|---|
| Android client ID and secret | Android `BuildConfig` | Different from the iOS credentials |
| iOS client ID and secret | iOS `Sign3Config.swift` | Different from the Android credentials |
| Environment | Native init | Android: `DEV` or `PROD`; iOS: `.DEV` or `.PROD` |
| JFrog credentials | npm and Gradle | Access to the private npm wrapper and Android native SDK |

Never reuse the Android client ID/secret for iOS, or the other way around. If you do not have these
values, the sample app will show an initialisation error.

## 2. Install the package

These steps apply to both platforms. Run them from the root of your React Native project after
collecting the credentials above.

1. Authenticate to Sign3's private JFrog npm registry. It uses the same JFrog username/password as
   the Android Maven repository; npm does not read Gradle properties automatically. On a local
   machine, log in once:

   ```sh
   npm login \
     --registry=https://sign3.jfrog.io/artifactory/api/npm/javascript-rn-prod/ \
     --auth-type=legacy
   ```

   Enter the same username/password used in `~/.gradle/gradle.properties`. `npm login` prompts for
   them and does not read `SIGN3_JFROG_USER`/`SIGN3_JFROG_PASSWORD` from the environment.

2. Install the package. It is not on the public npm registry, so install it from Sign3's JFrog npm
   registry:

   ```sh
   npm install react-native-intelligence-sign3@0.0.1 \
     --registry=https://sign3.jfrog.io/artifactory/api/npm/javascript-rn-prod/
   ```

   The sample pins version `0.0.1`, which is the latest SDK version. See the
   [Changelog](#7-changelog) for release details.

3. Confirm autolinking:

   ```sh
   npx react-native config
   ```

   The output must contain `react-native-intelligence-sign3`. No manual native module registration
   is needed.

## 3. Android setup in your React Native project

Configure the Android part of your React Native project after section 2. Paths in this section are
relative to the React Native project root.

### 3.1 Add the Sign3 Maven repository

Use the option that matches where your project already declares repositories.

**If repositories are declared in `android/build.gradle`**, add this inside `allprojects`:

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

**Otherwise, if they are declared in `android/settings.gradle`**, add this inside `dependencyResolutionManagement`:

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

### 3.2 Provide Sign3 credentials to `BuildConfig`

Keep the Android client credentials out of version control. For example, add these entries to
`~/.gradle/gradle.properties` (or provide equivalent CI environment variables):

```properties
SIGN3_CLIENT_ID=your-android-client-id
SIGN3_CLIENT_SECRET=your-android-client-secret
# (DEV, PROD)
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

### 3.3 Initialise the SDK in `MainApplication`

The call must run in `Application.onCreate()`, before any Activity exists and before React Native
starts. The Android SDK completes initialisation on the first Activity-created event, so a later
call never completes.

Add the Sign3 import and the init call to your existing `MainApplication` (the rest of the class is
unchanged):

```kotlin
import com.sign3.intelligence.reactnative.Sign3IntelligenceRN
import com.sign3.public_classes.common.Options

class MainApplication : Application(), ReactApplication {
    // ... existing reactHost and React Native setup ...

    override fun onCreate() {
        super.onCreate()

        val options = Options.Builder()
            .setClientId(BuildConfig.SIGN3_CLIENT_ID)
            .setClientSecret(BuildConfig.SIGN3_CLIENT_SECRET)
            .setEnvironment(
                if (BuildConfig.SIGN3_ENV.equals("PROD", ignoreCase = true)) Options.ENV_PROD
                else Options.ENV_DEV
            )
            .build()
        Sign3IntelligenceRN.initAsync(this, options)

        loadReactNative(this) // or SoLoader.init(...) on older templates
    }
}
```

Java:

```java
import com.sign3.intelligence.reactnative.Sign3IntelligenceRN;
import com.sign3.public_classes.common.Options;

Options options = new Options.Builder()
        .setClientId(BuildConfig.SIGN3_CLIENT_ID)
        .setClientSecret(BuildConfig.SIGN3_CLIENT_SECRET)
        .setEnvironment(
                "PROD".equalsIgnoreCase(BuildConfig.SIGN3_ENV)
                        ? Options.ENV_PROD
                        : Options.ENV_DEV)
        .build();
Sign3IntelligenceRN.initAsync(this, options);
```

### 3.4 Manifest and permissions

Add the phone-state permission. It is required to fetch SIM details and detect ongoing calls:

```xml
<uses-permission android:name="android.permission.READ_PHONE_STATE" />
```

The SDK also merges its `INTERNET` and network/Wi-Fi permissions and `<queries>` block automatically.
Location permissions are optional but improve accuracy:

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

## 4. iOS setup in your React Native project

Configure the iOS part of the same React Native project after section 2. Paths in this section are
relative to the React Native project root.

### 4.1 Enable React Native SwiftPM mode

SwiftPM handles Sign3's iOS SDK automatically.

From the project root, set up or update SwiftPM:

```sh
npx react-native spm
```

If the app still uses CocoaPods, convert it once:

```sh
npx react-native spm add --deintegrate --yes
```

### 4.2 Add the iOS credentials

Create a git-ignored `Sign3Config.swift`, add it to your app target, and fill in the **iOS**
credentials:

```swift
import Sign3Intelligence

enum Sign3Config {
  static let clientId = "<SIGN3_IOS_CLIENT_ID>"
  static let clientSecret = "<SIGN3_IOS_CLIENT_SECRET>"
  static let environment: Sign3Intelligence.Environment = .DEV // .DEV or .PROD
}
```

### 4.3 Initialise the SDK in `AppDelegate`

The native init must run when the app launches, before React Native starts. In
`AppDelegate.swift`:

```swift
import Sign3Intelligence
import Sign3IntelligenceRN

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let options = Options.OptionBuilder()
      .setClientId(Sign3Config.clientId)
      .setClientSecret(Sign3Config.clientSecret)
      .setEnvironment(Sign3Config.environment)
      .build()
    Sign3IntelligenceRN.initAsync(options: options) { ready in
      print("Sign3 ready:", ready)
    }

    // ... existing React Native bootstrap
    return true
  }
}
```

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

### 5.2 Set options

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

```

`updateOptions()` semantics:

- An omitted/`undefined` field keeps the previous value.
- `null` clears string fields on both platforms; on iOS, enum fields and `additionalAttributes`
  cannot be cleared this way and keep their previous value.
- A non-empty `additionalAttributes` map replaces the previous map; an empty map keeps it.
- Sign3 resets these options after each `getIntelligence()` call, so set them again before every
  request that needs them.

Native Android code can use `UpdateOptions.Builder()` and native iOS code can use
`UpdateOption.UpdateOptionBuilder()`; the JS API above remains the recommended path for app flows.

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

See the [sample flow in `src/App.tsx`](src/App.tsx) for a complete example with cleanup,
duplicate-tap protection and error logging.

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

### 5.4 Sample responses

Illustrative Android and iOS responses. Fields and values vary by device.

#### Android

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
  "additionalData": {
    "TRANSACTION_ID": "txn-42"
  }
}
```

#### iOS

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
  "additionalData": {
    "TRANSACTION_ID": "txn-42"
  }
}
```

### 5.5 Optional screen-capture protection

Inside an async function:

```ts
await Sign3Intelligence.protectScreenCapture();
// protects the screen while it is visible
await Sign3Intelligence.stopScreenCaptureProtection();
```

On Android this sets `FLAG_SECURE`, so screenshots come out black. On iOS it covers the window
while the screen is being recorded or mirrored; iOS cannot block screenshots.

## 6. Sample project reference

The complete working implementation for this guide is the sample app in this repository:

**Repository:** [Sign3labs/reactnative-sdk-integration-guide](https://github.com/Sign3labs/reactnative-sdk-integration-guide)

| Integration step | Sample file |
|---|---|
| JFrog npm authentication | [`.npmrc.example`](.npmrc.example) |
| Sample credentials | [`.env.example`](.env.example) |
| Android Maven repository and credential helper | [`android/build.gradle`](android/build.gradle) |
| Android `BuildConfig` credentials | [`android/app/build.gradle`](android/app/build.gradle) |
| Android manifest permissions | [`android/app/src/main/AndroidManifest.xml`](android/app/src/main/AndroidManifest.xml) |
| Android native init | [`MainApplication.kt`](android/app/src/main/java/com/sign3/sdkintegration/MainApplication.kt) |
| iOS SwiftPM CLI configuration | [`react-native.config.js`](react-native.config.js) |
| iOS Xcode project (SwiftPM) | [`ios/IntelligenceSign3Example.xcodeproj`](ios/IntelligenceSign3Example.xcodeproj) |
| iOS native init | [`AppDelegate.swift`](ios/IntelligenceSign3Example/AppDelegate.swift) |
| iOS credentials template | [`Sign3Config.swift.example`](ios/IntelligenceSign3Example/Sign3Config.swift.example) |
| iOS config generation | [`scripts/ensure-sign3-config.js`](scripts/ensure-sign3-config.js) |
| iOS `Info.plist` and query schemes | [`ios/IntelligenceSign3Example/Info.plist`](ios/IntelligenceSign3Example/Info.plist) |
| JavaScript integration and logging | [`src/App.tsx`](src/App.tsx) |

## 7. Changelog

### 0.0.1

- Initial release.
