import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useI18n, type TKey } from '../lib/i18n'
import type { Claim, OrderStatus } from '../lib/types'
type ClaimStatus = Claim['status']

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 disabled:bg-slate-300',
  secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 disabled:text-slate-400',
  danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
  ghost: 'text-slate-600 hover:bg-slate-100',
}

export function Button({
  variant = 'primary', className = '', size = 'md', ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  const sz = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : size === 'lg' ? 'px-5 py-3 text-base' : 'px-4 py-2 text-sm'
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed ${sz} ${VARIANTS[variant]} ${className}`}
    />
  )
}

export function Card({ children, className = '', title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
          {action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-bold text-slate-900 md:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** `group` : rend un <div> au lieu d'un <label>, obligatoire quand le contenu a plusieurs contrôles
 *  (sinon le navigateur « clique » le premier contrôle à chaque clic dans la zone). */
export function Field({ label, children, hint, className = '', group }: { label: ReactNode; children: ReactNode; hint?: ReactNode; className?: string; group?: boolean }) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className={`flex flex-col gap-1 text-sm ${className}`}>
      <span className="font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </Tag>
  )
}

export function Modal({ open, onClose, title, children, footer, wide }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 md:items-center md:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl md:rounded-2xl ${wide ? 'md:max-w-3xl' : 'md:max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-2xl leading-none text-slate-400 hover:bg-slate-100" aria-label="close">×</button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="safe-bottom flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</footer>}
      </div>
    </div>
  )
}

const TONES = {
  gray: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-50 text-blue-700',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-700',
  teal: 'bg-brand-50 text-brand-800',
}
export type Tone = keyof typeof TONES
export function Badge({ tone = 'gray', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>
}

const ORDER_TONE: Record<OrderStatus, Tone> = { envoyee: 'blue', a_valider: 'amber', validee: 'teal', refusee: 'red', livree: 'green', annulee: 'gray' }
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useI18n()
  return <Badge tone={ORDER_TONE[status]}>{status === 'a_valider' ? '⚠ ' : ''}{t(`st_${status}` as TKey)}</Badge>
}
const CLAIM_TONE: Record<ClaimStatus, Tone> = { ouverte: 'amber', en_cours: 'blue', resolue: 'green' }
export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  const { t } = useI18n()
  return <Badge tone={CLAIM_TONE[status]}>{t(`cs_${status}` as TKey)}</Badge>
}

export function Empty({ children }: { children?: ReactNode }) {
  const { t } = useI18n()
  return <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{children ?? t('empty')}</div>
}

export function StatTile({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 md:text-2xl">{value}</div>
      {sub && <div className={`mt-1 text-xs ${tone === 'up' ? 'text-emerald-700' : tone === 'down' ? 'text-red-700' : 'text-slate-500'}`}>{sub}</div>}
    </div>
  )
}

export function Progress({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(value)}>
      <div className={`h-full rounded-full ${value >= 100 ? 'bg-emerald-600' : 'bg-series-1'}`} style={{ width: `${v}%` }} />
    </div>
  )
}

export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n()
  return <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={t('search')} className="w-full md:w-72" />
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium ${value === o.value ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Tableau sur ordinateur, liste de cartes sur téléphone. */
export function ResponsiveTable<T>({
  rows, columns, onRowClick, rowKey, mobile,
}: {
  rows: T[]
  columns: { header: ReactNode; cell: (r: T) => ReactNode; className?: string }[]
  onRowClick?: (r: T) => void
  rowKey: (r: T) => string
  mobile: (r: T) => ReactNode
}) {
  if (!rows.length) return <Empty />
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-start text-xs uppercase tracking-wide text-slate-500">
            <tr>{columns.map((c, i) => <th key={i} className={`px-3 py-2 text-start font-medium ${c.className ?? ''}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={rowKey(r)} onClick={() => onRowClick?.(r)} className={onRowClick ? 'cursor-pointer hover:bg-slate-50' : ''}>
                {columns.map((c, i) => <td key={i} className={`px-3 py-2 ${c.className ?? ''}`}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2 md:hidden">
        {rows.map((r) => (
          <li key={rowKey(r)} onClick={() => onRowClick?.(r)} className={`rounded-xl border border-slate-200 bg-white p-3 shadow-sm ${onRowClick ? 'active:bg-slate-50' : ''}`}>
            {mobile(r)}
          </li>
        ))}
      </ul>
    </>
  )
}

/* -------------------------------------------------------------- signature */

export function SignaturePad({ value, onChange }: { value: string | null; onChange: (dataUrl: string | null) => void }) {
  const { t } = useI18n()
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [empty, setEmpty] = useState(!value)

  useEffect(() => {
    const c = ref.current!
    const ratio = window.devicePixelRatio || 1
    c.width = c.offsetWidth * ratio
    c.height = c.offsetHeight * ratio
    const ctx = c.getContext('2d')!
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#0f172a'
    if (value) {
      const img = new Image()
      img.onload = () => ctx.drawImage(img, 0, 0, c.offsetWidth, c.offsetHeight)
      img.src = value
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  return (
    <div>
      <div className="relative">
        <canvas
          ref={ref}
          className="h-36 w-full touch-none rounded-lg border border-dashed border-slate-400 bg-white"
          onPointerDown={(e) => {
            drawing.current = true
            ref.current!.setPointerCapture(e.pointerId)
            const ctx = ref.current!.getContext('2d')!
            ctx.beginPath()
            ctx.moveTo(...pos(e))
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return
            const ctx = ref.current!.getContext('2d')!
            ctx.lineTo(...pos(e))
            ctx.stroke()
            setEmpty(false)
          }}
          onPointerUp={() => {
            drawing.current = false
            onChange(ref.current!.toDataURL('image/png'))
          }}
        />
        {empty && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-400">{t('sign_here')}</span>}
      </div>
      <button
        type="button"
        className="mt-1 text-xs text-slate-500 underline"
        onClick={() => {
          const c = ref.current!
          c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
          setEmpty(true)
          onChange(null)
        }}
      >
        {t('clear')}
      </button>
    </div>
  )
}

/* ----------------------------------------------------------------- photos */

/** Réduit une photo (max 1280 px, JPEG 0,7) pour économiser le stockage et la data mobile. */
export function compressImage(file: File, max = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * scale)
      c.height = Math.round(img.height * scale)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      resolve(c.toDataURL('image/jpeg', 0.7))
    }
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}

export function PhotoButton({ onPhoto, label }: { onPhoto: (dataUrl: string) => void; label?: ReactNode }) {
  const { t } = useI18n()
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">
      📷 {label ?? t('take_photo')}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (f) onPhoto(await compressImage(f))
          e.target.value = ''
        }}
      />
    </label>
  )
}

/* ------------------------------------------------------------------ export */

/** Export CSV lisible par Excel (séparateur « ; » et BOM UTF-8 pour les accents et l'arabe). */
export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : v
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/* ---------------------------------------------- boîtes de dialogue intégrées
   (remplacent confirm/prompt/alert du navigateur : plus lisibles au téléphone,
   traduites, et utilisables dans les cadres sécurisés qui les bloquent) */

type DialogReq = { message: string; input?: boolean; okOnly?: boolean; danger?: boolean; resolve: (v: string | null) => void }
let pushDialog: ((r: DialogReq) => void) | null = null

/** Renvoie null si annulé, sinon le texte saisi ('' pour une simple confirmation). */
export function ask(message: string, opts: { input?: boolean; okOnly?: boolean; danger?: boolean } = {}): Promise<string | null> {
  return new Promise((resolve) => {
    if (!pushDialog) return resolve(opts.input ? '' : '')
    pushDialog({ message, ...opts, resolve })
  })
}
export const confirmAsk = async (message: string) => (await ask(message, { danger: true })) !== null
export const notify = async (message: string) => { await ask(message, { okOnly: true }) }

export function DialogHost() {
  const { t } = useI18n()
  const [req, setReq] = useState<DialogReq | null>(null)
  const [text, setText] = useState('')
  useEffect(() => {
    pushDialog = (r) => { setText(''); setReq(r) }
    return () => { pushDialog = null }
  }, [])
  if (!req) return null
  const done = (v: string | null) => { req.resolve(v); setReq(null) }
  return (
    <Modal open onClose={() => done(req.okOnly ? '' : null)} title={req.message} footer={<>
      {!req.okOnly && <Button variant="secondary" onClick={() => done(null)}>{t('cancel')}</Button>}
      <Button variant={req.danger ? 'danger' : 'primary'} onClick={() => done(req.input ? text : '')} autoFocus>OK</Button>
    </>}>
      {req.input ? <textarea rows={3} autoFocus value={text} onChange={(e) => setText(e.target.value)} className="w-full" /> : <span />}
    </Modal>
  )
}
