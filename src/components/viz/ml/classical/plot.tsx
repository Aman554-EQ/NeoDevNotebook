"use client"

/** A unit-square scatter plot with optional probability shading, used by the Section D visuals. */
export const S = 220
export const sx = (v: number) => 20 + v * S
export const sy = (v: number) => 10 + S - v * S

export function Plot({
  points,
  prob,
  label,
  grid = 40,
  children,
}: {
  points: { x: number; y: number; label: 0 | 1 }[]
  /** P(class 1) at a point; shaded accent (1) / hard (0), stronger = more sure. */
  prob?: (q: { x: number; y: number }) => number
  label: string
  grid?: number
  children?: React.ReactNode
}) {
  const cell = S / grid
  return (
    <svg
      viewBox="0 0 260 244"
      className="mx-auto h-auto w-full max-w-sm"
      role="img"
      aria-label={label}
    >
      <defs>
        <clipPath id="classical-plot-clip">
          <rect x={20} y={10} width={S} height={S} />
        </clipPath>
      </defs>
      {prob &&
        Array.from({ length: grid * grid }, (_, k) => {
          const i = k % grid
          const j = Math.floor(k / grid)
          const p = prob({ x: (i + 0.5) / grid, y: (j + 0.5) / grid })
          return (
            <rect
              key={k}
              x={20 + i * cell}
              y={10 + S - (j + 1) * cell}
              width={cell + 0.4}
              height={cell + 0.4}
              fill={p > 0.5 ? "var(--accent)" : "var(--hard)"}
              fillOpacity={0.08 + Math.abs(p - 0.5) * 0.45}
            />
          )
        })}
      <g clipPath="url(#classical-plot-clip)">{children}</g>
      <rect x={20} y={10} width={S} height={S} fill="none" stroke="var(--muted)" />
      {points.map((p, k) =>
        p.label === 1 ? (
          <circle
            key={k}
            cx={sx(p.x)}
            cy={sy(p.y)}
            r={4}
            fill="var(--accent)"
            stroke="var(--ink)"
            strokeWidth={0.8}
          />
        ) : (
          <rect
            key={k}
            x={sx(p.x) - 3.6}
            y={sy(p.y) - 3.6}
            width={7.2}
            height={7.2}
            fill="var(--hard)"
            stroke="var(--ink)"
            strokeWidth={0.8}
          />
        ),
      )}
    </svg>
  )
}

/** Small key + readout panel beside a plot. */
export function Readout({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="border-rule bg-surface space-y-1 rounded-md border p-3 font-mono text-sm">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="text-muted text-xs">{k}</dt>
          <dd className="m-0">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function SceneGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3 p-4 sm:grid-cols-[1fr_12rem] sm:items-center">{children}</div>
}
