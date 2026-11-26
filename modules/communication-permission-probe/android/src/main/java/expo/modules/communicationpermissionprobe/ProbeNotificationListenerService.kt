package expo.modules.communicationpermissionprobe

import android.service.notification.NotificationListenerService

// This service only makes the system access switch available for permission testing.
// It has no notification callbacks, processing, persistence, or network behavior.
class ProbeNotificationListenerService : NotificationListenerService()
