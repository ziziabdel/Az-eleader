import { useNavigate } from 'react-router-dom'
import { OrderBuilder } from '../components/OrderBuilder'
import { Badge, Empty, notify, PageHeader } from '../components/ui'
import { useTable } from '../lib/db'
import { useI18n } from '../lib/i18n'
import { activePromotions } from '../lib/pricing'
import { useMe } from '../lib/session'

export function CatalogPage() {
  const { me } = useMe()
  const { t, productName, dateFmt } = useI18n()
  const customers = useTable('customers')
  const products = useTable('products')
  const promotions = useTable('promotions')
  const productPrices = useTable('product_prices')
  const nav = useNavigate()
  const customer = customers.find((c) => c.id === me.customer_id)
  if (!customer) return <Empty />
  const promos = promotions.filter((p) => p.product_ids.some((id) => activePromotions(id, { productPrices, promotions }).some((x) => x.id === p.id)))
  return (
    <div>
      <PageHeader title={t('nav_catalog')} subtitle={customer.name} />
      {promos.length > 0 && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {promos.map((p) => (
            <div key={p.id} className="min-w-56 shrink-0 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 p-3 text-slate-900 shadow-sm">
              <Badge tone="amber">🏷 {t('promotions')}</Badge>
              <div className="mt-1 font-semibold">{p.name}</div>
              <div className="text-xs">{p.product_ids.map((id) => productName(products.find((x) => x.id === id))).join(' · ')}</div>
              <div className="text-xs opacity-80">→ {dateFmt(p.end_date)}</div>
            </div>
          ))}
        </div>
      )}
      <OrderBuilder customer={customer} mode="portal" onDone={async (o) => { await notify(t('order_sent', { n: o.number })); nav(`/orders/${o.id}`) }} />
    </div>
  )
}
