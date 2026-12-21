import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapView } from '../components/charts'
import { Badge, Button, Card, downloadCsv, PageHeader, ResponsiveTable, Segmented } from '../components/ui'
import { insert, update, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { useMe } from '../lib/session'

export function RoutesPage() {
  const { me, company } = useMe()
  const { t } = useI18n()
  const users = useTable('users')
  const routes = useTable('routes')
  const customers = useTable('customers')
  const reps = users.filter((u) => u.role === 'sales')
  const [rep, setRep] = useState(reps[0]?.id ?? '')
  const todayWd = new Date().getDay() === 0 ? 7 : new Date().getDay()
  const [wd, setWd] = useState(String(todayWd))
  const [toAdd, setToAdd] = useState('')
  const route = routes.find((r) => r.sales_id === rep && r.weekday === Number(wd))
  const ids = route?.customer_ids ?? []
  const stops = ids.map((id) => customers.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c)
  const points = useMemo(() => stops.filter((c) => c.lat != null).map((c, i) => ({ id: c.id, lat: c.lat!, lng: c.lng!, label: `${i + 1}. ${c.name}`, number: i + 1 })), [stops])

  const save = (next: string[]) => {
    if (route) update('routes', route.id, { customer_ids: next })
    else insert('routes', { company_id: company.id, sales_id: rep, weekday: Number(wd), customer_ids: next })
  }
  const move = (i: number, d: number) => {
    const next = [...ids]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    save(next)
  }
  const canEdit = me.role === 'admin' || me.role === 'manager'

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_routes')} />
      <div className="flex flex-wrap items-center gap-2">
        <select value={rep} onChange={(e) => setRep(e.target.value)}>
          {reps.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <Segmented value={wd} onChange={setWd} options={[1, 2, 3, 4, 5, 6, 7].map((d) => ({ value: String(d), label: t(`weekday_${d}` as TKey).slice(0, 3) }))} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`${t(`weekday_${wd}` as TKey)} · ${t('stops', { n: stops.length })}`}>
          <ol className="space-y-1.5">
            {stops.map((c, i) => (
              <li key={c.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{i + 1}</span>
                <Link to={`/customers/${c.id}`} className="min-w-0 flex-1 truncate text-sm">{c.name} <span className="text-xs text-slate-500">· {c.address}</span></Link>
                {canEdit && <>
                  <button className="px-1 text-slate-500" title={t('move_up')} onClick={() => move(i, -1)}>↑</button>
                  <button className="px-1 text-slate-500" title={t('move_down')} onClick={() => move(i, 1)}>↓</button>
                  <button className="px-1 text-red-600" title={t('delete')} onClick={() => save(ids.filter((x) => x !== c.id))}>×</button>
                </>}
              </li>
            ))}
          </ol>
          {canEdit && (
            <div className="mt-3 flex gap-2">
              <select value={toAdd} onChange={(e) => setToAdd(e.target.value)} className="min-w-0 flex-1">
                <option value="">{t('add_to_route')}…</option>
                {customers.filter((c) => !ids.includes(c.id)).sort((a, b) => Number(b.sales_id === rep) - Number(a.sales_id === rep) || a.name.localeCompare(b.name)).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}{c.sales_id === rep ? ' ★' : ''}</option>
                ))}
              </select>
              <Button variant="secondary" disabled={!toAdd} onClick={() => { save([...ids, toAdd]); setToAdd('') }}>+</Button>
            </div>
          )}
        </Card>
        <MapView points={points} height={380} line />
      </div>
    </div>
  )
}

export function VisitsPage() {
  const { company } = useMe()
  const { t, dateFmt } = useI18n()
  const visits = useTable('visits')
  const users = useTable('users')
  const customers = useTable('customers')
  const orders = useTable('orders')
  const [rep, setRep] = useState('')
  const [onlyFlagged, setOnlyFlagged] = useState(false)
  const [date, setDate] = useState('')
  const rows = visits
    .filter((v) => !rep || v.sales_id === rep)
    .filter((v) => !date || v.date === date)
    .filter((v) => !onlyFlagged || (v.distance_m ?? 0) > company.gps_tolerance_m)
    .sort((a, b) => (b.check_in_at ?? '').localeCompare(a.check_in_at ?? ''))
  const name = (id: string) => users.find((u) => u.id === id)?.name ?? '—'
  const cust = (id: string) => customers.find((c) => c.id === id)?.name ?? '—'
  const dur = (a: string | null, b: string | null) => (a && b ? Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000) + ' min' : '—')
  const hasOrder = (id: string) => orders.some((o) => o.visit_id === id)

  return (
    <div>
      <PageHeader title={t('nav_visits')} subtitle={`${rows.length}`} actions={
        <Button variant="secondary" onClick={() => downloadCsv('visites.csv', ['Date', 'Commercial', 'Client', 'Arrivée', 'Départ', 'Durée', 'Écart GPS (m)', 'Commande', 'Note'], rows.map((v) => [v.date, name(v.sales_id), cust(v.customer_id), v.check_in_at, v.check_out_at, dur(v.check_in_at, v.check_out_at), v.distance_m, hasOrder(v.id) ? 'oui' : 'non', v.note]))}>⬇ CSV</Button>
      } />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select value={rep} onChange={(e) => setRep(e.target.value)}>
          <option value="">{t('sales_rep')} : {t('all')}</option>
          {users.filter((u) => u.role === 'sales' || u.role === 'merch').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} /> ⚠ {t('flagged')}</label>
      </div>
      <ResponsiveTable
        rows={rows.slice(0, 300)}
        rowKey={(v) => v.id}
        columns={[
          { header: t('date'), cell: (v) => dateFmt(v.check_in_at, true) },
          { header: t('sales_rep'), cell: (v) => name(v.sales_id) },
          { header: t('customer'), cell: (v) => <Link className="text-brand-700 hover:underline" to={`/customers/${v.customer_id}`}>{cust(v.customer_id)}</Link> },
          { header: t('duration'), cell: (v) => dur(v.check_in_at, v.check_out_at) },
          { header: t('distance'), cell: (v) => v.distance_m == null ? '—' : (v.distance_m > company.gps_tolerance_m ? <Badge tone="red">⚠ {v.distance_m} m</Badge> : `${v.distance_m} m`) },
          { header: t('order'), cell: (v) => (hasOrder(v.id) ? <Badge tone="green">✓</Badge> : '—') },
          { header: t('status'), cell: (v) => <Badge tone={v.status === 'terminee' ? 'gray' : 'blue'}>{v.status === 'terminee' ? t('visited') : t('in_progress')}</Badge> },
        ]}
        mobile={(v) => (
          <div className="flex justify-between gap-2 text-sm">
            <div className="min-w-0">
              <div className="truncate font-medium">{cust(v.customer_id)}</div>
              <div className="text-xs text-slate-500">{name(v.sales_id)} · {dateFmt(v.check_in_at, true)} · {dur(v.check_in_at, v.check_out_at)}</div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {(v.distance_m ?? 0) > company.gps_tolerance_m && <Badge tone="red">⚠ {v.distance_m} m</Badge>}
              {hasOrder(v.id) && <Badge tone="green">🧾</Badge>}
            </div>
          </div>
        )}
      />
    </div>
  )
}
