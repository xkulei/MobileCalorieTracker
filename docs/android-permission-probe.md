# Android communication permission probe

This probe declares `RECEIVE_SMS`, `READ_SMS`, `READ_CALL_LOG`, `READ_PHONE_STATE`, and `POST_NOTIFICATIONS` in the Expo Android configuration. The local Expo module also registers a minimal `NotificationListenerService` protected by `BIND_NOTIFICATION_LISTENER_SERVICE`, with no notification callbacks or content processing. This service declaration enables Android's separate Notification Listener settings switch; it is not a runtime permission and `BIND_NOTIFICATION_LISTENER_SERVICE` is not requested as a `<uses-permission>`.

The **Profile → Communication permissions** screen shows manifest declaration, runtime grant, and special access in separate rows. The five runtime requests occur only when the user taps the corresponding **Request access** button. Notification Listener settings open only when the user taps its button. The probe does not register an SMS receiver, read SMS or calls, collect notifications, monitor in the background, or send communication data to Supabase.

`POST_NOTIFICATIONS` has a runtime request only on Android 13 (API 33) and later. Notification Listener settings are available from API 22; the service API exists from API 18. The module checks the listener grant through `NotificationManager.isNotificationListenerAccessGranted` on API 27 and later, and the enabled-listener setting on earlier versions. If a settings activity is absent, the screen reports the mechanism as unavailable. Restricted SMS and call-log permissions may remain ungranted even when declared and requested.

## Build and install

Build a development APK with `npx eas-cli build --platform android --profile development`. Download the APK from the build result. On a physical Android phone, either open the APK and tap **Install**, or enable USB debugging and run `adb install -r path/to/app.apk`. Record which route you used. Start Metro with `npx expo start --dev-client` on the same network to load the app. If Android preserves an older install's permission state, uninstall the older build first and repeat the test. Uninstalling removes local app data, so back up anything you need before that reset.

Open the app, sign in, then open **Profile → Communication permissions**. Record the device model, Android version/API level, installation method, and installer shown. For each runtime permission, record manifest declaration and runtime grant before requesting; tap **Request access**, respond to Android's dialog, and record the result. For Notification Listener, record whether the manifest service is registered, whether the settings page is available, and whether special access is enabled; open the settings page explicitly and refresh after returning. Open Android app settings to revoke grants, then return and refresh the screen. Repeat for both installation routes if both are available.

The screen cannot reliably inspect the installer allowlist directly. The Android package manager limits access to restricted-permission allowlist APIs. A `not-granted` result may mean the user denied the request, the installer did not allowlist the permission, a role or device policy prevented it, or a device-specific limitation. Observe the actual dialog and inspect device package diagnostics before concluding why.

## ADB diagnostics

On a computer with Android platform-tools installed and USB debugging authorized:

```powershell
adb devices -l
adb shell dumpsys package com.y3vq3cz.calorietracker | Select-String 'RECEIVE_SMS|READ_SMS|READ_CALL_LOG|READ_PHONE_STATE|POST_NOTIFICATIONS|allowlist|whitelist|granted|installer|NotificationListenerService'
```

`dumpsys` wording varies by Android version. Record the relevant permission flags, installer identity, and grant state with the device model and Android version. Compare a manually installed APK with an ADB installed APK. A declared permission in the manifest is only a build check; a granted status after a user request is the runtime check. Before implementing SMS reception or call-log queries, also run an on-device API behavior test for each permission.

If either restricted permission cannot be granted, keep the corresponding future feature unavailable and show the limitation. Supported alternatives include user-initiated SMS sharing into the app and manually created call follow-ups.
