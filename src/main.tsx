import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Certains navigateurs (navigation privée, cadres sécurisés) refusent le stockage local :
// on bascule alors sur un stockage en mémoire pour que l'application démarre quand même.
try {
  localStorage.setItem('dt:probe', '1')
  localStorage.removeItem('dt:probe')
} catch {
  const mem = new Map<string, string>()
  const fallback: Storage = {
    get length() { return mem.size },
    clear: () => mem.clear(),
    getItem: (k) => mem.get(k) ?? null,
    key: (i) => [...mem.keys()][i] ?? null,
    removeItem: (k) => { mem.delete(k) },
    setItem: (k, v) => { mem.set(k, String(v)) },
  }
  Object.defineProperty(window, 'localStorage', { value: fallback, configurable: true })
}

const { default: App } = await import('./App')
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
