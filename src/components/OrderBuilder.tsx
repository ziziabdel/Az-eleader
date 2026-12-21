import { useEffect, useMemo, useState } from 'react'
import { useTable } from '../lib/db'
import { useI18n } from '../lib/i18n'
import { createOrder } from '../lib/orders'
import { activePromotions, basePriceFor, buildLine, exceedsCredit, lineHT, orderTotals, vatBreakdown } from '../lib/pricing'
import { useMe } from '../lib/session'
import type { Customer, Order, Vehicle } from '../lib/types'
import { directSale, shortages, vanStock } from '../lib/van'
import { emptyPayment, PaymentFields } from './Payment'
import { Badge, Button, Field, Modal, SignaturePad } from './ui'

type Cart = Record<string, { qty: number; discount: number }>

function useStoredCart(key: string): [Cart, (c: Cart) => void] {
  const [cart, setCart] = useState<Cart>(() => JSON.parse(localStorage.getItem(key) || '{}'))
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(cart))
  }, [key, cart])
  return [cart, setCart]
}

export function ProductImage({ src, className = 'h-12 w-12 text-3xl' }: { src: string; className?: string }) {
  if (/^(https?:|data:|\/)/.test(src)) return <img src={src} alt="" className={`${className} rounded-lg object-cover`} />
  return <div className={`${className} flex shrink-0 items-center justify-center rounded-lg bg-slate-100`} aria-hidden>{src || '📦'}</div>
}

function Stepper({ value, onChange, step = 1 }: { value: number; onChange: (n: number) => void; step?: number }) {
  return (
    <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white">
      <button type="button" className="h-9 w-9 text-lg text-slate-600 hover:bg-slate-100" onClick={() => onChange(Math.max(0, value - step))} aria-label="-">−</button>
      <input
        inputMode="numeric"
        value={value || ''}
        placeholder="0"
        onChange={(e) => onChange(Math.max(0, parseInt(e.target.value.replace(/\D/g, '') || '0', 10)))}
        className="h-9 w-12 rounded-none border-0 p-0 text-center tabular-nums focus:ring-0"
      />
      <button type="button" className="h-9 w-9 text-lg text-brand-700 hover:bg-brand-50" onClick={() => onChange(value + step)} aria-label="+">+</button>
    </div>
  )
}

