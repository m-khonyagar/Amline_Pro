import { Platform } from 'react-native'

/**
 * آدرس بک‌اند را برای محیط واقعی تنظیم کنید.
 * اندروید emulator: 10.0.2.2 به ماشین میزبان اشاره می‌کند.
 * iOS simulator: localhost
 * دستگاه فیزیکی: IP همان شبکهٔ Wi‑Fi کامپیوتر (مثلاً 192.168.1.10)
 */
const DEV_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost'
const DEV_PORT = 8000

export const API_ROOT = __DEV__
  ? `http://${DEV_HOST}:${DEV_PORT}/api/v1`
  : 'https://your-production-api.example.com/api/v1'
