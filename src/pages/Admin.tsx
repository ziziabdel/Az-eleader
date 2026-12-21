import { useState } from 'react'
import { Badge, Button, Card, ClaimStatusBadge, confirmAsk, Empty, Field, Modal, PageHeader, PhotoButton, Progress, ResponsiveTable } from '../components/ui'
import { insert, isDemo, nowIso, resetDemo, update, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { revenueOf } from '../lib/orders'
import { useMe } from '../lib/session'
import type { Claim, Company, Lang, Role, User } from '../lib/types'

/* ------------------------------------------------------------ réclamations */

const CLAIM_TYPES: Claim['type'][] = ['produit', 'livraison', 'facturation', 'merchandising', 'autre']

export function ClaimsPage() {
  const { me } = useMe()
  const { t, dateFmt } = useI18n()
  const claims = useTable('claims')
  const customers = useTable('customers')
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState<Claim | null>(null)
  const [draft, setDraft] = useState({ type: 'livraison' as Claim['type'], text: '', photo: null as string | null })
  const [resp, setResp] = useState('')
  const isCustomer = me.role === 'customer'
  const rows = claims.filter((c) => !isCustomer || c.customer_id === me.customer_id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const cust = (id: string) => customers.find((c) => c.id === id)?.name ?? '—'

  return (
    <div>
      <PageHeader title={t('nav_claims')} actions={isCustomer && <Button onClick={() => setCreating(true)}>+ {t('new_claim')}</Button>} />
      <ResponsiveTable
        rows={rows}
        rowKey={(c) => c.id}
        onRowClick={(c) => { setOpen(c); setResp(c.response) }}
        columns={[
          { header: t('date'), cell: (c) => dateFmt(c.created_at) },
          ...(isCustomer ? [] : [{ header: t('customer'), cell: (c: Claim) => cust(c.customer_id) }]),
          { header: t('type'), cell: (c) => <Badge>{t(`claim_${c.type}` as TKey)}</Badge> },
          { header: t('description'), cell: (c) => <span className="line-clamp-1">{c.text}</span> },
          { header: t('status'), cell: (c) => <ClaimStatusBadge status={c.status} /> },
        ]}
        mobile={(c) => (
          <div>
            <div className="flex justify-between gap-2"><span className="font-medium">{isCustomer ? t(`claim_${c.type}` as TKey) : cust(c.customer_id)}</span><ClaimStatusBadge status={c.status} /></div>
            <div className="line-clamp-2 text-sm text-slate-600">{c.text}</div>
            <div className="text-xs text-slate-400">{dateFmt(c.created_at)}</div>
          </div>
        )}
      />

      <Modal open={creating} onClose={() => setCreating(false)} title={t('new_claim')} footer={<>
        <Button variant="secondary" onClick={() => setCreating(false)}>{t('cancel')}</Button>
        <Button disabled={!draft.text.trim()} onClick={() => {
          insert('claims', { company_id: me.company_id, customer_id: me.customer_id!, ...draft, status: 'ouverte', response: '', created_at: nowIso() })
          setDraft({ type: 'livraison', text: '', photo: null })
          setCreating(false)
        }}>{t('save')}</Button>
      </>}>
        <div className="space-y-3">
          <Field label={t('type')}>
            <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Claim['type'] })}>
              {CLAIM_TYPES.map((x) => <option key={x} value={x}>{t(`claim_${x}` as TKey)}</option>)}
            </select>
          </Field>
          <Field label={t('description')}><textarea rows={4} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></Field>
          <div className="flex items-center gap-3"><PhotoButton onPhoto={(p) => setDraft({ ...draft, photo: p })} />{draft.photo && <img src={draft.photo} alt="" className="h-14 w-14 rounded object-cover" />}</div>
        </div>
      </Modal>

      {open && (
        <Modal open onClose={() => setOpen(null)} title={`${t('claim')} · ${cust(open.customer_id)}`} footer={!isCustomer && <>
          {(['en_cours', 'resolue'] as const).map((s) => (
            <Button key={s} variant={s === 'resolue' ? 'primary' : 'secondary'} onClick={() => { update('claims', open.id, { status: s, response: resp }); setOpen(null) }}>{t(`cs_${s}`)}</Button>
          ))}
        </>}>
          <div className="space-y-3 text-sm">
            <div className="flex gap-2"><Badge>{t(`claim_${open.type}` as TKey)}</Badge><ClaimStatusBadge status={open.status} /><span className="text-slate-500">{dateFmt(open.created_at, true)}</span></div>
            <p className="whitespace-pre-wrap">{open.text}</p>
            {open.photo && <img src={open.photo} alt="" className="max-h-60 rounded-lg" />}
            {isCustomer ? (open.response && <p className="rounded-lg bg-brand-50 p-3"><b>{t('response')} :</b> {open.response}</p>)
              : <Field label={t('response')}><textarea rows={3} value={resp} onChange={(e) => setResp(e.target.value)} /></Field>}
          </div>
        </Modal>
      )}
    </div>
  )
}

