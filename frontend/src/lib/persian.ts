// filename: src/lib/persian.ts
const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => persianDigits[Number(d)] ?? d)
}

export function toEnglishDigits(input: string): string {
  const map: Record<string, string> = Object.fromEntries(
    persianDigits.map((p, i) => [p, String(i)])
  )
  return input.replace(/[۰-۹]/g, (ch) => map[ch] ?? ch)
}
