'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

type Day = { label: string; views: number }

const HEIGHT = 300
const LEFT = 44
const TOP = 12
const BOTTOM = 28

/** Views per day. Point, or use the arrow keys, to read one day. The table below holds them all. */
export function ViewsChart({
  days,
  steps,
  title,
  unit,
}: {
  days: Day[]
  steps: number[]
  title: string
  unit: string
}) {
  const [active, setActive] = useState<number | null>(null)
  // The drawing is as wide as its card, so letters keep their size on every screen.
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(760)
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) =>
      setWidth(Math.max(260, entry.contentRect.width)),
    )
    watcher.observe(box.current!)
    return () => watcher.disconnect()
  }, [])
  const top = steps[steps.length - 1]
  const x = (index: number) => LEFT + (index / Math.max(days.length - 1, 1)) * (width - LEFT - 10)
  const y = (views: number) => HEIGHT - BOTTOM - (views / top) * (HEIGHT - BOTTOM - TOP)
  const line = days
    .map(({ views }, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(views).toFixed(1)}`)
    .join('')
  const last = days.length - 1
  const every = Math.ceil(days.length / Math.max(2, Math.floor(width / 110)))

  const find = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const at = ((event.clientX - box.left) / box.width) * width
    const index = Math.round(((at - LEFT) / (width - LEFT - 10)) * last)
    setActive(Math.min(last, Math.max(0, index)))
  }
  const move = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!by) return
    event.preventDefault()
    setActive((now) => Math.min(last, Math.max(0, (now ?? last) + by)))
  }
  const shown = active === null ? null : days[active]

  return (
    <div className="it-chart" ref={box}>
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-label={title}
        tabIndex={0}
        onPointerMove={find}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive((now) => now ?? last)}
        onBlur={() => setActive(null)}
        onKeyDown={move}
      >
        {steps.map((step) => (
          <g key={step}>
            <line x1={LEFT} x2={width - 10} y1={y(step)} y2={y(step)} className="it-chart__grid" />
            <text x={LEFT - 8} y={y(step) + 4} textAnchor="end">
              {step.toLocaleString('en-IN')}
            </text>
          </g>
        ))}
        {days.map(({ label }, index) =>
          (last - index) % every === 0 ? (
            <text
              key={label}
              x={x(index)}
              y={HEIGHT - 8}
              textAnchor={index === last ? 'end' : 'middle'}
            >
              {label}
            </text>
          ) : null,
        )}
        <path d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} className="it-chart__area" />
        <path d={line} className="it-chart__line" />
        {active !== null && (
          <line x1={x(active)} x2={x(active)} y1={TOP} y2={y(0)} className="it-chart__cross" />
        )}
        <circle
          cx={x(active ?? last)}
          cy={y(days[active ?? last].views)}
          r={5}
          className="it-chart__dot"
        />
      </svg>
      {shown && (
        <div
          className="it-chart__tip"
          role="status"
          style={{ left: `${Math.min(88, Math.max(12, (x(active!) / width) * 100))}%` }}
        >
          <strong>{shown.views.toLocaleString('en-IN')}</strong> {unit}
          <br />
          {shown.label}
        </div>
      )}
    </div>
  )
}
