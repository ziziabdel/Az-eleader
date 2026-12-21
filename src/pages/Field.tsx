import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MapView } from '../components/charts'
import { OrderBuilder } from '../components/OrderBuilder'
import { Badge, Button, Card, Empty, Field, PageHeader, PhotoButton, Progress } from '../components/ui'
import { insert, nowIso, update, useTable } from '../lib/db'
import { useI18n, type TKey } from '../lib/i18n'
import { visibleCustomers } from '../lib/orders'
import { distanceMeters } from '../lib/pricing'
import { useMe } from '../lib/session'
import type { Customer } from '../lib/types'
import { missingRequired, SurveyRunner } from './Surveys'
import { CollectButton } from '../components/Payment'
import { myVehicle } from '../lib/van'

const todayStr = () => new Date().toISOString().slice(0, 10)
const weekday = () => (new Date().getDay() === 0 ? 7 : new Date().getDay())

export function TodayPage() {
  const { me } = useMe()
  const { t, dateFmt } = useI18n()
  const routes = useTable('routes')
  const customers = useTable('customers')
  const visits = useTable('visits')
  const [view, setView] = useState<'list' | 'map'>('list')
  const [showOthers, setShowOthers] = useState(false)
  const nav = useNavigate()

  const route = routes.find((r) => r.sales_id === me.id && r.weekday === weekday())
  const stops = (route?.customer_ids ?? []).map((id) => customers.find((c) => c.id === id)).filter((c): c is Customer => !!c)
  const todays = visits.filter((v) => v.sales_id === me.id && v.date === todayStr())
  const state = (cid: string) => {
    const v = todays.find((x) => x.customer_id === cid)
    return !v ? 'todo' : v.status === 'en_cours' ? 'doing' : 'done'
  }
  const done = stops.filter((c) => state(c.id) === 'done').length
  const others = visibleCustomers(me, customers).filter((c) => !stops.some((s) => s.id === c.id))
  const points = useMemo(() => stops.filter((c) => c.lat != null).map((c, i) => ({
    id: c.id, lat: c.lat!, lng: c.lng!, label: `${i + 1}. ${c.name}`, number: i + 1,
    color: state(c.id) === 'done' ? '#64748b' : state(c.id) === 'doing' ? '#257de0' : '#0f766e',
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [stops.map((s) => s.id).join(), todays.length])

  const Row = ({ c, i }: { c: Customer; i?: number }) => {
    const s = state(c.id)
    return (
      <li>
        <button onClick={() => nav(`/visit/${c.id}`)} className={`flex w-full items-center gap-3 rounded-xl border bg-white p-3 text-start shadow-sm ${s === 'doing' ? 'border-series-1 ring-2 ring-blue-100' : 'border-slate-200'} ${s === 'done' ? 'opacity-60' : ''}`}>
          {i !== undefined && <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${s === 'done' ? 'bg-slate-400' : 'bg-brand-700'}`}>{s === 'done' ? '✓' : i + 1}</span>}
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{c.name}</div>
            <div className="truncate text-xs text-slate-500">{t(`ct_${c.type}` as TKey)} · {c.address}</div>
          </div>
          <Badge tone={s === 'done' ? 'gray' : s === 'doing' ? 'blue' : 'teal'}>{s === 'done' ? t('visited') : s === 'doing' ? t('in_progress') : t('to_visit')}</Badge>
        </button>
      </li>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_today')} subtitle={`${t(`weekday_${weekday()}` as TKey)} ${dateFmt(nowIso())}`}
        actions={stops.length > 0 && <Button variant="secondary" onClick={() => setView(view === 'list' ? 'map' : 'list')}>{view === 'list' ? '🗺️' : '☰'}</Button>} />
      {stops.length > 0 ? (
        <>
          <div>
            <div className="mb-1 flex justify-between text-sm"><span>{t('visits_done')}</span><b className="tabular-nums">{done} / {stops.length}</b></div>
            <Progress value={(done / stops.length) * 100} />
          </div>
          {view === 'map' ? <MapView points={points} height={420} line onSelect={(id) => nav(`/visit/${id}`)} />
            : <ol className="space-y-2">{stops.map((c, i) => <Row key={c.id} c={c} i={i} />)}</ol>}
        </>
      ) : <Empty>{t('no_route_today')}</Empty>}

      <div>
        <button onClick={() => setShowOthers(!showOthers)} className="text-sm font-medium text-brand-700">
          {showOthers ? '▾' : '▸'} {t('out_of_route')} · {t('other_customers')} ({others.length})
        </button>
        {showOthers && <ul className="mt-2 space-y-2">{others.map((c) => <Row key={c.id} c={c} />)}</ul>}
      </div>
    </div>
  )
}

function getPosition(): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 })
  })
}

export function VisitPage() {
  const { customerId } = useParams()
  const { me, company } = useMe()
  const { t, dateFmt } = useI18n()
  const customers = useTable('customers')
  const visits = useTable('visits')
  const surveys = useTable('surveys')
  const audits = useTable('audit_responses')
  const photos = useTable('photos')
  const orders = useTable('orders')
  const vehicles = useTable('vehicles')
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const [warning, setWarning] = useState('')
  const [tab, setTab] = useState<'audit' | 'photos' | 'order' | 'payment' | 'note'>(me.role === 'sales' ? 'order' : 'audit')
  const [surveyId, setSurveyId] = useState('')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [auditMsg, setAuditMsg] = useState('')
  const [caption, setCaption] = useState('')

  const c = customers.find((x) => x.id === customerId)
  const visit = visits.find((v) => v.customer_id === customerId && v.sales_id === me.id && v.date === todayStr() && v.status === 'en_cours')
  if (!c) return <Empty />

  const applicable = surveys.filter((s) => s.active && s.customer_types.includes(c.type))
  const survey = applicable.find((s) => s.id === surveyId) ?? applicable[0]
  const visitAudits = audits.filter((a) => a.visit_id === visit?.id)
  const visitPhotos = photos.filter((p) => p.visit_id === visit?.id)
  const visitOrders = orders.filter((o) => o.visit_id === visit?.id)

  const checkIn = async () => {
    setBusy(true)
    const pos = await getPosition()
    let distance: number | null = null
    if (pos && c.lat != null && c.lng != null) distance = distanceMeters(pos.coords.latitude, pos.coords.longitude, c.lat, c.lng)
    // R7 : signalé (pas bloqué) au-delà de la tolérance
    if (!pos) setWarning(t('checkin_nogps'))
    else if (distance != null && distance > company.gps_tolerance_m) setWarning(t('checkin_far', { d: distance }))
    insert('visits', {
      company_id: me.company_id, customer_id: c.id, sales_id: me.id, date: todayStr(), check_in_at: nowIso(),
      check_in_lat: pos?.coords.latitude ?? null, check_in_lng: pos?.coords.longitude ?? null, distance_m: distance,
      check_out_at: null, status: 'en_cours', note: '',
    })
    setBusy(false)
  }

  const saveAudit = () => {
    if (!visit || !survey) return
    const missing = missingRequired(survey, answers)
    if (missing.length) return setAuditMsg(`${t('required')} : ${missing.map((q) => q.label).join(', ')}`)
    insert('audit_responses', { company_id: me.company_id, visit_id: visit.id, survey_id: survey.id, customer_id: c.id, sales_id: me.id, answers, created_at: nowIso() })
    // les photos d'audit rejoignent aussi la galerie du client
    survey.questions.filter((q) => q.type === 'photo' && answers[q.id]).forEach((q) => {
      insert('photos', { company_id: me.company_id, visit_id: visit.id, customer_id: c.id, data: answers[q.id], caption: q.label, created_at: nowIso(), created_by: me.id })
    })
    setAnswers({})
    setAuditMsg('✓ ' + t('survey_done'))
  }

  const checkOut = () => {
    if (!visit) return
    update('visits', visit.id, { check_out_at: nowIso(), status: 'terminee' })
    nav('/today')
  }

  const header = (
    <PageHeader
      title={c.name}
      subtitle={<>{t(`ct_${c.type}` as TKey)} · {c.address}</>}
      actions={<>
        <Button variant="ghost" onClick={() => nav('/today')}>← {t('back')}</Button>
        <Link to={`/customers/${c.id}`} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{t('customer_history')}</Link>
        {c.lat != null && <a target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">🧭</a>}
      </>}
    />
  )

  if (!visit) {
    const doneToday = visits.find((v) => v.customer_id === c.id && v.sales_id === me.id && v.date === todayStr() && v.status === 'terminee')
    return (
      <div>
        {header}
        <Card>
          <div className="space-y-3 text-center">
            {doneToday && <p className="text-sm text-slate-500">✓ {t('visited')} · {dateFmt(doneToday.check_out_at, true)}</p>}
            <p className="text-sm text-slate-600">{t('balance')} : <b className={c.balance > c.credit_limit ? 'text-red-700' : ''}>{c.balance.toFixed(2)} / {c.credit_limit} DH</b></p>
            <Button size="lg" className="w-full md:w-auto" disabled={busy} onClick={checkIn}>📍 {busy ? '…' : t('check_in')}</Button>
          </div>
        </Card>
      </div>
    )
  }

  const tabs = [
    ...(applicable.length ? [{ k: 'audit' as const, label: t('step_audit'), n: visitAudits.length }] : []),
    { k: 'photos' as const, label: t('step_photos'), n: visitPhotos.length },
    ...(me.role === 'sales' ? [{ k: 'order' as const, label: t('step_order'), n: visitOrders.length }] : []),
    ...(me.role === 'sales' ? [{ k: 'payment' as const, label: t('step_payment'), n: 0 }] : []),
    { k: 'note' as const, label: t('step_note'), n: visit.note ? 1 : 0 },
  ]

  return (
    <div className="space-y-3">
      {header}
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <Badge tone="blue">● {t('in_progress')}</Badge>
        <span>{t('check_in')} {dateFmt(visit.check_in_at, true)}</span>
        {visit.distance_m != null && <span>· {t('distance')} {visit.distance_m} m</span>}
      </div>
      {warning && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">⚠ {warning}</p>}

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
        {tabs.map((x) => (
          <button key={x.k} onClick={() => setTab(x.k)} className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${tab === x.k ? 'bg-brand-700 text-white' : 'text-slate-600'}`}>
            {x.label}{x.n > 0 && <span className="ms-1">✓</span>}
          </button>
        ))}
      </div>

      {tab === 'audit' && survey && (
        <Card title={
          applicable.length > 1 ? <select value={survey.id} onChange={(e) => { setSurveyId(e.target.value); setAnswers({}) }} className="py-1">{applicable.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select> : survey.name
        }>
          <SurveyRunner survey={survey} answers={answers} onChange={(a) => { setAnswers(a); setAuditMsg('') }} />
          <div className="mt-4 flex items-center gap-3">
            <Button onClick={saveAudit}>{t('save')}</Button>
            {auditMsg && <span className={`text-sm ${auditMsg.startsWith('✓') ? 'text-emerald-700' : 'text-red-700'}`}>{auditMsg}</span>}
          </div>
        </Card>
      )}

      {tab === 'photos' && (
        <Card>
          <div className="flex flex-wrap items-end gap-2">
            <Field label={t('caption')} className="min-w-0 flex-1"><input value={caption} onChange={(e) => setCaption(e.target.value)} /></Field>
            <PhotoButton onPhoto={(data) => { insert('photos', { company_id: me.company_id, visit_id: visit.id, customer_id: c.id, data, caption, created_at: nowIso(), created_by: me.id }); setCaption('') }} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 md:grid-cols-5">
            {visitPhotos.map((p) => (
              <figure key={p.id}><img src={p.data} alt={p.caption} className="aspect-square w-full rounded-lg object-cover" /><figcaption className="truncate text-xs text-slate-500">{p.caption}</figcaption></figure>
            ))}
          </div>
        </Card>
      )}

      {tab === 'order' && me.role === 'sales' && (
        visitOrders.length > 0 ? (
          <Card>
            <p className="mb-3 text-sm text-emerald-700">✓ {t('order_done')}</p>
            <ul className="mb-3 space-y-1 text-sm">{visitOrders.map((o) => <li key={o.id}><Link to={`/orders/${o.id}`} className="text-brand-700 underline">{o.number} · {o.total_ttc.toFixed(2)} DH</Link></li>)}</ul>
            <Button variant="secondary" onClick={() => setTab('note')}>{t('step_note')} →</Button>
          </Card>
        ) : <OrderBuilder customer={c} mode="field" visitId={visit.id} vehicle={myVehicle(me, vehicles)} onDone={() => setTab('note')} />
      )}

      {tab === 'payment' && (
        <Card>
          <p className="mb-3 text-sm">{t('balance')} : <b className={`tabular-nums ${c.balance > c.credit_limit ? 'text-red-700' : ''}`}>{c.balance.toFixed(2)} DH</b> / {c.credit_limit} DH</p>
          <CollectButton customer={c} vehicleId={myVehicle(me, vehicles)?.id ?? null} />
        </Card>
      )}

      {tab === 'note' && (
        <Card>
          <Field label={t('step_note')}>
            <textarea rows={4} defaultValue={visit.note} onBlur={(e) => update('visits', visit.id, { note: e.target.value })} />
          </Field>
        </Card>
      )}

      <div className="pt-2">
        <Button size="lg" variant="secondary" className="w-full border-brand-700 text-brand-800" onClick={checkOut}>■ {t('check_out')}</Button>
      </div>
    </div>
  )
}
