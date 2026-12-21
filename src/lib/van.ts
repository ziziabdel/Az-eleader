/** Vente en camion, livraisons et encaissements. */
import { all, byId, insert, isDemo, nowIso, update } from './db'
import { addToBalance } from './orders'
import { exceedsCredit, nextOrderNumber, orderTotals, round2 } from './pricing'
import type { Customer, Order, OrderLine, PayMethod, StockMove, User, Vehicle } from './types'

export const PAY_METHODS: PayMethod[] = ['especes', 'cheque', 'effet', 'virement']

export function myVehicle(me: User, vehicles: Vehicle[]) {
  return vehicles.find((v) => v.active && v.driver_id === me.id)
}

/** Stock du camion = somme des mouvements, par produit. */
export function vanStock(moves: StockMove[], vehicleId: string) {
  const m = new Map<string, number>()
  for (const x of moves) if (x.vehicle_id === vehicleId) m.set(x.product_id, (m.get(x.product_id) ?? 0) + x.qty)
  return m
}

/** Quantités qui sortent du camion pour une ligne : vendues + offertes. */
const outQty = (l: OrderLine) => l.qty + l.free_qty

/** Produits pour lesquels le camion n'a pas assez de stock. */
export function shortages(lines: OrderLine[], stock: Map<string, number>) {
  return lines
    .filter((l) => outQty(l) > (stock.get(l.product_id) ?? 0))
    .map((l) => ({ product_id: l.product_id, name: l.name, wanted: outQty(l), available: stock.get(l.product_id) ?? 0 }))
}

export interface PaymentInput { amount: number; method: PayMethod; reference: string; due_date: string | null }

export function recordPayment(me: User, customer: Customer, p: PaymentInput, orderId: string | null = null, vehicleId: string | null = null) {
  if (!(p.amount > 0)) return null
  const pay = insert('payments', {
    company_id: me.company_id, customer_id: customer.id, order_id: orderId, amount: round2(p.amount), method: p.method,
    reference: p.reference, due_date: p.method === 'cheque' || p.method === 'effet' ? p.due_date : null,
    vehicle_id: vehicleId, created_at: nowIso(), created_by: me.id,
  })
  addToBalance(customer.id, -pay.amount)
  return pay
}

/**
 * Montant minimum à encaisser pour qu'une vente directe ne fasse pas dépasser le plafond de crédit :
 * la marchandise part tout de suite, on ne peut pas attendre la validation du manager.
 */
export function minimumCash(customer: Customer, totalTtc: number) {
  if (!exceedsCredit(customer, totalTtc)) return 0
  return round2(customer.balance + totalTtc - customer.credit_limit)
}

export function directSale(params: {
  me: User; customer: Customer; vehicle: Vehicle; lines: OrderLine[]; payment: PaymentInput
  visitId?: string | null; signature?: string | null; comment?: string
}): { order?: Order; error?: 'stock' | 'credit'; min?: number } {
  const { me, customer, vehicle, lines, payment } = params
  if (shortages(lines, vanStock(all('stock_moves'), vehicle.id)).length) return { error: 'stock' }
  const totals = orderTotals(lines)
  const min = minimumCash(customer, totals.total_ttc)
  if (payment.amount + 0.001 < min) return { error: 'credit', min }
  const now = nowIso()
  const order = insert('orders', {
    company_id: me.company_id,
    number: isDemo ? nextOrderNumber(all('orders'), me.company_id) : 'TMP-' + Date.now().toString(36).toUpperCase(),
    customer_id: customer.id, sales_id: me.id, visit_id: params.visitId ?? null, source: 'terrain', mode: 'vente_directe',
    vehicle_id: vehicle.id, delivered_at: now, status: 'livree', status_reason: '', lines, ...totals,
    signature: params.signature ?? null, comment: params.comment ?? '', delivery_date: now.slice(0, 10), created_at: now, created_by: me.id,
  })
  for (const l of lines) {
    insert('stock_moves', { company_id: me.company_id, vehicle_id: vehicle.id, product_id: l.product_id, qty: -outQty(l), type: 'vente', order_id: order.id, note: '', created_at: now, created_by: me.id })
  }
  addToBalance(customer.id, order.total_ttc)
  recordPayment(me, customer, payment, order.id, vehicle.id)
  return { order }
}

/** Livraison d'une commande en prévente déjà validée (l'encours a été augmenté à la validation). */
export function deliverOrder(me: User, order: Order, vehicle: Vehicle, payment: PaymentInput, signature: string | null) {
  if (order.status !== 'validee') return { error: 'status' as const }
  const missing = shortages(order.lines, vanStock(all('stock_moves'), vehicle.id))
  if (missing.length) return { error: 'stock' as const, missing }
  const now = nowIso()
  update('orders', order.id, { status: 'livree', delivered_at: now, vehicle_id: vehicle.id, signature: signature ?? order.signature })
  for (const l of order.lines) {
    insert('stock_moves', { company_id: me.company_id, vehicle_id: vehicle.id, product_id: l.product_id, qty: -outQty(l), type: 'livraison', order_id: order.id, note: '', created_at: now, created_by: me.id })
  }
  const customer = byId('customers', order.customer_id)
  if (customer) recordPayment(me, customer, payment, order.id, vehicle.id)
  return { ok: true as const }
}

export function loadVehicle(me: User, vehicleId: string, items: { product_id: string; qty: number }[], type: 'chargement' | 'ajustement' | 'retour', note = '') {
  const now = nowIso()
  for (const it of items) {
    if (!it.qty) continue
    insert('stock_moves', { company_id: me.company_id, vehicle_id: vehicleId, product_id: it.product_id, qty: it.qty, type, order_id: null, note, created_at: now, created_by: me.id })
  }
}

/** Fin de journée : tout le stock restant retourne au dépôt. */
export function unloadAll(me: User, vehicleId: string) {
  const stock = vanStock(all('stock_moves'), vehicleId)
  loadVehicle(me, vehicleId, [...stock.entries()].filter(([, q]) => q > 0).map(([product_id, q]) => ({ product_id, qty: -q })), 'retour', 'Clôture de journée')
}

export function cashSummary(payments: { amount: number; method: PayMethod }[]) {
  const by = Object.fromEntries(PAY_METHODS.map((m) => [m, 0])) as Record<PayMethod, number>
  for (const p of payments) by[p.method] = round2(by[p.method] + p.amount)
  return { by, total: round2(payments.reduce((s, p) => s + p.amount, 0)) }
}

export const isToday = (iso: string) => {
  const d = new Date(iso)
  const n = new Date()
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate()
}
