/** Données de démonstration (entreprise fictive au Maroc). Aucune donnée réelle. */
import { buildLine, nextOrderNumber, orderTotals } from './pricing'
import type {
  AuditResponse, Category, Claim, Company, Customer, CustomerType, Order, Payment, PayMethod, PriceList, Product, ProductPrice,
  Promotion, Route, StockMove, Survey, Tables, Target, User, VatRate, Vehicle, Visit,
} from './types'

type DB = { [K in keyof Tables]: Tables[K][] }

// générateur pseudo-aléatoire déterministe : la démo est identique à chaque réinitialisation
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

const C = 'c-atlas'
const day = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d
}
const iso = (d: Date) => d.toISOString()
const ymd = (d: Date) => d.toISOString().slice(0, 10)

export function buildSeed(): DB {
  const rand = rng(42)
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)]

  const companies: Company[] = [{
    id: C, company_id: C, name: 'Atlas Distribution (démo)', ice: '001234567000089', city: 'Casablanca',
    phone: '+212 522 00 00 00', max_discount_sales: 10, max_discount_manager: 25, gps_tolerance_m: 300,
    signature_required: true,
  }]

  const users: User[] = [
    { id: 'u-admin', company_id: C, role: 'admin', name: 'Samira Benali', email: 'admin@demo.ma', phone: '+212 600 000 001', lang: 'fr', active: true },
    { id: 'u-manager', company_id: C, role: 'manager', name: 'Youssef Alaoui', email: 'manager@demo.ma', phone: '+212 600 000 002', lang: 'fr', active: true },
    { id: 'u-s1', company_id: C, role: 'sales', name: 'Hamza El Idrissi', email: 'hamza@demo.ma', phone: '+212 600 000 011', lang: 'fr', active: true },
    { id: 'u-s2', company_id: C, role: 'sales', name: 'Nadia Tazi', email: 'nadia@demo.ma', phone: '+212 600 000 012', lang: 'ar', active: true },
    { id: 'u-s3', company_id: C, role: 'sales', name: 'Omar Berrada', email: 'omar@demo.ma', phone: '+212 600 000 013', lang: 'fr', active: true },
    { id: 'u-m1', company_id: C, role: 'merch', name: 'Imane Chraibi', email: 'imane@demo.ma', phone: '+212 600 000 021', lang: 'fr', active: true },
    { id: 'u-d1', company_id: C, role: 'driver', name: 'Karim Ouazzani', email: 'karim@demo.ma', phone: '+212 600 000 031', lang: 'fr', active: true },
  ]
  const salesIds = ['u-s1', 'u-s2', 'u-s3']

  const categories: Category[] = [
    { id: 'cat-bev', company_id: C, name: 'Boissons' },
    { id: 'cat-bis', company_id: C, name: 'Biscuits & confiserie' },
    { id: 'cat-dai', company_id: C, name: 'Produits laitiers' },
    { id: 'cat-epi', company_id: C, name: 'Épicerie' },
    { id: 'cat-hyg', company_id: C, name: 'Hygiène & entretien' },
  ]

  const P = (
    id: string, ref: string, fr: string, ar: string, en: string, cat: string, brand: string,
    price: number, vat: VatRate, pack: number, image: string,
  ): Product => ({
    id, company_id: C, ref, name_fr: fr, name_ar: ar, name_en: en, category_id: cat, brand, price, vat,
    pack_size: pack, barcode: '611' + ref.replace(/\D/g, '').padStart(10, '0'), image, active: true,
  })
  const products: Product[] = [
    P('p1', 'BV-001', 'Eau minérale 1,5 L (pack 6)', 'ماء معدني 1.5 لتر (6 قنينات)', 'Mineral water 1.5 L (6-pack)', 'cat-bev', 'Source Ifrane', 19.5, 20, 6, '💧'),
    P('p2', 'BV-002', 'Eau minérale 0,5 L (pack 12)', 'ماء معدني 0.5 لتر (12 قنينة)', 'Mineral water 0.5 L (12-pack)', 'cat-bev', 'Source Ifrane', 24, 20, 12, '💧'),
    P('p3', 'BV-003', 'Soda orange 1 L', 'مشروب غازي بالبرتقال 1 لتر', 'Orange soda 1 L', 'cat-bev', 'Fizzy Atlas', 8.5, 20, 12, '🍊'),
    P('p4', 'BV-004', 'Jus de pomme 1 L', 'عصير التفاح 1 لتر', 'Apple juice 1 L', 'cat-bev', 'Verger d\'Or', 12, 20, 12, '🍎'),
    P('p5', 'BV-005', 'Thé vert 200 g', 'شاي أخضر 200 غ', 'Green tea 200 g', 'cat-bev', 'Menthe Royale', 16, 20, 24, '🍵'),
    P('p6', 'BS-001', 'Biscuits chocolat 120 g', 'بسكويت بالشوكولاتة 120 غ', 'Chocolate biscuits 120 g', 'cat-bis', 'Croquant', 4.5, 20, 48, '🍪'),
    P('p7', 'BS-002', 'Gaufrettes vanille 75 g', 'رقائق الفانيليا 75 غ', 'Vanilla wafers 75 g', 'cat-bis', 'Croquant', 2.5, 20, 60, '🧇'),
    P('p8', 'BS-003', 'Bonbons fruits 1 kg', 'حلوى الفواكه 1 كغ', 'Fruit candies 1 kg', 'cat-bis', 'Sucrerie du Sud', 32, 20, 10, '🍬'),
    P('p9', 'DA-001', 'Lait UHT 1 L', 'حليب معقم 1 لتر', 'UHT milk 1 L', 'cat-dai', 'Prairie', 7.2, 0, 12, '🥛'),
    P('p10', 'DA-002', 'Yaourt nature (pack 4)', 'ياغورت طبيعي (4 علب)', 'Plain yogurt (4-pack)', 'cat-dai', 'Prairie', 9, 7, 24, '🥣'),
    P('p11', 'DA-003', 'Fromage fondu 8 portions', 'جبن مطبوخ 8 قطع', 'Processed cheese 8 portions', 'cat-dai', 'Prairie', 14.5, 7, 24, '🧀'),
    P('p12', 'EP-001', 'Huile de table 5 L', 'زيت المائدة 5 لتر', 'Cooking oil 5 L', 'cat-epi', 'Soleil d\'Atlas', 82, 10, 4, '🫒'),
    P('p13', 'EP-002', 'Sucre en morceaux 1 kg', 'سكر قطع 1 كغ', 'Sugar cubes 1 kg', 'cat-epi', 'Douceur', 9.8, 7, 20, '🧊'),
    P('p14', 'EP-003', 'Pâtes spaghetti 500 g', 'معكرونة سباغيتي 500 غ', 'Spaghetti 500 g', 'cat-epi', 'Dar Pasta', 6.5, 7, 24, '🍝'),
    P('p15', 'EP-004', 'Concentré de tomate 400 g', 'مركز الطماطم 400 غ', 'Tomato paste 400 g', 'cat-epi', 'Souss Rouge', 8, 7, 24, '🍅'),
    P('p16', 'HY-001', 'Lessive poudre 3 kg', 'مسحوق الغسيل 3 كغ', 'Laundry powder 3 kg', 'cat-hyg', 'Blanc Net', 54, 20, 6, '🧺'),
    P('p17', 'HY-002', 'Savon de toilette (pack 4)', 'صابون (4 قطع)', 'Bath soap (4-pack)', 'cat-hyg', 'Argan Doux', 18, 20, 24, '🧼'),
    P('p18', 'HY-003', 'Liquide vaisselle 1 L', 'سائل الأواني 1 لتر', 'Dish soap 1 L', 'cat-hyg', 'Blanc Net', 15, 20, 12, '🫧'),
  ]

  const price_lists: PriceList[] = [
    { id: 'pl-gros', company_id: C, name: 'Grossistes (-8 %)' },
    { id: 'pl-gms', company_id: C, name: 'Grandes surfaces (-4 %)' },
  ]
  const product_prices: ProductPrice[] = products.flatMap((p) => [
    { id: `pp-g-${p.id}`, company_id: C, price_list_id: 'pl-gros', product_id: p.id, price: Math.round(p.price * 92) / 100 },
    { id: `pp-s-${p.id}`, company_id: C, price_list_id: 'pl-gms', product_id: p.id, price: Math.round(p.price * 96) / 100 },
  ])

  const promotions: Promotion[] = [
    { id: 'pr1', company_id: C, name: 'Eau : 10 packs achetés + 1 offert', type: 'free', product_ids: ['p1', 'p2'], percent: 0, buy_qty: 10, free_qty: 1, start_date: ymd(day(-20)), end_date: ymd(day(25)), active: true },
    { id: 'pr2', company_id: C, name: 'Biscuits -5 %', type: 'percent', product_ids: ['p6', 'p7'], percent: 5, buy_qty: 0, free_qty: 0, start_date: ymd(day(-10)), end_date: ymd(day(15)), active: true },
    { id: 'pr3', company_id: C, name: 'Ramadan huile -7 %', type: 'percent', product_ids: ['p12'], percent: 7, buy_qty: 0, free_qty: 0, start_date: ymd(day(40)), end_date: ymd(day(70)), active: true },
  ]

  const places: [string, CustomerType, string, number, number][] = [
    ['Épicerie Al Baraka', 'epicerie', 'Maârif', 33.5869, -7.6322],
    ['Supérette Anfa', 'superette', 'Anfa', 33.5899, -7.6556],
    ['Café Le Phare', 'cafe', 'Ain Diab', 33.5953, -7.6789],
    ['Épicerie Nour', 'epicerie', 'Derb Sultan', 33.5776, -7.6066],
    ['Marché Hay Hassani', 'supermarche', 'Hay Hassani', 33.5600, -7.6700],
    ['Grossiste Derb Omar', 'grossiste', 'Derb Omar', 33.5960, -7.6110],
    ['Supérette Bourgogne', 'superette', 'Bourgogne', 33.6011, -7.6380],
    ['Épicerie Sidi Maârouf', 'epicerie', 'Sidi Maârouf', 33.5290, -7.6450],
    ['Café Mers Sultan', 'cafe', 'Mers Sultan', 33.5850, -7.6150],
    ['Supermarché Oasis', 'supermarche', 'Oasis', 33.5560, -7.6290],
    ['Épicerie Belvédère', 'epicerie', 'Belvédère', 33.6050, -7.5950],
    ['Grossiste Hay Mohammadi', 'grossiste', 'Hay Mohammadi', 33.5980, -7.5730],
    ['Pharmacie Ain Sebaâ', 'pharmacie', 'Ain Sebaâ', 33.6090, -7.5420],
    ['Supérette Californie', 'superette', 'Californie', 33.5420, -7.6250],
    ['Épicerie Bernoussi', 'epicerie', 'Sidi Bernoussi', 33.6070, -7.5000],
    ['Café Gauthier', 'cafe', 'Gauthier', 33.5920, -7.6270],
    ['Épicerie Ain Chock', 'epicerie', 'Ain Chock', 33.5450, -7.6000],
    ['Supérette Sbata', 'superette', 'Sbata', 33.5550, -7.5800],
  ]
  const customers: Customer[] = places.map(([name, type, area, lat, lng], i) => ({
    id: `cu${i + 1}`, company_id: C, name, ice: String(1000000000 + i * 7919).padStart(15, '0'), type,
    city: 'Casablanca', address: `${12 + i} rue ${area}, ${area}`, lat, lng,
    phone: `+212 661 ${String(100000 + i * 3571).slice(0, 6)}`, contact: pick(['M. Amine', 'Mme Fatima', 'M. Rachid', 'Mme Khadija', 'M. Said']),
    sales_id: salesIds[i % 3],
    price_list_id: type === 'grossiste' ? 'pl-gros' : type === 'supermarche' ? 'pl-gms' : null,
    credit_limit: type === 'grossiste' ? 60000 : type === 'supermarche' ? 30000 : 8000,
    balance: Math.round(rand() * (type === 'grossiste' ? 40000 : 5000)), active: true,
  }))
  // un client proche de son plafond pour montrer la règle de validation
  customers[0].balance = 7600

  users.push(
    { id: 'u-c1', company_id: C, role: 'customer', name: 'Épicerie Al Baraka', email: 'albaraka@demo.ma', phone: customers[0].phone, lang: 'ar', customer_id: 'cu1', active: true },
    { id: 'u-c2', company_id: C, role: 'customer', name: 'Supérette Anfa', email: 'anfa@demo.ma', phone: customers[1].phone, lang: 'fr', customer_id: 'cu2', active: true },
  )

  // tournées : chaque commercial voit ses clients répartis du lundi au samedi
  const routes: Route[] = []
  for (const s of salesIds) {
    const mine = customers.filter((c) => c.sales_id === s).map((c) => c.id)
    for (let wd = 1; wd <= 6; wd++) {
      const ids = mine.filter((_, i) => (i + wd) % 2 === 0 || wd === new Date().getDay())
      routes.push({ id: `r-${s}-${wd}`, company_id: C, sales_id: s, weekday: wd, customer_ids: ids.length ? ids : mine.slice(0, 3) })
    }
  }

  const surveys: Survey[] = [
    {
      id: 'sv1', company_id: C, name: 'Audit rayon boissons', customer_types: ['epicerie', 'superette', 'supermarche'], active: true,
      questions: [
        { id: 'q1', label: 'Nos eaux sont-elles présentes en rayon ?', type: 'yesno', options: [], required: true, show_if: null },
        { id: 'q2', label: 'Nombre de facings eau 1,5 L', type: 'number', options: [], required: true, show_if: { question_id: 'q1', equals: 'oui' } },
        { id: 'q3', label: 'Cause de la rupture', type: 'choice', options: ['Pas de commande', 'Livraison en retard', 'Refus du magasin', 'Autre'], required: true, show_if: { question_id: 'q1', equals: 'non' } },
        { id: 'q4', label: 'Prix de vente constaté eau 1,5 L (DH)', type: 'price', options: [], required: false, show_if: null },
        { id: 'q5', label: 'Photo du rayon', type: 'photo', options: [], required: false, show_if: null },
        { id: 'q6', label: 'Remarque', type: 'text', options: [], required: false, show_if: null },
      ],
    },
    {
      id: 'sv2', company_id: C, name: 'Visibilité café / PLV', customer_types: ['cafe'], active: true,
      questions: [
        { id: 'q1', label: 'Frigo de la marque présent ?', type: 'yesno', options: [], required: true, show_if: null },
        { id: 'q2', label: 'État du frigo', type: 'choice', options: ['Bon', 'Moyen', 'À réparer'], required: true, show_if: { question_id: 'q1', equals: 'oui' } },
        { id: 'q3', label: 'Affiche promotionnelle posée ?', type: 'yesno', options: [], required: false, show_if: null },
      ],
    },
  ]

  // historique : 60 jours de visites, commandes et audits
  const ctx = { productPrices: product_prices, promotions }
  const visits: Visit[] = []
  const orders: Order[] = []
  const audit_responses: AuditResponse[] = []
  for (let off = -60; off <= -1; off++) {
    const d = day(off)
    const wd = d.getDay()
    if (wd === 0) continue
    for (const s of salesIds) {
      const route = routes.find((r) => r.sales_id === s && r.weekday === wd)
      for (const cid of route?.customer_ids ?? []) {
        if (rand() < 0.15) continue // visite manquée
        const cust = customers.find((c) => c.id === cid)!
        const start = new Date(d)
        start.setHours(8 + Math.floor(rand() * 9), Math.floor(rand() * 60))
        const end = new Date(start.getTime() + (10 + rand() * 25) * 60000)
        const vid = `v-${off}-${cid}`
        visits.push({
          id: vid, company_id: C, customer_id: cid, sales_id: s, date: ymd(d), check_in_at: iso(start),
          check_in_lat: cust.lat! + (rand() - 0.5) * 0.002, check_in_lng: cust.lng! + (rand() - 0.5) * 0.002,
          distance_m: Math.round(rand() * (rand() < 0.08 ? 900 : 180)), check_out_at: iso(end), status: 'terminee', note: '',
        })
        if (rand() < 0.72) {
          const n = 2 + Math.floor(rand() * 5)
          const chosen = [...products].sort(() => rand() - 0.5).slice(0, n)
          const big = cust.type === 'grossiste' || cust.type === 'supermarche' ? 4 : 1
          const lines = chosen.map((p) => buildLine(p, (1 + Math.floor(rand() * 12)) * big, cust, { ...ctx, date: ymd(d) }, rand() < 0.2 ? 5 : 0))
          const totals = orderTotals(lines)
          orders.push({
            id: `o-${vid}`, company_id: C, number: nextOrderNumber(orders, C, d), customer_id: cid, sales_id: s, visit_id: vid,
            source: 'terrain', mode: 'prevente', vehicle_id: 'v2', delivered_at: off < -3 ? iso(day(off + 1)) : null, status: off < -3 ? 'livree' : 'validee', status_reason: '', lines, ...totals,
            signature: null, comment: '', delivery_date: ymd(day(off + 1)), created_at: iso(end), created_by: s,
          })
        }
        const sv = surveys.find((x) => x.customer_types.includes(cust.type))
        if (sv && rand() < 0.4) {
          const present = rand() < 0.8 ? 'oui' : 'non'
          audit_responses.push({
            id: `a-${vid}`, company_id: C, visit_id: vid, survey_id: sv.id, customer_id: cid, sales_id: s, created_at: iso(end),
            answers: sv.id === 'sv1'
              ? present === 'oui'
                ? { q1: 'oui', q2: String(2 + Math.floor(rand() * 8)), q4: (5 + rand() * 1.5).toFixed(2) }
                : { q1: 'non', q3: pick(['Pas de commande', 'Livraison en retard', 'Refus du magasin']) }
              : { q1: present, ...(present === 'oui' ? { q2: pick(['Bon', 'Moyen', 'À réparer']) } : {}), q3: rand() < 0.5 ? 'oui' : 'non' },
          })
        }
      }
    }
  }
  // commandes portail client récentes, dont une à valider
  const portalOrder = (cid: string, off: number, status: Order['status'], qty: number) => {
    const cust = customers.find((c) => c.id === cid)!
    const lines = [buildLine(products[0], qty, cust, ctx), buildLine(products[8], 12, cust, ctx), buildLine(products[5], 24, cust, ctx)]
    const d = day(off)
    orders.push({
      id: `o-portal-${cid}-${off}`, company_id: C, number: nextOrderNumber(orders, C, d), customer_id: cid, sales_id: cust.sales_id, visit_id: null,
      source: 'portail', mode: 'prevente', vehicle_id: status === 'validee' ? 'v2' : null, delivered_at: null, status, status_reason: status === 'a_valider' ? 'credit_limit' : '', lines, ...orderTotals(lines),
      signature: null, comment: 'Livraison le matin svp', delivery_date: ymd(day(off + 2)), created_at: iso(d), created_by: cid === 'cu1' ? 'u-c1' : 'u-c2',
    })
  }
  portalOrder('cu2', -2, 'validee', 10)
  portalOrder('cu1', 0, 'a_valider', 20)
  portalOrder('cu2', 0, 'envoyee', 6)

  const claims: Claim[] = [
    { id: 'cl1', company_id: C, customer_id: 'cu1', type: 'livraison', text: 'Livraison arrivée avec 2 packs d\'eau abîmés.', photo: null, status: 'ouverte', response: '', created_at: iso(day(-1)) },
    { id: 'cl2', company_id: C, customer_id: 'cu2', type: 'merchandising', text: 'Merci d\'envoyer un merchandiseur pour réorganiser le rayon boissons.', photo: null, status: 'en_cours', response: 'Passage prévu jeudi.', created_at: iso(day(-4)) },
  ]

  const month = ymd(new Date()).slice(0, 7)
  const targets: Target[] = salesIds.map((s, i) => ({ id: `t-${s}-${month}`, company_id: C, sales_id: s, month, amount: [180000, 150000, 160000][i] }))

  // camions : Hamza vend en direct depuis le camion 1, Karim livre les préventes avec le camion 2
  const vehicles: Vehicle[] = [
    { id: 'v1', company_id: C, name: 'Camion 1 — vente directe', plate: '12345-A-6', driver_id: 'u-s1', active: true },
    { id: 'v2', company_id: C, name: 'Camion 2 — livraisons', plate: '67890-B-6', driver_id: 'u-d1', active: true },
  ]
  const morning = new Date()
  morning.setHours(7, 30, 0, 0)
  const stock_moves: StockMove[] = []
  products.forEach((p, i) => {
    stock_moves.push({ id: `sm-v1-${p.id}`, company_id: C, vehicle_id: 'v1', product_id: p.id, qty: [40, 30, 24, 24, 20][i % 5], type: 'chargement', order_id: null, note: 'Chargement du matin', created_at: iso(morning), created_by: 'u-manager' })
  })
  // camion 2 : chargé avec ce qu'il faut pour les commandes validées à livrer, plus une marge
  const toDeliver = new Map<string, number>()
  orders.filter((o) => o.status === 'validee').forEach((o) => o.lines.forEach((l) => toDeliver.set(l.product_id, (toDeliver.get(l.product_id) ?? 0) + l.qty + l.free_qty)))
  for (const [pid, q] of toDeliver) {
    stock_moves.push({ id: `sm-v2-${pid}`, company_id: C, vehicle_id: 'v2', product_id: pid, qty: q + 6, type: 'chargement', order_id: null, note: 'Chargement du matin', created_at: iso(morning), created_by: 'u-manager' })
  }

  // encaissements des 60 derniers jours sur les commandes livrées
  const methods: PayMethod[] = ['especes', 'especes', 'especes', 'cheque', 'effet', 'virement']
  const payments: Payment[] = orders.filter((o) => o.status === 'livree' && rand() < 0.85).map((o) => {
    const method = pick(methods)
    const at = o.delivered_at ?? o.created_at
    return {
      id: `pay-${o.id}`, company_id: C, customer_id: o.customer_id, order_id: o.id, amount: o.total_ttc, method,
      reference: method === 'especes' ? '' : String(1000000 + Math.floor(rand() * 8999999)),
      due_date: method === 'cheque' || method === 'effet' ? ymd(new Date(new Date(at).getTime() + 30 * 86400000)) : null,
      vehicle_id: 'v2', created_at: at, created_by: 'u-d1',
    }
  })

  return {
    companies, users, categories, products, price_lists, product_prices, promotions, customers, routes,
    visits, orders, surveys, audit_responses, photos: [], claims, targets, vehicles, stock_moves, payments,
  }
}
