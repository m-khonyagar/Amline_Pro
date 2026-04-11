// filename: src/components/contract/steps/TenantRightsStep.tsx
import type { ContractWizardState } from '@/lib/contractWizardState'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm text-gray-900 shadow-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

type SetFn = <K extends keyof ContractWizardState>(key: K, value: ContractWizardState[K]) => void

export function TenantRightsStep({
  state,
  set,
}: {
  state: ContractWizardState
  set: SetFn
}) {
  const v = state

  return (
    <div className="space-y-6" dir="rtl">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">ماده ۶ — حقوق و تعهدات مستاجر</h3>

      <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <h4 className="mb-3 font-medium">بند ۱: تأخیر در پرداخت مبلغ رهن</h4>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>وجه التزام تأخیر (تومان در روز)</span>
            <input
              type="number"
              min={0}
              className={inputClass}
              value={v.late_rent_penalty_per_day}
              onChange={(e) => set('late_rent_penalty_per_day', Number(e.target.value) || 0)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>مهلت پرداخت (ساعت)</span>
            <input
              type="number"
              min={0}
              className={inputClass}
              value={v.late_rent_grace_hours}
              onChange={(e) => set('late_rent_grace_hours', Number(e.target.value) || 0)}
            />
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <h4 className="mb-3 font-medium">بند ۲: عدم پرداخت اجاره‌بها</h4>
        <label className="block max-w-md space-y-1 text-sm">
          <span>تعداد اقساط عقب‌افتاده برای فسخ</span>
          <input
            type="number"
            min={1}
            className={inputClass}
            value={v.missed_installments_for_termination}
            onChange={(e) => set('missed_installments_for_termination', Number(e.target.value) || 1)}
          />
        </label>
      </div>

      <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <h4 className="mb-3 font-medium">بند ۳: نحوه استفاده</h4>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>کاربری مجاز ملک</span>
            <input
              type="text"
              className={inputClass}
              value={v.allowed_usage_type}
              onChange={(e) => set('allowed_usage_type', e.target.value)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>تعداد مجاز ساکنین</span>
            <input
              type="number"
              min={1}
              className={inputClass}
              value={v.max_occupants_count}
              onChange={(e) => set('max_occupants_count', Number(e.target.value) || 1)}
            />
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 rounded border-gray-300"
            checked={v.sublet_allowed}
            onChange={(e) => set('sublet_allowed', e.target.checked)}
          />
          <span>اجازه اجاره به غیر</span>
        </label>
      </div>

      <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <h4 className="mb-3 font-medium">بند ۵: تحویل کلید</h4>
        <div className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span>شرایط تحویل کلید</span>
            <textarea
              rows={2}
              className={inputClass}
              value={v.key_handover_condition}
              onChange={(e) => set('key_handover_condition', e.target.value)}
              placeholder="شرایط تحویل کلید"
            />
          </label>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1 text-sm">
              <span>مهلت رفع تعارضات (ساعت)</span>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={v.defect_resolution_hours}
                onChange={(e) => set('defect_resolution_hours', Number(e.target.value) || 0)}
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span>حق فسخ مستاجر (هفته)</span>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={v.tenant_termination_right_weeks}
                onChange={(e) => set('tenant_termination_right_weeks', Number(e.target.value) || 0)}
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-5 w-5 rounded border-gray-300"
              checked={v.recommend_video_recording}
              onChange={(e) => set('recommend_video_recording', e.target.checked)}
            />
            <span>توصیه به فیلم‌برداری در لحظه تحویل</span>
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <h4 className="mb-3 font-medium">بند ۸: زمان تحویل</h4>
        <label className="block max-w-md space-y-1 text-sm">
          <span>جریمه تخلیه دیرتر (تومان در روز)</span>
          <input
            type="number"
            min={0}
            className={inputClass}
            value={v.late_eviction_penalty_per_day}
            onChange={(e) => set('late_eviction_penalty_per_day', Number(e.target.value) || 0)}
          />
        </label>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 rounded border-gray-300"
            checked={v.eviction_penalty_offset_allowed}
            onChange={(e) => set('eviction_penalty_offset_allowed', e.target.checked)}
          />
          <span>امکان تهاتر جریمه با مبلغ رهن</span>
        </label>
      </div>

      <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <h4 className="mb-3 font-medium">بند ۹: بازدید مستاجران جدید</h4>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>زمان اطلاع‌رسانی (هفته)</span>
            <input
              type="number"
              min={0}
              className={inputClass}
              value={v.new_tenant_notice_weeks}
              onChange={(e) => set('new_tenant_notice_weeks', Number(e.target.value) || 0)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>تعداد روزهای مجاز بازدید در هفته</span>
            <input
              type="number"
              min={0}
              className={inputClass}
              value={v.visit_allowed_days_per_week}
              onChange={(e) => set('visit_allowed_days_per_week', Number(e.target.value) || 0)}
            />
          </label>
        </div>
      </div>
    </div>
  )
}
