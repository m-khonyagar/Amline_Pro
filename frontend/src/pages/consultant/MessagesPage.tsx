// filename: src/pages/consultant/MessagesPage.tsx
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type Chat = { id: string; name: string | null; type: string }
type Message = {
  id: string
  sender_id: string
  content: string
  created_at: string
}

export function MessagesPage() {
  const [selectedChat, setSelectedChat] = useState<string | null>(null)

  const { data: chats = [], isLoading: loadingChats } = useQuery({
    queryKey: ['consultant-chats'],
    queryFn: async () => {
      const { data } = await api.get<{ chats: Chat[] }>('/collaboration/chats')
      return data.chats
    },
  })

  const { data: messages = [], isLoading: loadingMessages } = useQuery({
    queryKey: ['chat-messages', selectedChat],
    queryFn: async () => {
      const { data } = await api.get<{ messages: Message[] }>(`/collaboration/chats/${selectedChat}/messages`)
      return data.messages
    },
    enabled: !!selectedChat,
  })

  return (
    <div className="space-y-4" dir="rtl">
      <div>
        <h2 className="text-xl font-bold">پیام‌ها</h2>
        <p className="text-sm text-gray-500">گفت‌وگو با همکاران و مشتریان</p>
      </div>

      <div className="grid gap-4 md:grid-cols-[240px_1fr]">
        <Card className="p-2">
          {loadingChats ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : chats.length === 0 ? (
            <p className="p-3 text-sm text-gray-500">گفت‌وگویی وجود ندارد.</p>
          ) : (
            <ul className="space-y-1">
              {chats.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className={cn(
                      'w-full rounded-xl px-3 py-2 text-right text-sm transition-colors',
                      selectedChat === c.id
                        ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                        : 'hover:bg-gray-100 dark:hover:bg-gray-900'
                    )}
                    onClick={() => setSelectedChat(c.id)}
                  >
                    {c.name ?? `گفت‌وگو ${c.type}`}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="min-h-[320px]">
          {!selectedChat ? (
            <p className="p-4 text-sm text-gray-500">یک گفت‌وگو را انتخاب کنید.</p>
          ) : loadingMessages ? (
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          ) : messages.length === 0 ? (
            <p className="p-4 text-sm text-gray-500">پیامی در این گفت‌وگو نیست.</p>
          ) : (
            <div className="flex max-h-[400px] flex-col gap-2 overflow-y-auto p-4">
              {messages.map((m) => (
                <div key={m.id} className="rounded-xl bg-gray-100 px-3 py-2 text-sm dark:bg-gray-900">
                  <p>{m.content}</p>
                  <p className="mt-1 text-xs text-gray-400">
                    {new Date(m.created_at).toLocaleString('fa-IR')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
