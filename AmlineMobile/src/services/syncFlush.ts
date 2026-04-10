import api from './api'
import { useSyncQueueStore, type QueuedRequest } from '../store/syncQueueStore'

async function dispatchOne(item: QueuedRequest) {
  const { method, path, body } = item
  switch (method) {
    case 'POST':
      await api.post(path, body)
      break
    case 'PUT':
      await api.put(path, body)
      break
    case 'PATCH':
      await api.patch(path, body)
      break
    case 'DELETE':
      await api.delete(path, { data: body })
      break
    default:
      break
  }
}

/** پردازش صف درخواست‌های ذخیره‌شده هنگام آنلاین بودن */
export async function flushSyncQueue(): Promise<{ processed: number; failed: number }> {
  const { queue, remove } = useSyncQueueStore.getState()
  let processed = 0
  let failed = 0
  for (const item of [...queue]) {
    try {
      await dispatchOne(item)
      remove(item.id)
      processed += 1
    } catch {
      failed += 1
      break
    }
  }
  return { processed, failed }
}
