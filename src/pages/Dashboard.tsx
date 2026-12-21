import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarList, ColumnChart, MapView } from '../components/charts'
import { Card, OrderStatusBadge, PageHeader, Progress, Segmented, StatTile } from '../components/ui'
import { useTable } from '../lib/db'
import { useI18n } from '../lib/i18n'
import { revenueOf, visibleOrders } from '../lib/orders'
import { useMe } from '../lib/session'

type PeriodKey = 'today' | '7' | '30' | 'month'

function periodRange(p: PeriodKey): [Date, Date, Date] {
  const end = new Date()
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  if (p === '7') start.setDate(start.getDate() - 6)
  if (p === '30') start.setDate(start.getDate() - 29)
  if (p === 'month') start.setDate(1)
  // période précédente de même durée
  const prevStart = new Date(start.getTime() - (end.getTime() - start.getTime()))
  return [start, end, prevStart]
}

const ymd = (d: Date) => d.toISOString().slice(0, 10)

export default function Dashboard() {
  const { me } = useMe()
  const { t, dh, num, productName, dateFmt } = useI18n()
  const allOrders = useTable('orders')
  const visits = useTable('visits')
  const routes = useTable('routes')
  const users = useTable('users')
  const products = useTable('products')
  const customers = useTable('customers')
  const audits = useTable('audit_responses')
  const targets = useTable('targets')
  const [period, setPeriod] = useState<PeriodKey>('30')
  const [rep, setRep] = useState('')

  const reps = users.filter((u) => u.role === 'sales')
  const scopeSales = me.role === 'sales' ? me.id : rep
  const orders = visibleOrders(me, allOrders).filter((o) => !scopeSales || o.sales_id === scopeSales)
  const [start, end, prevStart] = periodRange(period)
  const inP = orders.filter((o) => new Date(o.created_at) >= start && new Date(o.created_at) <= end)
  const prev = orders.filter((o) => new Date(o.created_at) >= prevStart && new Date(o.created_at) < start)
  const rev = revenueOf(inP)
  const prevRev = revenueOf(prev)
  const delta = prevRev ? ((rev - prevRev) / prevRev) * 100 : 0
  const counted = inP.filter((o) => o.status !== 'refusee' && o.status !== 'annulee')

  const vInP = visits.filter((v) => (!scopeSales || v.sales_id === scopeSales) && v.date >= ymd(start) && v.date <= ymd(end))
  // visites prévues = clients des tournées sur chaque jour de la période
  let planned = 0
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const wd = d.getDay() === 0 ? 7 : d.getDay()
    planned += routes.filter((r) => r.weekday === wd && (!scopeSales || r.sales_id === scopeSales)).reduce((s, r) => s + r.customer_ids.length, 0)
  }
  const withOrder = vInP.filter((v) => allOrders.some((o) => o.visit_id === v.id)).length
  const flagged = vInP.filter((v) => (v.distance_m ?? 0) > 300).length

  const oosAudits = audits.filter((a) => a.survey_id === 'sv1' && (!scopeSales || a.sales_id === scopeSales) && new Date(a.created_at) >= start)
  const oosRate = oosAudits.length ? (oosAudits.filter((a) => a.answers.q1 === 'non').length / oosAudits.length) * 100 : 0
  const toApprove = allOrders.filter((o) => o.status === 'a_valider' || o.status === 'envoyee')

  const daily = useMemo(() => {
    const out: { label: string; value: number }[] = []
    for (let i = 29; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = ymd(d)
      out.push({ label: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`, value: revenueOf(orders.filter((o) => o.created_at.slice(0, 10) === key)) })
    }
    return out
  }, [orders])

  const month = ymd(new Date()).slice(0, 7)
  const byRep = reps.map((r) => {
    const v = revenueOf(allOrders.filter((o) => o.sales_id === r.id && o.created_at.startsWith(month)))
    const tgt = targets.find((x) => x.sales_id === r.id && x.month === month)?.amount
    return { label: r.name, value: v, target: tgt, sub: tgt ? `${num((v / tgt) * 100)} %` : undefined }
  }).sort((a, b) => b.value - a.value)

  const prodMap = new Map<string, number>()
  inP.filter((o) => o.status === 'validee' || o.status === 'livree').forEach((o) => o.lines.forEach((l) => prodMap.set(l.product_id, (prodMap.get(l.product_id) ?? 0) + l.qty * l.unit_price * (1 - l.discount / 100))))
  const top = [...prodMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => ({ label: productName(products.find((p) => p.id === id)), value: v }))

  const myTarget = targets.find((x) => x.sales_id === me.id && x.month === month)?.amount ?? 0
  const myMonthRev = revenueOf(allOrders.filter((o) => o.sales_id === me.id && o.created_at.startsWith(month)))

  const points = useMemo(() => customers.filter((c) => c.lat != null && (!scopeSales || c.sales_id === scopeSales)).map((c) => ({ id: c.id, lat: c.lat!, lng: c.lng!, label: c.name, color: c.balance > c.credit_limit * 0.9 ? '#b45309' : '#0f766e' })), [customers, scopeSales])

  return (
    <div className="space-y-4">
      <PageHeader
        title={me.role === 'sales' ? t('hello', { name: me.name.split(' ')[0] }) : t('nav_dashboard')}
        actions={<>
          {me.role !== 'sales' && (
            <select value={rep} onChange={(e) => setRep(e.target.value)} className="py-1.5">
              <option value="">{t('all')} — {t('sales_rep')}</option>
              {reps.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          )}
          <Segmented value={period} onChange={setPeriod} options={[
            { value: 'today', label: t('today') }, { value: '7', label: '7 j' }, { value: '30', label: t('last_30') }, { value: 'month', label: t('this_month') },
          ]} />
        </>}
      />

      {me.role === 'sales' && (
        <Card title={`${t('target')} · ${month}`}>
          <div className="mb-2 flex items-end justify-between tabular-nums">
            <span className="text-2xl font-bold">{dh(myMonthRev)}</span>
            <span className="text-sm text-slate-500">/ {dh(myTarget)} · {num(myTarget ? (myMonthRev / myTarget) * 100 : 0)} %</span>
          </div>
          <Progress value={myTarget ? (myMonthRev / myTarget) * 100 : 0} />
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t('revenue')} value={dh(rev)} sub={`${delta >= 0 ? '▲' : '▼'} ${num(Math.abs(delta), 1)} % ${t('vs_previous')}`} tone={delta >= 0 ? 'up' : 'down'} />
        <StatTile label={t('orders_count')} value={num(counted.length)} sub={`${t('avg_basket')} : ${dh(counted.length ? rev / Math.max(1, counted.filter((o) => o.status === 'validee' || o.status === 'livree').length) : 0)}`} />
        <StatTile label={t('visits_done')} value={`${num(vInP.length)} / ${num(planned)}`} sub={`${num(planned ? (vInP.length / planned) * 100 : 0)} % · ${flagged} ${t('flagged').toLowerCase()}`} />
        <StatTile label={t('strike_rate')} value={`${num(vInP.length ? (withOrder / vInP.length) * 100 : 0)} %`} sub={`${t('out_of_stock_rate')} : ${num(oosRate)} %`} />
      </div>

      {me.role !== 'sales' && toApprove.length > 0 && (
        <Card title={`${t('orders_to_approve')} (${toApprove.length})`} action={<Link to="/orders?status=todo" className="text-xs text-brand-700 underline">{t('nav_orders')} →</Link>}>
          <ul className="divide-y divide-slate-100">
            {toApprove.slice(0, 5).map((o) => (
              <li key={o.id}>
                <Link to={`/orders/${o.id}`} className="flex items-center justify-between gap-2 py-2 text-sm hover:bg-slate-50">
                  <span className="min-w-0 truncate"><b>{o.number}</b> · {customers.find((c) => c.id === o.customer_id)?.name}</span>
                  <span className="flex shrink-0 items-center gap-2 tabular-nums">{dh(o.total_ttc)} <OrderStatusBadge status={o.status} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={`${t('revenue_trend')} · ${t('last_30')}`} className="lg:col-span-2">
          <ColumnChart data={daily} format={dh} />
        </Card>
        <Card title={t('top_products')}>
          {top.length ? <BarList data={top} format={dh} /> : <p className="text-sm text-slate-500">{t('empty')}</p>}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {me.role !== 'sales' && (
          <Card title={`${t('revenue_by_rep')} · ${t('this_month')} — | = ${t('target').toLowerCase()}`}>
            <BarList data={byRep} format={dh} />
          </Card>
        )}
        <Card title={t('visits_map')}>
          <MapView points={points} height={300} />
        </Card>
        {me.role === 'sales' && (
          <Card title={t('nav_my_orders')}>
            <ul className="divide-y divide-slate-100 text-sm">
              {orders.slice(-6).reverse().map((o) => (
                <li key={o.id} className="flex justify-between gap-2 py-2">
                  <Link to={`/orders/${o.id}`} className="min-w-0 truncate">{dateFmt(o.created_at)} · {customers.find((c) => c.id === o.customer_id)?.name}</Link>
                  <span className="tabular-nums">{dh(o.total_ttc)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  )
}
