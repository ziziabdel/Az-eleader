import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { byId, clearLocalData, isDemo, pull, supabase, useTable } from './db'
import type { Company, User } from './types'

interface Session {
  user: User | null
  company: Company | null
  ready: boolean
  loginDemo: (userId: string) => void
  loginPassword: (email: string, password: string) => Promise<boolean>
  logout: () => Promise<void>
}

const Ctx = createContext<Session | null>(null)
const KEY = 'dt:session:user'

export function SessionProvider({ children }: { children: ReactNode }) {
  const users = useTable('users')
  const companies = useTable('companies')
  const [userId, setUserId] = useState<string | null>(() => localStorage.getItem(KEY))
  const [ready, setReady] = useState(isDemo)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        setUserId(data.session.user.id)
        await pull()
      }
      setReady(true)
    })
  }, [])

  const user = users.find((u) => u.id === userId && u.active) ?? null
  const company = user ? (companies.find((c) => c.id === user.company_id) ?? null) : null

  const value: Session = {
    user,
    company,
    ready,
    loginDemo: (id) => {
      localStorage.setItem(KEY, id)
      setUserId(id)
    },
    loginPassword: async (email, password) => {
      if (!supabase) return false
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error || !data.user) return false
      localStorage.setItem(KEY, data.user.id)
      setUserId(data.user.id)
      await pull()
      return !!byId('users', data.user.id)
    },
    logout: async () => {
      localStorage.removeItem(KEY)
      setUserId(null)
      if (supabase) {
        await supabase.auth.signOut()
        clearLocalData()
      }
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession() {
  const v = useContext(Ctx)
  if (!v) throw new Error('SessionProvider manquant')
  return v
}

/** Raccourci : l'utilisateur connecté (les pages protégées ne s'affichent que connecté). */
export function useMe() {
  const s = useSession()
  return { me: s.user!, company: s.company! }
}
