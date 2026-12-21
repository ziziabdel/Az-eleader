import { useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { flush, isDemo, pull, useSyncStatus, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { useSession } from '../lib/session'
import type { Lang, Role } from '../lib/types'

interface NavItem { to: string; label: TKey; icon: string }

const NAV: Record<Role, NavItem[]> = {
  admin: [
    { to: '/dashboard', label: 'nav_dashboard', icon: '📊' },
    { to: '/orders', label: 'nav_orders', icon: '🧾' },
    { to: '/customers', label: 'nav_customers', icon: '🏪' },
    { to: '/products', label: 'nav_products', icon: '📦' },
    { to: '/pricing', label: 'nav_pricing', icon: '🏷️' },
    { to: '/routes', label: 'nav_routes', icon: '🗺️' },
    { to: '/visits', label: 'nav_visits', icon: '📍' },
    { to: '/surveys', label: 'nav_surveys', icon: '📋' },
    { to: '/audits', label: 'nav_audits', icon: '🔎' },
    { to: '/vehicles', label: 'nav_vehicles', icon: '🚚' },
    { to: '/payments', label: 'nav_payments', icon: '💰' },
    { to: '/claims', label: 'nav_claims', icon: '💬' },
    { to: '/targets', label: 'nav_targets', icon: '🎯' },
    { to: '/users', label: 'nav_users', icon: '👥' },
    { to: '/settings', label: 'nav_settings', icon: '⚙️' },
  ],
  manager: [
    { to: '/dashboard', label: 'nav_dashboard', icon: '📊' },
    { to: '/orders', label: 'nav_orders', icon: '🧾' },
    { to: '/customers', label: 'nav_customers', icon: '🏪' },
    { to: '/visits', label: 'nav_visits', icon: '📍' },
    { to: '/routes', label: 'nav_routes', icon: '🗺️' },
    { to: '/vehicles', label: 'nav_vehicles', icon: '🚚' },
    { to: '/payments', label: 'nav_payments', icon: '💰' },
    { to: '/audits', label: 'nav_audits', icon: '🔎' },
    { to: '/claims', label: 'nav_claims', icon: '💬' },
    { to: '/targets', label: 'nav_targets', icon: '🎯' },
    { to: '/products', label: 'nav_products', icon: '📦' },
    { to: '/pricing', label: 'nav_pricing', icon: '🏷️' },
  ],
  sales: [
    { to: '/today', label: 'nav_today', icon: '🗺️' },
    { to: '/customers', label: 'nav_customers', icon: '🏪' },
    { to: '/orders', label: 'nav_my_orders', icon: '🧾' },
    { to: '/van', label: 'nav_van', icon: '🚚' },
    { to: '/me', label: 'my_month', icon: '🎯' },
  ],
  merch: [
    { to: '/today', label: 'nav_today', icon: '🗺️' },
    { to: '/customers', label: 'nav_customers', icon: '🏪' },
  ],
  driver: [
    { to: '/deliveries', label: 'nav_deliveries', icon: '🚚' },
    { to: '/van', label: 'nav_van', icon: '📦' },
    { to: '/customers', label: 'nav_customers', icon: '🏪' },
  ],
  customer: [
    { to: '/catalog', label: 'nav_catalog', icon: '🛒' },
    { to: '/orders', label: 'nav_my_orders', icon: '🧾' },
    { to: '/claims', label: 'nav_claims', icon: '💬' },
  ],
}

export function SyncPill() {
  const s = useSyncStatus()
  const { t } = useI18n()
  if (isDemo) return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">{t('demo_mode')}</span>
  const label = !s.online ? t('offline') : s.pending ? t('pending_sync', { n: s.pending }) : t('synced')
  const tone = !s.online ? 'bg-slate-200 text-slate-700' : s.pending || s.error ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
  return (
    <button onClick={() => void pull().then(flush)} title={s.error || t('sync_now')} className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {s.syncing ? '⟳ ' : !s.online ? '⚠ ' : '● '}
      {label}
    </button>
  )
}

export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang } = useI18n()
  return (
    <select aria-label="language" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className={`py-1 text-xs ${className}`}>
      <option value="fr">Français</option>
      <option value="ar">العربية</option>
      <option value="en">English</option>
    </select>
  )
}

function NavLinks({ items, onClick }: { items: NavItem[]; onClick?: () => void }) {
  const { t } = useI18n()
  return (
    <>
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          onClick={onClick}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100'}`
          }
        >
          <span aria-hidden>{it.icon}</span>
          {t(it.label)}
        </NavLink>
      ))}
    </>
  )
}

export function Shell() {
  const { user, company, logout } = useSession()
  const { t } = useI18n()
  const [more, setMore] = useState(false)
  const loc = useLocation()
  const vehicles = useTable('vehicles')
  if (!user) return null
  // l'onglet « Mon camion » n'apparaît que pour un commercial à qui un camion est affecté
  const items = NAV[user.role].filter((it) => it.to !== '/van' || user.role === 'driver' || vehicles.some((v) => v.active && v.driver_id === user.id))
  // sur téléphone : 4 onglets en bas, le reste dans « Plus »
  const bottom = items.length > 5 ? items.slice(0, 4) : items
  const rest = items.length > 5 ? items.slice(4) : []

  const userBlock: ReactNode = (
    <div className="space-y-2 border-t border-slate-100 p-3 text-sm">
      <div className="font-medium">{user.name}</div>
      <div className="text-xs text-slate-500">{t(`role_${user.role}` as TKey)} · {company?.name}</div>
      <div className="flex items-center gap-2">
        <LangSwitch />
        <button onClick={() => void logout()} className="text-xs text-slate-500 underline">{t('logout')}</button>
      </div>
    </div>
  )

  return (
    <div className="flex h-full">
      {/* barre latérale ordinateur */}
      <aside className="no-print hidden w-60 shrink-0 flex-col border-e border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2 px-4 py-4">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-8 w-8" />
          <div>
            <div className="font-bold leading-tight text-brand-800">{t('app_name')}</div>
            <SyncPill />
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2">
          <NavLinks items={items} />
        </nav>
        {userBlock}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* en-tête téléphone */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur md:hidden">
          <div className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-7 w-7" />
            <span className="font-bold text-brand-800">{t('app_name')}</span>
          </div>
          <SyncPill />
        </header>

        <main key={loc.pathname} className="flex-1 overflow-y-auto px-4 pb-24 pt-4 md:px-8 md:pb-8 md:pt-6">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>

        {/* barre d'onglets téléphone */}
        <nav className="no-print safe-bottom fixed inset-x-0 bottom-0 z-30 grid border-t border-slate-200 bg-white md:hidden" style={{ gridTemplateColumns: `repeat(${bottom.length + 1}, 1fr)` }}>
          {bottom.map((it) => (
            <NavLink key={it.to} to={it.to} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-brand-700' : 'text-slate-500'}`}>
              <span className="text-lg leading-none" aria-hidden>{it.icon}</span>
              <span className="max-w-full truncate px-1">{t(it.label)}</span>
            </NavLink>
          ))}
          <button onClick={() => setMore(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-slate-500">
            <span className="text-lg leading-none">☰</span>
            {t('nav_more')}
          </button>
        </nav>

        {more && (
          <div className="fixed inset-0 z-40 bg-slate-900/40 md:hidden" onClick={() => setMore(false)}>
            <div className="safe-bottom absolute inset-x-0 bottom-0 rounded-t-2xl bg-white pt-2" onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-200" />
              {rest.length > 0 && <nav className="space-y-0.5 px-2"><NavLinks items={rest} onClick={() => setMore(false)} /></nav>}
              {userBlock}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
