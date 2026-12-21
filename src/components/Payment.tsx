import { useState } from 'react'
import { useI18n, type TKey } from '../lib/i18n'
import { useMe } from '../lib/session'
import type { Customer } from '../lib/types'
import { PAY_METHODS, recordPayment, type PaymentInput } from '../lib/van'
import { Button, Field, Modal } from './ui'

export const emptyPayment = (amount = 0): PaymentInput => ({ amount, method: 'especes', reference: '', due_date: null })

/** Saisie d'un encaissement : montant, mode, n° de pièce et échéance (chèque / effet). */
export function PaymentFields({ value, onChange, total }: { value: PaymentInput; onChange: (p: PaymentInput) => void; total?: number }) {
  const { t, dh } = useI18n()
  const needsRef = value.method !== 'especes'
  const needsDue = value.method === 'cheque' || value.method === 'effet'
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {PAY_METHODS.map((m) => (
          <button key={m} type="button" onClick={() => onChange({ ...value, method: m })}
            className={`rounded-lg border px-3 py-2 text-sm font-medium ${value.method === m ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white'}`}>
            {t(`pm_${m}` as TKey)}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label={t('amount_collected')}>
          <div className="flex gap-1.5">
            <input type="number" inputMode="decimal" min={0} step="0.01" value={value.amount || ''} placeholder="0"
              onChange={(e) => onChange({ ...value, amount: Number(e.target.value) })} className="min-w-0 flex-1" />
            {total !== undefined && <Button type="button" variant="secondary" size="sm" onClick={() => onChange({ ...value, amount: total })}>{t('pay_full')}</Button>}
          </div>
        </Field>
        {needsRef && <Field label={t('pay_reference')}><input value={value.reference} onChange={(e) => onChange({ ...value, reference: e.target.value })} /></Field>}
        {needsDue && <Field label={t('due_date')}><input type="date" value={value.due_date ?? ''} onChange={(e) => onChange({ ...value, due_date: e.target.value || null })} /></Field>}
      </div>
      {total !== undefined && total - value.amount > 0.004 && (
        <p className="text-xs text-slate-500">{t('on_credit')} : <b className="tabular-nums">{dh(total - value.amount)}</b></p>
      )}
    </div>
  )
}

/** Encaissement libre sur l'encours d'un client (recouvrement). */
export function CollectButton({ customer, vehicleId = null, size = 'md' }: { customer: Customer; vehicleId?: string | null; size?: 'sm' | 'md' }) {
  const { me } = useMe()
  const { t, dh } = useI18n()
  const [open, setOpen] = useState(false)
  const [p, setP] = useState(emptyPayment())
  const [msg, setMsg] = useState('')
  const missingRef = p.method !== 'especes' && !p.reference.trim()
  return (
    <>
      <Button variant="secondary" size={size} onClick={() => { setP(emptyPayment(Math.max(0, customer.balance))); setMsg(''); setOpen(true) }}>💰 {t('collect')}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${t('payment')} · ${customer.name}`} footer={<>
        <Button variant="secondary" onClick={() => setOpen(false)}>{t('cancel')}</Button>
        <Button disabled={!(p.amount > 0) || missingRef} onClick={() => { recordPayment(me, customer, p, null, vehicleId); setMsg(t('payment_saved')); setOpen(false) }}>{t('save')}</Button>
      </>}>
        <p className="mb-3 text-sm text-slate-600">{t('balance')} : <b className="tabular-nums">{dh(customer.balance)}</b></p>
        <PaymentFields value={p} onChange={setP} total={Math.max(0, customer.balance)} />
      </Modal>
      {msg && <span className="text-sm text-emerald-700">✓ {msg}</span>}
    </>
  )
}
