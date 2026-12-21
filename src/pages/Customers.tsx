import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MapView } from '../components/charts'
import { Badge, Button, Card, downloadCsv, Empty, Field, Modal, OrderStatusBadge, PageHeader, Progress, ResponsiveTable, SearchBox, StatTile, confirmAsk } from '../components/ui'
import { CollectButton } from '../components/Payment'
import { insert, remove, update, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { revenueOf, visibleCustomers } from '../lib/orders'
import { useMe } from '../lib/session'
import type { Customer, CustomerType } from '../lib/types'

export const CUSTOMER_TYPES: CustomerType[] = ['epicerie', 'superette', 'supermarche', 'cafe', 'grossiste', 'pharmacie']

export function CustomerForm({ initial, onClose }: { initial: Customer | null; onClose: () => void }) {
  const { me } = useMe()
  const { t } = useI18n()
  const users = useTable('users')
  const priceLists = useTable('price_lists')
  const isStaff = me.role === 'admin' || me.role === 'manager'
  const [c, setC] = useState<Omit<Customer, 'id'> & { id?: string }>(() => initial ?? {
    company_id: me.company_id, name: '', ice: '', type: 'epicerie', city: 'Casablanca', address: '', lat: null, lng: null,
    phone: '', contact: '', sales_id: me.role === 'sales' ? me.id : null, price_list_id: null, credit_limit: 8000, balance: 0, active: true,
  })
  const set = <K extends keyof Customer>(k: K, v: Customer[K]) => setC({ ...c, [k]: v })
  const [err, setErr] = useState('')

  const save = () => {
    if (!c.name.trim()) return setErr(`${t('name')} : ${t('required')}`)
    if (c.ice && !/^\d{15}$/.test(c.ice)) return setErr('ICE : 15 chiffres')
    if (initial) update('customers', initial.id, c)
    else insert('customers', c)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={initial ? t('edit') : t('new')} wide footer={<>
      {initial && isStaff && <Button variant="danger" className="me-auto" onClick={async () => { if (await confirmAsk(t('confirm_delete'))) { remove('customers', initial.id); onClose() } }}>{t('delete')}</Button>}
      <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
      <Button onClick={save}>{t('save')}</Button>
    </>}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={`${t('name')} *`}><input value={c.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label={t('ice')} hint="15 chiffres"><input inputMode="numeric" maxLength={15} value={c.ice} onChange={(e) => set('ice', e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label={t('type')}>
          <select value={c.type} onChange={(e) => set('type', e.target.value as CustomerType)}>
            {CUSTOMER_TYPES.map((x) => <option key={x} value={x}>{t(`ct_${x}` as TKey)}</option>)}
          </select>
        </Field>
        <Field label={t('city')}><input value={c.city} onChange={(e) => set('city', e.target.value)} /></Field>
        <Field label={t('address')} className="md:col-span-2"><input value={c.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label={t('contact')}><input value={c.contact} onChange={(e) => set('contact', e.target.value)} /></Field>
        <Field label={t('phone')}><input type="tel" value={c.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field group label={t('gps')} className="md:col-span-2">
          <div className="flex flex-wrap gap-2">
            <input className="w-32" placeholder="lat" value={c.lat ?? ''} onChange={(e) => set('lat', e.target.value ? Number(e.target.value) : null)} />
            <input className="w-32" placeholder="lng" value={c.lng ?? ''} onChange={(e) => set('lng', e.target.value ? Number(e.target.value) : null)} />
            <Button type="button" variant="secondary" onClick={() => navigator.geolocation?.getCurrentPosition((p) => setC({ ...c, lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }))}>📍 {t('use_my_position')}</Button>
          </div>
        </Field>
        {isStaff && <>
          <Field label={t('sales_rep')}>
            <select value={c.sales_id ?? ''} onChange={(e) => set('sales_id', e.target.value || null)}>
              <option value="">{t('none')}</option>
              {users.filter((u) => u.role === 'sales').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </Field>
          <Field label={t('price_list')}>
            <select value={c.price_list_id ?? ''} onChange={(e) => set('price_list_id', e.target.value || null)}>
              <option value="">{t('base_price')}</option>
              {priceLists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label={t('credit_limit')}><input type="number" min={0} value={c.credit_limit} onChange={(e) => set('credit_limit', Number(e.target.value))} /></Field>
          <Field label={t('balance')}><input type="number" min={0} value={c.balance} onChange={(e) => set('balance', Number(e.target.value))} /></Field>
        </>}
      </div>
      {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
    </Modal>
  )
}

export function CustomersList() {
  const { me } = useMe()
  const { t, dh } = useI18n()
  const customers = useTable('customers')
  const users = useTable('users')
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [edit, setEdit] = useState<Customer | null | 'new'>(null)
  const [view, setView] = useState<'list' | 'map'>('list')
  const nav = useNavigate()
  const rows = visibleCustomers(me, customers)
    .filter((c) => !type || c.type === type)
    .filter((c) => !q || `${c.name} ${c.address} ${c.ice} ${c.phone}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))
  const rep = (id: string | null) => users.find((u) => u.id === id)?.name ?? '—'
  const points = useMemo(() => rows.filter((c) => c.lat != null).map((c) => ({ id: c.id, lat: c.lat!, lng: c.lng!, label: c.name })), [rows])

  return (
    <div>
      <PageHeader
        title={t('nav_customers')}
        subtitle={`${rows.length}`}
        actions={<>
          <Button variant="secondary" onClick={() => setView(view === 'list' ? 'map' : 'list')}>{view === 'list' ? '🗺️' : '☰'}</Button>
          {(me.role === 'admin' || me.role === 'manager') && <Button variant="secondary" onClick={() => downloadCsv('clients.csv', ['Nom', 'ICE', 'Type', 'Ville', 'Adresse', 'Téléphone', 'Commercial', 'Plafond', 'Encours', 'Lat', 'Lng'], rows.map((c) => [c.name, c.ice, c.type, c.city, c.address, c.phone, rep(c.sales_id), c.credit_limit, c.balance, c.lat, c.lng]))}>⬇ CSV</Button>}
          {me.role !== 'merch' && <Button onClick={() => setEdit('new')}>+ {t('add')}</Button>}
        </>}
      />
      <div className="mb-3 flex flex-wrap gap-2">
        <SearchBox value={q} onChange={setQ} />
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">{t('type')} : {t('all')}</option>
          {CUSTOMER_TYPES.map((x) => <option key={x} value={x}>{t(`ct_${x}` as TKey)}</option>)}
        </select>
      </div>
      {view === 'map' ? (
        <MapView points={points} height={520} onSelect={(id) => nav(`/customers/${id}`)} />
      ) : (
        <ResponsiveTable
          rows={rows}
          rowKey={(c) => c.id}
          onRowClick={(c) => nav(`/customers/${c.id}`)}
          columns={[
            { header: t('name'), cell: (c) => <span className="font-medium">{c.name}</span> },
            { header: t('type'), cell: (c) => <Badge>{t(`ct_${c.type}` as TKey)}</Badge> },
            { header: t('address'), cell: (c) => <span className="text-slate-500">{c.address}</span> },
            { header: t('sales_rep'), cell: (c) => rep(c.sales_id) },
            { header: t('balance'), cell: (c) => <span className={c.balance > c.credit_limit ? 'font-semibold text-red-700' : ''}>{dh(c.balance)} / {dh(c.credit_limit)}</span>, className: 'text-end tabular-nums' },
          ]}
          mobile={(c) => (
            <div>
              <div className="flex justify-between gap-2"><span className="font-medium">{c.name}</span><Badge>{t(`ct_${c.type}` as TKey)}</Badge></div>
              <div className="text-xs text-slate-500">{c.address}</div>
            </div>
          )}
        />
      )}
      {edit && <CustomerForm initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

export function CustomerDetail() {
  const { id } = useParams()
  const { me } = useMe()
  const { t, dh, dateFmt, num } = useI18n()
  const customers = useTable('customers')
  const orders = useTable('orders')
  const visits = useTable('visits')
  const audits = useTable('audit_responses')
  const surveys = useTable('surveys')
  const photos = useTable('photos')
  const payments = useTable('payments')
  const vehicles = useTable('vehicles')
  const [edit, setEdit] = useState(false)
  const nav = useNavigate()
  const c = customers.find((x) => x.id === id)
  const points = useMemo(() => (c?.lat != null ? [{ id: c.id, lat: c.lat, lng: c.lng!, label: c.name }] : []), [c])
  if (!c || !visibleCustomers(me, [c]).length) return <Empty />

  const myOrders = orders.filter((o) => o.customer_id === c.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const myVisits = visits.filter((v) => v.customer_id === c.id).sort((a, b) => (b.check_in_at ?? '').localeCompare(a.check_in_at ?? ''))
  const myAudits = audits.filter((a) => a.customer_id === c.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const since = new Date()
  since.setDate(since.getDate() - 90)
  const rev90 = revenueOf(myOrders.filter((o) => new Date(o.created_at) >= since))
  const canVisit = me.role === 'sales' || me.role === 'merch'

  return (
    <div className="space-y-4">
      <PageHeader
        title={c.name}
        subtitle={<>{t(`ct_${c.type}` as TKey)} · {c.address}, {c.city}{c.ice && ` · ICE ${c.ice}`}</>}
        actions={<>
          <Button variant="ghost" onClick={() => nav(-1)}>← {t('back')}</Button>
          {c.phone && <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm">📞 {c.phone}</a>}
          {c.lat != null && <a target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm">🧭 {t('open_map')}</a>}
          {me.role !== 'merch' && <Button variant="secondary" onClick={() => setEdit(true)}>{t('edit')}</Button>}
          {me.role !== 'merch' && <CollectButton customer={c} vehicleId={vehicles.find((v) => v.driver_id === me.id)?.id ?? null} />}
          {canVisit && <Button onClick={() => nav(`/visit/${c.id}`)}>▶ {t('start_visit')}</Button>}
        </>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={`${t('revenue')} · 90 j`} value={dh(rev90)} />
        <StatTile label={t('orders_count')} value={num(myOrders.length)} />
        <StatTile label={t('visits_done')} value={num(myVisits.length)} sub={myVisits[0] ? dateFmt(myVisits[0].check_in_at) : undefined} />
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">{t('balance')}</div>
          <div className={`mt-1 text-xl font-bold tabular-nums ${c.balance > c.credit_limit ? 'text-red-700' : ''}`}>{dh(c.balance)}</div>
          <div className="mt-2"><Progress value={c.credit_limit ? (c.balance / c.credit_limit) * 100 : 0} /></div>
          <div className="mt-1 text-xs text-slate-500">{t('credit_limit')} : {dh(c.credit_limit)}</div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t('nav_orders')}>
          {myOrders.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {myOrders.slice(0, 8).map((o) => (
                <li key={o.id}><Link to={`/orders/${o.id}`} className="flex items-center justify-between gap-2 py-2 hover:bg-slate-50">
                  <span>{o.number} · {dateFmt(o.created_at)}</span>
                  <span className="flex items-center gap-2 tabular-nums">{dh(o.total_ttc)} <OrderStatusBadge status={o.status} /></span>
                </Link></li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">{t('empty')}</p>}
        </Card>
        <Card title={t('nav_payments')}>
          {payments.some((p) => p.customer_id === c.id) ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {payments.filter((p) => p.customer_id === c.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8).map((p) => (
                <li key={p.id} className="flex justify-between gap-2 py-1.5">
                  <span>{dateFmt(p.created_at)} · {t(`pm_${p.method}` as TKey)}{p.due_date && <span className="text-xs text-slate-500"> ({t('due_date')} {dateFmt(p.due_date)})</span>}</span>
                  <span className="tabular-nums">{dh(p.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">{t('empty')}</p>}
        </Card>
        <Card title={t('gps')}>{points.length ? <MapView points={points} height={240} /> : <p className="text-sm text-slate-500">—</p>}</Card>
        <Card title={t('nav_audits')}>
          {myAudits.length ? (
            <ul className="space-y-2 text-sm">
              {myAudits.slice(0, 5).map((a) => {
                const sv = surveys.find((s) => s.id === a.survey_id)
                return (
                  <li key={a.id} className="rounded-lg bg-slate-50 p-2">
                    <div className="text-xs text-slate-500">{dateFmt(a.created_at)} · {sv?.name}</div>
                    {sv?.questions.filter((q) => a.answers[q.id]).map((q) => (
                      <div key={q.id} className="flex justify-between gap-2"><span className="text-slate-600">{q.label}</span><b className="text-end">{q.type === 'photo' ? '📷' : a.answers[q.id]}</b></div>
                    ))}
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-slate-500">{t('empty')}</p>}
        </Card>
        <Card title={t('step_photos')}>
          {photos.filter((p) => p.customer_id === c.id).length ? (
            <div className="grid grid-cols-3 gap-2">
              {photos.filter((p) => p.customer_id === c.id).slice(-9).reverse().map((p) => (
                <a key={p.id} href={p.data} target="_blank" rel="noreferrer"><img src={p.data} alt={p.caption} className="aspect-square w-full rounded-lg object-cover" /></a>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500">{t('empty')}</p>}
        </Card>
      </div>
      {edit && <CustomerForm initial={c} onClose={() => setEdit(false)} />}
    </div>
  )
}