/* --------------------------------------------------------------- objectifs */

export function TargetsPage() {
  const { me } = useMe()
  const { t, dh, num } = useI18n()
  const targets = useTable('targets')
  const users = useTable('users')
  const orders = useTable('orders')
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7))
  const reps = users.filter((u) => u.role === 'sales')
  const setTarget = (salesId: string, amount: number) => {
    const ex = targets.find((x) => x.sales_id === salesId && x.month === month)
    if (ex) update('targets', ex.id, { amount })
    else insert('targets', { company_id: me.company_id, sales_id: salesId, month, amount })
  }
  return (
    <div>
      <PageHeader title={t('nav_targets')} actions={<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />} />
      <div className="grid gap-3 md:grid-cols-2">
        {reps.map((r) => {
          const tg = targets.find((x) => x.sales_id === r.id && x.month === month)?.amount ?? 0
          const rev = revenueOf(orders.filter((o) => o.sales_id === r.id && o.created_at.startsWith(month)))
          return (
            <Card key={r.id} title={r.name}>
              <div className="mb-2 flex items-end justify-between gap-2 tabular-nums">
                <span className="text-xl font-bold">{dh(rev)}</span>
                <span className="text-sm text-slate-500">{num(tg ? (rev / tg) * 100 : 0)} %</span>
              </div>
              <Progress value={tg ? (rev / tg) * 100 : 0} />
              <Field label={t('amount')} className="mt-3">
                <input key={`${r.id}-${month}`} type="number" min={0} step={1000} defaultValue={tg || ''} disabled={me.role !== 'admin' && me.role !== 'manager'} onBlur={(e) => setTarget(r.id, Number(e.target.value))} />
              </Field>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

/* ----------------------------------------------------------- utilisateurs */

const ROLES: Role[] = ['admin', 'manager', 'sales', 'merch', 'driver', 'customer']

export function UsersPage() {
  const { me } = useMe()
  const { t } = useI18n()
  const users = useTable('users')
  const customers = useTable('customers')
  const [edit, setEdit] = useState<(Omit<User, 'id'> & { id?: string }) | null>(null)
  const save = () => {
    if (!edit?.name || !edit.email) return
    if (edit.role === 'customer' && !edit.customer_id) return
    if (edit.id) update('users', edit.id, edit)
    else insert('users', edit)
    setEdit(null)
  }
  return (
    <div>
      <PageHeader title={t('nav_users')} actions={<Button onClick={() => setEdit({ company_id: me.company_id, role: 'sales', name: '', email: '', phone: '', lang: 'fr', active: true, customer_id: null })}>+ {t('add')}</Button>} />
      {!isDemo && <p className="mb-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">Le compte de connexion (e-mail + mot de passe) se crée dans Supabase → Authentication ; l'identifiant doit être le même que celui de la fiche utilisateur. Voir README.</p>}
      <ResponsiveTable
        rows={users}
        rowKey={(u) => u.id}
        onRowClick={(u) => setEdit(u)}
        columns={[
          { header: t('name'), cell: (u) => <span className="font-medium">{u.name}</span> },
          { header: t('email'), cell: (u) => u.email },
          { header: t('type'), cell: (u) => <Badge tone={u.role === 'customer' ? 'blue' : 'teal'}>{t(`role_${u.role}` as TKey)}</Badge> },
          { header: t('language'), cell: (u) => u.lang.toUpperCase() },
          { header: t('status'), cell: (u) => <Badge tone={u.active ? 'green' : 'gray'}>{u.active ? t('active') : t('inactive')}</Badge> },
        ]}
        mobile={(u) => <div className="flex justify-between"><span className="font-medium">{u.name}</span><Badge>{t(`role_${u.role}` as TKey)}</Badge></div>}
      />
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? t('edit') : t('new')} footer={<><Button variant="secondary" onClick={() => setEdit(null)}>{t('cancel')}</Button><Button onClick={save}>{t('save')}</Button></>}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={`${t('name')} *`}><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={`${t('email')} *`}><input type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label={t('phone')}><input value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label={t('type')}>
              <select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })} disabled={edit.id === me.id}>
                {ROLES.map((r) => <option key={r} value={r}>{t(`role_${r}` as TKey)}</option>)}
              </select>
            </Field>
            {edit.role === 'customer' && (
              <Field label={`${t('linked_customer')} *`}>
                <select value={edit.customer_id ?? ''} onChange={(e) => setEdit({ ...edit, customer_id: e.target.value || null })}>
                  <option value="">—</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
            )}
            <Field label={t('language')}>
              <select value={edit.lang} onChange={(e) => setEdit({ ...edit, lang: e.target.value as Lang })}>
                <option value="fr">Français</option><option value="ar">العربية</option><option value="en">English</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.active} disabled={edit.id === me.id} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> {t('active')}</label>
          </div>
        </Modal>
      )}
    </div>
  )
}

