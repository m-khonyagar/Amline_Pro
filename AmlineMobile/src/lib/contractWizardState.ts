import AsyncStorage from '@react-native-async-storage/async-storage'

export const STORAGE_CONTRACT_DRAFT_KEY = 'amline_contract_wizard_draft'

export type WizardRole = 'owner' | 'tenant' | 'drafter' | ''

export type ContractWizardState = {
  step: number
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
  witness1Name: string
  witness1Mobile: string
  witness2Name: string
  witness2Mobile: string
  commissionPercent: string
  agreedTerms: boolean
}

export const defaultContractWizardState = (): ContractWizardState => ({
  step: 0,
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
  witness1Name: '',
  witness1Mobile: '',
  witness2Name: '',
  witness2Mobile: '',
  commissionPercent: '5',
  agreedTerms: false,
})

export async function loadDraft(): Promise<ContractWizardState | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_CONTRACT_DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ContractWizardState
    return { ...defaultContractWizardState(), ...parsed }
  } catch {
    return null
  }
}

export async function saveDraft(state: ContractWizardState) {
  await AsyncStorage.setItem(STORAGE_CONTRACT_DRAFT_KEY, JSON.stringify(state))
}

export async function clearDraft() {
  await AsyncStorage.removeItem(STORAGE_CONTRACT_DRAFT_KEY)
}
