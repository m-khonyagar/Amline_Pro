import axios from 'axios'
import { toGregorian } from 'jalaali-js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigation } from '@react-navigation/native'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import {
  clearDraft,
  defaultContractWizardState,
  loadDraft,
  saveDraft,
  type ContractWizardState,
  type WizardRole,
} from '../lib/contractWizardState'
import { useAuth } from '../hooks/useAuth'
import api from '../services/api'

const STEP_LABELS = [
  'نقش شما',
  'مالک',
  'مستاجر',
  'ملک',
  'مدت قرارداد',
  'شرایط مالی',
  'شاهدان',
  'امضا و کمیسیون',
]

const totalSteps = 8

function fmtGregorian(g: { gy: number; gm: number; gd: number }) {
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`
}

function formatApiError(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const d = e.response?.data as { detail?: unknown; message?: string }
    if (typeof d?.detail === 'string') return d.detail
    if (Array.isArray(d?.detail)) {
      return d.detail.map((x: { msg?: string }) => x.msg ?? '').filter(Boolean).join('، ') || 'خطای اعتبارسنجی'
    }
    if (d?.message) return d.message
  }
  return 'خطا در ارتباط با سرور'
}

function Field({
  label,
  children,
  error,
}: {
  label: string
  children: ReactNode
  error?: string
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? (
        <Text style={styles.err} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  )
}

export function ContractWizardScreen() {
  const { user } = useAuth()
  const navigation = useNavigation()
  const queryClient = useQueryClient()
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [state, setState] = useState<ContractWizardState>(() => defaultContractWizardState())
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    loadDraft().then((d) => {
      if (d) setState(d)
    })
  }, [])

  useEffect(() => {
    const t = setTimeout(() => void saveDraft(state), 800)
    return () => clearTimeout(t)
  }, [state])

  useEffect(() => {
    const id = setInterval(() => void saveDraft(stateRef.current), 30000)
    return () => clearInterval(id)
  }, [])

  const step = state.step
  const progress = ((step + 1) / totalSteps) * 100

  const set = useCallback(<K extends keyof ContractWizardState>(key: K, value: ContractWizardState[K]) => {
    setState((s) => ({ ...s, [key]: value }))
  }, [])

  const canNext = useMemo(() => {
    switch (step) {
      case 0:
        return !!state.role
      case 1:
        return !!state.ownerName && state.ownerMobile.length === 11
      case 2:
        return !!state.tenantName && state.tenantMobile.length === 11
      case 3:
        return !!state.propertyType && !!state.propertyAddress
      case 4:
        return true
      case 5: {
        const rentN = Number(String(state.rent).replace(/\D/g, ''))
        return rentN > 0
      }
      case 6:
        return !!state.witness1Name && !!state.witness2Name
      case 7:
        return state.agreedTerms
      default:
        return false
    }
  }, [step, state])

  const go = (dir: -1 | 1) => {
    if (dir === -1) setFieldErrors({})
    setState((s) => {
      const next = Math.min(totalSteps - 1, Math.max(0, s.step + dir))
      return { ...s, step: next }
    })
  }

  const validateCurrentStep = (): boolean => {
    const e: Record<string, string> = {}
    switch (step) {
      case 0:
        if (!state.role) e.role = 'یکی از نقش‌ها را انتخاب کنید'
        break
      case 1:
        if (!state.ownerName.trim()) e.ownerName = 'نام مالک را وارد کنید'
        if (!/^09\d{9}$/.test(state.ownerMobile)) e.ownerMobile = 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود'
        break
      case 2:
        if (!state.tenantName.trim()) e.tenantName = 'نام مستاجر را وارد کنید'
        if (!/^09\d{9}$/.test(state.tenantMobile)) e.tenantMobile = 'شماره موبایل معتبر نیست'
        break
      case 3:
        if (!state.propertyType) e.propertyType = 'نوع ملک را انتخاب کنید'
        if (!state.propertyAddress.trim()) e.propertyAddress = 'آدرس را وارد کنید'
        break
      case 5: {
        const rent = Number(String(state.rent).replace(/\D/g, ''))
        if (!rent || rent <= 0) e.rent = 'اجاره ماهانه را وارد کنید'
        break
      }
      case 6:
        if (!state.witness1Name.trim()) e.witness1Name = 'نام شاهد اول را وارد کنید'
        if (!state.witness2Name.trim()) e.witness2Name = 'نام شاهد دوم را وارد کنید'
        break
      case 7:
        if (!state.agreedTerms) e.agreedTerms = 'پذیرش شرایط الزامی است'
        break
      default:
        break
    }
    setFieldErrors(e)
    return Object.keys(e).length === 0
  }

  const advance = () => {
    if (!validateCurrentStep()) return
    go(1)
  }

  const finish = async () => {
    if (!user) {
      Alert.alert('ورود', 'برای ثبت قرارداد وارد شوید')
      return
    }
    setSubmitting(true)
    try {
      const start = toGregorian(state.startJy, state.startJm, state.startJd)
      const end = toGregorian(state.endJy, state.endJm, state.endJd)
      const rent = Number(String(state.rent).replace(/\D/g, '')) || 0
      const deposit = Number(String(state.deposit).replace(/\D/g, '')) || 0
      const pct = Number(String(state.commissionPercent).replace(/\D/g, '')) || 0
      const commission_amount = Math.floor((rent * pct) / 100)

      await api.post('/contracts', {
        tenant_id: user.id,
        property_address: state.propertyAddress,
        property_area: state.propertyArea ? Number(state.propertyArea) : null,
        property_rooms: state.propertyRooms ? Number(state.propertyRooms) : null,
        deposit_amount: deposit,
        rent_amount: rent,
        start_date: fmtGregorian(start),
        end_date: fmtGregorian(end),
        commission_amount,
      })

      await clearDraft()
      setState(defaultContractWizardState())
      await queryClient.invalidateQueries({ queryKey: ['contracts'] })
      Alert.alert('موفق', 'قرارداد با موفقیت ثبت شد', [
        { text: 'باشه', onPress: () => navigation.goBack() },
      ])
    } catch (e) {
      Alert.alert('خطا', formatApiError(e))
    } finally {
      setSubmitting(false)
    }
  }

  const reset = async () => {
    await clearDraft()
    setState(defaultContractWizardState())
    Alert.alert('پیش‌نویس', 'پیش‌نویس پاک شد')
  }

  const roleTile = (r: WizardRole, label: string, desc: string) => (
    <Button
      key={r}
      title={label}
      variant={state.role === r ? 'primary' : 'outline'}
      onPress={() => {
        set('role', r)
        setFieldErrors((prev) => {
          const n = { ...prev }
          delete n.role
          return n
        })
      }}
      style={styles.roleBtn}
      textStyle={styles.roleBtnText}
      accessibilityLabel={`${label}. ${desc}`}
    />
  )

  const inputStyle = styles.input

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.topRow}>
        <Text style={styles.stepMeta}>
          مرحله {step + 1} از {totalSteps} — {STEP_LABELS[step]}
        </Text>
        <Button title="پاک کردن پیش‌نویس" variant="ghost" onPress={reset} style={styles.resetBtn} />
      </View>
      {fieldErrors.role && step === 0 ? <Text style={styles.err}>{fieldErrors.role}</Text> : null}
      <View style={styles.barBg}>
        <View style={[styles.barFill, { width: `${progress}%` }]} />
      </View>

      <Card style={styles.card}>
        {step === 0 && (
          <View style={styles.roleGrid}>
            {roleTile('owner', 'مالک', 'ثبت به‌عنوان مالک')}
            {roleTile('tenant', 'مستاجر', 'ثبت به‌عنوان مستاجر')}
            {roleTile('drafter', 'تدوین‌گر', 'تکمیل برای طرفین')}
          </View>
        )}

        {step === 1 && (
          <View style={styles.gap}>
            <Field label="نام و نام خانوادگی مالک" error={fieldErrors.ownerName}>
              <TextInput style={inputStyle} value={state.ownerName} onChangeText={(t) => set('ownerName', t)} />
            </Field>
            <Field label="شماره موبایل مالک" error={fieldErrors.ownerMobile}>
              <TextInput
                style={inputStyle}
                keyboardType="phone-pad"
                value={state.ownerMobile}
                onChangeText={(t) => set('ownerMobile', t.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
            <Field label="کد ملی">
              <TextInput
                style={inputStyle}
                keyboardType="number-pad"
                value={state.ownerNationalId}
                onChangeText={(t) => set('ownerNationalId', t.replace(/\D/g, '').slice(0, 10))}
              />
            </Field>
          </View>
        )}

        {step === 2 && (
          <View style={styles.gap}>
            <Field label="نام و نام خانوادگی مستاجر" error={fieldErrors.tenantName}>
              <TextInput style={inputStyle} value={state.tenantName} onChangeText={(t) => set('tenantName', t)} />
            </Field>
            <Field label="شماره موبایل مستاجر" error={fieldErrors.tenantMobile}>
              <TextInput
                style={inputStyle}
                keyboardType="phone-pad"
                value={state.tenantMobile}
                onChangeText={(t) => set('tenantMobile', t.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
            <Field label="کد ملی">
              <TextInput
                style={inputStyle}
                keyboardType="number-pad"
                value={state.tenantNationalId}
                onChangeText={(t) => set('tenantNationalId', t.replace(/\D/g, '').slice(0, 10))}
              />
            </Field>
          </View>
        )}

        {step === 3 && (
          <View style={styles.gap}>
            <Field label="نوع ملک" error={fieldErrors.propertyType}>
              <TextInput
                style={inputStyle}
                placeholder="apartment, villa, ..."
                value={state.propertyType}
                onChangeText={(t) => set('propertyType', t)}
              />
            </Field>
            <Field label="آدرس کامل" error={fieldErrors.propertyAddress}>
              <TextInput
                style={[inputStyle, { minHeight: 80 }]}
                multiline
                value={state.propertyAddress}
                onChangeText={(t) => set('propertyAddress', t)}
              />
            </Field>
            <Field label="متراژ">
              <TextInput style={inputStyle} value={state.propertyArea} onChangeText={(t) => set('propertyArea', t)} />
            </Field>
          </View>
        )}

        {step === 4 && (
          <View style={styles.gap}>
            <Text style={styles.label}>تاریخ شروع (شمسی)</Text>
            <View style={styles.row3}>
              <TextInput
                style={styles.input3}
                keyboardType="number-pad"
                value={String(state.startJy)}
                onChangeText={(t) => set('startJy', Number(t.replace(/\D/g, '') || 0))}
              />
              <TextInput
                style={styles.input3}
                keyboardType="number-pad"
                value={String(state.startJm)}
                onChangeText={(t) => set('startJm', Number(t.replace(/\D/g, '').slice(0, 2) || 0))}
              />
              <TextInput
                style={styles.input3}
                keyboardType="number-pad"
                value={String(state.startJd)}
                onChangeText={(t) => set('startJd', Number(t.replace(/\D/g, '').slice(0, 2) || 0))}
              />
            </View>
            <Text style={styles.label}>تاریخ پایان (شمسی)</Text>
            <View style={styles.row3}>
              <TextInput
                style={styles.input3}
                keyboardType="number-pad"
                value={String(state.endJy)}
                onChangeText={(t) => set('endJy', Number(t.replace(/\D/g, '') || 0))}
              />
              <TextInput
                style={styles.input3}
                keyboardType="number-pad"
                value={String(state.endJm)}
                onChangeText={(t) => set('endJm', Number(t.replace(/\D/g, '').slice(0, 2) || 0))}
              />
              <TextInput
                style={styles.input3}
                keyboardType="number-pad"
                value={String(state.endJd)}
                onChangeText={(t) => set('endJd', Number(t.replace(/\D/g, '').slice(0, 2) || 0))}
              />
            </View>
          </View>
        )}

        {step === 5 && (
          <View style={styles.gap}>
            <Field label="مبلغ رهن (ریال)">
              <TextInput style={inputStyle} keyboardType="numeric" value={state.deposit} onChangeText={(t) => set('deposit', t)} />
            </Field>
            <Field label="اجاره ماهانه (ریال)" error={fieldErrors.rent}>
              <TextInput style={inputStyle} keyboardType="numeric" value={state.rent} onChangeText={(t) => set('rent', t)} />
            </Field>
          </View>
        )}

        {step === 6 && (
          <View style={styles.gap}>
            <Field label="شاهد اول — نام" error={fieldErrors.witness1Name}>
              <TextInput style={inputStyle} value={state.witness1Name} onChangeText={(t) => set('witness1Name', t)} />
            </Field>
            <Field label="شاهد اول — موبایل">
              <TextInput
                style={inputStyle}
                keyboardType="phone-pad"
                value={state.witness1Mobile}
                onChangeText={(t) => set('witness1Mobile', t.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
            <Field label="شاهد دوم — نام" error={fieldErrors.witness2Name}>
              <TextInput style={inputStyle} value={state.witness2Name} onChangeText={(t) => set('witness2Name', t)} />
            </Field>
            <Field label="شاهد دوم — موبایل">
              <TextInput
                style={inputStyle}
                keyboardType="phone-pad"
                value={state.witness2Mobile}
                onChangeText={(t) => set('witness2Mobile', t.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
          </View>
        )}

        {step === 7 && (
          <View style={styles.gap}>
            <Field label="درصد کمیسیون پیشنهادی">
              <TextInput
                style={inputStyle}
                keyboardType="numeric"
                value={state.commissionPercent}
                onChangeText={(t) => set('commissionPercent', t)}
              />
            </Field>
            <View style={styles.termsRow}>
              <Switch value={state.agreedTerms} onValueChange={(v) => set('agreedTerms', v)} />
              <Text style={styles.termsText}>شرایط امضای الکترونیک و کمیسیون را می‌پذیرم.</Text>
            </View>
            {fieldErrors.agreedTerms ? <Text style={styles.err}>{fieldErrors.agreedTerms}</Text> : null}
          </View>
        )}
      </Card>

      <View style={styles.navRow}>
        <Button title="قبلی" variant="outline" disabled={step === 0} onPress={() => go(-1)} style={styles.navBtn} />
        {step < totalSteps - 1 ? (
          <Button title="بعدی" disabled={!canNext} onPress={advance} style={styles.navBtn} />
        ) : (
          <Button
            title="ثبت قرارداد"
            loading={submitting}
            disabled={!canNext}
            onPress={() => {
              if (!validateCurrentStep()) return
              void finish()
            }}
            style={styles.navBtn}
          />
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  stepMeta: { flex: 1, fontSize: 13, color: '#6b7280', textAlign: 'right' },
  resetBtn: { minHeight: 36, paddingHorizontal: 8 },
  barBg: { height: 8, borderRadius: 999, backgroundColor: '#f3f4f6', overflow: 'hidden', marginBottom: 12 },
  barFill: { height: '100%', backgroundColor: '#0B6E4F' },
  card: { marginBottom: 16 },
  roleGrid: { gap: 10 },
  roleBtn: { minHeight: 52 },
  roleBtnText: { fontSize: 15, textAlign: 'center' },
  gap: { gap: 12 },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', textAlign: 'right', color: '#374151' },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    textAlign: 'right',
    color: '#111',
  },
  input3: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    padding: 10,
    textAlign: 'center',
  },
  row3: { flexDirection: 'row', gap: 8 },
  err: { fontSize: 12, color: '#dc2626', textAlign: 'right' },
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  termsText: { flex: 1, fontSize: 14, color: '#374151', textAlign: 'right' },
  navRow: { flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  navBtn: { flex: 1, minHeight: 48 },
})
