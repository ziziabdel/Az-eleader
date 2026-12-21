export type Role = 'admin' | 'manager' | 'sales' | 'merch' | 'driver' | 'customer'
export type Lang = 'fr' | 'ar' | 'en'
export type VatRate = 20 | 14 | 10 | 7 | 0

export interface Base {
  id: string
  company_id: string
}

export interface Company extends Base {
  name: string
  ice: string
  city: string
  phone: string
  /** Remise manuelle max. (en %) autorisée par rôle */
  max_discount_sales: number
  max_discount_manager: number
  /** Distance (m) au-delà de laquelle un check-in est signalé */
  gps_tolerance_m: number
  signature_required: boolean
}

export interface User extends Base {
  role: Role
  name: string
  email: string
  phone: string
  lang: Lang
  customer_id?: string | null
  active: boolean
}

export interface Category extends Base {
  name: string
}

export interface Product extends Base {
  ref: string
  name_fr: string
  name_ar: string
  name_en: string
  category_id: string
  brand: string
  /** Prix unitaire HT en DH */
  price: number
  vat: VatRate
  pack_size: number
  barcode: string
  image: string
  active: boolean
}

export interface PriceList extends Base {
  name: string
}

export interface ProductPrice extends Base {
  price_list_id: string
  product_id: string
  price: number
}

export interface Promotion extends Base {
  name: string
  type: 'percent' | 'free'
  product_ids: string[]
  percent: number
  buy_qty: number
  free_qty: number
  start_date: string
  end_date: string
  active: boolean
}

export type CustomerType = 'epicerie' | 'superette' | 'supermarche' | 'cafe' | 'grossiste' | 'pharmacie'

export interface Customer extends Base {
  name: string
  ice: string
  type: CustomerType
  city: string
  address: string
  lat: number | null
  lng: number | null
  phone: string
  contact: string
  sales_id: string | null
  price_list_id: string | null
  credit_limit: number
  /** Encours actuel (montant dû) en DH */
  balance: number
  active: boolean
}

export interface Route extends Base {
  sales_id: string
  /** 1 = lundi … 7 = dimanche */
  weekday: number
  customer_ids: string[]
}

export interface Visit extends Base {
  customer_id: string
  sales_id: string
  date: string
  check_in_at: string | null
  check_in_lat: number | null
  check_in_lng: number | null
  distance_m: number | null
  check_out_at: string | null
  status: 'en_cours' | 'terminee'
  note: string
}

export type OrderStatus = 'envoyee' | 'a_valider' | 'validee' | 'refusee' | 'livree' | 'annulee'

export interface OrderLine {
  product_id: string
  name: string
  qty: number
  unit_price: number
  discount: number
  vat: VatRate
  free_qty: number
  promo_id: string | null
}

export interface Order extends Base {
  number: string
  customer_id: string
  sales_id: string | null
  visit_id: string | null
  source: 'terrain' | 'portail'
  /** prévente (livrée plus tard) ou vente directe depuis le camion (livrée sur place) */
  mode?: 'prevente' | 'vente_directe'
  /** camion qui livre la commande */
  vehicle_id?: string | null
  delivered_at?: string | null
  status: OrderStatus
  status_reason: string
  lines: OrderLine[]
  total_ht: number
  total_vat: number
  total_ttc: number
  signature: string | null
  comment: string
  delivery_date: string | null
  created_at: string
  created_by: string
}

export type QuestionType = 'yesno' | 'number' | 'text' | 'choice' | 'photo' | 'price'

export interface Question {
  id: string
  label: string
  type: QuestionType
  options: string[]
  required: boolean
  /** Afficher seulement si la question X a la réponse Y */
  show_if: { question_id: string; equals: string } | null
}

export interface Survey extends Base {
  name: string
  customer_types: CustomerType[]
  questions: Question[]
  active: boolean
}

export interface AuditResponse extends Base {
  visit_id: string
  survey_id: string
  customer_id: string
  sales_id: string
  answers: Record<string, string>
  created_at: string
}

export interface Photo extends Base {
  visit_id: string | null
  customer_id: string
  data: string
  caption: string
  created_at: string
  created_by: string
}

export interface Claim extends Base {
  customer_id: string
  type: 'produit' | 'livraison' | 'facturation' | 'merchandising' | 'autre'
  text: string
  photo: string | null
  status: 'ouverte' | 'en_cours' | 'resolue'
  response: string
  created_at: string
}

export interface Target extends Base {
  sales_id: string
  /** AAAA-MM */
  month: string
  amount: number
}

export interface Vehicle extends Base {
  name: string
  plate: string
  /** vendeur-camion ou livreur affecté */
  driver_id: string | null
  active: boolean
}

export type MoveType = 'chargement' | 'vente' | 'livraison' | 'retour' | 'ajustement'

/** Mouvement de stock camion : le stock est la somme des mouvements (pas de compteur modifiable,
 *  donc pas de conflit entre appareils hors ligne). qty > 0 entre dans le camion, < 0 en sort. */
export interface StockMove extends Base {
  vehicle_id: string
  product_id: string
  qty: number
  type: MoveType
  order_id: string | null
  note: string
  created_at: string
  created_by: string
}

export type PayMethod = 'especes' | 'cheque' | 'effet' | 'virement'

export interface Payment extends Base {
  customer_id: string
  order_id: string | null
  amount: number
  method: PayMethod
  /** n° de chèque / d'effet / de virement */
  reference: string
  /** échéance d'un chèque ou d'un effet */
  due_date: string | null
  vehicle_id: string | null
  created_at: string
  created_by: string
}

export interface Tables {
  companies: Company
  users: User
  categories: Category
  products: Product
  price_lists: PriceList
  product_prices: ProductPrice
  promotions: Promotion
  customers: Customer
  routes: Route
  visits: Visit
  orders: Order
  surveys: Survey
  audit_responses: AuditResponse
  photos: Photo
  claims: Claim
  targets: Target
  vehicles: Vehicle
  stock_moves: StockMove
  payments: Payment
}

export type TableName = keyof Tables
export const TABLES: TableName[] = [
  'companies', 'users', 'categories', 'products', 'price_lists', 'product_prices', 'promotions',
  'customers', 'routes', 'visits', 'orders', 'surveys', 'audit_responses', 'photos', 'claims', 'targets',
  'vehicles', 'stock_moves', 'payments',
]
