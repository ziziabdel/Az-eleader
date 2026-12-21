import { useState } from 'react'
import { LangSwitch } from '../components/Shell'
import { Button, Field } from '../components/ui'
import { isDemo, resetDemo, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { useSession } from '../lib/session'

export default function Login() {
  const { t } = useI18n()
  const { loginDemo, loginPassword } = useSession()
  const users = useTable('users')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-brand-800 to-brand-600 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-11 w-11" />
            <div>
              <h1 className="text-xl font-bold text-brand-800">{t('app_name')}</h1>
              <p className="text-xs text-slate-500">{t('tagline')}</p>
            </div>
          </div>
          <LangSwitch />
        </div>

        {isDemo ? (
          <>
            <div className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              <b>{t('demo_mode')}</b> — {t('demo_explain')}
            </div>
            <p className="mb-2 text-sm font-medium text-slate-700">{t('choose_profile')}</p>
            <ul className="space-y-1.5">
              {users.filter((u) => u.active).map((u) => (
                <li key={u.id}>
                  <button onClick={() => loginDemo(u.id)} className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-start hover:border-brand-500 hover:bg-brand-50">
                    <span className="text-sm font-medium">{u.name}</span>
                    <span className="text-xs text-slate-500">{t(`role_${u.role}` as TKey)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button onClick={() => resetDemo()} className="mt-4 text-xs text-slate-500 underline">{t('reset_demo')}</button>
          </>
        ) : (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault()
              setBusy(true)
              setError('')
              const ok = await loginPassword(email, password)
              setBusy(false)
              if (!ok) setError(t('login_error'))
            }}
          >
            <Field label={t('email')}><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
            <Field label={t('password')}><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
            {error && <p className="text-sm text-red-700">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full" size="lg">{t('login')}</Button>
          </form>
        )}
      </div>
    </div>
  )
}
