import ReactNativeBiometrics from 'react-native-biometrics'

const rnBiometrics = new ReactNativeBiometrics({ allowDeviceCredentials: true })

export async function isBiometricAvailable(): Promise<boolean> {
  const { available } = await rnBiometrics.isSensorAvailable()
  return available
}

/** درخواست احراز هویت بیومتریک (اثر انگشت / Face ID) */
export async function promptBiometric(message = 'ورود با اثر انگشت یا چهره'): Promise<boolean> {
  const { available } = await rnBiometrics.isSensorAvailable()
  if (!available) return false
  const { success } = await rnBiometrics.simplePrompt({ promptMessage: message })
  return success
}

/** ایجاد جفت کلید برای امضای payload در سناریوهای پیشرفته (اختیاری) */
export async function createBiometricKeys() {
  return rnBiometrics.createKeys()
}
