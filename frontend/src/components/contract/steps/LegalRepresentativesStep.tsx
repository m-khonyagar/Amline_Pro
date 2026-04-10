import { Button } from '@/components/ui/Button'
import type { LegalRepresentative } from '@/lib/contractWizardState'
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

type Props = {
  representatives: LegalRepresentative[]
  onChange: (reps: LegalRepresentative[]) => void
}

export function LegalRepresentativesStep({ representatives, onChange }: Props) {
  const add = () => {
    onChange([...representatives, { full_name: '', national_code: '', position: 'عضو هیئت مدیره' }])
  }

  const remove = (index: number) => {
    if (representatives.length <= 1) return
    onChange(representatives.filter((_, i) => i !== index))
  }

  const update = (index: number, field: keyof LegalRepresentative, val: string) => {
    const next = [...representatives]
    next[index] = { ...next[index], [field]: val }
    onChange(next)
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-50">صاحبان امضای شرکت</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">برای مالک حقوقی — مطابق فریم‌های IP-20 و IP-21</p>
      </div>

      {representatives.map((rep, idx) => (
        <div key={idx} className="space-y-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-800 dark:text-gray-200">صاحب امضا {idx + 1}</span>
            {representatives.length > 1 ? (
              <button
                type="button"
                onClick={() => remove(idx)}
                className="text-red-600 hover:text-red-700 dark:text-red-400"
                aria-label="حذف"
              >
                <TrashIcon className="h-5 w-5" />
              </button>
            ) : null}
          </div>
          <input
            type="text"
            placeholder="نام کامل"
            value={rep.full_name}
            onChange={(e) => update(idx, 'full_name', e.target.value)}
            className={inputClass}
          />
          <input
            type="text"
            placeholder="کد ملی"
            inputMode="numeric"
            value={rep.national_code}
            onChange={(e) => update(idx, 'national_code', e.target.value.replace(/\D/g, '').slice(0, 10))}
            className={inputClass}
            dir="ltr"
          />
          <select
            value={rep.position}
            onChange={(e) => update(idx, 'position', e.target.value)}
            className={inputClass}
          >
            <option value="مدیرعامل">مدیرعامل</option>
            <option value="عضو هیئت مدیره">عضو هیئت مدیره</option>
            <option value="رئیس هیئت مدیره">رئیس هیئت مدیره</option>
          </select>
        </div>
      ))}

      <Button type="button" variant="outline" fullWidth onClick={add}>
        <PlusIcon className="ml-1 inline h-5 w-5" aria-hidden />
        اضافه کردن صاحب امضای دیگر
      </Button>
    </div>
  )
}
