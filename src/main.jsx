import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/tajawal/400.css'
import '@fontsource/tajawal/500.css'
import '@fontsource/tajawal/700.css'
import './index.css'
import App from './App.jsx'

// ملاحظة: الـ Service Worker يُسجَّل تلقائيًا بواسطة vite-plugin-pwa
ReactDOM.createRoot(document.getElementById('root')).render(<App />)
