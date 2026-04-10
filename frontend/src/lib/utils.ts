// filename: src/lib/utils.ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { toJalaali } from 'jalaali-js'
import { toPersianDigits } from './persian'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(price: number): string {
  const formatted = new Intl.NumberFormat('fa-IR').format(price)
  return `${formatted} ریال`
}

export function formatDateJalali(date: Date): string {
  const j = toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate())
  const y = toPersianDigits(j.jy)
  const m = toPersianDigits(String(j.jm).padStart(2, '0'))
  const d = toPersianDigits(String(j.jd).padStart(2, '0'))
  return `${y}/${m}/${d}`
}
