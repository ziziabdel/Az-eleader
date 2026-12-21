import { useState } from 'react'
import { ProductImage } from '../components/OrderBuilder'
import { Badge, Button, Card, downloadCsv, Field, Modal, PageHeader, ResponsiveTable, SearchBox, confirmAsk } from '../components/ui'
import { insert, remove, update, useTable } from '../lib/db'
import { useI18n } from '../lib/i18n'
import { useMe } from '../lib/session'
import type { Product, Promotion, VatRate } from '../lib/types'

const VATS: VatRate[] = [20, 14, 10, 7, 0]

function ProductForm({ initial, onClose }: { initial: Product | null; onClose: () => void }) {
  const { me } = useMe()
  const { t } = useI18n()
  const categories = useTable('categories')
  const [p, setP] = useState<Omit<Product, 'id'>>(() => initial ?? {
    company_id: me.company_id, ref: '', name_fr: '', name_ar: '', name_en: '', category_id: categories[0]?.id ?? '', brand: '',
    price: 0, vat: 20, pack_size: 1, barcode: '', image: '📦', active: true,
  })
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP({ ...p, [k]: v })
  const [err, setErr] = useState('')
  const save = () => {
    if (!p.ref || !p.name_fr) return setErr(`${t('ref')} / ${t('name_fr')} : ${t('required')}`)
    if (p.price < 0) return setErr(t('price_ht'))
    if (initial) update('products', initial.id, p)
    else insert('products', p)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={initial ? t('edit') : t('new')} wide footer={<>
      {initial && <Button variant="danger" className="me-auto" onClick={async () => { if (await confirmAsk(t('confirm_delete'))) { remove('products', initial.id); onClose() } }}>{t('delete')}</Button>}
      <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
      <Button onClick={save}>{t('save')}</Button>
    </>}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={`${t('ref')} *`}><input value={p.ref} onChange={(e) => set('ref', e.target.value)} /></Field>
        <Field label={t('barcode')}><input value={p.barcode} onChange={(e) => set('barcode', e.target.value)} /></Field>
        <Field label={`${t('name_fr')} *`}><input value={p.name_fr} onChange={(e) => set('name_fr', e.target.value)} /></Field>
        <Field label={t('name_ar')}><input dir="rtl" value={p.name_ar} onChange={(e) => set('name_ar', e.target.value)} /></Field>
        <Field label={t('name_en')}><input value={p.name_en} onChange={(e) => set('name_en', e.target.value)} /></Field>
        <Field label={t('brand')}><input value={p.brand} onChange={(e) => set('brand', e.target.value)} /></Field>
        <Field label={t('category')}>
          <select value={p.category_id} onChange={(e) => set('category_id', e.target.value)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label={t('price_ht')}><input type="number" step="0.01" min={0} value={p.price} onChange={(e) => set('price', Number(e.target.value))} /></Field>
        <Field label={t('vat')}>
          <select value={p.vat} onChange={(e) => set('vat', Number(e.target.value) as VatRate)}>
            {VATS.map((v) => <option key={v} value={v}>{v} %</option>)}
          </select>
        </Field>
        <Field label={t('pack_size')}><input type="number" min={1} value={p.pack_size} onChange={(e) => set('pack_size', Number(e.target.value))} /></Field>
        <Field label={t('image')}><input value={p.image} onChange={(e) => set('image', e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.active} onChange={(e) => set('active', e.target.checked)} /> {t('active')}</label>
      </div>
      {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
    </Modal>
  )
}

export function ProductsPage() {
  const { me } = useMe()
  const { t, dh, productName } = useI18n()
  const products = useTable('products')
  const categories = useTable('categories')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [edit, setEdit] = useState<Product | null | 'new'>(null)
  const [newCat, setNewCat] = useState('')
  const canEdit = me.role === 'admin'
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? '—'
  const rows = products
    .filter((p) => !cat || p.category_id === cat)
    .filter((p) => !q || `${p.ref} ${p.name_fr} ${p.name_ar} ${p.brand} ${p.barcode}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_products')} subtitle={`${rows.length}`} actions={<>
        <Button variant="secondary" onClick={() => downloadCsv('produits.csv', ['Réf', 'Nom FR', 'Nom AR', 'Nom EN', 'Catégorie', 'Marque', 'Prix HT', 'TVA', 'Colisage', 'Code-barres', 'Actif'], rows.map((p) => [p.ref, p.name_fr, p.name_ar, p.name_en, catName(p.category_id), p.brand, p.price, p.vat, p.pack_size, p.barcode, p.active ? 'oui' : 'non']))}>⬇ CSV</Button>
        {canEdit && <Button onClick={() => setEdit('new')}>+ {t('add')}</Button>}
      </>} />
      <div className="flex flex-wrap gap-2">
        <SearchBox value={q} onChange={setQ} />
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">{t('category')} : {t('all')}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <ResponsiveTable
        rows={rows}
        rowKey={(p) => p.id}
        onRowClick={canEdit ? (p) => setEdit(p) : undefined}
        columns={[
          { header: '', cell: (p) => <ProductImage src={p.image} className="h-9 w-9 text-xl" /> },
          { header: t('ref'), cell: (p) => <span className="font-mono text-xs">{p.ref}</span> },
          { header: t('name'), cell: (p) => <span className="font-medium">{productName(p)}</span> },
          { header: t('category'), cell: (p) => catName(p.category_id) },
          { header: t('brand'), cell: (p) => p.brand },
          { header: t('price_ht'), cell: (p) => dh(p.price), className: 'text-end tabular-nums' },
          { header: t('vat'), cell: (p) => `${p.vat} %`, className: 'text-end' },
          { header: t('status'), cell: (p) => <Badge tone={p.active ? 'green' : 'gray'}>{p.active ? t('active') : t('inactive')}</Badge> },
        ]}
        mobile={(p) => (
          <div className="flex items-center gap-3">
            <ProductImage src={p.image} className="h-10 w-10 text-2xl" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{productName(p)}</div>
              <div className="text-xs text-slate-500">{p.ref} · {catName(p.category_id)} · {t('vat')} {p.vat}%</div>
            </div>
            <div className="font-semibold tabular-nums">{dh(p.price)}</div>
          </div>
        )}
      />
      {canEdit && (
        <Card title={t('categories')}>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => <Badge key={c.id}>{c.name}</Badge>)}
          </div>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newCat.trim()) { insert('categories', { company_id: me.company_id, name: newCat.trim() }); setNewCat('') } }}>
            <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder={t('category')} />
            <Button type="submit" variant="secondary">+ {t('add')}</Button>
          </form>
        </Card>
      )}
      {edit && <ProductForm initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

/* ------------------------------------------------------------ tarifs & promos */

function PromoForm({ initial, onClose }: { initial: Promotion | null; onClose: () => void }) {
  const { me } = useMe()
  const { t, productName } = useI18n()
  const products = useTable('products')
  const today = new Date().toISOString().slice(0, 10)
  const [p, setP] = useState<Omit<Promotion, 'id'>>(() => initial ?? {
    company_id: me.company_id, name: '', type: 'percent', product_ids: [], percent: 5, buy_qty: 10, free_qty: 1, start_date: today, end_date: today, active: true,
  })
  const set = <K extends keyof Promotion>(k: K, v: Promotion[K]) => setP({ ...p, [k]: v })
  const save = () => {
    if (!p.name || !p.product_ids.length || p.end_date < p.start_date) return
    if (initial) update('promotions', initial.id, p)
    else insert('promotions', p)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={initial ? t('edit') : t('new')} wide footer={<>
      {initial && <Button variant="danger" className="me-auto" onClick={() => { remove('promotions', initial.id); onClose() }}>{t('delete')}</Button>}
      <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
      <Button onClick={save} disabled={!p.name || !p.product_ids.length || p.end_date < p.start_date}>{t('save')}</Button>
    </>}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={`${t('name')} *`} className="md:col-span-2"><input value={p.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label={t('type')}>
          <select value={p.type} onChange={(e) => set('type', e.target.value as Promotion['type'])}>
            <option value="percent">{t('promo_percent')}</option>
            <option value="free">{t('promo_free')}</option>
          </select>
        </Field>
        {p.type === 'percent' ? (
          <Field label={t('promo_percent')}><input type="number" min={1} max={90} value={p.percent} onChange={(e) => set('percent', Number(e.target.value))} /></Field>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('buy_qty')}><input type="number" min={1} value={p.buy_qty} onChange={(e) => set('buy_qty', Number(e.target.value))} /></Field>
            <Field label={t('free_qty')}><input type="number" min={1} value={p.free_qty} onChange={(e) => set('free_qty', Number(e.target.value))} /></Field>
          </div>
        )}
        <Field label={t('start_date')}><input type="date" value={p.start_date} onChange={(e) => set('start_date', e.target.value)} /></Field>
        <Field label={t('end_date')}><input type="date" value={p.end_date} onChange={(e) => set('end_date', e.target.value)} /></Field>
        <Field group label={`${t('products_concerned')} *`} className="md:col-span-2">
          <div className="grid max-h-52 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 md:grid-cols-2">
            {products.map((pr) => (
              <label key={pr.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={p.product_ids.includes(pr.id)} onChange={(e) => set('product_ids', e.target.checked ? [...p.product_ids, pr.id] : p.product_ids.filter((x) => x !== pr.id))} />
                {productName(pr)}
              </label>
            ))}
          </div>
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.active} onChange={(e) => set('active', e.target.checked)} /> {t('active')}</label>
      </div>
    </Modal>
  )
}

export function PricingPage() {
  const { me } = useMe()
  const { t, dh, dateFmt, productName } = useI18n()
  const promotions = useTable('promotions')
  const priceLists = useTable('price_lists')
  const productPrices = useTable('product_prices')
  const products = useTable('products')
  const [edit, setEdit] = useState<Promotion | null | 'new'>(null)
  const [pl, setPl] = useState(priceLists[0]?.id ?? '')
  const [newPl, setNewPl] = useState('')
  const canEdit = me.role === 'admin'
  const today = new Date().toISOString().slice(0, 10)
  const state = (p: Promotion) => (p.end_date < today ? 'ended' : p.start_date > today ? 'upcoming' : 'running')

  const setSpecial = (productId: string, value: string) => {
    const existing = productPrices.find((x) => x.price_list_id === pl && x.product_id === productId)
    if (!value) { if (existing) remove('product_prices', existing.id); return }
    if (existing) update('product_prices', existing.id, { price: Number(value) })
    else insert('product_prices', { company_id: me.company_id, price_list_id: pl, product_id: productId, price: Number(value) })
  }

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_pricing')} />
      <Card title={t('promotions')} action={canEdit && <Button size="sm" onClick={() => setEdit('new')}>+ {t('add')}</Button>}>
        <ul className="divide-y divide-slate-100">
          {[...promotions].sort((a, b) => a.start_date.localeCompare(b.start_date)).map((p) => {
            const s = state(p)
            return (
              <li key={p.id} onClick={() => canEdit && setEdit(p)} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${canEdit ? 'cursor-pointer hover:bg-slate-50' : ''}`}>
                <div>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-slate-500">{dateFmt(p.start_date)} → {dateFmt(p.end_date)} · {p.product_ids.map((id) => productName(products.find((x) => x.id === id))).join(', ')}</div>
                </div>
                <div className="flex gap-1.5">
                  <Badge tone="amber">{p.type === 'percent' ? `-${p.percent} %` : `${p.buy_qty} + ${p.free_qty}`}</Badge>
                  <Badge tone={!p.active ? 'gray' : s === 'running' ? 'green' : s === 'upcoming' ? 'blue' : 'gray'}>{!p.active ? t('inactive') : t(s === 'running' ? 'promo_running' : s === 'upcoming' ? 'promo_upcoming' : 'promo_ended')}</Badge>
                </div>
              </li>
            )
          })}
        </ul>
      </Card>

      <Card title={t('price_lists')}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <select value={pl} onChange={(e) => setPl(e.target.value)}>
            {priceLists.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          {canEdit && (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newPl.trim()) { const r = insert('price_lists', { company_id: me.company_id, name: newPl.trim() }); setPl(r.id); setNewPl('') } }}>
              <input value={newPl} onChange={(e) => setNewPl(e.target.value)} placeholder={t('price_list')} />
              <Button type="submit" variant="secondary">+</Button>
            </form>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr><th className="py-1 text-start">{t('nav_products')}</th><th className="py-1 text-end">{t('base_price')}</th><th className="py-1 text-end">{t('price_list')}</th></tr></thead>
            <tbody>
              {products.map((p) => {
                const sp = productPrices.find((x) => x.price_list_id === pl && x.product_id === p.id)
                return (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="py-1.5">{productName(p)}</td>
                    <td className="py-1.5 text-end tabular-nums text-slate-500">{dh(p.price)}</td>
                    <td className="py-1.5 text-end">
                      {canEdit ? <input key={`${pl}-${p.id}`} type="number" step="0.01" defaultValue={sp?.price ?? ''} placeholder="—" onBlur={(e) => setSpecial(p.id, e.target.value)} className="w-28 py-1 text-end" />
                        : <span className="tabular-nums">{sp ? dh(sp.price) : '—'}</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {edit && <PromoForm initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}
