// Gráficas SVG hechas a mano (sin dependencias, consistentes con el diseño).

export function Sparkline({
  values,
  width = 120,
  height = 34,
}: {
  values: number[] // 0..1
  width?: number
  height?: number
}) {
  if (values.length < 2) return <svg width={width} height={height} />
  const max = 1
  const step = width / (values.length - 1)
  const pts = values.map((v, i) => [
    i * step,
    height - 3 - (Math.min(max, v) / max) * (height - 6),
  ])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const last = values[values.length - 1]
  return (
    <svg width={width} height={height} className="spark">
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
      <circle
        cx={pts[pts.length - 1][0]}
        cy={pts[pts.length - 1][1]}
        r={3}
        fill={last >= 1 ? 'var(--gold)' : 'var(--accent)'}
      />
    </svg>
  )
}

export function Trend({
  points,
  height = 140,
}: {
  points: { label: string; pct: number }[]
  height?: number
}) {
  const width = 640
  const padL = 28
  const padB = 18
  const innerW = width - padL
  const innerH = height - padB
  if (points.length < 2) return <div className="muted small">Sin datos suficientes aún.</div>
  const step = innerW / (points.length - 1)
  const xy = points.map((p, i) => [
    padL + i * step,
    innerH - p.pct * (innerH - 6) + 3,
  ])
  const line = xy.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L${xy[xy.length - 1][0].toFixed(1)} ${innerH} L${xy[0][0].toFixed(1)} ${innerH} Z`
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="trend" preserveAspectRatio="none">
      {[0, 0.5, 1].map((g) => (
        <g key={g}>
          <line
            x1={padL}
            x2={width}
            y1={innerH - g * (innerH - 6) + 3}
            y2={innerH - g * (innerH - 6) + 3}
            stroke="var(--line)"
            strokeWidth={1}
          />
          <text x={0} y={innerH - g * (innerH - 6) + 6} className="axis">
            {Math.round(g * 100)}
          </text>
        </g>
      ))}
      <path d={area} fill="rgba(167,139,250,.13)" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round" />
      {points.map((p, i) =>
        i % Math.ceil(points.length / 6) === 0 ? (
          <text key={i} x={xy[i][0]} y={height - 4} className="axis" textAnchor="middle">
            {p.label}
          </text>
        ) : null
      )}
    </svg>
  )
}

export function Bars({
  rows,
  height = 150,
}: {
  rows: { label: string; pct: number; note?: string }[]
  height?: number
}) {
  const width = 640
  const n = rows.length
  const gap = 14
  const bw = (width - gap * (n - 1)) / n
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="bars" preserveAspectRatio="none">
      {rows.map((r, i) => {
        const h = Math.max(2, r.pct * (height - 34))
        const x = i * (bw + gap)
        const y = height - 22 - h
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={bw}
              height={h}
              rx={5}
              fill={r.pct >= 1 ? 'var(--gold)' : 'var(--accent)'}
            />
            <text x={x + bw / 2} y={y - 5} className="axis" textAnchor="middle">
              {Math.round(r.pct * 100)}%
            </text>
            <text x={x + bw / 2} y={height - 7} className="axis" textAnchor="middle">
              {r.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
