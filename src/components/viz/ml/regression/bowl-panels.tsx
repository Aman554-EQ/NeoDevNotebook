"use client"

import { HOUSES } from "./model"
import { BEST, DOMAIN, ellipse, LEVELS, visible, type BowlFrame, type BowlPath } from "./cost-bowl"

const TONE: Record<BowlPath["tone"], string> = {
  accent: "var(--accent)",
  easy: "var(--easy)",
  medium: "var(--medium)",
  hard: "var(--hard)",
}

/** The 10 houses and the line ŷ = w·x + b for the frame's (w, b). */
export function DataPanel({ point, label }: { point: { w: number; b: number }; label: string }) {
  const sx = (x: number) => 34 + ((x - 0.4) / 2.1) * 196
  const sy = (y: number) => 150 - ((y - 1) / 5) * 136
  const { w, b } = point
  // Clip the line to the plotted x range.
  const x0 = 0.4
  const x1 = 2.5
  return (
    <svg viewBox="0 0 240 184" className="h-auto w-full" role="img" aria-label={label}>
      <line x1={34} y1={150} x2={232} y2={150} stroke="var(--muted)" />
      <line x1={34} y1={10} x2={34} y2={150} stroke="var(--muted)" />
      <text x={133} y={180} fontSize={11} textAnchor="middle" fill="var(--ink)">
        size (100 m²)
      </text>
      <text x={40} y={10} fontSize={11} fill="var(--ink)">
        price ($100k)
      </text>
      {[1, 2].map((x) => (
        <text key={x} x={sx(x)} y={164} fontSize={10} textAnchor="middle" fill="var(--muted)">
          {x}
        </text>
      ))}
      {[2, 4].map((y) => (
        <text key={y} x={28} y={sy(y) + 4} fontSize={10} textAnchor="end" fill="var(--muted)">
          {y}
        </text>
      ))}
      <defs>
        <clipPath id="bowl-data-clip">
          <rect x={34} y={10} width={198} height={140} />
        </clipPath>
      </defs>
      <g clipPath="url(#bowl-data-clip)">
        {HOUSES.map((p, i) => (
          <line
            key={`r${i}`}
            x1={sx(p.x)}
            y1={sy(p.y)}
            x2={sx(p.x)}
            y2={sy(w * p.x + b)}
            stroke="var(--hard)"
            strokeDasharray="3 2"
          />
        ))}
        <line
          x1={sx(x0)}
          y1={sy(w * x0 + b)}
          x2={sx(x1)}
          y2={sy(w * x1 + b)}
          stroke="var(--accent)"
          strokeWidth={2.5}
        />
      </g>
      {HOUSES.map((p, i) => (
        <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={3.5} fill="var(--ink)" />
      ))}
    </svg>
  )
}

/** Contour map of J(w, b) seen from above: the 2D twin of the 3D bowl. */
export function ContourPanel({ frame }: { frame: BowlFrame }) {
  const sx = (w: number) => 30 + ((w - DOMAIN.w[0]) / (DOMAIN.w[1] - DOMAIN.w[0])) * 200
  const sy = (b: number) => 154 - ((b - DOMAIN.b[0]) / (DOMAIN.b[1] - DOMAIN.b[0])) * 144
  // Pixels per unit differ between axes; ellipses are drawn in parameter units, then scaled.
  const kx = 200 / (DOMAIN.w[1] - DOMAIN.w[0])
  const ky = 144 / (DOMAIN.b[1] - DOMAIN.b[0])
  return (
    <svg viewBox="0 0 240 176" className="h-auto w-full" role="img" aria-label={frame.narration}>
      <defs>
        <clipPath id="bowl-map-clip">
          <rect x={30} y={10} width={200} height={144} />
        </clipPath>
      </defs>
      <rect
        x={30}
        y={10}
        width={200}
        height={144}
        fill="none"
        stroke="var(--muted)"
        strokeWidth={0.8}
      />
      <g clipPath="url(#bowl-map-clip)">
        {LEVELS.map((c) => {
          const e = ellipse(c)
          return (
            <g
              key={c}
              transform={`translate(${sx(BEST.w)} ${sy(BEST.b)}) scale(${kx} ${-ky}) rotate(${(e.angle * 180) / Math.PI})`}
            >
              <ellipse
                rx={e.a}
                ry={e.b}
                fill="none"
                stroke="var(--rule)"
                strokeWidth={1.2}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )
        })}
        {frame.paths.map((p, i) => {
          const pts = visible(p.points)
          return (
            <polyline
              key={i}
              points={pts.map((q) => `${sx(q.w)},${sy(q.b)}`).join(" ")}
              fill="none"
              stroke={TONE[p.tone]}
              strokeWidth={2}
            />
          )
        })}
        <circle cx={sx(frame.point.w)} cy={sy(frame.point.b)} r={4.5} fill="var(--hard)" />
        <path
          d={`M${sx(BEST.w) - 4} ${sy(BEST.b)} h8 M${sx(BEST.w)} ${sy(BEST.b) - 4} v8`}
          stroke="var(--ink)"
          strokeWidth={1.5}
        />
      </g>
      <text x={130} y={170} fontSize={11} textAnchor="middle" fill="var(--ink)">
        w (slope)
      </text>
      <text x={8} y={84} fontSize={11} fill="var(--ink)" transform="rotate(-90 12 84)">
        b
      </text>
    </svg>
  )
}

/** Cost after each step of the frame's paths, on a log scale (lesson 09's convergence check). */
export function CostCurvePanel({ frame }: { frame: BowlFrame }) {
  const n = 40
  const sx = (i: number) => 36 + (i / n) * 192
  const lo = Math.log10(0.008)
  const hi = Math.log10(40)
  const sy = (c: number) =>
    150 - ((Math.min(Math.max(Math.log10(c), lo), hi) - lo) / (hi - lo)) * 136
  return (
    <svg viewBox="0 0 240 172" className="h-auto w-full" role="img" aria-label={frame.narration}>
      <line x1={36} y1={150} x2={230} y2={150} stroke="var(--muted)" />
      <line x1={36} y1={14} x2={36} y2={150} stroke="var(--muted)" />
      {[0.01, 0.1, 1, 10].map((c) => (
        <text key={c} x={32} y={sy(c) + 4} fontSize={9} textAnchor="end" fill="var(--muted)">
          {c}
        </text>
      ))}
      <text x={230} y={166} fontSize={11} textAnchor="end" fill="var(--ink)">
        step
      </text>
      <text x={4} y={10} fontSize={11} fill="var(--ink)">
        cost J (log)
      </text>
      {frame.paths.map((p, i) => (
        <polyline
          key={i}
          points={p.points
            .slice(0, n + 1)
            .map((q, k) => `${sx(k)},${sy(q.cost)}`)
            .join(" ")}
          fill="none"
          stroke={TONE[p.tone]}
          strokeWidth={2}
        />
      ))}
    </svg>
  )
}
