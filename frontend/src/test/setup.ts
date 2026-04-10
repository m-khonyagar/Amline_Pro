import '@testing-library/jest-dom/vitest'

const memoryStore: Record<string, string> = {}
const memoryStorage: Storage = {
  getItem: (key) => (Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null),
  setItem: (key, value) => {
    memoryStore[key] = value
  },
  removeItem: (key) => {
    delete memoryStore[key]
  },
  clear: () => {
    for (const k of Object.keys(memoryStore)) delete memoryStore[k]
  },
  get length() {
    return Object.keys(memoryStore).length
  },
  key: (i) => Object.keys(memoryStore)[i] ?? null,
}

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: memoryStorage,
})
