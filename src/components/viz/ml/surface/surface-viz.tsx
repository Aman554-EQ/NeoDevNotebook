"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { SURFACE_FRAMES } from "./model"

const SurfaceScene3D = dynamic(() => import("./scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

const TONE = { x: "var(--accent)", y: "var(--medium)", grad: "var(--hard)", down: "var(--easy)" }
const sx = (x: number) => 210 + x * 90
const sy = (y: number) => 120 - y * 90

/** Static fallback: contour lines of f = x² + 3y² seen from above, same point, arrows and path. */
function SurfaceFallback() {
  const { step } = useViz()
  const f = SURFACE_FRAMES[step]!
  const [px, py] = f.point
  return (
    <div className="space-y-2 px-4 py-5">
      <p className="text-center">
        <code className="bg-surface-2 rounded-md px-3 py-1 font-mono text-sm">{f.readout}</code>
      </p>
      <svg
        viewBox="0 0 420 240"
        className="mx-auto h-auto w-full max-w-md"
        role="img"
        aria-label={f.narration}
      >
        <defs>
          {Object.entries(TONE).map(([k, colour]) => (
            <marker
              key={k}
              id={`sg-${k}`}
              viewBox="0 0 10 10"
              refX={9}
              refY={5}
              markerWidth={7}
              markerHeight={7}
              orient="auto"
            >
              <path d="M0 0 L10 5 L0 10 z" fill={colour} />
            </marker>
          ))}
        </defs>
        {[0.25, 1, 2.25, 4, 6.25].map((level) => (
          <ellipse
            key={level}
            cx={sx(0)}
            cy={sy(0)}
            rx={Math.sqrt(level) * 90}
            ry={Math.sqrt(level / 3) * 90}
            fill="none"
            stroke="var(--rule)"
            strokeWidth={1.5}
          />
        ))}
        <text x={sx(0) + 4} y={sy(0) - 4} fontSize={12} fill="var(--muted)">
          min
        </text>
        {f.path && (
          <polyline
            points={f.path.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ")}
            fill="none"
            stroke="var(--easy)"
            strokeWidth={2.5}
          />
        )}
        {f.arrows.map((a, i) => {
          const len = Math.hypot(a.dir[0], a.dir[1])
          const k = 70 / len
          return (
            <line
              key={i}
              x1={sx(px)}
              y1={sy(py)}
              x2={sx(px) + a.dir[0] * k}
              y2={sy(py) - a.dir[1] * k}
              stroke={TONE[a.tone]}
              strokeWidth={3}
              markerEnd={`url(#sg-${a.tone})`}
            />
          )
        })}
        <circle cx={sx(px)} cy={sy(py)} r={6} fill="var(--ink)" />
      </svg>
    </div>
  )
}

export function SurfaceGradientViz() {
  return (
    <VizFrame
      title="Partial derivatives, the gradient and one step downhill"
      caption="The gradient is a vector of slopes, one per input. It points uphill, so stepping against it lowers the function; the learning rate decides how big that step is."
      steps={SURFACE_FRAMES}
      kind="3d"
      intervalMs={3200}
      fallback={<SurfaceFallback />}
    >
      <SurfaceScene3D />
    </VizFrame>
  )
}
