package com.sign3.sdkintegration

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.sign3.intelligence.reactnative.Sign3IntelligenceRN

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    // Must run here, before any Activity exists: the Sign3 SDK finishes initialising on the first
    // Activity-created callback. Credentials come from example/.env via BuildConfig.
    Sign3IntelligenceRN.initAsync(
      this,
      BuildConfig.SIGN3_CLIENT_ID,
      BuildConfig.SIGN3_CLIENT_SECRET,
      runCatching { Sign3IntelligenceRN.Environment.valueOf(BuildConfig.SIGN3_ENV) }
        .getOrDefault(Sign3IntelligenceRN.Environment.DEV),
    )
    loadReactNative(this)
  }
}
