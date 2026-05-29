// filename: src/pages/BlogPage.tsx
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card, CardTitle } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type BlogCategory = { id: string; name: string; slug: string }
type BlogPost = {
  id: string
  title: string
  slug: string
  summary?: string | null
  featured_image?: string | null
  read_time_minutes?: number
  tags?: string[]
  published_at?: string | null
}

type PostDetail = BlogPost & { content?: string }

export function BlogPage() {
  const [cat, setCat] = useState<string>('all')
  const [q, setQ] = useState('')
  const [searchDebounced, setSearchDebounced] = useState('')
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)

  const { data: categories = [] } = useQuery({
    queryKey: ['blog-categories'],
    queryFn: async () => {
      const { data } = await api.get<{ categories: BlogCategory[] }>('/blog/categories')
      return data.categories
    },
  })

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ['blog-posts', cat, searchDebounced],
    queryFn: async () => {
      const { data } = await api.get<{ posts: BlogPost[] }>('/blog/posts', {
        params: {
          category: cat !== 'all' ? cat : undefined,
          search: searchDebounced || undefined,
          limit: 20,
        },
      })
      return data.posts
    },
  })

  const { data: postDetail, isLoading: loadingDetail } = useQuery({
    queryKey: ['blog-post', selectedSlug],
    queryFn: async () => {
      const { data } = await api.get<PostDetail>(`/blog/posts/${selectedSlug}`)
      return data
    },
    enabled: !!selectedSlug,
  })

  const cats = useMemo(
    () => [{ id: 'all', label: 'همه', slug: 'all' }, ...categories.map((c) => ({ id: c.slug, label: c.name, slug: c.slug }))],
    [categories]
  )

  const filtered = useMemo(() => {
    if (!q.trim()) return posts
    return posts.filter((p) => p.title.includes(q) || (p.summary ?? '').includes(q))
  }, [posts, q])

  return (
    <div className="space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">وبلاگ املاین</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">مقالات حقوقی، راهنما و اخبار بازار مسکن</p>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2 justify-end">
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.slug)}
              className={cn(
                'rounded-full px-3 py-1.5 text-sm',
                cat === c.slug
                  ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                  : 'bg-gray-100 dark:bg-gray-900'
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex w-full gap-2 md:max-w-sm">
          <input
            id="blogSearch"
            placeholder="جستجو..."
            className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setSearchDebounced(q.trim())}
          />
          <button
            type="button"
            className="rounded-xl bg-primary px-4 py-2 text-sm text-white dark:bg-accent dark:text-gray-900"
            onClick={() => setSearchDebounced(q.trim())}
          >
            جستجو
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-center text-sm text-gray-500">مقاله‌ای یافت نشد.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              className="text-right"
              onClick={() => setSelectedSlug(p.slug)}
            >
              <Card className="h-full transition-colors hover:border-primary/40 dark:hover:border-accent/40">
                {p.featured_image ? (
                  <img src={p.featured_image} alt="" className="mb-3 h-36 w-full rounded-xl object-cover" />
                ) : null}
                <CardTitle className="text-base">{p.title}</CardTitle>
                {p.summary ? <p className="mt-2 line-clamp-2 text-sm text-gray-600 dark:text-gray-300">{p.summary}</p> : null}
                <p className="mt-2 text-xs text-gray-500">
                  {p.read_time_minutes ? `${p.read_time_minutes} دقیقه مطالعه` : ''}
                </p>
              </Card>
            </button>
          ))}
        </div>
      )}

      <Modal open={!!selectedSlug} onClose={() => setSelectedSlug(null)} title={postDetail?.title ?? 'مقاله'} size="lg">
        {loadingDetail ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : postDetail ? (
          <article className="space-y-4 text-right leading-relaxed" dir="rtl">
            {postDetail.featured_image ? (
              <img src={postDetail.featured_image} alt="" className="w-full rounded-xl object-cover" />
            ) : null}
            {postDetail.summary ? <p className="text-gray-600 dark:text-gray-300">{postDetail.summary}</p> : null}
            <div className="prose prose-sm max-w-none whitespace-pre-wrap dark:prose-invert">
              {postDetail.content ?? 'محتوای مقاله در دسترس نیست.'}
            </div>
          </article>
        ) : null}
      </Modal>
    </div>
  )
}
