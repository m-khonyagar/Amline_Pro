import axios from 'axios'
import api from './api'
import { API_ROOT } from '../config'

export type OTPSendResult = { message: string; expires_in: number }
export type TokenResponse = { access_token: string; refresh_token: string; token_type?: string }

export type UserMe = {
  id: string
  mobile: string
  national_code: string | null
  full_name: string | null
  role: string
  trust_score: number
  is_active: boolean
  created_at: string
}

export async function sendOTP(mobile: string): Promise<OTPSendResult> {
  const { data } = await axios.post<OTPSendResult>(`${API_ROOT}/auth/send-otp`, { mobile })
  return data
}

export async function verifyOTP(mobile: string, code: string): Promise<TokenResponse> {
  const { data } = await axios.post<TokenResponse>(`${API_ROOT}/auth/verify-otp`, { mobile, code })
  return data
}

export async function fetchMe(): Promise<UserMe> {
  const { data } = await api.get<UserMe>('/auth/me')
  return data
}
