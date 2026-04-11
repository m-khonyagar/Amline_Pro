// filename: src/components/contract/ContractWizard.tsx
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import axios from 'axios'
import { useQueryClient } from '@tanstack/react-query'
import { toGregorian } from 'jalaali-js'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import {
  ContractTypeSelector,
  getContentStepLabels,
  type ContractType,
} from '@/components/contract/ContractTypeSelector'
import { ConstructionPaymentStep, ConstructionPartiesStep } from '@/components/contract/steps/ConstructionSteps'
import { ExchangeSecondPropertyStep } from '@/components/contract/steps/ExchangeSteps'
import { SalePaymentStep } from '@/components/contract/steps/SaleSteps'
import { FigmaExtendedRentWizard } from '@/components/contract/FigmaExtendedRentWizard'
import {
  clearDraft,
  defaultContractWizardState,
  formatRentArticlesForTermsNotes,
  loadDraft,
  saveDraft,
  type ContractKind,
  type ContractWizardState,
  type WizardRole,
} from '@/lib/contractWizardState'
import { ContractReviewAllStep } from '@/components/contract/steps/ContractReviewAllStep'
import { MutualRightsStep } from '@/components/contract/steps/MutualRightsStep'
import { OwnerRightsStep } from '@/components/contract/steps/OwnerRightsStep'
import { PlatformRightsStep } from '@/components/contract/steps/PlatformRightsStep'
import { TenantRightsStep } from '@/components/contract/steps/TenantRightsStep'
import api from '@/lib/api'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import { useAuth } from '@/hooks/useAuth'
import { trackContractCreated } from '@/lib/analytics'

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

