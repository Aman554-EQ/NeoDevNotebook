"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { PCA, PCA_FRAMES, SCORES } from "./pca-frames"

const PcaScene3D = dynamic(() => import("./pca-scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

/** Fallback: the 2D view in the PC1–PC2 plane, plus the explained-variance bars. */
function PcaFallback() {
  const { step } = useViz()
  const f = PCA_FRAMES[step]!
  const px = (v: number) => 130 + v * 50
  const py = (v: number) => 90 - v * 50
  return (
    <div className="space-y-2 px-4 py-5">
      <p className="text-center">
        <code className="bg-surface-2 rounded-md px-3 py-1 font-mono text-sm">{f.readout}</code>
      </p>
      <svg
        viewBox="0 0 260 220"
        className="mx-auto h-auto w-full max-w-sm"
        role="img"
        aria-label={f.narration}
      >
        <rect x={10} y={10} width={240} height={160} fill="none" stroke="var(--muted)" />
        {SCORES.map(([a, b], i) => (
          <circle key={i} cx={px(a)} cy={py(b)} r={2.6} fill="var(--ink)" />
        ))}
        <text x={246} y={166} fontSize={10} textAnchor="end" fill="var(--muted)">
          PC1 across · PC2 up
        </text>
        {PCA.explained.map((v, k) => (
          <g key={k}>
            <rect
              x={20 + k * 80}
              y={182}
              width={Math.max(1, v * 70)}
              height={12}
              fill={["var(--accent)", "var(--easy)", "var(--hard)"][k]}
              fillOpacity={k < Math.max(1, f.axes) ? 1 : 0.3}
            />
            <text x={20 + k * 80} y={210} fontSize={10} fill="var(--ink)">
              PC{k + 1} {(v * 100).toFixed(1)}%
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

export function PcaProjectionViz() {
  return (
    <VizFrame
      title="PCA: find the directions that matter, drop the rest"
      caption="A 3D point cloud and its principal axes (arrows, longest = most variance). Projecting onto the first two turns 3 features into 2 while keeping almost all the spread."
      steps={PCA_FRAMES}
      kind="3d"
      intervalMs={3800}
      fallback={<PcaFallback />}
    >
      <PcaScene3D />
    </VizFrame>
  )
}
