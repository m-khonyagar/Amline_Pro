// filename: src/lib/propertyTypes.ts

export type PropertyItem = {
  id: string
  address: string
  property_type: string
  status: string
  area?: number | null
  rooms?: number | null
  rent_price?: number | null
  deposit_price?: number | null
  sale_price?: number | null
  main_image?: string | null
  city?: string | null
  district?: string | null
  parking?: boolean
  elevator?: boolean
  storage?: boolean
  images?: string[]
  features?: string[]
  description?: string | null
  created_at?: string
}

export function normalizeProperties(payload: unknown): PropertyItem[] {
  if (Array.isArray(payload)) return payload as PropertyItem[]
  if (!payload || typeof payload !== 'object') return []
  const o = payload as { properties?: PropertyItem[]; items?: PropertyItem[]; listings?: PropertyItem[] }
  return o.properties ?? o.items ?? o.listings ?? []
}

export function propertyTypeFa(t: string) {
  const m: Record<string, string> = {
    apartment: 'آپارتمان',
    villa: 'ویلا',
    office: 'دفتر',
    shop: 'مغازه',
    land: 'زمین',
    warehouse: 'انبار',
    commercial: 'تجاری',
  }
  return m[t] ?? t
}

export function propertyDealTag(p: PropertyItem): string {
  if (p.property_type === 'land') return 'زمین'
  if (p.sale_price) return 'خرید'
  if (p.rent_price) return 'اجاره'
  return 'آگهی'
}

export function propertyDisplayPrice(p: PropertyItem): number {
  return p.sale_price ?? p.rent_price ?? p.deposit_price ?? 0
}

export function propertyTitle(p: PropertyItem): string {
  const parts = [propertyTypeFa(p.property_type)]
  if (p.area) parts.push(`${p.area} متری`)
  if (p.district) parts.push(p.district)
  else if (p.city) parts.push(p.city)
  else parts.push(p.address.slice(0, 40))
  return parts.join(' ')
}
