// filename: src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import '@/i18n'
import { initPerformance } from '@/lib/performance'
import App from './App'
import './index.css'

initPerformance()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* ثبت SW اختیاری است */
    })
  })
}
