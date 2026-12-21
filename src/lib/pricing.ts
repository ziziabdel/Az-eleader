import type { Customer, Order, OrderLine, Product, ProductPrice, Promotion } from './types'

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export interface PricingContext {
  productPrices: ProductPrice[]
  promotions: Promotion[]
  date?: string
}

/** R3 : prix de la catégorie de tarif du client, sinon prix de base. */
export function basePriceFor(product: Product, customer: Customer | undefined, ctx: PricingContext): number {
  if (customer?.price_list_id) {
    const special = ctx.productPrices.find(
      (p) => p.price_list_id === customer.price_list_id && p.product_id === product.id,
    )
    if (special) return special.price
  }
  return product.price
}

export function activePromotions(productId: string, ctx: PricingContext): Promotion[] {
  const d = (ctx.date ?? new Date().toISOString()).slice(0, 10)
  return ctx.promotions.filter(
    (p) => p.active && p.product_ids.includes(productId) && p.start_date <= d && p.end_date >= d,
  )
}

/** R3 : la promotion active passe avant le prix catégorie et le prix de base. */
export function buildLine(
  product: Product,
  qty: number,
  customer: Customer | undefined,
  ctx: PricingContext,
  manualDiscount = 0,
): OrderLine {
  let unit = basePriceFor(product, customer, ctx)
  let free = 0
  let promoId: string | null = null
  for (const promo of activePromotions(product.id, ctx)) {
    if (promo.type === 'percent') {
      unit = round2(unit * (1 - promo.percent / 100))
      promoId = promo.id
    } else if (promo.type === 'free' && promo.buy_qty > 0 && qty >= promo.buy_qty) {
      free = Math.floor(qty / promo.buy_qty) * promo.free_qty
      promoId = promo.id
    }
  }
  return {
    product_id: product.id,
    name: product.name_fr,
    qty,
    unit_price: unit,
    discount: manualDiscount,
    vat: product.vat,
    free_qty: free,
    promo_id: promoId,
  }
}

export function lineHT(l: OrderLine) {
  return round2(l.qty * l.unit_price * (1 - l.discount / 100))
}
/** R2b : TVA calculée par ligne, arrondie au centime. */
export function lineVAT(l: OrderLine) {
  return round2((lineHT(l) * l.vat) / 100)
}

export function orderTotals(lines: OrderLine[]) {
  const total_ht = round2(lines.reduce((s, l) => s + lineHT(l), 0))
  const total_vat = round2(lines.reduce((s, l) => s + lineVAT(l), 0))
  return { total_ht, total_vat, total_ttc: round2(total_ht + total_vat) }
}

export function vatBreakdown(lines: OrderLine[]) {
  const map = new Map<number, { base: number; vat: number }>()
  for (const l of lines) {
    const cur = map.get(l.vat) ?? { base: 0, vat: 0 }
    map.set(l.vat, { base: round2(cur.base + lineHT(l)), vat: round2(cur.vat + lineVAT(l)) })
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0])
}

/** R5 : une commande qui ferait dépasser le plafond de crédit part en validation manager. */
export function exceedsCredit(customer: Customer | undefined, totalTtc: number) {
  if (!customer || customer.credit_limit <= 0) return false
  return customer.balance + totalTtc > customer.credit_limit
}

/** R2 : numéro séquentiel par entreprise et par année : CMD-2026-00001 */
export function nextOrderNumber(orders: Order[], companyId: string, date = new Date()) {
  const year = date.getFullYear()
  const prefix = `CMD-${year}-`
  const max = orders
    .filter((o) => o.company_id === companyId && o.number.startsWith(prefix))
    .reduce((m, o) => Math.max(m, parseInt(o.number.slice(prefix.length), 10) || 0), 0)
  return prefix + String(max + 1).padStart(5, '0')
}

/** Distance en mètres entre deux points GPS (formule de haversine). */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(a)))
}
