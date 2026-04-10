import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import axios from 'axios'
import { useQueryClient } from '@tanstack/react-query'
import { toGregorian } from 'jalaali-js'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ContractTypeSelector, type ContractType } from '@/components/contract/ContractTypeSelector'
import { ImageCropModal } from '@/components/contract/ImageCropModal'
import { FIGMA_EXTENDED_RENT_STEPS } from '@/components/contract/wizardStepsConfig'
import { LegalRepresentativesStep } from '@/components/contract/steps/LegalRepresentativesStep'
import { PaymentBranchStep } from '@/components/contract/steps/PaymentBranchStep'
import { SigningVariantStep } from '@/components/contract/steps/SigningVariantStep'
import {
  clearDraft,
  defaultContractWizardState,
  loadDraft,
  saveDraft,
  type ContractWizardState,
  type WizardRole,
} from '@/lib/contractWizardState'
import api from '@/lib/api'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import { useAuth } from '@/hooks/useAuth'
import { trackContractCreated } from '@/lib/analytics'

function fmtGregorian(g: { gy: number; gm: number; gd: number }) {
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`
}

function digits(s: string) {
  return Number(String(s).replace(/\D/g, '')) || 0
}

function formatApiError(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const d = e.response?.data as { detail?: unknown }
    if (typeof d?.detail === 'string') return d.detail
  }
  return 'خطا در ارتباط با سرور'
}

function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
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

const total = FIGMA_EXTENDED_RENT_STEPS.length

type Props = {
  onFinish?: (state: ContractWizardState) => void
  onCreated?: () => void
}

export function FigmaExtendedRentWizard({ onFinish, onCreated }: Props) {
  const { showToast } = useToast()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [cropOpen, setCropOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [state, setState] = useState<ContractWizardState>(() => {
    const d = loadDraft() ?? defaultContractWizardState()
    return { ...d, contractType: 'rent' as const, figmaWizardStep: d.figmaWizardStep ?? 0 }
  })

  const step = state.figmaWizardStep
  const set = <K extends keyof ContractWizardState>(key: K, value: ContractWizardState[K]) => {
    setState((s) => ({ ...s, [key]: value }))
  }

  useEffect(() => {
    const t = window.setTimeout(() => saveDraft(state), 400)
    return () => clearTimeout(t)
  }, [state])

  const heading = FIGMA_EXTENDED_RENT_STEPS[Math.min(step, total - 1)]?.title ?? ''

  const canNext = useMemo(() => {
    switch (step) {
      case 0:
        return !!state.role
      case 1:
        return !!state.ownerName.trim() && /^09\d{9}$/.test(state.ownerMobile)
      case 2:
        if (state.ownerEntityType === 'natural') return true
        return state.legalRepresentatives.every((r) => r.full_name.trim() && /^\d{10}$/.test(r.national_code))
      case 3:
        return !!state.tenantName.trim() && /^09\d{9}$/.test(state.tenantMobile)
      case 4:
        return !!state.propertyType && !!state.propertyAddress.trim()
      case 5:
        return true
      case 6:
        return state.startJy > 0 && state.endJy > 0
      case 7:
        if (state.paymentBranch === 'simple') {
          return digits(state.rent) > 0
        }
        return state.installments.every((i) => i.due_date && i.amount > 0)
      case 8:
        return !!state.witness1Name.trim() && !!state.witness2Name.trim()
      case 9:
        return state.draftReviewAck
      case 10:
        return !!state.signingVariant
      case 11:
        return state.agreedTerms
      default:
        return false
    }
  }, [step, state])

  const validateStep = (): boolean => {
    const e: Record<string, string> = {}
    if (step === 1 && !/^09\d{9}$/.test(state.ownerMobile)) e.ownerMobile = 'موبایل معتبر نیست'
    if (step === 3 && !/^09\d{9}$/.test(state.tenantMobile)) e.tenantMobile = 'موبایل معتبر نیست'
    if (step === 7 && state.paymentBranch === 'simple' && digits(state.rent) <= 0) e.rent = 'اجاره را وارد کنید'
    setFieldErrors(e)
    return Object.keys(e).length === 0
  }

  const go = (d: -1 | 1) => {
    if (d === -1) setFieldErrors({})
    setState((s) => ({
      ...s,
      figmaWizardStep: Math.min(total - 1, Math.max(0, s.figmaWizardStep + d)),
    }))
  }

  const advance = () => {
    if (!validateStep()) return
    go(1)
  }

  const finish = async () => {
    if (!user) {
      showToast('برای ثبت قرارداد وارد شوید', 'error')
      return
    }
    if (!validateStep() || !state.agreedTerms) {
      showToast('شرایط را بپذیرید', 'error')
      return
    }
    setSubmitting(true)
    try {
      const start = toGregorian(state.startJy, state.startJm, state.startJd)
      const end = toGregorian(state.endJy, state.endJm, state.endJd)
      const rentTotal =
        state.paymentBranch === 'multi'
          ? state.installments.reduce((sum, i) => sum + (i.amount || 0), 0)
          : digits(state.rent)
      const deposit = digits(state.deposit)
      const pct = digits(state.commissionPercent)
      const commission_amount = Math.floor((rentTotal * pct) / 100)

      const meta = {
        figma_flow: 'extended_rent',
        ownerEntityType: state.ownerEntityType,
        legalRepresentatives: state.ownerEntityType === 'legal' ? state.legalRepresentatives : [],
        paymentBranch: state.paymentBranch,
        installments: state.paymentBranch === 'multi' ? state.installments : [],
        signingVariant: state.signingVariant,
        amenityNotes: state.amenityNotes,
        propertySpecsDetail: state.propertySpecsDetail,
        croppedImagesCount: state.croppedImages.length,
      }
      const terms_notes = [state.termsNotes, '---figma-meta---', JSON.stringify(meta)].filter(Boolean).join('\n')

      await api.post('/contracts', {
        contract_kind: 'rent',
        tenant_id: user.id,
        property_address: state.propertyAddress,
        property_area: state.propertyArea ? Number(state.propertyArea) : null,
        property_rooms: state.propertyRooms ? Number(state.propertyRooms) : null,
        deposit_amount: deposit,
        rent_amount: rentTotal,
        start_date: fmtGregorian(start),
        end_date: fmtGregorian(end),
        commission_amount,
        payment_method: state.paymentBranch === 'multi' ? 'installment' : state.paymentMethod || 'cash',
        installment_count:
          state.paymentBranch === 'multi' ? String(state.installments.length) : state.installmentCount || undefined,
        terms_notes,
      })

      clearDraft()
      setState(defaultContractWizardState())
      await queryClient.invalidateQueries({ queryKey: ['contracts'] })
      trackContractCreated()
      showToast('قرارداد با موفقیت ثبت شد', 'success')
      onFinish?.(state)
      onCreated?.()
    } catch (err) {
      showToast(formatApiError(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    clearDraft()
    setState({ ...defaultContractWizardState(), contractType: 'rent', figmaWizardStep: 0 })
    showToast('پیش‌نویس پاک شد', 'success')
  }

  const roleTile = (r: WizardRole, label: string, desc: string) => (
    <button
      type="button"
      aria-pressed={state.role === r}
      aria-label={label}
      onClick={() => set('role', r)}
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

  const onCropDone = (blob: Blob) => {
    const reader = new FileReader()
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : ''
      if (url) setState((s) => ({ ...s, croppedImages: [...s.croppedImages, url] }))
    }
    reader.readAsDataURL(blob)
    setCropOpen(false)
    setCropFile(null)
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-right text-sm dark:border-accent/40 dark:bg-accent/10">
        <strong>فلو Figma (قرارداد اجاره)</strong> — مراحل تفکیک‌شده شامل صاحبان امضا، پرداخت چندمرحله و واریانت امضا.
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-right">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            مرحله {step + 1} از {total} — {heading}
          </p>
          <button type="button" className="text-xs text-red-600 underline" onClick={reset}>
            پاک کردن پیش‌نویس
          </button>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
          <div
            className="h-full rounded-full bg-primary transition-all dark:bg-accent"
            style={{ width: `${((step + 1) / total) * 100}%` }}
          />
        </div>
      </div>

      <Card>
        {step === 0 && (
          <div className="space-y-4">
            <p className="text-right text-sm text-gray-600 dark:text-gray-300">نوع قرارداد: اجاره (ثابت در این فلو)</p>
            <ContractTypeSelector
              selectedType={state.contractType as ContractType}
              onSelect={(t) => {
                if (t !== 'rent') {
                  showToast('در این فلو فقط «اجاره» پشتیبانی می‌شود؛ نوع دیگر را از ویزارد استاندارد انتخاب کنید.', 'error')
                  return
                }
                set('contractType', t)
              }}
            />
            <div className="border-t border-gray-100 pt-4 dark:border-gray-800" />
            <p className="text-right font-medium text-gray-900 dark:text-gray-100">نقش شما</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {roleTile('owner', 'مالک', 'ثبت اطلاعات به‌عنوان مالک')}
              {roleTile('tenant', 'مستاجر', 'ثبت اطلاعات به‌عنوان مستاجر')}
              {roleTile('drafter', 'تدوین‌گر', 'تکمیل قرارداد برای طرفین')}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={cn(
                  'rounded-xl border px-3 py-2 text-sm',
                  state.ownerEntityType === 'natural' ? 'border-primary bg-primary/10' : 'border-gray-200'
                )}
                onClick={() => set('ownerEntityType', 'natural')}
              >
                مالک حقیقی
              </button>
              <button
                type="button"
                className={cn(
                  'rounded-xl border px-3 py-2 text-sm',
                  state.ownerEntityType === 'legal' ? 'border-primary bg-primary/10' : 'border-gray-200'
                )}
                onClick={() => set('ownerEntityType', 'legal')}
              >
                مالک حقوقی
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="نام و نام خانوادگی / عنوان" error={fieldErrors.ownerName}>
                <input
                  className={inputClass}
                  value={state.ownerName}
                  onChange={(e) => set('ownerName', e.target.value)}
                />
              </Field>
              <Field label="شماره موبایل" error={fieldErrors.ownerMobile}>
                <input
                  className={inputClass}
                  dir="ltr"
                  inputMode="numeric"
                  value={state.ownerMobile}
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
          </div>
        )}

        {step === 2 &&
          (state.ownerEntityType === 'legal' ? (
            <LegalRepresentativesStep
              representatives={state.legalRepresentatives}
              onChange={(reps) => set('legalRepresentatives', reps)}
            />
          ) : (
            <p className="text-right text-sm text-gray-600 dark:text-gray-300">
              مالک حقیقی است؛ ثبت جداگانهٔ صاحبان امضا لازم نیست. ادامه دهید.
            </p>
          ))}

        {step === 3 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="نام و نام خانوادگی مستاجر">
              <input className={inputClass} value={state.tenantName} onChange={(e) => set('tenantName', e.target.value)} />
            </Field>
            <Field label="شماره موبایل" error={fieldErrors.tenantMobile}>
              <input
                className={inputClass}
                dir="ltr"
                inputMode="numeric"
                value={state.tenantMobile}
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

        {step === 4 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="امکانات و توضیحات ملک">
              <textarea
                className={cn(inputClass, 'min-h-[80px]')}
                value={state.amenityNotes}
                onChange={(e) => set('amenityNotes', e.target.value)}
                placeholder="پارکینگ، انباری، آسانسور..."
              />
            </Field>
            <Field label="نوع ملک">
              <select className={inputClass} value={state.propertyType} onChange={(e) => set('propertyType', e.target.value)}>
                <option value="">انتخاب کنید</option>
                <option value="apartment">آپارتمان</option>
                <option value="villa">ویلا</option>
                <option value="office">دفتر کار</option>
                <option value="land">زمین</option>
              </select>
            </Field>
            <Field label="آدرس کامل">
              <textarea
                className={cn(inputClass, 'min-h-[96px]')}
                value={state.propertyAddress}
                onChange={(e) => set('propertyAddress', e.target.value)}
              />
            </Field>
            <Field label="متراژ">
              <input className={inputClass} value={state.propertyArea} onChange={(e) => set('propertyArea', e.target.value)} />
            </Field>
            <Field label="تعداد خواب">
              <input className={inputClass} value={state.propertyRooms} onChange={(e) => set('propertyRooms', e.target.value)} />
            </Field>
            <Field label="مشخصات تفصیلی (طبقه، پلاک، ...)">
              <textarea
                className={cn(inputClass, 'min-h-[72px]')}
                value={state.propertySpecsDetail}
                onChange={(e) => set('propertySpecsDetail', e.target.value)}
              />
            </Field>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-right">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) {
                  setCropFile(f)
                  setCropOpen(true)
                }
                e.target.value = ''
              }}
            />
            <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
              انتخاب تصویر برای برش (IP-26)
            </Button>
            {state.croppedImages.length > 0 ? (
              <ul className="mt-2 space-y-2 text-sm text-gray-600">
                {state.croppedImages.map((src, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <img src={src} alt="" className="h-12 w-12 rounded object-cover" />
                    <span>تصویر برش‌خورده {i + 1}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-gray-500">هنوز تصویری برش داده نشده است.</p>
            )}
          </div>
        )}

        {step === 6 && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2 text-right">
              <p className="font-medium">تاریخ شروع (شمسی)</p>
              <div className="grid grid-cols-3 gap-2">
                <Field label="سال">
                  <input className={inputClass} type="number" value={state.startJy} onChange={(e) => set('startJy', Number(e.target.value))} />
                </Field>
                <Field label="ماه">
                  <input className={inputClass} type="number" min={1} max={12} value={state.startJm} onChange={(e) => set('startJm', Number(e.target.value))} />
                </Field>
                <Field label="روز">
                  <input className={inputClass} type="number" min={1} max={31} value={state.startJd} onChange={(e) => set('startJd', Number(e.target.value))} />
                </Field>
              </div>
            </div>
            <div className="space-y-2 text-right">
              <p className="font-medium">تاریخ پایان (شمسی)</p>
              <div className="grid grid-cols-3 gap-2">
                <Field label="سال">
                  <input className={inputClass} type="number" value={state.endJy} onChange={(e) => set('endJy', Number(e.target.value))} />
                </Field>
                <Field label="ماه">
                  <input className={inputClass} type="number" min={1} max={12} value={state.endJm} onChange={(e) => set('endJm', Number(e.target.value))} />
                </Field>
                <Field label="روز">
                  <input className={inputClass} type="number" min={1} max={31} value={state.endJd} onChange={(e) => set('endJd', Number(e.target.value))} />
                </Field>
              </div>
            </div>
          </div>
        )}

        {step === 7 && (
          <PaymentBranchStep
            branchType={state.paymentBranch}
            onBranchChange={(b) => set('paymentBranch', b)}
            installments={state.installments}
            onInstallmentsChange={(rows) => set('installments', rows)}
          >
            {state.paymentBranch === 'simple' ? (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Field label="مبلغ رهن (ریال)">
                  <input className={inputClass} inputMode="numeric" value={state.deposit} onChange={(e) => set('deposit', e.target.value)} />
                </Field>
                <Field label="اجاره ماهانه (ریال)" error={fieldErrors.rent}>
                  <input className={inputClass} inputMode="numeric" value={state.rent} onChange={(e) => set('rent', e.target.value)} />
                </Field>
              </div>
            ) : null}
          </PaymentBranchStep>
        )}

        {step === 8 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="شاهد اول — نام">
              <input className={inputClass} value={state.witness1Name} onChange={(e) => set('witness1Name', e.target.value)} />
            </Field>
            <Field label="شاهد اول — موبایل">
              <input className={inputClass} value={state.witness1Mobile} onChange={(e) => set('witness1Mobile', e.target.value.replace(/\D/g, '').slice(0, 11))} />
            </Field>
            <Field label="شاهد دوم — نام">
              <input className={inputClass} value={state.witness2Name} onChange={(e) => set('witness2Name', e.target.value)} />
            </Field>
            <Field label="شاهد دوم — موبایل">
              <input className={inputClass} value={state.witness2Mobile} onChange={(e) => set('witness2Mobile', e.target.value.replace(/\D/g, '').slice(0, 11))} />
            </Field>
          </div>
        )}

        {step === 9 && (
          <div className="space-y-4 text-right">
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm dark:border-gray-800 dark:bg-gray-900/60">
              <p className="font-medium text-gray-900 dark:text-gray-100">خلاصهٔ پیش‌نویس</p>
              <p className="mt-2 text-gray-600 dark:text-gray-300">آدرس: {state.propertyAddress || '—'}</p>
              <p className="text-gray-600 dark:text-gray-300">مستاجر: {state.tenantName || '—'}</p>
              <p className="text-gray-600 dark:text-gray-300">روش امضا در مرحله بعد انتخاب می‌شود.</p>
            </div>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={state.draftReviewAck}
                onChange={(e) => set('draftReviewAck', e.target.checked)}
                className="mt-1"
              />
              <span className="text-sm text-gray-700 dark:text-gray-200">پیش‌نویس را مطالعه کردم (IP-28)</span>
            </label>
          </div>
        )}

        {step === 10 && <SigningVariantStep value={state.signingVariant} onChange={(v) => set('signingVariant', v)} />}

        {step === 11 && (
          <div className="space-y-4 text-right">
            <Field label="درصد کمیسیون پیشنهادی">
              <input className={inputClass} value={state.commissionPercent} onChange={(e) => set('commissionPercent', e.target.value)} />
            </Field>
            <Field label="قید و شرایط اضافی">
              <textarea className={cn(inputClass, 'min-h-[80px]')} value={state.termsNotes} onChange={(e) => set('termsNotes', e.target.value)} />
            </Field>
            <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
              <input type="checkbox" className="mt-1" checked={state.agreedTerms} onChange={(e) => set('agreedTerms', e.target.checked)} />
              <span className="text-sm text-gray-700 dark:text-gray-200">شرایط امضای الکترونیک را می‌پذیرم.</span>
            </label>
          </div>
        )}
      </Card>

      <ImageCropModal open={cropOpen} imageFile={cropFile} onClose={() => { setCropOpen(false); setCropFile(null) }} onCropComplete={onCropDone} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" disabled={step === 0} onClick={() => go(-1)}>
          قبلی
        </Button>
        {step < total - 1 ? (
          <Button type="button" disabled={!canNext} onClick={advance}>
            بعدی
          </Button>
        ) : (
          <Button type="button" disabled={!canNext || submitting} loading={submitting} onClick={() => void finish()}>
            ثبت قرارداد
          </Button>
        )}
      </div>
    </div>
  )
}
