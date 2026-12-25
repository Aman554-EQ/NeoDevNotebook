"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { EMBED_FRAMES } from "./embedding-frames"
import { EMBED_3D, LABEL_BELOW, PEOPLE } from "./model"

const EmbeddingScene3D = dynamic(() => import("./embedding-scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

/** Fallback: the same words on the first two principal components. */
function EmbeddingFallback() {
  const { step } = useViz()
  const f = EMBED_FRAMES[step]!
  const X = (v: number) => 200 + v * 230
  const Y = (v: number) => 130 - v * 150
  return (
    <div className="space-y-2 px-4 py-5">
      <p className="text-center">
        <code className="bg-surface-2 inline-block max-w-full rounded-md px-3 py-1 font-mono text-xs break-words whitespace-normal sm:text-sm">
          {f.readout}
        </code>
      </p>
      <svg
        viewBox="0 0 400 260"
        className="mx-auto h-auto w-full max-w-lg"
        role="img"
        aria-label={f.narration}
      >
        <defs>
          <marker
            id="emb-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0,0 L10,5 L0,10 z" fill="var(--easy)" />
          </marker>
        </defs>
        <line x1={X(-0.75)} y1={Y(0)} x2={X(0.75)} y2={Y(0)} stroke="var(--rule)" />
        <line x1={X(0)} y1={Y(-0.75)} x2={X(0)} y2={Y(0.75)} stroke="var(--rule)" />
        <text x={X(0.75)} y={Y(0) - 6} fontSize={10} textAnchor="end" fill="var(--muted)">
          PC 1
        </text>
        <text x={X(0) + 6} y={Y(0.75) + 10} fontSize={10} fill="var(--muted)">
          PC 2
        </text>
        {f.arrows.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            x1={X(EMBED_3D[a]![0])}
            y1={Y(EMBED_3D[a]![1])}
            x2={X(EMBED_3D[b]![0])}
            y2={Y(EMBED_3D[b]![1])}
            stroke="var(--easy)"
            strokeWidth={2}
            markerEnd="url(#emb-arrow)"
          />
        ))}
        {Object.entries(EMBED_3D).map(([w, [x, y]]) => {
          const group = PEOPLE.includes(w) ? "people" : "places"
          const lit = f.groups.includes(group)
          return (
            <g key={w} opacity={lit ? 1 : 0.25}>
              <circle
                cx={X(x)}
                cy={Y(y)}
                r={5}
                fill={group === "people" ? "var(--accent)" : "var(--medium)"}
              />
              <text
                x={X(x) + 7}
                y={Y(y) + (LABEL_BELOW.includes(w) ? 14 : -6)}
                fontSize={11}
                fill="var(--ink)"
              >
                {w}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function EmbeddingSpaceViz() {
  return (
    <VizFrame
      title="Word vectors in three dimensions"
      caption="Twelve word vectors from lesson 48's skip-gram model, projected to their first three principal components. Similar words cluster; similar relations point in similar, not identical, directions."
      steps={EMBED_FRAMES}
      kind="3d"
      intervalMs={3800}
      fallback={<EmbeddingFallback />}
    >
      <EmbeddingScene3D />
    </VizFrame>
  )
}
