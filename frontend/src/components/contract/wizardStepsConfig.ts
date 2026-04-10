/** مرجع مراحل فلو Figma (قرارداد اجاره — ویزارد توسعه‌یافته) */
export const FIGMA_EXTENDED_RENT_STEPS = [
  { id: 'role', title: 'نقش شما' },
  { id: 'owner', title: 'اطلاعات مالک (حقیقی/حقوقی)' },
  { id: 'legal_representatives', title: 'صاحبان امضا (حقوقی)' },
  { id: 'tenant', title: 'اطلاعات مستاجر' },
  { id: 'amenities_property', title: 'امکانات و مشخصات ملک' },
  { id: 'amenities_images', title: 'تصاویر امکانات' },
  { id: 'dates', title: 'مدت و تاریخ‌ها' },
  { id: 'payment_branch', title: 'نحوه پرداخت' },
  { id: 'witnesses', title: 'شاهدان' },
  { id: 'draft_review', title: 'پیش‌نویس و مرور' },
  { id: 'signing_variant', title: 'روش امضا' },
  { id: 'finalize', title: 'شرایط و ثبت' },
] as const

export type FigmaExtendedStepId = (typeof FIGMA_EXTENDED_RENT_STEPS)[number]['id']
