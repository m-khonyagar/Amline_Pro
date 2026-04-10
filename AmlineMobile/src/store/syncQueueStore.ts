import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type QueuedRequest = {
  id: string
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  body?: unknown
  createdAt: number
}

type SyncQueueState = {
  queue: QueuedRequest[]
  enqueue: (r: Omit<QueuedRequest, 'id' | 'createdAt'>) => void
  remove: (id: string) => void
  clear: () => void
}

export const useSyncQueueStore = create<SyncQueueState>()(
  persist(
    (set, get) => ({
      queue: [],
      enqueue: (r) =>
        set({
          queue: [
            ...get().queue,
            { ...r, id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, createdAt: Date.now() },
          ],
        }),
      remove: (id) => set({ queue: get().queue.filter((q) => q.id !== id) }),
      clear: () => set({ queue: [] }),
    }),
    {
      name: 'amline-sync-queue',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ queue: s.queue }),
    }
  )
)