function fmtGregorian(g: { gy: number; gm: number; gd: number }) {
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`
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
    <label className="block space-y-1.5 text-right">
      <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{label}</span>
      {children}
      {error ? (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </label>
  )
}

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm text-gray-900 shadow-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

function digits(s: string) {
  return Number(String(s).replace(/\D/g, '')) || 0
}

export function ContractWizard({
  initialContractType,
  onFinish,
  onCreated,
  figmaExtendedFlow = false,
}: {
  initialContractType?: ContractKind
  onFinish?: (state: ContractWizardState) => void
  onCreated?: () => void
  /** فلو چندمرحله‌ای Figma (قرارداد اجاره) — با VITE_FIGMA_RENT_WIZARD=1 فعال می‌شود */
  figmaExtendedFlow?: boolean
}) {
  const { showToast } = useToast()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  /** بدون prop = ویزارد کامل با مرحلهٔ انتخاب نوع؛ با prop = مسیر تخصصی بدون آن مرحله */
  const hasTypeStep = initialContractType == null

  const [state, setState] = useState<ContractWizardState>(() => {
    const d = loadDraft() ?? defaultContractWizardState()
    if (initialContractType) {
      return { ...d, contractType: initialContractType }
    }
    return d
  })

  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    const t = window.setTimeout(() => saveDraft(state), 1000)
    return () => clearTimeout(t)
  }, [state])

  useEffect(() => {
    const id = window.setInterval(() => saveDraft(stateRef.current), 30000)
    return () => clearInterval(id)
  }, [])

  const step = state.step

  const contentStep = hasTypeStep ? step - 1 : step
  const isTypePick = hasTypeStep && step === 0

  const kind = (state.contractType || 'rent') as ContractKind
  const labels = useMemo(() => getContentStepLabels(kind), [kind])
  const hasRentArticleSteps = labels.length > 8
  const contentStepCount = labels.length
  const totalSteps = hasTypeStep ? contentStepCount + 1 : contentStepCount

  /** اگر نوع قرارداد یا تعداد مراحل عوض شود (یا پیش‌نویس قدیمی باشد)، از گیر کردن روی مرحلهٔ نامعتبر جلوگیری می‌کند */
  useEffect(() => {
    setState((s) => {
      const max = totalSteps - 1
      if (s.step <= max) return s
      return { ...s, step: Math.max(0, max) }
    })
  }, [totalSteps])

  const progress = ((step + 1) / totalSteps) * 100

  const set = <K extends keyof ContractWizardState>(key: K, value: ContractWizardState[K]) => {
    setState((s) => ({ ...s, [key]: value }))
  }

  const stepTitle = (i: number) => {
    if (hasTypeStep && i === 0) return 'نوع قرارداد'
    const cs = hasTypeStep ? i - 1 : i
    return labels[cs] ?? `مرحله ${i + 1}`
  }

  const displayHeading = isTypePick ? 'نوع قرارداد' : labels[contentStep] ?? ''

  const financialIsRentLike = ['rent', 'lease_to_own'].includes(kind)

  const canNext = useMemo(() => {
    if (isTypePick) return !!state.contractType
    if (hasRentArticleSteps && contentStep >= 8 && contentStep <= 10) return true
    if (hasRentArticleSteps && contentStep === 11) {
      return state.platform_rules_ack && state.platform_data_usage_ack
    }
    if (hasRentArticleSteps && contentStep === 12) return state.finalReviewAck
    switch (contentStep) {
      case 0:
        return !!state.role
      case 1:
        return !!state.ownerName && state.ownerMobile.length === 11
      case 2:
        if (kind === 'construction') {
          return !!state.contractorName && /^09\d{9}$/.test(state.contractorMobile)
        }
        return !!state.tenantName && state.tenantMobile.length === 11
      case 3:
        if (kind === 'pre_sale') {
          return !!state.propertyType && !!state.propertyAddress && !!state.projectName.trim()
        }
        return !!state.propertyType && !!state.propertyAddress
      case 4:
        if (kind === 'exchange') {
          return !!state.secondPropertyAddress.trim()
        }
        return true
      case 5: {
        if (kind === 'sale' || kind === 'pre_sale') {
          return digits(state.saleTotalPrice) > 0 && !!state.paymentMethod
        }
        if (kind === 'construction') {
          return digits(state.saleTotalPrice) > 0
        }
        if (financialIsRentLike) {
          const rentN = digits(state.rent)
          return rentN > 0
        }
        return true
      }
      case 6:
        return !!state.witness1Name && !!state.witness2Name
      case 7:
        return state.agreedTerms
      default:
        return false
    }
  }, [contentStep, financialIsRentLike, hasRentArticleSteps, isTypePick, kind, state])

  const go = (dir: -1 | 1) => {
    if (dir === -1) setFieldErrors({})
    setState((s) => {
      const next = Math.min(totalSteps - 1, Math.max(0, s.step + dir))
      return { ...s, step: next }
    })
  }

  const validateCurrentStep = (): boolean => {
    const e: Record<string, string> = {}
    if (isTypePick) {
      if (!state.contractType) e.contractType = 'نوع قرارداد را انتخاب کنید'
      setFieldErrors(e)
      return Object.keys(e).length === 0
    }
    switch (contentStep) {
      case 0:
        if (!state.role) e.role = 'یکی از نقش‌ها را انتخاب کنید'
        break
      case 1:
        if (!state.ownerName.trim()) e.ownerName = 'نام را وارد کنید'
        if (!/^09\d{9}$/.test(state.ownerMobile)) e.ownerMobile = 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود'
        break
      case 2:
        if (kind === 'construction') {
          if (!state.contractorName.trim()) e.contractorName = 'نام پیمانکار را وارد کنید'
          if (!/^09\d{9}$/.test(state.contractorMobile)) e.contractorMobile = 'موبایل پیمانکار معتبر نیست'
        } else {
          if (!state.tenantName.trim()) e.tenantName = 'نام را وارد کنید'
          if (!/^09\d{9}$/.test(state.tenantMobile)) e.tenantMobile = 'شماره موبایل معتبر نیست'
        }
        break
      case 3:
        if (!state.propertyType) e.propertyType = 'نوع ملک را انتخاب کنید'
        if (!state.propertyAddress.trim()) e.propertyAddress = 'آدرس را وارد کنید'
        if (kind === 'pre_sale' && !state.projectName.trim()) e.projectName = 'نام پروژه را وارد کنید'
        break
      case 4:
        if (kind === 'exchange' && !state.secondPropertyAddress.trim()) {
          e.secondPropertyAddress = 'آدرس ملک دوم را وارد کنید'
        }
        break
      case 5: {
        if (kind === 'sale' || kind === 'pre_sale') {
          if (digits(state.saleTotalPrice) <= 0) e.saleTotalPrice = 'مبلغ کل را وارد کنید'
          if (!state.paymentMethod) e.paymentMethod = 'نحوه پرداخت را انتخاب کنید'
          if (state.paymentMethod === 'installment' && !digits(state.installmentCount)) {
            e.installmentCount = 'تعداد اقساط را وارد کنید'
          }
        } else if (kind === 'construction') {
          if (digits(state.saleTotalPrice) <= 0) e.saleTotalPrice = 'مبلغ پیمان را وارد کنید'
        } else if (financialIsRentLike) {
          const rent = digits(state.rent)
          if (!rent || rent <= 0) e.rent = 'اجاره ماهانه را وارد کنید'
        }
        break
      }
      case 6:
        if (!state.witness1Name.trim()) e.witness1Name = 'نام شاهد اول را وارد کنید'
        if (!state.witness2Name.trim()) e.witness2Name = 'نام شاهد دوم را وارد کنید'
        break
      case 7:
        if (!state.agreedTerms) e.agreedTerms = 'پذیرش شرایط الزامی است'
        break
      case 11:
        if (hasRentArticleSteps) {
          if (!state.platform_rules_ack) e.platform_rules_ack = 'قوانین سامانه املاین را بپذیرید'
          if (!state.platform_data_usage_ack) e.platform_data_usage_ack = 'موافقت با پردازش داده را بپذیرید'
        }
        break
      case 12:
        if (hasRentArticleSteps && !state.finalReviewAck) {
          e.finalReviewAck = 'مرور نهایی را تأیید کنید'
        }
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
      showToast('برای ثبت قرارداد وارد شوید', 'error')
      return
    }
    setSubmitting(true)
    try {
      const start = toGregorian(state.startJy, state.startJm, state.startJd)
      const end = toGregorian(state.endJy, state.endJm, state.endJd)
      const rent = digits(state.rent)
      const deposit = digits(state.deposit)
      const pct = digits(state.commissionPercent)
      const commission_amount =
        kind === 'sale' || kind === 'pre_sale' || kind === 'construction'
          ? Math.floor((digits(state.saleTotalPrice) * pct) / 100)
          : Math.floor((rent * pct) / 100)

      await api.post('/contracts', {
        contract_kind: state.contractType || 'rent',
        tenant_id: user.id,
        property_address: state.propertyAddress,
        property_area: state.propertyArea ? Number(state.propertyArea) : null,
        property_rooms: state.propertyRooms ? Number(state.propertyRooms) : null,
        deposit_amount: kind === 'sale' || kind === 'pre_sale' ? digits(state.saleDeposit) : deposit,
        rent_amount: kind === 'sale' || kind === 'pre_sale' || kind === 'construction' ? digits(state.saleTotalPrice) : rent,
        start_date: fmtGregorian(start),
        end_date: fmtGregorian(end),
        commission_amount,
        total_price: digits(state.saleTotalPrice) || undefined,
        payment_method: state.paymentMethod || undefined,
        installment_count: state.installmentCount ? Number(state.installmentCount) : undefined,
        second_property_address: state.secondPropertyAddress || undefined,
        exchange_difference: digits(state.exchangeDifference) || undefined,
        project_name: state.projectName || undefined,
        unit_number: state.unitNumber || undefined,
        contractor_name: state.contractorName || undefined,
        land_description: state.landDescription || undefined,
        terms_notes: (() => {
          const base = state.termsNotes?.trim() ?? ''
          if (kind === 'rent' || kind === 'lease_to_own') {
            const ext = formatRentArticlesForTermsNotes(state)
            const merged = [base, ext].filter(Boolean).join('\n\n')
            return merged || undefined
          }
          return base || undefined
        })(),
      })

      clearDraft()
      setState(defaultContractWizardState())
      await queryClient.invalidateQueries({ queryKey: ['contracts'] })
      trackContractCreated()
      showToast('قرارداد با موفقیت ثبت شد', 'success')
      onFinish?.(state)
      onCreated?.()
    } catch (e) {
      showToast(formatApiError(e), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    clearDraft()
    setState(() => {
      const d = defaultContractWizardState()
      if (initialContractType) {
        return { ...d, contractType: initialContractType }
      }
      return d
    })
    showToast('پیش‌نویس پاک شد', 'success')
  }

  const roleTile = (r: WizardRole, label: string, desc: string) => (
    <button
      type="button"
      aria-pressed={state.role === r}
      aria-label={label}
      onClick={() => {
        set('role', r)
        setFieldErrors((prev) => {
          const n = { ...prev }
          delete n.role
          return n
        })
      }}
      className={cn(
        'rounded-2xl border p-4 text-right transition-colors',
        state.role === r
          ? 'border-primary bg-primary/5 ring-2 ring-primary/30 dark:border-accent dark:bg-accent/10'
          : 'border-gray-200 hover:border-primary/40 dark:border-gray-800'
      )}
    >
      <p className="font-semibold text-gray-900 dark:text-gray-100">{label}</p>
      <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{desc}</p>
    </button>
  )

  if (figmaExtendedFlow && initialContractType == null) {
    return <FigmaExtendedRentWizard onFinish={onFinish} onCreated={onCreated} />
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-2 flex items-center justify-between gap-2 text-right">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            مرحله {step + 1} از {totalSteps} — {displayHeading}
          </p>
          <button type="button" className="text-xs text-red-600 underline" onClick={reset} aria-label="پاک کردن پیش‌نویس قرارداد">
            پاک کردن پیش‌نویس
          </button>
        </div>
        {fieldErrors.contractType && isTypePick ? (
          <p className="mb-2 text-right text-sm text-red-600" role="alert">
            {fieldErrors.contractType}
          </p>
        ) : null}
        {fieldErrors.role && !isTypePick && contentStep === 0 ? (
          <p className="mb-2 text-right text-sm text-red-600" role="alert">
            {fieldErrors.role}
          </p>
        ) : null}
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
          <div
            className="h-full rounded-full bg-primary transition-all dark:bg-accent"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {Array.from({ length: totalSteps }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`رفتن به ${stepTitle(i)}`}
              onClick={() => setState((s) => ({ ...s, step: i }))}
              className={cn(
                'rounded-lg px-2 py-1 text-xs font-medium',
                i === step
                  ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                  : 'bg-gray-100 text-gray-600 dark:bg-gray-900 dark:text-gray-300'
              )}
            >
              {i}: {stepTitle(i)}
            </button>
          ))}
        </div>
      </div>

      <Card>
        {isTypePick && (
          <ContractTypeSelector
            selectedType={state.contractType}
            onSelect={(t: ContractType) => {
              set('contractType', t)
              setFieldErrors({})
            }}
          />
        )}

        {!isTypePick && contentStep === 0 && (
          <div className="grid gap-3 sm:grid-cols-3">
            {roleTile('owner', 'مالک', 'ثبت اطلاعات به‌عنوان مالک')}
            {roleTile('tenant', 'مستاجر', 'ثبت اطلاعات به‌عنوان مستاجر')}
            {roleTile('drafter', 'تدوین‌گر', 'تکمیل قرارداد برای طرفین')}
          </div>
        )}

        {!isTypePick && contentStep === 1 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="نام و نام خانوادگی" error={fieldErrors.ownerName}>
              <input
                className={inputClass}
                value={state.ownerName}
                aria-invalid={Boolean(fieldErrors.ownerName)}
                onChange={(e) => set('ownerName', e.target.value)}
              />
            </Field>
            <Field label="شماره موبایل" error={fieldErrors.ownerMobile}>
              <input
                className={inputClass}
                inputMode="numeric"
                value={state.ownerMobile}
                aria-invalid={Boolean(fieldErrors.ownerMobile)}
                onChange={(e) => set('ownerMobile', e.target.value.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
            <Field label="کد ملی">
              <input
                className={inputClass}
                inputMode="numeric"
                value={state.ownerNationalId}
                onChange={(e) => set('ownerNationalId', e.target.value.replace(/\D/g, '').slice(0, 10))}
              />
            </Field>
          </div>
        )}

        {!isTypePick && contentStep === 2 && kind === 'construction' && (
          <ConstructionPartiesStep state={state} set={set} />
        )}

        {!isTypePick && contentStep === 2 && kind !== 'construction' && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="نام و نام خانوادگی" error={fieldErrors.tenantName}>
              <input
                className={inputClass}
                value={state.tenantName}
                aria-invalid={Boolean(fieldErrors.tenantName)}
                onChange={(e) => set('tenantName', e.target.value)}
              />
            </Field>
            <Field label="شماره موبایل" error={fieldErrors.tenantMobile}>
              <input
                className={inputClass}
                inputMode="numeric"
                value={state.tenantMobile}
                aria-invalid={Boolean(fieldErrors.tenantMobile)}
                onChange={(e) => set('tenantMobile', e.target.value.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
            <Field label="کد ملی">
              <input
                className={inputClass}
                inputMode="numeric"
                value={state.tenantNationalId}
                onChange={(e) => set('tenantNationalId', e.target.value.replace(/\D/g, '').slice(0, 10))}
              />
            </Field>
          </div>
        )}

        {!isTypePick && contentStep === 3 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="نوع ملک" error={fieldErrors.propertyType}>
              <select
                className={inputClass}
                value={state.propertyType}
                aria-invalid={Boolean(fieldErrors.propertyType)}
                onChange={(e) => set('propertyType', e.target.value)}
              >
                <option value="">انتخاب کنید</option>
                <option value="apartment">آپارتمان</option>
                <option value="villa">ویلا</option>
                <option value="office">دفتر کار</option>
                <option value="land">زمین</option>
              </select>
            </Field>
            <Field label="نوع سند">
              <select className={inputClass} value={state.deedType} onChange={(e) => set('deedType', e.target.value)}>
                <option value="">انتخاب کنید</option>
                <option value="single">تک‌برگ</option>
                <option value="condo">قولنامه‌ای / مشاع</option>
              </select>
            </Field>
            <Field label="آدرس کامل" error={fieldErrors.propertyAddress}>
              <textarea
                className={cn(inputClass, 'min-h-[96px]')}
                value={state.propertyAddress}
                aria-invalid={Boolean(fieldErrors.propertyAddress)}
                onChange={(e) => set('propertyAddress', e.target.value)}
              />
            </Field>
            <Field label="متراژ (متر مربع)">
              <input className={inputClass} value={state.propertyArea} onChange={(e) => set('propertyArea', e.target.value)} />
            </Field>
            <Field label="تعداد خواب">
              <input className={inputClass} value={state.propertyRooms} onChange={(e) => set('propertyRooms', e.target.value)} />
            </Field>
            <Field label="کد پستی">
              <input
                className={inputClass}
                value={state.propertyPostalCode}
                onChange={(e) => set('propertyPostalCode', e.target.value.replace(/\D/g, '').slice(0, 10))}
              />
            </Field>
            {kind === 'pre_sale' ? (
              <>
                <Field label="نام پروژه" error={fieldErrors.projectName}>
                  <input
                    className={inputClass}
                    value={state.projectName}
                    onChange={(e) => set('projectName', e.target.value)}
                  />
                </Field>
                <Field label="شماره واحد">
                  <input className={inputClass} value={state.unitNumber} onChange={(e) => set('unitNumber', e.target.value)} />
                </Field>
              </>
            ) : null}
            {kind === 'construction' ? (
              <Field label="توضیح زمین / محل اجرا" error={fieldErrors.propertyAddress}>
                <textarea
                  className={cn(inputClass, 'min-h-[80px]')}
                  value={state.landDescription}
                  onChange={(e) => set('landDescription', e.target.value)}
                />
              </Field>
            ) : null}
          </div>
        )}

        {!isTypePick && contentStep === 4 && kind === 'exchange' && (
          <ExchangeSecondPropertyStep state={state} set={set} />
        )}

        {!isTypePick && contentStep === 4 && kind !== 'exchange' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2 text-right">
              <p className="font-medium text-gray-900 dark:text-gray-100">تاریخ شروع (شمسی)</p>
              <div className="grid grid-cols-3 gap-2">
                <Field label="سال">
                  <input
                    className={inputClass}
                    type="number"
                    value={state.startJy}
                    onChange={(e) => set('startJy', Number(e.target.value))}
                  />
                </Field>
                <Field label="ماه">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={12}
                    value={state.startJm}
                    onChange={(e) => set('startJm', Number(e.target.value))}
                  />
                </Field>
                <Field label="روز">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={31}
                    value={state.startJd}
                    onChange={(e) => set('startJd', Number(e.target.value))}
                  />
                </Field>
              </div>
            </div>
            <div className="space-y-2 text-right">
              <p className="font-medium text-gray-900 dark:text-gray-100">تاریخ پایان (شمسی)</p>
              <div className="grid grid-cols-3 gap-2">
                <Field label="سال">
                  <input
                    className={inputClass}
                    type="number"
                    value={state.endJy}
                    onChange={(e) => set('endJy', Number(e.target.value))}
                  />
                </Field>
                <Field label="ماه">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={12}
                    value={state.endJm}
                    onChange={(e) => set('endJm', Number(e.target.value))}
                  />
                </Field>
                <Field label="روز">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={31}
                    value={state.endJd}
                    onChange={(e) => set('endJd', Number(e.target.value))}
                  />
                </Field>
              </div>
            </div>
          </div>
        )}

        {!isTypePick && contentStep === 5 && (kind === 'sale' || kind === 'pre_sale') && (
          <div className="space-y-4">
            <SalePaymentStep state={state} set={set} />
            {fieldErrors.saleTotalPrice ? <p className="text-right text-xs text-red-600">{fieldErrors.saleTotalPrice}</p> : null}
            {fieldErrors.paymentMethod ? <p className="text-right text-xs text-red-600">{fieldErrors.paymentMethod}</p> : null}
            {fieldErrors.installmentCount ? <p className="text-right text-xs text-red-600">{fieldErrors.installmentCount}</p> : null}
          </div>
        )}

        {!isTypePick && contentStep === 5 && kind === 'construction' && (
          <ConstructionPaymentStep state={state} set={set} />
        )}

        {!isTypePick && contentStep === 5 && financialIsRentLike && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="مبلغ رهن (ریال)">
              <input className={inputClass} inputMode="numeric" value={state.deposit} onChange={(e) => set('deposit', e.target.value)} />
            </Field>
            <Field label="اجاره ماهانه (ریال)" error={fieldErrors.rent}>
              <input
                className={inputClass}
                inputMode="numeric"
                value={state.rent}
                aria-invalid={Boolean(fieldErrors.rent)}
                onChange={(e) => set('rent', e.target.value)}
              />
            </Field>
            {kind === 'lease_to_own' ? (
              <Field label="یادداشت شرایط خرید در پایان">
                <textarea
                  className={cn(inputClass, 'min-h-[80px]')}
                  value={state.termsNotes}
                  onChange={(e) => set('termsNotes', e.target.value)}
                />
              </Field>
            ) : null}
          </div>
        )}

        {!isTypePick && contentStep === 5 && kind === 'exchange' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2 text-right md:col-span-2">
              <p className="font-medium text-gray-900 dark:text-gray-100">مدت قرارداد معاوضه (شمسی)</p>
            </div>
            <div className="space-y-2 text-right">
              <p className="text-sm text-gray-600 dark:text-gray-300">شروع</p>
              <div className="grid grid-cols-3 gap-2">
                <Field label="سال">
                  <input
                    className={inputClass}
                    type="number"
                    value={state.startJy}
                    onChange={(e) => set('startJy', Number(e.target.value))}
                  />
                </Field>
                <Field label="ماه">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={12}
                    value={state.startJm}
                    onChange={(e) => set('startJm', Number(e.target.value))}
                  />
                </Field>
                <Field label="روز">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={31}
                    value={state.startJd}
                    onChange={(e) => set('startJd', Number(e.target.value))}
                  />
                </Field>
              </div>
            </div>
            <div className="space-y-2 text-right">
              <p className="text-sm text-gray-600 dark:text-gray-300">پایان</p>
              <div className="grid grid-cols-3 gap-2">
                <Field label="سال">
                  <input
                    className={inputClass}
                    type="number"
                    value={state.endJy}
                    onChange={(e) => set('endJy', Number(e.target.value))}
                  />
                </Field>
                <Field label="ماه">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={12}
                    value={state.endJm}
                    onChange={(e) => set('endJm', Number(e.target.value))}
                  />
                </Field>
                <Field label="روز">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={31}
                    value={state.endJd}
                    onChange={(e) => set('endJd', Number(e.target.value))}
                  />
                </Field>
              </div>
            </div>
          </div>
        )}

        {!isTypePick && contentStep === 6 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="شاهد اول — نام" error={fieldErrors.witness1Name}>
              <input
                className={inputClass}
                value={state.witness1Name}
                aria-invalid={Boolean(fieldErrors.witness1Name)}
                onChange={(e) => set('witness1Name', e.target.value)}
              />
            </Field>
            <Field label="شاهد اول — موبایل">
              <input
                className={inputClass}
                value={state.witness1Mobile}
                onChange={(e) => set('witness1Mobile', e.target.value.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
            <Field label="شاهد دوم — نام" error={fieldErrors.witness2Name}>
              <input
                className={inputClass}
                value={state.witness2Name}
                aria-invalid={Boolean(fieldErrors.witness2Name)}
                onChange={(e) => set('witness2Name', e.target.value)}
              />
            </Field>
            <Field label="شاهد دوم — موبایل">
              <input
                className={inputClass}
                value={state.witness2Mobile}
                onChange={(e) => set('witness2Mobile', e.target.value.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
          </div>
        )}

        {!isTypePick && contentStep === 7 && (
          <div className="space-y-4 text-right">
            <Field label="درصد کمیسیون پیشنهادی">
              <input
                className={inputClass}
                value={state.commissionPercent}
                onChange={(e) => set('commissionPercent', e.target.value)}
              />
            </Field>
            <Field label="قید و شرایط اضافی (اختیاری)">
              <textarea
                className={cn(inputClass, 'min-h-[80px]')}
                value={state.termsNotes}
                onChange={(e) => set('termsNotes', e.target.value)}
              />
            </Field>
            <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
              <input
                type="checkbox"
                className="mt-1"
                checked={state.agreedTerms}
                aria-invalid={Boolean(fieldErrors.agreedTerms)}
                onChange={(e) => set('agreedTerms', e.target.checked)}
              />
              <span className="text-sm text-gray-700 dark:text-gray-200">
                شرایط امضای الکترونیک و محاسبه کمیسیون را مطالعه کرده و می‌پذیرم.
              </span>
            </label>
            {fieldErrors.agreedTerms ? (
              <p className="text-right text-xs text-red-600" role="alert">
                {fieldErrors.agreedTerms}
              </p>
            ) : null}
          </div>
        )}

        {!isTypePick && hasRentArticleSteps && contentStep === 8 && (
          <TenantRightsStep state={state} set={set} />
        )}

        {!isTypePick && hasRentArticleSteps && contentStep === 9 && (
          <OwnerRightsStep state={state} set={set} />
        )}

        {!isTypePick && hasRentArticleSteps && contentStep === 10 && (
          <MutualRightsStep state={state} set={set} />
        )}

        {!isTypePick && hasRentArticleSteps && contentStep === 11 && (
          <PlatformRightsStep state={state} set={set} fieldErrors={fieldErrors} />
        )}

        {!isTypePick && hasRentArticleSteps && contentStep === 12 && (
          <ContractReviewAllStep state={state} set={set} fieldErrors={fieldErrors} />
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" disabled={step === 0} onClick={() => go(-1)} aria-label="مرحله قبل">
          قبلی
        </Button>
        {step < totalSteps - 1 ? (
          <Button type="button" disabled={!canNext} onClick={advance} aria-label="مرحله بعد">
            بعدی
          </Button>
        ) : (
          <Button
            type="button"
            disabled={!canNext || submitting}
            loading={submitting}
            onClick={() => {
              if (!validateCurrentStep()) return
              void finish()
            }}
            aria-label="ثبت قرارداد در سامانه"
          >
            ثبت قرارداد
          </Button>
        )}
      </div>
    </div>
  )
}
