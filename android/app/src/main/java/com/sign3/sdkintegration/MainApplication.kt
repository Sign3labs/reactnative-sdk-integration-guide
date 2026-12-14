package com.sign3.sdkintegration

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.sign3.intelligence.reactnative.Sign3IntelligenceRN
import com.sign3.public_classes.common.Options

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
    // Activity-created callback. Credentials come from .env via BuildConfig.
    val options = Options.Builder()
      .setClientId(BuildConfig.SIGN3_CLIENT_ID)
      .setClientSecret(BuildConfig.SIGN3_CLIENT_SECRET)
      .setEnvironment(
        if (BuildConfig.SIGN3_ENV.equals("PROD", ignoreCase = true)) Options.ENV_PROD
        else Options.ENV_DEV
      )
      .build()
    Sign3IntelligenceRN.initAsync(this, options)
    loadReactNative(this)
  }
}