export function OrderBuilder({ customer, mode, visitId, onDone, vehicle }: {
  customer: Customer
  mode: 'field' | 'portal'
  visitId?: string
  onDone: (o: Order) => void
  /** camion du commercial : permet la vente directe depuis son stock */
  vehicle?: Vehicle
}) {
  const { me, company } = useMe()
  const { t, dh, productName, lang } = useI18n()
  const products = useTable('products')
  const categories = useTable('categories')
  const productPrices = useTable('product_prices')
  const promotions = useTable('promotions')
  const moves = useTable('stock_moves')
  const [direct, setDirect] = useState(!!vehicle)
  const van = direct && vehicle ? vanStock(moves, vehicle.id) : null
  const [payment, setPayment] = useState(emptyPayment())
  const ctx = { productPrices, promotions }

  const [cart, setCart] = useStoredCart(`dt:cart:${me.id}:${customer.id}:${visitId ?? 'portal'}`)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('')
  const [review, setReview] = useState(false)
  const [signature, setSignature] = useState<string | null>(null)
  const [comment, setComment] = useState('')
  const [delivery, setDelivery] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return d.toISOString().slice(0, 10)
  })
  const [error, setError] = useState('')

  const maxDiscount = me.role === 'manager' || me.role === 'admin' ? company.max_discount_manager : mode === 'field' ? company.max_discount_sales : 0
  const list = products.filter(
    (p) => p.active && (!cat || p.category_id === cat) &&
      (!q || `${p.name_fr} ${p.name_ar} ${p.name_en} ${p.ref} ${p.brand} ${p.barcode}`.toLowerCase().includes(q.toLowerCase())),
  )

  const lines = useMemo(
    () => Object.entries(cart)
      .filter(([, v]) => v.qty > 0)
      .map(([pid, v]) => {
        const p = products.find((x) => x.id === pid)
        return p ? buildLine(p, v.qty, customer, ctx, v.discount) : null
      })
      .filter((l): l is NonNullable<typeof l> => !!l),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cart, products, customer, productPrices, promotions],
  )
  const totals = orderTotals(lines)
  const overCredit = exceedsCredit(customer, totals.total_ttc)

  const setQty = (pid: string, qty: number) => setCart({ ...cart, [pid]: { qty, discount: cart[pid]?.discount ?? 0 } })
  const setDiscount = (pid: string, d: number) => setCart({ ...cart, [pid]: { qty: cart[pid]?.qty ?? 0, discount: Math.min(maxDiscount, Math.max(0, d)) } })

  const submit = () => {
    if (!lines.length) return setError(t('cart_empty'))
    if (mode === 'field' && company.signature_required && !signature) return setError(t('signature_missing'))
    if (van && vehicle) {
      if (payment.method !== 'especes' && payment.amount > 0 && !payment.reference.trim()) return setError(t('pay_reference'))
      const res = directSale({ me, customer, vehicle, lines, payment, visitId, signature, comment })
      if (res.error === 'stock') return setError(t('not_enough_stock'))
      if (res.error === 'credit') return setError(t('min_cash', { n: dh(res.min ?? 0) }))
      setCart({})
      setReview(false)
      return onDone(res.order!)
    }
    const order = createOrder({ me, customer, lines, source: mode === 'field' ? 'terrain' : 'portail', visitId, signature, comment, deliveryDate: delivery })
    setCart({})
    setReview(false)
    onDone(order)
  }

  return (
    <div>
      {vehicle && mode === 'field' && (
        <div className="mb-2 inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
          {[true, false].map((d) => (
            <button key={String(d)} onClick={() => setDirect(d)} className={`rounded-md px-3 py-1.5 text-xs font-medium ${direct === d ? 'bg-brand-700 text-white' : 'text-slate-600'}`}>
              {d ? '🚚 ' + t('mode_vente_directe') : '🗓 ' + t('mode_prevente')}
            </button>
          ))}
        </div>
      )}
      <div className="sticky top-0 z-10 -mx-1 space-y-2 bg-slate-50/95 px-1 pb-2 pt-1 backdrop-blur md:static md:bg-transparent">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} className="w-full" />
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button onClick={() => setCat('')} className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${!cat ? 'bg-brand-700 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{t('all')}</button>
          {categories.map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)} className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${cat === c.id ? 'bg-brand-700 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{c.name}</button>
          ))}
        </div>
      </div>

      <ul className="grid gap-2 md:grid-cols-2">
        {list.map((p) => {
          const promos = activePromotions(p.id, ctx)
          const price = basePriceFor(p, customer, ctx)
          const qty = cart[p.id]?.qty ?? 0
          return (
            <li key={p.id} className={`flex items-center gap-3 rounded-xl border bg-white p-3 ${qty ? 'border-brand-500 ring-1 ring-brand-100' : 'border-slate-200'}`}>
              <ProductImage src={p.image} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{productName(p)}</div>
                <div className="text-xs text-slate-500">{p.ref} · {p.brand} · ×{p.pack_size}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="font-semibold tabular-nums">{dh(price)}</span>
                  <span className="text-xs text-slate-400">HT · {t('vat')} {p.vat}%</span>
                  {promos.map((pr) => <Badge key={pr.id} tone="amber">🏷 {pr.type === 'percent' ? `-${pr.percent}%` : `${pr.buy_qty}+${pr.free_qty}`}</Badge>)}
                  {van && <Badge tone={(van.get(p.id) ?? 0) > 0 ? 'teal' : 'red'}>🚚 {van.get(p.id) ?? 0} {t('available')}</Badge>}
                </div>
              </div>
              <Stepper value={qty} onChange={(n) => setQty(p.id, n)} />
            </li>
          )
        })}
      </ul>

      {/* barre panier */}
      <div className="sticky bottom-20 z-20 mt-4 md:bottom-4">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-900 px-4 py-3 text-white shadow-lg">
          <div className="text-sm">
            <div className="font-semibold tabular-nums">{dh(totals.total_ttc)} <span className="text-xs font-normal text-slate-300">TTC</span></div>
            <div className="text-xs text-slate-300">{lines.length} {t('lines')}</div>
          </div>
          <Button onClick={() => { setError(''); setPayment(emptyPayment(totals.total_ttc)); setReview(true) }} disabled={!lines.length} className="bg-accent text-slate-900 hover:bg-amber-400">
            {t('see_cart')} →
          </Button>
        </div>
      </div>

      <Modal
        open={review}
        onClose={() => setReview(false)}
        title={`${t('order')} · ${customer.name}`}
        wide
        footer={<>
          <Button variant="secondary" onClick={() => setReview(false)}>{t('back')}</Button>
          <Button onClick={submit}>{t('send_order')}</Button>
        </>}
      >
        <div className="space-y-4">
          <ul className="divide-y divide-slate-100">
            {lines.map((l) => {
              const p = products.find((x) => x.id === l.product_id)!
              return (
                <li key={l.product_id} className="flex flex-wrap items-center gap-3 py-2">
                  <ProductImage src={p.image} className="h-10 w-10 text-2xl" />
                  <div className="min-w-[10rem] flex-1">
                    <div className="truncate text-sm font-medium">{productName(p)}</div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {dh(l.unit_price)} × {l.qty}
                      {l.free_qty > 0 && <span className="ms-2 font-medium text-emerald-700">+{l.free_qty} {t('free')}</span>}
                    </div>
                  </div>
                  {maxDiscount > 0 && (
                    <label className="flex items-center gap-1 text-xs text-slate-500">
                      {t('discount')}
                      <input type="number" min={0} max={maxDiscount} value={l.discount || ''} placeholder="0"
                        onChange={(e) => setDiscount(l.product_id, Number(e.target.value))} className="w-16 px-2 py-1" />
                    </label>
                  )}
                  <Stepper value={l.qty} onChange={(n) => setQty(l.product_id, n)} />
                  <div className="w-24 text-end text-sm font-semibold tabular-nums">{dh(lineHT(l))}</div>
                </li>
              )
            })}
          </ul>
          {maxDiscount > 0 && <p className="text-xs text-slate-500">{t('discount_capped', { n: maxDiscount })}</p>}

          <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm tabular-nums">
            <div className="flex justify-between"><span>{t('total_ht')}</span><span>{dh(totals.total_ht)}</span></div>
            {vatBreakdown(lines).map(([rate, v]) => (
              <div key={rate} className="flex justify-between text-xs text-slate-500"><span>{t('vat')} {rate}% ({t('base')} {dh(v.base)})</span><span>{dh(v.vat)}</span></div>
            ))}
            <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-bold"><span>{t('total_ttc')}</span><span>{dh(totals.total_ttc)}</span></div>
          </div>

          {van && shortages(lines, van).map((s) => (
            <p key={s.product_id} className="rounded-lg bg-red-50 p-2 text-sm text-red-800">⚠ {t('not_enough_stock')} : {s.name} — {s.wanted} / {s.available}</p>
          ))}
          {van && (
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="mb-2 text-sm font-semibold">💰 {t('payment')}</div>
              <PaymentFields value={payment} onChange={setPayment} total={totals.total_ttc} />
            </div>
          )}
          {overCredit && !van && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              ⚠ {t('credit_warning', { a: dh(customer.balance + totals.total_ttc), b: dh(customer.credit_limit) })}
            </p>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {!van && <Field label={t('delivery_date')}><input type="date" value={delivery} onChange={(e) => setDelivery(e.target.value)} lang={lang} /></Field>}
            <Field label={t('comment')}><input value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
          </div>

          {mode === 'field' && (
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-slate-700">{t('signature')}{company.signature_required && <span className="text-red-600"> *</span>}</span>
              <SignaturePad value={signature} onChange={setSignature} />
            </div>
          )}
          {error && <p className="text-sm font-medium text-red-700">{error}</p>}
        </div>
      </Modal>
    </div>
  )
}