/* ------------------------------------------------------------- paramètres */

export function SettingsPage() {
  const { company } = useMe()
  const { t } = useI18n()
  const [c, setC] = useState<Company>(company)
  const [saved, setSaved] = useState(false)
  if (!company) return <Empty />
  const set = <K extends keyof Company>(k: K, v: Company[K]) => { setC({ ...c, [k]: v }); setSaved(false) }
  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_settings')} />
      <Card title={t('company')}>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t('name')}><input value={c.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label={t('ice')}><input value={c.ice} maxLength={15} onChange={(e) => set('ice', e.target.value.replace(/\D/g, ''))} /></Field>
          <Field label={t('city')}><input value={c.city} onChange={(e) => set('city', e.target.value)} /></Field>
          <Field label={t('phone')}><input value={c.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label={t('max_discount_sales')}><input type="number" min={0} max={100} value={c.max_discount_sales} onChange={(e) => set('max_discount_sales', Number(e.target.value))} /></Field>
          <Field label={t('max_discount_manager')}><input type="number" min={0} max={100} value={c.max_discount_manager} onChange={(e) => set('max_discount_manager', Number(e.target.value))} /></Field>
          <Field label={t('gps_tolerance')}><input type="number" min={50} step={50} value={c.gps_tolerance_m} onChange={(e) => set('gps_tolerance_m', Number(e.target.value))} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.signature_required} onChange={(e) => set('signature_required', e.target.checked)} /> {t('signature_required')}</label>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Button onClick={() => { update('companies', company.id, c); setSaved(true) }}>{t('save')}</Button>
          {saved && <span className="text-sm text-emerald-700">✓ {t('saved')}</span>}
        </div>
      </Card>
      {isDemo && (
        <Card title={t('demo_mode')}>
          <p className="mb-3 text-sm text-slate-600">{t('demo_explain')}</p>
          <Button variant="danger" onClick={async () => { if (await confirmAsk(t('reset_demo') + ' ?')) resetDemo() }}>{t('reset_demo')}</Button>
        </Card>
      )}
    </div>
  )
}
