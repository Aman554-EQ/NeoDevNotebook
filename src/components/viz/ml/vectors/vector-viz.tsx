"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { VECTOR_FRAMES } from "./model"

const VectorScene3D = dynamic(() => import("./scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

const TONE = {
  a: "var(--accent)",
  b: "var(--medium)",
  result: "var(--easy)",
  ghost: "var(--muted)",
}

/** Static fallback: the same arrows in an oblique 2D drawing (x right, y up-right, z up). */
function VectorFallback() {
  const { step } = useViz()
  const f = VECTOR_FRAMES[step]!
  const px = ([x, y, z]: [number, number, number]) =>
    [150 + x * 55 + y * 30, 190 - z * 55 - y * 22] as const
  return (
    <div className="space-y-2 px-4 py-5">
      <p className="text-center">
        <code className="bg-surface-2 rounded-md px-3 py-1 font-mono text-sm">{f.readout}</code>
      </p>
      <svg
        viewBox="0 0 420 230"
        className="mx-auto h-auto w-full max-w-md"
        role="img"
        aria-label={f.narration}
      >
        <defs>
          {Object.entries(TONE).map(([k, colour]) => (
            <marker
              key={k}
              id={`vec-${k}`}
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
        {(
          [
            [[3, 0, 0], "x"],
            [[0, 3, 0], "y"],
            [[0, 0, 2.6], "z"],
          ] as const
        ).map(([to, name]) => {
          const [x2, y2] = px(to as [number, number, number])
          return (
            <g key={name}>
              <line x1={150} y1={190} x2={x2} y2={y2} stroke="var(--rule)" strokeWidth={1.5} />
              <text x={x2 + 4} y={y2} fontSize={14} fill="var(--muted)">
                {name}
              </text>
            </g>
          )
        })}
        {f.arrows.map((a) => {
          const [x1, y1] = px(a.from ?? [0, 0, 0])
          const [x2, y2] = px(a.to)
          return (
            <g key={a.name}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={TONE[a.tone]}
                strokeWidth={3}
                strokeDasharray={a.tone === "ghost" || a.name === "proj" ? "6 4" : undefined}
                markerEnd={`url(#vec-${a.tone})`}
              />
              <text x={x2 + 6} y={y2 - 6} fontSize={15} fontWeight={700} fill={TONE[a.tone]}>
                {a.name}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function VectorViz() {
  return (
    <VizFrame
      title="Vectors, dot products and matrices"
      caption="A data point is a vector, a weight vector is a vector, and the dot product between them is the single most common operation in ML: it scores how much two vectors point the same way."
      steps={VECTOR_FRAMES}
      kind="3d"
      intervalMs={3200}
      fallback={<VectorFallback />}
    >
      <VectorScene3D />
    </VizFrame>
  )
}
