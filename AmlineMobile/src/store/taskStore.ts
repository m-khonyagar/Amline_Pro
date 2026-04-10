import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type TaskItem = {
  id: string
  title: string
  done: boolean
  createdAt: number
}

type TaskState = {
  tasks: TaskItem[]
  addTask: (title: string) => void
  toggle: (id: string) => void
  remove: (id: string) => void
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set, get) => ({
      tasks: [],
      addTask: (title) => {
        const t = title.trim()
        if (!t) return
        set({
          tasks: [
            {
              id: `${Date.now()}`,
              title: t,
              done: false,
              createdAt: Date.now(),
            },
            ...get().tasks,
          ],
        })
      },
      toggle: (id) =>
        set({
          tasks: get().tasks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)),
        }),
      remove: (id) => set({ tasks: get().tasks.filter((x) => x.id !== id) }),
    }),
    {
      name: 'amline-tasks',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ tasks: s.tasks }),
    }
  )
)
