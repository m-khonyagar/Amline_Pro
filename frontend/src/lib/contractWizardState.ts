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
