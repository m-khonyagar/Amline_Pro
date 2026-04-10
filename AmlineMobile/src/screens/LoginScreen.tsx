import { useEffect, useState } from 'react'
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useAuth } from '../hooks/useAuth'
import { Button } from '../components/Button'
import { Card } from '../components/Card'

const OTP_SECONDS = 120

function validMobile(m: string) {
  return /^09\d{9}$/.test(m)
}

export function LoginScreen() {
  const { sendOTP, verifyOTP } = useAuth()
  const [mobile, setMobile] = useState('')
  const [step, setStep] = useState<1 | 2>(1)
  const [otp, setOtp] = useState('')
  const [countdown, setCountdown] = useState(OTP_SECONDS)
  const [sending, setSending] = useState(false)
  const [verifying, setVerifying] = useState(false)

  useEffect(() => {
    if (step !== 2) return
    if (countdown <= 0) return
    const t = setInterval(() => setCountdown((c) => c - 1), 1000)
    return () => clearInterval(t)
  }, [step, countdown])

  const handleSend = async () => {
    if (!validMobile(mobile)) {
      Alert.alert('خطا', 'شماره موبایل معتبر وارد کنید (۱۱ رقم، شروع با ۰۹)')
      return
    }
    setSending(true)
    try {
      await sendOTP(mobile)
      setStep(2)
      setCountdown(OTP_SECONDS)
      setOtp('')
    } catch {
      Alert.alert('خطا', 'ارسال کد با خطا مواجه شد')
    } finally {
      setSending(false)
    }
  }

  const handleVerify = async () => {
    if (otp.length !== 6) {
      Alert.alert('خطا', 'کد ۶ رقمی را کامل وارد کنید')
      return
    }
    setVerifying(true)
    try {
      await verifyOTP(mobile, otp)
    } catch {
      Alert.alert('خطا', 'کد نامعتبر است')
    } finally {
      setVerifying(false)
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.flex}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={styles.h1}>ورود با موبایل</Text>
          <Text style={styles.sub}>کد یک‌بارمصرف برای شمارهٔ شما ارسال می‌شود.</Text>

          {step === 1 && (
            <View style={styles.gap}>
              <Text style={styles.label}>شماره موبایل</Text>
              <TextInput
                style={styles.input}
                placeholder="09123456789"
                placeholderTextColor="#9ca3af"
                keyboardType="phone-pad"
                value={mobile}
                onChangeText={(t) => setMobile(t.replace(/\D/g, '').slice(0, 11))}
                maxLength={11}
              />
              <Button title="ارسال کد" loading={sending} onPress={handleSend} />
            </View>
          )}

          {step === 2 && (
            <View style={styles.gap}>
              <Text style={styles.sub}>کد ارسال‌شده به {mobile}</Text>
              <TextInput
                style={[styles.input, styles.otp]}
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={(t) => setOtp(t.replace(/\D/g, '').slice(0, 6))}
              />
              <Text style={styles.muted}>
                {countdown > 0 ? `ارسال مجدد تا ${countdown} ثانیه` : 'می‌توانید دوباره درخواست دهید'}
              </Text>
              <View style={styles.row}>
                <Button
                  title="تغییر شماره"
                  variant="outline"
                  onPress={() => {
                    setStep(1)
                    setOtp('')
                  }}
                  style={styles.half}
                />
                <Button title="تأیید" loading={verifying} onPress={handleVerify} style={styles.half} />
              </View>
              {countdown === 0 && (
                <Button title="ارسال مجدد OTP" variant="ghost" onPress={handleSend} />
              )}
            </View>
          )}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 20, paddingTop: 48 },
  h1: { fontSize: 20, fontWeight: '700', textAlign: 'right', color: '#111' },
  sub: { marginTop: 8, fontSize: 14, color: '#6b7280', textAlign: 'right' },
  label: { fontSize: 14, fontWeight: '600', textAlign: 'right', color: '#374151' },
  gap: { marginTop: 20, gap: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    textAlign: 'left',
    writingDirection: 'ltr',
    color: '#111',
  },
  otp: { textAlign: 'center', fontSize: 24, letterSpacing: 8 },
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  half: { flex: 1 },
  muted: { fontSize: 13, color: '#6b7280', textAlign: 'center' },
})
