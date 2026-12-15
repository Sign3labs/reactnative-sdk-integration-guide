import Sign3Intelligence
import Sign3IntelligenceRN
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Initialise the Sign3 SDK before React Native starts (SceneDelegate starts it later).
    // Credentials live in Sign3Config.swift (git-ignored, copied from Sign3Config.swift.example).
    let options = Options.OptionBuilder()
      .setClientId(Sign3Config.clientId)
      .setClientSecret(Sign3Config.clientSecret)
      .setEnvironment(Sign3Config.environment)
      .build()
    Sign3IntelligenceRN.initAsync(options: options) { ready in
      print("Sign3IntelligenceRN example: init ready=\(ready)")
    }
    return true
  }
}
