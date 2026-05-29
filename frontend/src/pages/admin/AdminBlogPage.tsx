// filename: src/pages/admin/AdminBlogPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { PaginationBar } from '@/components/admin/PaginationBar'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type Post = { id: string; title: string; slug: string; is_published: boolean; read_time_minutes?: number }

export function AdminBlogPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const limit = 20

  const { data, isLoading } = useQuery({
    queryKey: ['admin-blog-posts', page],
    queryFn: async () => {
      const { data: d } = await api.get<{ posts: Post[]; total: number }>('/admin/blog/posts', {
        params: { page, limit },
      })
      return d
    },
  })

  const publishMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/admin/blog/posts/${id}/publish`)
    },
    onSuccess: () => {
      showToast('مقاله منتشر شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-blog-posts'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/admin/blog/posts/${id}`)
    },
    onSuccess: () => {
      showToast('مقاله حذف شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-blog-posts'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / limit))

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">مدیریت وبلاگ</h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">ایجاد، ویرایش و انتشار مقالات</p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          + مقاله جدید
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {(data?.posts ?? []).map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800 dark:bg-gray-950"
              >
                <div>
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-xs text-gray-500">{p.slug} · {p.is_published ? 'منتشرشده' : 'پیش‌نویس'}</p>
                </div>
                <div className="flex gap-2">
                  {!p.is_published && (
                    <Button type="button" size="sm" onClick={() => publishMutation.mutate(p.id)}>
                      انتشار
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="danger" onClick={() => deleteMutation.mutate(p.id)}>
                    حذف
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <PaginationBar page={page} pages={totalPages} total={data?.total ?? 0} onPageChange={setPage} />
        </>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="مقاله جدید" size="lg">
        <BlogPostForm
          onSuccess={() => {
            setCreateOpen(false)
            void qc.invalidateQueries({ queryKey: ['admin-blog-posts'] })
          }}
          onCancel={() => setCreateOpen(false)}
        />
      </Modal>
    </div>
  )
}

function BlogPostForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void }) {
  const { showToast } = useToast()

  const mutation = useMutation({
    mutationFn: async (fd: FormData) => {
      await api.post('/admin/blog/posts', {
        title: fd.get('title'),
        slug: fd.get('slug'),
        summary: fd.get('summary') || undefined,
        content: fd.get('content'),
        is_published: fd.get('publish') === 'on',
        read_time_minutes: Number(fd.get('read_time') || 5),
      })
    },
    onSuccess: () => {
      showToast('مقاله ایجاد شد', 'success')
      onSuccess()
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  return (
    <form
      className="space-y-3 text-right"
      onSubmit={(e) => {
        e.preventDefault()
        mutation.mutate(new FormData(e.currentTarget))
      }}
    >
      <input name="title" required placeholder="عنوان" className="w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950" />
      <input name="slug" required placeholder="slug-english" dir="ltr" className="w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950" />
      <textarea name="summary" placeholder="خلاصه" rows={2} className="w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950" />
      <textarea name="content" required placeholder="محتوا" rows={6} className="w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950" />
      <input name="read_time" type="number" defaultValue={5} placeholder="زمان مطالعه (دقیقه)" className="w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950" />
      <label className="flex items-center gap-2">
        <input type="checkbox" name="publish" />
        <span className="text-sm">انتشار فوری</span>
      </label>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
          انصراف
        </Button>
        <Button type="submit" className="flex-1" loading={mutation.isPending}>
          ذخیره
        </Button>
      </div>
    </form>
  )
}
