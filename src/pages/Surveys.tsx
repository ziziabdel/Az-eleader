import { useState } from 'react'
import { BarList } from '../components/charts'
import { Badge, Button, Card, downloadCsv, Empty, Field, Modal, PageHeader, PhotoButton, confirmAsk } from '../components/ui'
import { insert, remove, uid, update, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { useMe } from '../lib/session'
import type { CustomerType, Question, QuestionType, Survey } from '../lib/types'
import { CUSTOMER_TYPES } from './Customers'

const QTYPES: QuestionType[] = ['yesno', 'number', 'text', 'choice', 'photo', 'price']

/** Questions visibles compte tenu des réponses déjà données (logique conditionnelle). */
export function visibleQuestions(s: Survey, answers: Record<string, string>) {
  return s.questions.filter((q) => !q.show_if || answers[q.show_if.question_id] === q.show_if.equals)
}

export function SurveyRunner({ survey, answers, onChange }: { survey: Survey; answers: Record<string, string>; onChange: (a: Record<string, string>) => void }) {
  const { t } = useI18n()
  const set = (id: string, v: string) => onChange({ ...answers, [id]: v })
  return (
    <div className="space-y-4">
      {visibleQuestions(survey, answers).map((q) => (
        <div key={q.id}>
          <div className="mb-1.5 text-sm font-medium">{q.label}{q.required && <span className="text-red-600"> *</span>}</div>
          {q.type === 'yesno' && (
            <div className="flex gap-2">
              {['oui', 'non'].map((v) => (
                <button key={v} type="button" onClick={() => set(q.id, v)} className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium md:flex-none ${answers[q.id] === v ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white'}`}>
                  {v === 'oui' ? t('yes') : t('no')}
                </button>
              ))}
            </div>
          )}
          {(q.type === 'number' || q.type === 'price') && (
            <input type="number" inputMode="decimal" step={q.type === 'price' ? '0.01' : '1'} value={answers[q.id] ?? ''} onChange={(e) => set(q.id, e.target.value)} className="w-40" />
          )}
          {q.type === 'text' && <textarea rows={2} value={answers[q.id] ?? ''} onChange={(e) => set(q.id, e.target.value)} className="w-full" />}
          {q.type === 'choice' && (
            <div className="flex flex-wrap gap-2">
              {q.options.filter(Boolean).map((o) => (
                <button key={o} type="button" onClick={() => set(q.id, o)} className={`rounded-lg border px-3 py-2 text-sm ${answers[q.id] === o ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white'}`}>{o}</button>
              ))}
            </div>
          )}
          {q.type === 'photo' && (
            <div className="flex items-center gap-3">
              <PhotoButton onPhoto={(d) => set(q.id, d)} />
              {answers[q.id] && <img src={answers[q.id]} alt="" className="h-16 w-16 rounded-lg object-cover" />}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export function missingRequired(s: Survey, answers: Record<string, string>) {
  return visibleQuestions(s, answers).filter((q) => q.required && !answers[q.id])
}

function SurveyEditor({ initial, onClose }: { initial: Survey | null; onClose: () => void }) {
  const { me } = useMe()
  const { t } = useI18n()
  const [s, setS] = useState<Omit<Survey, 'id'>>(() => initial ?? { company_id: me.company_id, name: '', customer_types: ['epicerie', 'superette'], questions: [], active: true })
  const setQ = (i: number, patch: Partial<Question>) => setS({ ...s, questions: s.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) })
  const save = () => {
    if (!s.name || !s.questions.length) return
    if (initial) update('surveys', initial.id, s)
    else insert('surveys', s)
    onClose()
  }
  return (
    <Modal open onClose={onClose} wide title={initial ? t('edit') : t('new')} footer={<>
      {initial && <Button variant="danger" className="me-auto" onClick={async () => { if (await confirmAsk(t('confirm_delete'))) { remove('surveys', initial.id); onClose() } }}>{t('delete')}</Button>}
      <Button variant="secondary" onClick={onClose}>{t('cancel')}</Button>
      <Button onClick={save} disabled={!s.name || !s.questions.length}>{t('save')}</Button>
    </>}>
      <div className="space-y-4">
        <Field label={`${t('name')} *`}><input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></Field>
        <Field group label={t('target_types')}>
          <div className="flex flex-wrap gap-3">
            {CUSTOMER_TYPES.map((ct) => (
              <label key={ct} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={s.customer_types.includes(ct)} onChange={(e) => setS({ ...s, customer_types: e.target.checked ? [...s.customer_types, ct] : s.customer_types.filter((x) => x !== ct) as CustomerType[] })} />
                {t(`ct_${ct}` as TKey)}
              </label>
            ))}
          </div>
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.active} onChange={(e) => setS({ ...s, active: e.target.checked })} /> {t('active')}</label>

        <div className="space-y-3">
          <div className="text-sm font-semibold">{t('questions')}</div>
          {s.questions.map((q, i) => (
            <div key={q.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
              <div className="flex gap-2">
                <span className="pt-2 text-xs font-bold text-slate-400">{i + 1}</span>
                <input className="min-w-0 flex-1" value={q.label} placeholder={t('question')} onChange={(e) => setQ(i, { label: e.target.value })} />
                <select value={q.type} onChange={(e) => setQ(i, { type: e.target.value as QuestionType })}>
                  {QTYPES.map((x) => <option key={x} value={x}>{t(`qt_${x}` as TKey)}</option>)}
                </select>
                <button className="px-2 text-red-600" onClick={() => setS({ ...s, questions: s.questions.filter((_, j) => j !== i) })}>×</button>
              </div>
              {q.type === 'choice' && (
                <Field label={t('options')}><textarea rows={3} value={q.options.join('\n')} onChange={(e) => setQ(i, { options: e.target.value.split('\n') })} /></Field>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={q.required} onChange={(e) => setQ(i, { required: e.target.checked })} /> {t('required')}</label>
                <span className="ms-3 text-slate-500">{t('show_if')}</span>
                <select className="py-1 text-xs" value={q.show_if?.question_id ?? ''} onChange={(e) => setQ(i, { show_if: e.target.value ? { question_id: e.target.value, equals: q.show_if?.equals ?? 'oui' } : null })}>
                  <option value="">—</option>
                  {s.questions.slice(0, i).map((p, j) => <option key={p.id} value={p.id}>{j + 1}. {p.label.slice(0, 30)}</option>)}
                </select>
                {q.show_if && <>
                  <span className="text-slate-500">{t('equals')}</span>
                  <input className="w-28 py-1 text-xs" value={q.show_if.equals} onChange={(e) => setQ(i, { show_if: { ...q.show_if!, equals: e.target.value } })} />
                </>}
              </div>
            </div>
          ))}
          <Button variant="secondary" onClick={() => setS({ ...s, questions: [...s.questions, { id: uid().slice(0, 8), label: '', type: 'yesno', options: [], required: false, show_if: null }] })}>+ {t('add_question')}</Button>
        </div>
      </div>
    </Modal>
  )
}

export function SurveysPage() {
  const { t } = useI18n()
  const surveys = useTable('surveys')
  const responses = useTable('audit_responses')
  const [edit, setEdit] = useState<Survey | null | 'new'>(null)
  return (
    <div>
      <PageHeader title={t('nav_surveys')} actions={<Button onClick={() => setEdit('new')}>+ {t('add')}</Button>} />
      {surveys.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {surveys.map((s) => (
            <button key={s.id} onClick={() => setEdit(s)} className="rounded-xl border border-slate-200 bg-white p-4 text-start shadow-sm hover:border-brand-500">
              <div className="flex justify-between gap-2"><span className="font-semibold">{s.name}</span><Badge tone={s.active ? 'green' : 'gray'}>{s.active ? t('active') : t('inactive')}</Badge></div>
              <div className="mt-1 text-xs text-slate-500">{s.questions.length} {t('questions').toLowerCase()} · {t('responses_count', { n: responses.filter((r) => r.survey_id === s.id).length })}</div>
              <div className="mt-2 flex flex-wrap gap-1">{s.customer_types.map((c) => <Badge key={c}>{t(`ct_${c}` as TKey)}</Badge>)}</div>
            </button>
          ))}
        </div>
      ) : <Empty />}
      {edit && <SurveyEditor initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

export function AuditsPage() {
  const { t, num, dateFmt } = useI18n()
  const surveys = useTable('surveys')
  const responses = useTable('audit_responses')
  const customers = useTable('customers')
  const users = useTable('users')
  const [sid, setSid] = useState(surveys[0]?.id ?? '')
  const s = surveys.find((x) => x.id === sid)
  const rows = responses.filter((r) => r.survey_id === sid).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const cust = (id: string) => customers.find((c) => c.id === id)?.name ?? '—'

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_audits')} subtitle={t('responses_count', { n: rows.length })} actions={<>
        <select value={sid} onChange={(e) => setSid(e.target.value)}>{surveys.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        {s && <Button variant="secondary" onClick={() => downloadCsv(`audit-${s.name}.csv`, ['Date', 'Client', 'Commercial', ...s.questions.map((q) => q.label)], rows.map((r) => [r.created_at.slice(0, 10), cust(r.customer_id), users.find((u) => u.id === r.sales_id)?.name, ...s.questions.map((q) => (q.type === 'photo' ? (r.answers[q.id] ? 'photo' : '') : r.answers[q.id]))]))}>⬇ CSV</Button>}
      </>} />
      {s && (
        <div className="grid gap-4 md:grid-cols-2">
          {s.questions.filter((q) => q.type !== 'text' && q.type !== 'photo').map((q) => {
            const vals = rows.map((r) => r.answers[q.id]).filter(Boolean)
            let body
            if (q.type === 'yesno' || q.type === 'choice') {
              const opts = q.type === 'yesno' ? ['oui', 'non'] : q.options
              body = <BarList data={opts.map((o) => ({ label: o === 'oui' ? t('yes') : o === 'non' ? t('no') : o, value: vals.filter((v) => v === o).length, sub: vals.length ? `${num((vals.filter((v) => v === o).length / vals.length) * 100)} %` : '' }))} format={(n) => num(n)} />
            } else {
              const nums = vals.map(Number).filter((n) => !isNaN(n))
              const avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0
              body = <div className="tabular-nums"><div className="text-2xl font-bold">{num(avg, q.type === 'price' ? 2 : 1)}{q.type === 'price' ? ' DH' : ''}</div><div className="text-xs text-slate-500">moy. · min {num(Math.min(...nums, 0), 2)} · max {num(nums.length ? Math.max(...nums) : 0, 2)} · n = {nums.length}</div></div>
            }
            return <Card key={q.id} title={q.label}>{body}</Card>
          })}
        </div>
      )}
      <Card title={t('answers')}>
        <ul className="divide-y divide-slate-100 text-sm">
          {rows.slice(0, 30).map((r) => (
            <li key={r.id} className="py-2">
              <div className="text-xs text-slate-500">{dateFmt(r.created_at, true)} · {cust(r.customer_id)} · {users.find((u) => u.id === r.sales_id)?.name}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {s?.questions.filter((q) => r.answers[q.id]).map((q) => (
                  <span key={q.id}><span className="text-slate-500">{q.label} : </span>{q.type === 'photo' ? <a href={r.answers[q.id]} target="_blank" rel="noreferrer">📷</a> : <b>{r.answers[q.id]}</b>}</span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
