import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ProductImage } from '../components/OrderBuilder'
import { emptyPayment, PaymentFields } from '../components/Payment'
import { Badge, Button, Card, confirmAsk, downloadCsv, Empty, Field, Modal, notify, PageHeader, ResponsiveTable, SignaturePad, StatTile } from '../components/ui'
import { insert, update, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { lineHT } from '../lib/pricing'
import { useMe } from '../lib/session'
import type { Order, PayMethod, Vehicle } from '../lib/types'
import { cashSummary, deliverOrder, isToday, loadVehicle, myVehicle, PAY_METHODS, shortages, unloadAll, vanStock } from '../lib/van'

/* ------------------------------------------------------- stock d'un camion */

function StockTable({ vehicle }: { vehicle: Vehicle }) {
  const { t, productName } = useI18n()
  const products = useTable('products')
  const moves = useTable('stock_moves')
  const stock = vanStock(moves, vehicle.id)
  const today = moves.filter((m) => m.vehicle_id === vehicle.id && isToday(m.created_at))
  const sum = (pid: string, pred: (q: number, type: string) => boolean) => today.filter((m) => m.product_id === pid && pred(m.qty, m.type)).reduce((s, m) => s + m.qty, 0)
  const rows = products.filter((p) => stock.has(p.id) || today.some((m) => m.product_id === p.id))
  if (!rows.length) return <Empty />
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead className="text-xs uppercase text-slate-500">
          <tr><th className="py-1.5 text-start">{t('nav_products')}</th><th className="py-1.5 ps-3 text-end">{t('loaded')}</th><th className="py-1.5 ps-3 text-end">{t('sold')}</th><th className="py-1.5 ps-3 text-end">{t('remaining')}</th></tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const left = stock.get(p.id) ?? 0
            return (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="py-1.5"><span className="flex items-center gap-2"><ProductImage src={p.image} className="h-7 w-7 text-lg" />{productName(p)}</span></td>
                <td className="py-1.5 text-end text-slate-500">{sum(p.id, (q, ty) => q > 0 && ty !== 'retour')}</td>
                <td className="py-1.5 text-end text-slate-500">{-sum(p.id, (q, ty) => q < 0 && (ty === 'vente' || ty === 'livraison'))}</td>
                <td className={`py-1.5 text-end font-semibold ${left <= 0 ? 'text-red-700' : ''}`}>{left}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function CashCard({ payments }: { payments: { amount: number; method: PayMethod }[] }) {
  const { t, dh } = useI18n()
  const c = cashSummary(payments)
  return (
    <Card title={t('day_summary')}>
      <ul className="space-y-1 text-sm tabular-nums">
        {PAY_METHODS.map((m) => <li key={m} className="flex justify-between"><span>{t(`pm_${m}` as TKey)}</span><span>{dh(c.by[m])}</span></li>)}
        <li className="flex justify-between border-t border-slate-200 pt-1 text-base font-bold"><span>{t('payments_total')}</span><span>{dh(c.total)}</span></li>
      </ul>
    </Card>
  )
}

/* ------------------------------------------------- terrain : mon camion */

export function VanPage() {
  const { me } = useMe()
  const { t, dh, num } = useI18n()
  const vehicles = useTable('vehicles')
  const orders = useTable('orders')
  const payments = useTable('payments')
  const customers = useTable('customers')
  const moves = useTable('stock_moves')
  const v = myVehicle(me, vehicles)
  if (!v) return <Empty>{t('no_vehicle')}</Empty>
  const todaysOrders = orders.filter((o) => o.vehicle_id === v.id && o.status === 'livree' && o.delivered_at && isToday(o.delivered_at))
  const todaysPay = payments.filter((p) => p.created_by === me.id && isToday(p.created_at))
  const units = [...vanStock(moves, v.id).values()].reduce((s, q) => s + Math.max(0, q), 0)
  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_van')} subtitle={`${v.name} · ${v.plate}`} actions={
        <Button variant="danger" disabled={!units} onClick={async () => { if (await confirmAsk(t('close_day_confirm'))) { unloadAll(me, v.id); await notify('✓ ' + t('close_day')) } }}>{t('close_day')}</Button>
      } />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t('sales_today')} value={dh(todaysOrders.reduce((s, o) => s + o.total_ttc, 0))} sub={`${todaysOrders.length} ${t('nav_orders').toLowerCase()}`} />
        <StatTile label={t('payments_total')} value={dh(cashSummary(todaysPay).total)} />
        <StatTile label={t('remaining')} value={num(units)} sub={t('stock')} />
        <StatTile label={t('nav_deliveries')} value={num(orders.filter((o) => o.vehicle_id === v.id && o.status === 'validee').length)} sub={t('to_deliver')} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t('stock')} className="lg:col-span-2"><StockTable vehicle={v} /></Card>
        <div className="space-y-4">
          <CashCard payments={todaysPay} />
          <Card title={t('sales_today')}>
            {todaysOrders.length ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {todaysOrders.map((o) => (
                  <li key={o.id} className="flex justify-between gap-2 py-1.5">
                    <Link to={`/orders/${o.id}`} className="min-w-0 truncate text-brand-700">{customers.find((c) => c.id === o.customer_id)?.name}</Link>
                    <span className="tabular-nums">{dh(o.total_ttc)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">{t('empty')}</p>}
          </Card>
        </div>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------- livraisons */

function DeliverModal({ order, vehicle, onClose }: { order: Order; vehicle: Vehicle; onClose: () => void }) {
  const { me, company } = useMe()
  const { t, dh, productName } = useI18n()
  const products = useTable('products')
  const moves = useTable('stock_moves')
  const customers = useTable('customers')
  const [payment, setPayment] = useState(emptyPayment(order.total_ttc))
  const [signature, setSignature] = useState<string | null>(null)
  const [error, setError] = useState('')
  const missing = shortages(order.lines, vanStock(moves, vehicle.id))
  const submit = () => {
    if (company.signature_required && !signature) return setError(t('signature_missing'))
    if (payment.method !== 'especes' && payment.amount > 0 && !payment.reference.trim()) return setError(t('pay_reference'))
    const r = deliverOrder(me, order, vehicle, payment, signature)
    if ('error' in r) return setError(t('not_enough_stock'))
    onClose()
    void notify('✓ ' + t('delivered_ok'))
  }
  return (
    <Modal open onClose={onClose} wide title={`${t('deliver')} ${order.number} · ${customers.find((c) => c.id === order.customer_id)?.name}`} footer={<>
      <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
      <Button disabled={missing.length > 0} onClick={submit}>🚚 {t('deliver')}</Button>
    </>}>
      <div className="space-y-4">
        <ul className="divide-y divide-slate-100 text-sm">
          {order.lines.map((l) => (
            <li key={l.product_id} className="flex justify-between gap-2 py-1.5">
              <span>{productName(products.find((p) => p.id === l.product_id))} × {l.qty}{l.free_qty > 0 && <span className="text-emerald-700"> +{l.free_qty}</span>}</span>
              <span className="tabular-nums">{dh(lineHT(l))}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between rounded-lg bg-slate-50 p-3 font-bold tabular-nums"><span>{t('total_ttc')}</span><span>{dh(order.total_ttc)}</span></div>
        {missing.map((s) => <p key={s.product_id} className="rounded-lg bg-red-50 p-2 text-sm text-red-800">⚠ {t('not_enough_stock')} : {s.name} — {s.wanted} / {s.available}</p>)}
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="mb-2 text-sm font-semibold">💰 {t('payment')}</div>
          <PaymentFields value={payment} onChange={setPayment} total={order.total_ttc} />
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">{t('signature')}{company.signature_required && <span className="text-red-600"> *</span>}</span>
          <SignaturePad value={signature} onChange={setSignature} />
        </div>
        {error && <p className="text-sm font-medium text-red-700">{error}</p>}
      </div>
    </Modal>
  )
}

export function DeliveriesPage() {
  const { me } = useMe()
  const { t, dh, dateFmt } = useI18n()
  const vehicles = useTable('vehicles')
  const orders = useTable('orders')
  const customers = useTable('customers')
  const [current, setCurrent] = useState<Order | null>(null)
  const v = myVehicle(me, vehicles)
  if (!v) return <Empty>{t('no_vehicle')}</Empty>
  const todo = orders.filter((o) => o.vehicle_id === v.id && o.status === 'validee').sort((a, b) => (a.delivery_date ?? '').localeCompare(b.delivery_date ?? ''))
  const done = orders.filter((o) => o.vehicle_id === v.id && o.status === 'livree' && o.delivered_at && isToday(o.delivered_at))
  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_deliveries')} subtitle={`${v.name} · ${todo.length} ${t('to_deliver').toLowerCase()}`} />
      {todo.length ? (
        <ul className="space-y-2">
          {todo.map((o) => {
            const c = customers.find((x) => x.id === o.customer_id)
            return (
              <li key={o.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{c?.name}</div>
                  <div className="truncate text-xs text-slate-500">{o.number} · {c?.address} · {t('delivery_date')} {dateFmt(o.delivery_date)}</div>
                  <div className="text-sm font-semibold tabular-nums">{dh(o.total_ttc)}</div>
                </div>
                {c?.lat != null && <a target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">🧭</a>}
                <Button onClick={() => setCurrent(o)}>🚚 {t('deliver')}</Button>
              </li>
            )
          })}
        </ul>
      ) : <Empty>{t('nothing_to_deliver')}</Empty>}
      {done.length > 0 && (
        <Card title={`✓ ${t('st_livree')} · ${t('today')}`}>
          <ul className="divide-y divide-slate-100 text-sm">
            {done.map((o) => <li key={o.id} className="flex justify-between py-1.5"><Link className="text-brand-700" to={`/orders/${o.id}`}>{o.number} · {customers.find((c) => c.id === o.customer_id)?.name}</Link><span className="tabular-nums">{dh(o.total_ttc)}</span></li>)}
          </ul>
        </Card>
      )}
      {current && <DeliverModal order={current} vehicle={v} onClose={() => setCurrent(null)} />}
    </div>
  )
}

/* ------------------------------------------- back-office : camions & stock */

export function VehiclesPage() {
  const { me } = useMe()
  const { t, dateFmt, productName } = useI18n()
  const vehicles = useTable('vehicles')
  const users = useTable('users')
  const products = useTable('products')
  const moves = useTable('stock_moves')
  const [sel, setSel] = useState(vehicles[0]?.id ?? '')
  const [loadOpen, setLoadOpen] = useState<null | 'chargement' | 'ajustement'>(null)
  const [qty, setQty] = useState<Record<string, number>>({})
  const [edit, setEdit] = useState<(Omit<Vehicle, 'id'> & { id?: string }) | null>(null)
  const v = vehicles.find((x) => x.id === sel)
  const drivers = users.filter((u) => u.role === 'sales' || u.role === 'driver')
  const history = moves.filter((m) => m.vehicle_id === sel).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 60)

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_vehicles')} actions={<Button onClick={() => setEdit({ company_id: me.company_id, name: '', plate: '', driver_id: null, active: true })}>+ {t('add')}</Button>} />
      <div className="grid gap-2 md:grid-cols-3">
        {vehicles.map((x) => (
          <button key={x.id} onClick={() => setSel(x.id)} className={`rounded-xl border bg-white p-3 text-start shadow-sm ${sel === x.id ? 'border-brand-600 ring-2 ring-brand-100' : 'border-slate-200'}`}>
            <div className="flex justify-between gap-2"><span className="font-semibold">🚚 {x.name}</span>{!x.active && <Badge>{t('inactive')}</Badge>}</div>
            <div className="text-xs text-slate-500">{x.plate} · {users.find((u) => u.id === x.driver_id)?.name ?? '—'}</div>
          </button>
        ))}
      </div>
      {v && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title={`${t('stock')} · ${v.name}`} className="lg:col-span-2" action={<div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setEdit(v)}>{t('edit')}</Button>
            <Button size="sm" variant="secondary" onClick={() => { setQty({}); setLoadOpen('ajustement') }}>{t('adjust')}</Button>
            <Button size="sm" onClick={() => { setQty({}); setLoadOpen('chargement') }}>+ {t('load_truck')}</Button>
          </div>}>
            <StockTable vehicle={v} />
          </Card>
          <Card title={t('movements')}>
            <ul className="max-h-[28rem] divide-y divide-slate-100 overflow-y-auto text-sm">
              {history.map((m) => (
                <li key={m.id} className="flex justify-between gap-2 py-1.5">
                  <span className="min-w-0"><span className="block truncate">{productName(products.find((p) => p.id === m.product_id))}</span><span className="text-xs text-slate-500">{t(`mv_${m.type}` as TKey)} · {dateFmt(m.created_at, true)}</span></span>
                  <span className={`shrink-0 font-semibold tabular-nums ${m.qty < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{m.qty > 0 ? '+' : ''}{m.qty}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {loadOpen && v && (
        <Modal open wide onClose={() => setLoadOpen(null)} title={`${t(loadOpen === 'chargement' ? 'load_truck' : 'adjust')} · ${v.name}`} footer={<>
          <Button variant="secondary" onClick={() => setLoadOpen(null)}>{t('cancel')}</Button>
          <Button onClick={() => { loadVehicle(me, v.id, Object.entries(qty).map(([product_id, q]) => ({ product_id, qty: q })), loadOpen); setLoadOpen(null) }}>{t('save')}</Button>
        </>}>
          {loadOpen === 'ajustement' && <p className="mb-2 text-xs text-slate-500">+ / − (ex. -2 = casse)</p>}
          <ul className="grid gap-1.5 md:grid-cols-2">
            {products.filter((p) => p.active).map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-sm">
                <ProductImage src={p.image} className="h-8 w-8 text-lg" />
                <span className="min-w-0 flex-1 truncate">{productName(p)}</span>
                <input type="number" step={1} min={loadOpen === 'chargement' ? 0 : undefined} value={qty[p.id] || ''} placeholder="0" className="w-20 py-1 text-end"
                  onChange={(e) => setQty({ ...qty, [p.id]: Math.trunc(Number(e.target.value)) })} />
              </li>
            ))}
          </ul>
        </Modal>
      )}

      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? t('edit') : t('new')} footer={<>
          <Button variant="secondary" onClick={() => setEdit(null)}>{t('cancel')}</Button>
          <Button disabled={!edit.name} onClick={() => {
            if (edit.id) update('vehicles', edit.id, edit)
            else setSel(insert('vehicles', edit).id)
            setEdit(null)
          }}>{t('save')}</Button>
        </>}>
          <div className="grid gap-3">
            <Field label={`${t('name')} *`}><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={t('plate')}><input value={edit.plate} onChange={(e) => setEdit({ ...edit, plate: e.target.value })} /></Field>
            <Field label={t('driver')}>
              <select value={edit.driver_id ?? ''} onChange={(e) => setEdit({ ...edit, driver_id: e.target.value || null })}>
                <option value="">—</option>
                {drivers.map((u) => <option key={u.id} value={u.id}>{u.name} ({t(`role_${u.role}` as TKey)})</option>)}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> {t('active')}</label>
          </div>
        </Modal>
      )}
    </div>
  )
}

/* ----------------------------------------------- back-office : encaissements */

export function PaymentsPage() {
  const { t, dh, dateFmt } = useI18n()
  const payments = useTable('payments')
  const customers = useTable('customers')
  const users = useTable('users')
  const orders = useTable('orders')
  const [method, setMethod] = useState('')
  const [from, setFrom] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10) })
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10))
  const rows = payments
    .filter((p) => (!method || p.method === method) && p.created_at.slice(0, 10) >= from && p.created_at.slice(0, 10) <= to)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  const c = cashSummary(rows)
  const cust = (id: string) => customers.find((x) => x.id === id)?.name ?? '—'
  const who = (id: string) => users.find((u) => u.id === id)?.name ?? '—'
  const today = new Date().toISOString().slice(0, 10)
  const dueSoon = payments.filter((p) => p.due_date && p.due_date >= today).sort((a, b) => a.due_date!.localeCompare(b.due_date!)).slice(0, 8)

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_payments')} subtitle={`${rows.length}`} actions={
        <Button variant="secondary" onClick={() => downloadCsv('encaissements.csv', ['Date', 'Client', 'Mode', 'Montant', 'Référence', 'Échéance', 'Commande', 'Encaissé par'], rows.map((p) => [p.created_at.slice(0, 10), cust(p.customer_id), p.method, p.amount, p.reference, p.due_date, orders.find((o) => o.id === p.order_id)?.number, who(p.created_by)]))}>⬇ CSV</Button>
      } />
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <span>→</span>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">{t('pay_method')} : {t('all')}</option>
          {PAY_METHODS.map((m) => <option key={m} value={m}>{t(`pm_${m}` as TKey)}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label={t('payments_total')} value={dh(c.total)} />
        {PAY_METHODS.map((m) => <StatTile key={m} label={t(`pm_${m}` as TKey)} value={dh(c.by[m])} />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ResponsiveTable
            rows={rows.slice(0, 300)}
            rowKey={(p) => p.id}
            columns={[
              { header: t('date'), cell: (p) => dateFmt(p.created_at, true) },
              { header: t('customer'), cell: (p) => <Link className="text-brand-700 hover:underline" to={`/customers/${p.customer_id}`}>{cust(p.customer_id)}</Link> },
              { header: t('pay_method'), cell: (p) => <Badge>{t(`pm_${p.method}` as TKey)}</Badge> },
              { header: t('pay_reference'), cell: (p) => <span className="text-xs text-slate-500">{p.reference}{p.due_date && ` · ${dateFmt(p.due_date)}`}</span> },
              { header: t('amount'), cell: (p) => dh(p.amount), className: 'text-end tabular-nums' },
            ]}
            mobile={(p) => (
              <div className="flex justify-between gap-2">
                <div className="min-w-0"><div className="truncate font-medium">{cust(p.customer_id)}</div><div className="text-xs text-slate-500">{dateFmt(p.created_at, true)} · {t(`pm_${p.method}` as TKey)}</div></div>
                <div className="shrink-0 font-semibold tabular-nums">{dh(p.amount)}</div>
              </div>
            )}
          />
        </div>
        <Card title={`${t('due_date')} · ${t('pm_cheque')} / ${t('pm_effet')}`}>
          {dueSoon.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {dueSoon.map((p) => <li key={p.id} className="flex justify-between gap-2 py-1.5"><span className="min-w-0 truncate">{dateFmt(p.due_date)} · {cust(p.customer_id)}</span><span className="tabular-nums">{dh(p.amount)}</span></li>)}
            </ul>
          ) : <p className="text-sm text-slate-500">{t('empty')}</p>}
        </Card>
      </div>
    </div>
  )
}
