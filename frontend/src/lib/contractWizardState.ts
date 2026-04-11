// filename: src/lib/contractWizardState.ts
import { STORAGE_CONTRACT_DRAFT_KEY } from './constants'

export type WizardRole = 'owner' | 'tenant' | 'drafter' | ''

/** نوع قرارداد در ویزارد (قراردادهای تخصصی) */
export type ContractKind =
  | ''
  | 'rent'
  | 'sale'
  | 'exchange'
  | 'construction'
  | 'pre_sale'
  | 'lease_to_own'

export type LegalRepresentative = {
  full_name: string
  national_code: string
  position: string
}

export type PaymentInstallment = {
  due_date: string
  amount: number
  check_number?: string
  check_image_data_url?: string
}

export type SigningVariantId = 'v31' | 'v32' | 'v33' | 'v45'

export type ContractWizardState = {
  step: number
  contractType: ContractKind
  /** ویزارد Figma توسعه‌یافته (قرارداد اجاره) */
  figmaWizardStep: number
  ownerEntityType: 'natural' | 'legal'
  legalRepresentatives: LegalRepresentative[]
  paymentBranch: 'simple' | 'multi'
  installments: PaymentInstallment[]
  signingVariant: SigningVariantId
  croppedImages: string[]
  amenityNotes: string
  propertySpecsDetail: string
  draftReviewAck: boolean
  role: WizardRole
  ownerName: string
  ownerMobile: string
  ownerNationalId: string
  tenantName: string
  tenantMobile: string
  tenantNationalId: string
  propertyType: string
  propertyAddress: string
  propertyArea: string
  propertyRooms: string
  propertyPostalCode: string
  deedType: string
  startJy: number
  startJm: number
  startJd: number
  endJy: number
  endJm: number
  endJd: number
  deposit: string
  rent: string
  /** فروش / پیش‌فروش */
  saleTotalPrice: string
  saleDeposit: string
  paymentMethod: '' | 'cash' | 'installment' | 'bank'
  installmentCount: string
  termsNotes: string
  /** معاوضه */
  secondPropertyAddress: string
  secondPropertyArea: string
  exchangeDifference: string
  /** ساخت */
  contractorName: string
  contractorMobile: string
  landDescription: string
  /** پیش‌فروش */
  projectName: string
  unitNumber: string
  witness1Name: string
  witness1Mobile: string
  witness2Name: string
  witness2Mobile: string
  commissionPercent: string
  agreedTerms: boolean

  /** ماده ۶ — حقوق و تعهدات مستاجر (فقط اجاره / اجاره به شرط تملیک در ویزارد) */
  late_rent_penalty_per_day: number
  late_rent_grace_hours: number
  missed_installments_for_termination: number
  allowed_usage_type: string
  max_occupants_count: number
  sublet_allowed: boolean
  key_handover_condition: string
  defect_resolution_hours: number
  tenant_termination_right_weeks: number
  recommend_video_recording: boolean
  late_eviction_penalty_per_day: number
  eviction_penalty_offset_allowed: boolean
  new_tenant_notice_weeks: number
  visit_allowed_days_per_week: number

  /** ماده ۷ — مالک */
  owner_inspection_notice_hours: number
  owner_urgent_repair_deadline_hours: number
  owner_structural_maintenance_by_owner: boolean
  owner_utilities_payment_note: string

  /** ماده ۸ — طرفین */
  mutual_notice_days: number
  mutual_dispute_resolution: 'arbitration' | 'mediation' | 'court'
  mutual_force_majeure_ack: boolean

  /** ماده ۹ — املاین */
  platform_rules_ack: boolean
  platform_data_usage_ack: boolean
  platform_support_note: string

  /** مرحلهٔ مرور نهایی (بعد از مواد ۶–۹) */
  finalReviewAck: boolean
}

