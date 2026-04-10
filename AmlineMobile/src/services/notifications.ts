import { Platform } from 'react-native'
import PushNotification from 'react-native-push-notification'

let configured = false

/** پیکربندی نوتیفیکیشن محلی؛ برای FCM/APNs بعداً سرور و کلیدها اضافه شود. */
export function setupPushNotifications(): void {
  if (configured) return
  configured = true

  PushNotification.configure({
    onNotification(notification) {
      if (__DEV__) {
        console.log('[Push]', notification)
      }
    },
    requestPermissions: Platform.OS === 'ios',
    permissions: {
      alert: true,
      badge: true,
      sound: true,
    },
    popInitialNotification: true,
  })

  if (Platform.OS === 'android') {
    PushNotification.createChannel(
      {
        channelId: 'amline_channel',
        channelName: 'اعلان‌های املاین',
        channelDescription: 'قراردادها و پیام‌ها',
        importance: 4,
        vibrate: true,
      },
      () => {}
    )
  }
}

export function sendLocalNotification(title: string, message: string) {
  PushNotification.localNotification({
    channelId: 'amline_channel',
    title,
    message,
    playSound: true,
    soundName: 'default',
  })
}
