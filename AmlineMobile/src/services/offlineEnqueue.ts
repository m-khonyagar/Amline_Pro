import { useSyncQueueStore, type QueuedRequest } from '../store/syncQueueStore'

/** مثال: هنگام قطع بودن اینترنت، درخواست را به صف بسپارید تا با flushSyncQueue ارسال شود. */
export function enqueueWhenOffline(
  method: QueuedRequest['method'],
  path: string,
  body?: unknown
) {
  useSyncQueueStore.getState().enqueue({ method, path, body })
}
