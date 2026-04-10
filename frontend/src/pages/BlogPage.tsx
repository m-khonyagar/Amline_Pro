// filename: src/pages/BlogPage.tsx
import { useMemo, useState } from 'react'
import { Card, CardTitle } from '@/components/ui/Card'
import { cn } from '@/lib/utils'

const posts = [
  { id: '1', title: 'راهنمای قرارداد اجاره امن', cat: 'legal' },
  { id: '2', title: 'چک‌لیست تحویل ملک', cat: 'guide' },
  { id: '3', title: 'اخبار بازار مسکن', cat: 'news' },
  { id: '4', title: 'تغییرات قوانین ۱۴۰۳', cat: 'legal' },
]

const cats = [
  { id: 'all', label: 'همه' },
  { id: 'legal', label: 'حقوقی' },
  { id: 'guide', label: 'راهنما' },
  { id: 'news', label: 'اخبار' },
]

export function BlogPage() {
  const [cat, setCat] = useState<string>('all')
  const [q, setQ] = useState('')

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      const okCat = cat === 'all' || p.cat === cat
      const okQ = !q.trim() || p.title.includes(q)
      return okCat && okQ
    })
  }, [cat, q])

  return (
    <div className="space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">وبلاگ املاین</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">فیلتر دسته و جستجو</p>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2 justify-end">
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={cn(
                'rounded-full px-3 py-1.5 text-sm',
                cat === c.id
                  ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                  : 'bg-gray-100 dark:bg-gray-900'
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="w-full md:max-w-xs">
          <input
            id="blogSearch"
            placeholder="جستجو در عنوان‌ها..."
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((p) => (
          <Card key={p.id}>
            <CardTitle className="text-right text-base">{p.title}</CardTitle>
            <p className="mt-2 text-xs text-gray-500">دسته: {p.cat}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
