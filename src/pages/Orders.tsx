import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ProductImage } from '../components/OrderBuilder'
import { ask, Badge, Button, Card, downloadCsv, Empty, OrderStatusBadge, PageHeader, ResponsiveTable, SearchBox } from '../components/ui'
import { byId, update, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { NEXT_STATUS, setOrderStatus, visibleOrders } from '../lib/orders'
import { lineHT, vatBreakdown } from '../lib/pricing'
import { useMe } from '../lib/session'
import type { OrderStatus } from '../lib/types'

const STATUSES: OrderStatus[] = ['envoyee', 'a_valider', 'validee', 'refusee', 'livree', 'annulee']

export function OrdersList() {
  const { me } = useMe()
  const { t, dh, dateFmt } = useI18n()
  const orders = useTable('orders')
  const customers = useTable('customers')
  const users = useTable('users')
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const status = params.get('status') ?? ''
  const [source, setSource] = useState('')
  const [rep, setRep] = useState('')
  const nav = useNavigate()

  const cust = (id: string) => customers.find((c) => c.id === id)
  const userName = (id: string | null) => users.find((u) => u.id === id)?.name ?? '—'
  const rows = visibleOrders(me, orders)
    .filter((o) => !status || (status === 'todo' ? o.status === 'envoyee' || o.status === 'a_valider' : o.status === status))
    .filter((o) => !source || o.source === source)
    .filter((o) => !rep || o.sales_id === rep)
    .filter((o) => !q || `${o.number} ${cust(o.customer_id)?.name}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  const exportCsv = () =>
    downloadCsv(`commandes-${new Date().toISOString().slice(0, 10)}.csv`,
      ['N°', 'Date', 'Client', 'ICE', 'Commercial', 'Origine', 'Statut', 'Total HT', 'TVA', 'Total TTC', 'Produit', 'Qté', 'Gratuit', 'PU HT', 'Remise %'],
      rows.flatMap((o) => o.lines.map((l) => [o.number, o.created_at.slice(0, 10), cust(o.customer_id)?.name, cust(o.customer_id)?.ice, userName(o.sales_id), o.source, o.status, o.total_ht, o.total_vat, o.total_ttc, l.name, l.qty, l.free_qty, l.unit_price, l.discount])))

  const isStaff = me.role === 'admin' || me.role === 'manager'
  return (
    <div>
      <PageHeader
        title={me.role === 'admin' || me.role === 'manager' ? t('nav_orders') : t('nav_my_orders')}
        subtitle={`${rows.length} ${t('nav_orders').toLowerCase()}`}
        actions={<Button variant="secondary" onClick={exportCsv}>⬇ {t('export_csv')}</Button>}
      />
      <div className="mb-3 flex flex-wrap gap-2">
        <SearchBox value={q} onChange={setQ} />
        <select value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})}>
          <option value="">{t('status')} : {t('all')}</option>
          {isStaff && <option value="todo">⚠ {t('orders_to_approve')}</option>}
          {STATUSES.map((s) => <option key={s} value={s}>{t(`st_${s}` as TKey)}</option>)}
        </select>
        {me.role !== 'customer' && (
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">{t('source')} : {t('all')}</option>
            <option value="terrain">{t('src_terrain')}</option>
            <option value="portail">{t('src_portail')}</option>
          </select>
        )}
        {isStaff && (
          <select value={rep} onChange={(e) => setRep(e.target.value)}>
            <option value="">{t('sales_rep')} : {t('all')}</option>
            {users.filter((u) => u.role === 'sales').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}
      </div>
      <ResponsiveTable
        rows={rows.slice(0, 300)}
        rowKey={(o) => o.id}
        onRowClick={(o) => nav(`/orders/${o.id}`)}
        columns={[
          { header: t('order_number'), cell: (o) => <span className="font-medium">{o.number}</span> },
          { header: t('date'), cell: (o) => dateFmt(o.created_at, true) },
          { header: t('customer'), cell: (o) => cust(o.customer_id)?.name },
          { header: t('sales_rep'), cell: (o) => userName(o.sales_id) },
          { header: t('source'), cell: (o) => <Badge tone={o.source === 'portail' ? 'blue' : 'gray'}>{t(`src_${o.source}` as TKey)}</Badge> },
          { header: t('total_ttc'), cell: (o) => dh(o.total_ttc), className: 'text-end tabular-nums' },
          { header: t('status'), cell: (o) => <OrderStatusBadge status={o.status} /> },
        ]}
        mobile={(o) => (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate font-medium">{cust(o.customer_id)?.name}</div>
              <div className="text-xs text-slate-500">{o.number} · {dateFmt(o.created_at, true)} · {t(`src_${o.source}` as TKey)}</div>
            </div>
            <div className="shrink-0 text-end">
              <div className="font-semibold tabular-nums">{dh(o.total_ttc)}</div>
              <OrderStatusBadge status={o.status} />
            </div>
          </div>
        )}
      />
      {rows.length > 300 && <p className="mt-2 text-xs text-slate-500">300 / {rows.length} — {t('export_csv')}</p>}
    </div>
  )
}

export function OrderDetail() {
  const { id } = useParams()
  const { me, company } = useMe()
  const { t, dh, dateFmt, productName } = useI18n()
  const orders = useTable('orders')
  const products = useTable('products')
  const vehicles = useTable('vehicles')
  const payments = useTable('payments')
  useTable('customers')
  const nav = useNavigate()
  const order = orders.find((o) => o.id === id)
  if (!order || !visibleOrders(me, [order]).length) return <Empty />
  const customer = byId('customers', order.customer_id)
  const rep = byId('users', order.sales_id)
  const isStaff = me.role === 'admin' || me.role === 'manager'
  const next = NEXT_STATUS[order.status]

  const act = async (s: OrderStatus) => {
    let reason = ''
    if (s === 'refusee' || s === 'annulee') {
      const r = await ask(`${t(s === 'refusee' ? 'reject' : 'cancel_order')} · ${t('reason')}`, { input: true, danger: true })
      if (r === null) return
      reason = r
    }
    setOrderStatus(order, s, reason)
  }

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title={<span className="flex items-center gap-2">{order.number} <OrderStatusBadge status={order.status} /></span>}
          subtitle={`${dateFmt(order.created_at, true)} · ${t(`src_${order.source}` as TKey)}`}
          actions={<>
            <Button variant="ghost" onClick={() => nav(-1)}>← {t('back')}</Button>
            <Button variant="secondary" onClick={() => window.print()}>🖨 {t('print')}</Button>
            {isStaff && next.includes('validee') && <Button onClick={() => act('validee')}>✓ {t('approve')}</Button>}
            {isStaff && next.includes('refusee') && <Button variant="danger" onClick={() => act('refusee')}>{t('reject')}</Button>}
            {isStaff && next.includes('livree') && <Button onClick={() => act('livree')}>🚚 {t('mark_delivered')}</Button>}
            {(isStaff || (order.status === 'envoyee' && order.created_by === me.id)) && next.includes('annulee') && <Button variant="danger" onClick={() => act('annulee')}>{t('cancel_order')}</Button>}
            {me.role === 'customer' && <Button variant="secondary" onClick={() => {
              const key = `dt:cart:${me.id}:${order.customer_id}:portal`
              localStorage.setItem(key, JSON.stringify(Object.fromEntries(order.lines.map((l) => [l.product_id, { qty: l.qty, discount: 0 }]))))
              nav('/catalog')
            }}>↻ {t('reorder')}</Button>}
          </>}
        />
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={order.mode === 'vente_directe' ? 'amber' : 'gray'}>{order.mode === 'vente_directe' ? '🚚 ' + t('mode_vente_directe') : t('mode_prevente')}</Badge>
          {isStaff && order.status === 'validee' && order.mode !== 'vente_directe' ? (
            <label className="flex items-center gap-2">{t('delivery_vehicle')}
              <select value={order.vehicle_id ?? ''} onChange={(e) => update('orders', order.id, { vehicle_id: e.target.value || null })} className="py-1">
                <option value="">—</option>
                {vehicles.filter((v) => v.active).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </label>
          ) : order.vehicle_id && <span className="text-slate-500">🚚 {vehicles.find((v) => v.id === order.vehicle_id)?.name}{order.delivered_at && ` · ${t('st_livree')} ${dateFmt(order.delivered_at, true)}`}</span>}
        </div>
        {payments.some((p) => p.order_id === order.id) && (
          <p className="mb-3 text-sm text-emerald-800">💰 {payments.filter((p) => p.order_id === order.id).map((p) => `${t(`pm_${p.method}` as TKey)} ${dh(p.amount)}`).join(' · ')}</p>
        )}
        {order.status_reason && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t('reason')} : {order.status_reason === 'credit_limit' ? t('credit_exceeded') : order.status_reason}</p>}
      </div>

      {/* bon de commande imprimable */}
      <Card className="print-full">
        <div className="mb-4 flex flex-wrap justify-between gap-4 text-sm">
          <div>
            <div className="text-lg font-bold">{company.name}</div>
            <div className="text-slate-500">{company.city} · {company.phone}</div>
            <div className="text-slate-500">ICE {company.ice}</div>
          </div>
          <div className="text-end">
            <div className="text-lg font-bold">{t('delivery_note')} {order.number}</div>
            <div className="text-slate-500">{dateFmt(order.created_at, true)}</div>
            {order.delivery_date && <div className="text-slate-500">{t('delivery_date')} : {dateFmt(order.delivery_date)}</div>}
          </div>
        </div>
        <div className="mb-4 grid gap-2 rounded-lg bg-slate-50 p-3 text-sm md:grid-cols-2">
          <div>
            <div className="font-semibold">{customer?.name}</div>
            <div className="text-slate-500">{customer?.address}, {customer?.city}</div>
            <div className="text-slate-500">ICE {customer?.ice} · {customer?.phone}</div>
          </div>
          <div className="md:text-end">
            <div>{t('sales_rep')} : {rep?.name ?? '—'}</div>
            {order.comment && <div className="text-slate-500">{t('comment')} : {order.comment}</div>}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="py-2 text-start">{t('nav_products')}</th>
                <th className="py-2 text-end">{t('qty')}</th>
                <th className="py-2 text-end">{t('unit_price')}</th>
                <th className="py-2 text-end">{t('discount')}</th>
                <th className="py-2 text-end">{t('vat')}</th>
                <th className="py-2 text-end">{t('total_ht')}</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {order.lines.map((l) => {
                const p = products.find((x) => x.id === l.product_id)
                return (
                  <tr key={l.product_id} className="border-b border-slate-100">
                    <td className="py-2">
                      <div className="flex items-center gap-2">
                        <span className="no-print"><ProductImage src={p?.image ?? ''} className="h-8 w-8 text-xl" /></span>
                        <span>{p ? productName(p) : l.name}{l.free_qty > 0 && <span className="ms-1 text-emerald-700">(+{l.free_qty} {t('free')})</span>}</span>
                      </div>
                    </td>
                    <td className="py-2 text-end">{l.qty}</td>
                    <td className="py-2 text-end">{dh(l.unit_price)}</td>
                    <td className="py-2 text-end">{l.discount ? `${l.discount} %` : '—'}</td>
                    <td className="py-2 text-end">{l.vat} %</td>
                    <td className="py-2 text-end">{dh(lineHT(l))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            {order.signature && (
              <div className="text-xs text-slate-500">
                {t('signature')}
                <img src={order.signature} alt="signature" className="mt-1 h-20 rounded border border-slate-200 bg-white" />
              </div>
            )}
          </div>
          <div className="w-full max-w-xs space-y-1 text-sm tabular-nums">
            <div className="flex justify-between"><span>{t('total_ht')}</span><span>{dh(order.total_ht)}</span></div>
            {vatBreakdown(order.lines).map(([rate, v]) => (
              <div key={rate} className="flex justify-between text-xs text-slate-500"><span>{t('vat')} {rate}%</span><span>{dh(v.vat)}</span></div>
            ))}
            <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-bold"><span>{t('total_ttc')}</span><span>{dh(order.total_ttc)}</span></div>
          </div>
        </div>
      </Card>
      {customer && me.role !== 'customer' && (
        <p className="no-print mt-3 text-sm"><Link className="text-brand-700 underline" to={`/customers/${customer.id}`}>{customer.name} →</Link></p>
      )}
    </div>
  )
}
