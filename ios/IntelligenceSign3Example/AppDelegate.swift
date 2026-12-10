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
    Sign3IntelligenceRN.initAsync(
      clientId: Sign3Config.clientId,
      clientSecret: Sign3Config.clientSecret,
      environment: Sign3Config.environment,
      sslPinning: false,
      baseUrl: nil
    ) { ready in
      print("Sign3IntelligenceRN example: init ready=\(ready)")
    }
    return true
  }
}
