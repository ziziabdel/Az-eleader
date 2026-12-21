import { all, byId, insert, isDemo, nowIso, update, updateLocal } from './db'
import { exceedsCredit, nextOrderNumber, orderTotals } from './pricing'
import type { Customer, Order, OrderLine, OrderStatus, User } from './types'

/** Ce qu'un utilisateur a le droit de voir (en mode Supabase, les règles RLS font la même chose côté serveur). */
export function visibleCustomers(me: User, customers: Customer[]) {
  if (me.role === 'merch' || me.role === 'driver') return customers
  if (me.role === 'sales') return customers.filter((c) => c.sales_id === me.id)
  if (me.role === 'customer') return customers.filter((c) => c.id === me.customer_id)
  return customers
}
export function visibleOrders(me: User, orders: Order[]) {
  if (me.role === 'sales') return orders.filter((o) => o.sales_id === me.id || o.created_by === me.id)
  if (me.role === 'customer') return orders.filter((o) => o.customer_id === me.customer_id)
  if (me.role === 'merch') return []
  if (me.role === 'driver') {
    const mine = new Set(all('vehicles').filter((v) => v.driver_id === me.id).map((v) => v.id))
    return orders.filter((o) => o.vehicle_id && mine.has(o.vehicle_id))
  }
  return orders
}

export function createOrder(params: {
  me: User
  customer: Customer
  lines: OrderLine[]
  source: Order['source']
  visitId?: string | null
  signature?: string | null
  comment?: string
  deliveryDate?: string | null
}): Order {
  const { me, customer, lines } = params
  const totals = orderTotals(lines)
  // R5 : dépassement du plafond de crédit → validation manager obligatoire
  const overCredit = exceedsCredit(customer, totals.total_ttc)
  return insert('orders', {
    company_id: me.company_id,
    // en mode serveur, un déclencheur PostgreSQL attribue le numéro définitif (pas de doublon entre appareils hors ligne)
    number: isDemo ? nextOrderNumber(all('orders'), me.company_id) : 'TMP-' + Date.now().toString(36).toUpperCase(),
    customer_id: customer.id,
    sales_id: me.role === 'sales' ? me.id : customer.sales_id,
    visit_id: params.visitId ?? null,
    source: params.source,
    status: overCredit ? 'a_valider' : 'envoyee',
    status_reason: overCredit ? 'credit_limit' : '',
    lines,
    ...totals,
    signature: params.signature ?? null,
    comment: params.comment ?? '',
    delivery_date: params.deliveryDate ?? null,
    created_at: nowIso(),
    created_by: me.id,
  })
}

/** Transitions autorisées (R6 : une commande validée ne se modifie plus, elle s'annule). */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  envoyee: ['validee', 'refusee', 'annulee'],
  a_valider: ['validee', 'refusee', 'annulee'],
  validee: ['livree', 'annulee'],
  refusee: [],
  livree: [],
  annulee: [],
}

export function setOrderStatus(order: Order, status: OrderStatus, reason = '') {
  if (!NEXT_STATUS[order.status].includes(status)) return
  update('orders', order.id, { status, status_reason: reason || order.status_reason })
  const customer = byId('customers', order.customer_id)
  if (!customer) return
  // l'encours client augmente à la validation et redescend si une commande validée est annulée
  // (en mode serveur, un déclencheur PostgreSQL fait le même calcul : ici on ne l'applique qu'à l'écran)
  if (status === 'validee') addToBalance(customer.id, order.total_ttc)
  if (status === 'annulee' && order.status === 'validee') addToBalance(customer.id, -order.total_ttc)
}

export function addToBalance(customerId: string, delta: number) {
  const c = byId('customers', customerId)
  if (c) updateLocal('customers', c.id, { balance: Math.round((c.balance + delta) * 100) / 100 })
}

export function revenueOf(orders: Order[]) {
  return orders.filter((o) => o.status === 'validee' || o.status === 'livree').reduce((s, o) => s + o.total_ht, 0)
}
