// filename: src/pages/consultant/AcademyPage.tsx
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

interface AcademyContent {
  id: string
  title: string
  description: string
  duration_minutes: number
  difficulty: string
  content_type: string
  category: string
  thumbnail_url?: string
}

function normalizeContents(payload: unknown): AcademyContent[] {
  if (!payload || typeof payload !== 'object') return []
  const o = payload as { contents?: AcademyContent[]; items?: AcademyContent[] }
  return o.contents ?? o.items ?? []
}

export function AcademyPage() {
  const [activeTab, setActiveTab] = useState<'video' | 'article'>('video')
  const [selectedCategory, setSelectedCategory] = useState('all')

  const contentType = activeTab === 'video' ? 'video' : 'article'

  const { data: contents = [], isLoading } = useQuery({
    queryKey: ['academy-contents', contentType, selectedCategory],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/consultant/academy/contents', {
        params: {
          type: contentType,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
        },
      })
      return normalizeContents(data)
    },
  })

  const categories = [
    { id: 'all', name: 'همه' },
    { id: 'legal', name: 'آموزش حقوقی' },
    { id: 'marketing', name: 'بازاریابی' },
    { id: 'negotiation', name: 'مذاکره' },
    { id: 'technical', name: 'فنی ملک' },
  ]

  const getLevelBadge = (level: string) => {
    const styles: Record<string, string> = {
      beginner: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
      intermediate: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200',
      advanced: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
    }
    const texts: Record<string, string> = {
      beginner: 'مبتدی',
      intermediate: 'متوسط',
      advanced: 'پیشرفته',
    }
    return { className: styles[level] ?? styles.beginner, text: texts[level] ?? level }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-50">آکادمی مشاوران املاین</h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          مهارت‌های تخصصی و انطباق قانونی — به‌روزرسانی مداوم
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={cn(
              'rounded-full px-4 py-2 text-sm font-medium transition',
              selectedCategory === cat.id
                ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
            )}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="flex gap-4 border-b border-gray-200 dark:border-gray-800">
        <button
          type="button"
          onClick={() => setActiveTab('video')}
          className={cn(
            'pb-2 text-sm font-medium transition',
            activeTab === 'video'
              ? 'border-b-2 border-primary text-primary dark:border-accent dark:text-accent'
              : 'text-gray-500'
          )}
        >
          دوره‌های آموزشی
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('article')}
          className={cn(
            'pb-2 text-sm font-medium transition',
            activeTab === 'article'
              ? 'border-b-2 border-primary text-primary dark:border-accent dark:text-accent'
              : 'text-gray-500'
          )}
        >
          مقالات تخصصی
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {isLoading && <p className="col-span-full text-center text-gray-500">در حال بارگذاری…</p>}
        {!isLoading &&
          contents.map((item) => {
            const level = getLevelBadge(item.difficulty)
            return (
              <article
                key={item.id}
                className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950"
              >
                <div className="relative h-40 w-full bg-gray-200 dark:bg-gray-800">
                  {item.thumbnail_url ? (
                    <img
                      src={item.thumbnail_url}
                      alt=""
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : null}
                </div>
                <div className="p-4">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-gray-900 dark:text-gray-100">{item.title}</h3>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${level.className}`}>
                      {level.text}
                    </span>
                  </div>
                  <p className="mb-3 line-clamp-3 text-sm text-gray-500 dark:text-gray-400">{item.description}</p>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-gray-400">
                    <span>🕐 {item.duration_minutes} دقیقه</span>
                    <span>{item.content_type === 'video' ? '▶ ویدئو' : '📄 مقاله'}</span>
                  </div>
                </div>
              </article>
            )
          })}
        {!isLoading && contents.length === 0 && (
          <p className="col-span-full text-center text-gray-500">محتوایی یافت نشد</p>
        )}
      </div>
    </div>
  )
}