export const defaultContractWizardState = (): ContractWizardState => ({
  step: 0,
  contractType: '',
  figmaWizardStep: 0,
  ownerEntityType: 'natural',
  legalRepresentatives: [{ full_name: '', national_code: '', position: 'مدیرعامل' }],
  paymentBranch: 'simple',
  installments: [{ due_date: '', amount: 0, check_number: '' }],
  signingVariant: 'v31',
  croppedImages: [],
  amenityNotes: '',
  propertySpecsDetail: '',
  draftReviewAck: false,
  role: '',
  ownerName: '',
  ownerMobile: '',
  ownerNationalId: '',
  tenantName: '',
  tenantMobile: '',
  tenantNationalId: '',
  propertyType: '',
  propertyAddress: '',
  propertyArea: '',
  propertyRooms: '',
  propertyPostalCode: '',
  deedType: '',
  startJy: 1403,
  startJm: 1,
  startJd: 1,
  endJy: 1404,
  endJm: 1,
  endJd: 1,
  deposit: '',
  rent: '',
  saleTotalPrice: '',
  saleDeposit: '',
  paymentMethod: '',
  installmentCount: '',
  termsNotes: '',
  secondPropertyAddress: '',
  secondPropertyArea: '',
  exchangeDifference: '',
  contractorName: '',
  contractorMobile: '',
  landDescription: '',
  projectName: '',
  unitNumber: '',
  witness1Name: '',
  witness1Mobile: '',
  witness2Name: '',
  witness2Mobile: '',
  commissionPercent: '5',
  agreedTerms: false,

  late_rent_penalty_per_day: 1_000_000,
  late_rent_grace_hours: 48,
  missed_installments_for_termination: 2,
  allowed_usage_type: 'مسکونی',
  max_occupants_count: 3,
  sublet_allowed: false,
  key_handover_condition: '',
  defect_resolution_hours: 24,
  tenant_termination_right_weeks: 2,
  recommend_video_recording: true,
  late_eviction_penalty_per_day: 100_000,
  eviction_penalty_offset_allowed: true,
  new_tenant_notice_weeks: 3,
  visit_allowed_days_per_week: 2,

  owner_inspection_notice_hours: 24,
  owner_urgent_repair_deadline_hours: 48,
  owner_structural_maintenance_by_owner: true,
  owner_utilities_payment_note: '',

  mutual_notice_days: 3,
  mutual_dispute_resolution: 'mediation',
  mutual_force_majeure_ack: true,

  platform_rules_ack: false,
  platform_data_usage_ack: false,
  platform_support_note: '',

  finalReviewAck: false,
})

export function loadDraft(): ContractWizardState | null {
  try {
    const raw = localStorage.getItem(STORAGE_CONTRACT_DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ContractWizardState
    return { ...defaultContractWizardState(), ...parsed }
  } catch {
    return null
  }
}

export function saveDraft(state: ContractWizardState) {
  localStorage.setItem(STORAGE_CONTRACT_DRAFT_KEY, JSON.stringify(state))
}

export function clearDraft() {
  localStorage.removeItem(STORAGE_CONTRACT_DRAFT_KEY)
}

/** خلاصهٔ مواد ۶–۹ برای ارسال در قید و شرایط / یادداشت قرارداد */
export function formatRentArticlesForTermsNotes(s: ContractWizardState): string {
  const lines = [
    '--- مواد ۶ تا ۹ (ویزارد) ---',
    `[م۶] وجه التزام تأخیر رهن: ${s.late_rent_penalty_per_day} تومان/روز؛ مهلت: ${s.late_rent_grace_hours} ساعت`,
    `[م۶] عدم پرداخت اجاره: فسخ پس از ${s.missed_installments_for_termination} قسط معوق`,
    `[م۶] کاربری: ${s.allowed_usage_type}؛ حداکثر ساکن: ${s.max_occupants_count}؛ اجاره به غیر: ${s.sublet_allowed ? 'بله' : 'خیر'}`,
    `[م۶] تحویل کلید: ${s.key_handover_condition || '—'}؛ رفع ایراد: ${s.defect_resolution_hours} ساعت؛ حق فسخ مستاجر: ${s.tenant_termination_right_weeks} هفته؛ فیلم: ${s.recommend_video_recording ? 'توصیه' : 'خیر'}`,
    `[م۶] تخلیه دیرتر: ${s.late_eviction_penalty_per_day} تومان/روز؛ تهاتر با رهن: ${s.eviction_penalty_offset_allowed ? 'بله' : 'خیر'}`,
    `[م۶] بازدید مستاجر جدید: اطلاع ${s.new_tenant_notice_weeks} هفته؛ ${s.visit_allowed_days_per_week} روز/هفته`,
    `[م۷] اطلاع بازدید مالک: ${s.owner_inspection_notice_hours} ساعت؛ تعمیر فوری: ${s.owner_urgent_repair_deadline_hours} ساعت؛ تعمیرات اساسی مالک: ${s.owner_structural_maintenance_by_owner ? 'بله' : 'خیر'}؛ یادداشت انشعابات: ${s.owner_utilities_payment_note || '—'}`,
    `[م۸] ابلاغ کتبی: ${s.mutual_notice_days} روز؛ حل اختلاف: ${s.mutual_dispute_resolution}؛ فورس‌ماژور: ${s.mutual_force_majeure_ack ? 'پذیرفته' : '—'}`,
    `[م۹] قوانین سامانه: ${s.platform_rules_ack ? 'پذیرفته' : '—'}؛ داده‌ها: ${s.platform_data_usage_ack ? 'پذیرفته' : '—'}؛ تماس: ${s.platform_support_note || '—'}`,
  ]
  return lines.join('\n')
}
