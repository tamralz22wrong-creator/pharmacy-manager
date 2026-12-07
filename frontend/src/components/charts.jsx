import React from 'react'
import { useT } from '../i18n.jsx'

export function BarChart({ data, valueKey = 'revenue', labelKey = 'date', height = 190, format }) {
  const { num, date } = useT()
  const max = Math.max(...data.map((d) => Number(d[valueKey]) || 0), 1)
  return (
    <div className="bars" style={{ height }}>
      {data.map((row) => {
        const value = Number(row[valueKey]) || 0
        const pct = Math.max((value / max) * 100, value > 0 ? 4 : 1.5)
        return (
          <div className="bar-col" key={row[labelKey]}>
            <div className="bar-tip">
              {format ? format(value) : num(value)} · {date(row[labelKey])}
            </div>
            <div className={`bar ${value === 0 ? 'muted' : ''}`} style={{ height: `${pct}%` }} />
            <span className="bar-label">
              {new Date(row[labelKey]).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export function Sparkline({ points = [], color = '#0e7c66', height = 46 }) {
  const values = points.length ? points : [0, 0]
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = max - min || 1
  const width = 120
  const step = width / Math.max(values.length - 1, 1)
  const coords = values.map((v, i) => `${i * step},${height - ((v - min) / span) * (height - 6) - 3}`)
  return (
    <svg className="spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <polyline points={coords.join(' ')} fill="none" stroke={color} strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={`0,${height} ${coords.join(' ')} ${width},${height}`} fill={color} opacity="0.08" stroke="none" />
    </svg>
  )
}

export function ProgressBar({ value, max = 100, tone = 'var(--brand-600)' }) {
  const pct = Math.min(100, Math.max(0, (Number(value) / (Number(max) || 1)) * 100))
  return (
    <div style={{ height: 6, background: '#eef3f1', borderRadius: 99, overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: tone, borderRadius: 99 }} />
    </div>
  )
}
