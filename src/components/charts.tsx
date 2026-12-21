import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

/* Graphiques simples, une seule série : couleur unique (--color-series-1), valeurs lisibles
   au survol/au doigt et via une vue tableau. */

export function ColumnChart({ data, format, height = 180 }: {
  data: { label: string; value: number }[]
  format: (n: number) => string
  height?: number
}) {
  const [hover, setHover] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const max = Math.max(1, ...data.map((d) => d.value))
  const W = 600
  const H = height
  const pad = 22
  const bw = W / data.length
  if (table) {
    return (
      <div>
        <button onClick={() => setTable(false)} className="mb-2 text-xs text-slate-500 underline">📊</button>
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-sm tabular-nums">
            <tbody>{data.map((d) => <tr key={d.label} className="border-b border-slate-100"><td className="py-1">{d.label}</td><td className="py-1 text-end">{format(d.value)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    )
  }
  return (
    <div className="relative">
      <button onClick={() => setTable(true)} className="absolute end-0 -top-1 z-10 text-xs text-slate-400 underline" aria-label="table">▦</button>
      <svg viewBox={`0 0 ${W} ${H + pad}`} className="w-full" role="img" onPointerLeave={() => setHover(null)}>
        {[0.5, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={H - H * f * 0.92} y2={H - H * f * 0.92} stroke="#e2e8f0" strokeDasharray="3 3" />
        ))}
        <line x1={0} x2={W} y1={H} y2={H} stroke="#cbd5e1" />
        {data.map((d, i) => {
          const h = (d.value / max) * H * 0.92
          const x = i * bw + 1
          const w = Math.max(1, bw - 2)
          return (
            <g key={d.label} onPointerEnter={() => setHover(i)} onClick={() => setHover(i)}>
              <rect x={i * bw} y={0} width={bw} height={H} fill="transparent" />
              <path
                d={h > 4 ? `M${x},${H} v${-(h - 4)} q0,-4 4,-4 h${w - 8} q4,0 4,4 v${h - 4} z` : `M${x},${H} v${-h} h${w} v${h} z`}
                fill="var(--color-series-1)"
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
            </g>
          )
        })}
        {data.map((d, i) => (i % Math.ceil(data.length / 8) === 0 ? (
          <text key={d.label} x={i * bw + bw / 2} y={H + 15} textAnchor="middle" fontSize="11" fill="#64748b">{d.label}</text>
        ) : null))}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 rounded-md bg-slate-900 px-2 py-1 text-xs text-white shadow"
          style={{ left: `${Math.min(80, Math.max(0, ((hover + 0.5) / data.length) * 100 - 10))}%` }}>
          <b className="tabular-nums">{format(data[hover].value)}</b> · {data[hover].label}
        </div>
      )}
    </div>
  )
}

export function BarList({ data, format, }: {
  data: { label: string; value: number; target?: number; sub?: string }[]
  format: (n: number) => string
}) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.target ?? 0)))
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} title={`${d.label} : ${format(d.value)}${d.target ? ' / ' + format(d.target) : ''}`}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate">{d.label}</span>
            <span className="shrink-0 font-semibold tabular-nums">{format(d.value)}{d.sub && <span className="ms-1 text-xs font-normal text-slate-500">{d.sub}</span>}</span>
          </div>
          <div className="relative h-2.5 rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-series-1" style={{ width: `${(d.value / max) * 100}%` }} />
            {d.target ? <div className="absolute -top-1 h-4.5 w-0.5 bg-slate-700" style={{ insetInlineStart: `${(d.target / max) * 100}%` }} /> : null}
          </div>
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------------------------------------------- carte */

export interface MapPoint { id: string; lat: number; lng: number; label: string; color?: string; number?: number }

export function MapView({ points, onSelect, height = 320, line }: { points: MapPoint[]; onSelect?: (id: string) => void; height?: number; line?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    if (!ref.current || map.current) return
    map.current = L.map(ref.current, { zoomControl: true, attributionControl: true }).setView([33.58, -7.62], 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map.current)
    layer.current = L.layerGroup().addTo(map.current)
    return () => {
      map.current?.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const g = layer.current
    if (!g || !map.current) return
    g.clearLayers()
    const pts = points.filter((p) => p.lat != null && p.lng != null)
    pts.forEach((p) => {
      const icon = L.divIcon({
        className: '',
        html: `<div style="background:${p.color ?? '#0f766e'};color:#fff;border:2px solid #fff;border-radius:999px;min-width:26px;height:26px;display:flex;align-items:center;justify-content:center;font:600 12px system-ui;box-shadow:0 1px 4px rgba(0,0,0,.35)">${p.number ?? ''}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      })
      const m = L.marker([p.lat, p.lng], { icon, title: p.label }).addTo(g)
      m.bindTooltip(p.label)
      if (onSelect) m.on('click', () => onSelect(p.id))
    })
    if (line && pts.length > 1) L.polyline(pts.map((p) => [p.lat, p.lng]), { color: '#0f766e', weight: 2, dashArray: '6 6' }).addTo(g)
    if (pts.length) map.current.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])), { padding: [30, 30], maxZoom: 15 })
  }, [points, onSelect, line])

  return <div ref={ref} style={{ height }} className="z-0 overflow-hidden rounded-xl border border-slate-200" />
}
