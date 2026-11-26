package expo.modules.communicationpermissionprobe

import android.Manifest
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CommunicationPermissionProbeModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun requestedPermissions(): Set<String> {
    val manager = context.packageManager
    val packageInfo = if (Build.VERSION.SDK_INT >= 33) {
      manager.getPackageInfo(context.packageName, PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong()))
    } else {
      @Suppress("DEPRECATION")
      manager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
    }
    return packageInfo.requestedPermissions?.toSet() ?: emptySet()
  }

  private fun permissionState(permission: String, declared: Set<String>, applicable: Boolean = true): Map<String, Any?> = mapOf(
    "declared" to declared.contains(permission),
    "granted" to if (applicable) context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED else null
  )

  private val listenerComponent: ComponentName
    get() = ComponentName(context, ProbeNotificationListenerService::class.java)

  private fun listenerServiceDeclared(): Boolean = try {
    if (Build.VERSION.SDK_INT >= 33) {
      context.packageManager.getServiceInfo(listenerComponent, PackageManager.ComponentInfoFlags.of(0L))
    } else {
      @Suppress("DEPRECATION")
      context.packageManager.getServiceInfo(listenerComponent, 0)
    }
    true
  } catch (_: PackageManager.NameNotFoundException) {
    false
  }

  private fun listenerSettingsAvailable(): Boolean = Build.VERSION.SDK_INT >= 22 &&
    Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).resolveActivity(context.packageManager) != null

  private fun listenerAccessEnabled(): Boolean = if (Build.VERSION.SDK_INT >= 27) {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.isNotificationListenerAccessGranted(listenerComponent)
  } else {
    Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
      ?.split(':')
      ?.any { ComponentName.unflattenFromString(it) == listenerComponent } == true
  }

  private fun listenerState(): Map<String, Any?> {
    val declared = Build.VERSION.SDK_INT >= 18 && listenerServiceDeclared()
    return mapOf(
      "serviceDeclared" to declared,
      "settingsAvailable" to listenerSettingsAvailable(),
      "enabled" to if (declared) listenerAccessEnabled() else null
    )
  }

  private fun installerName(): String? = try {
    if (Build.VERSION.SDK_INT >= 30) {
      context.packageManager.getInstallSourceInfo(context.packageName).installingPackageName
    } else {
      @Suppress("DEPRECATION")
      context.packageManager.getInstallerPackageName(context.packageName)
    }
  } catch (_: Exception) {
    null
  }

  private fun snapshot(): Map<String, Any?> {
    val declared = requestedPermissions()
    return mapOf(
      "apiLevel" to Build.VERSION.SDK_INT,
      "androidVersion" to Build.VERSION.RELEASE,
      "deviceModel" to "${Build.MANUFACTURER} ${Build.MODEL}",
      "installerPackage" to installerName(),
      "receiveSms" to permissionState(Manifest.permission.RECEIVE_SMS, declared),
      "readSms" to permissionState(Manifest.permission.READ_SMS, declared),
      "readCallLog" to permissionState(Manifest.permission.READ_CALL_LOG, declared, Build.VERSION.SDK_INT >= 16),
      "readPhoneState" to permissionState(Manifest.permission.READ_PHONE_STATE, declared),
      "postNotifications" to permissionState(Manifest.permission.POST_NOTIFICATIONS, declared, Build.VERSION.SDK_INT >= 33),
      "notificationListener" to listenerState()
    )
  }

  override fun definition() = ModuleDefinition {
    Name("CommunicationPermissionProbe")

    AsyncFunction("getSnapshot") {
      snapshot()
    }

    AsyncFunction("requestPermission") { kind: String, promise: Promise ->
      val permission = when (kind) {
        "receiveSms" -> Manifest.permission.RECEIVE_SMS
        "readSms" -> Manifest.permission.READ_SMS
        "readCallLog" -> Manifest.permission.READ_CALL_LOG
        "readPhoneState" -> Manifest.permission.READ_PHONE_STATE
        "postNotifications" -> Manifest.permission.POST_NOTIFICATIONS
        else -> {
          promise.reject("ERR_INVALID_PERMISSION", "Unsupported permission kind: $kind", null)
          return@AsyncFunction
        }
      }
      if (!requestedPermissions().contains(permission)) {
        promise.reject("ERR_PERMISSION_NOT_DECLARED", "$permission is not declared in this APK", null)
        return@AsyncFunction
      }
      if (Build.VERSION.SDK_INT < 23 || (kind == "postNotifications" && Build.VERSION.SDK_INT < 33) || (kind == "readCallLog" && Build.VERSION.SDK_INT < 16)) {
        promise.reject("ERR_PERMISSION_NOT_APPLICABLE", "$permission has no runtime request on this Android version", null)
        return@AsyncFunction
      }
      Permissions.askForPermissionsWithPermissionsManager(appContext.permissions, promise, permission)
    }

    AsyncFunction("openNotificationListenerSettings") {
      if (!listenerServiceDeclared() || Build.VERSION.SDK_INT < 22) {
        throw IllegalStateException("Notification Listener settings are unavailable on this device")
      }
      val general = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      if (Build.VERSION.SDK_INT >= 30) {
        val detail = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
          .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, listenerComponent.flattenToString())
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
          context.startActivity(detail)
          return@AsyncFunction null
        } catch (_: ActivityNotFoundException) {
          // Some Android builds omit the per-service page; use the general listener page.
        } catch (_: SecurityException) {
          // Fall back to the general listener page.
        }
      }
      context.startActivity(general)
    }
  }
}
